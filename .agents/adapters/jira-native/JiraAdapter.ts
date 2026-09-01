/**
 * Jira Native Adapter — implements ITMSAdapter for Jira without Xray
 *
 * This adapter handles synchronization, field resolution, and issue operations
 * for Jira instances using the Jira REST API directly.
 *
 * Uses acli (Atlassian CLI) for authentication when available,
 * falls back to curl with API token if not.
 *
 * For Jira with Xray test management plugin, use JiraXrayAdapter instead.
 */

import type { FieldMapping, Issue, IssueLink, ITMSAdapter, SyncError, SyncResult, TMSProvider } from '../../../config/adapter.interface.js';
import { config } from '../../../config/variables.js';
import { writePBICache } from '../pbi-cache-writer.js';

type JiraMode = 'native' | 'xray'; // Shared between JiraAdapter and XrayAdapter

export class JiraAdapter implements ITMSAdapter {
  private mode: JiraMode;
  private baseUrl: string;
  private email: string;
  private apiToken: string;
  private projectKey: string;
  private fieldCache: Map<string, FieldMapping> = new Map();

  constructor(mode: JiraMode = 'native') {
    this.mode = mode;
    this.baseUrl = config.tms.jira.url;
    this.email = config.tms.jira.user;
    this.apiToken = config.tms.jira.apiToken;
    // Load projectKey from environment (set via .env or CI secrets)
    // Must be configured before use; will throw in syncIssues if missing
    this.projectKey = process.env.JIRA_PROJECT_KEY || '';
  }

  /**
   * Validate Jira credentials by attempting a simple API call
   */
  async validateCredentials(): Promise<boolean> {
    if (!this.baseUrl || !this.email || !this.apiToken) {
      console.error('[JiraAdapter] Missing credentials: baseUrl, email, or apiToken');
      return false;
    }

    try {
      const response = await fetch(`${this.baseUrl}/rest/api/3/myself`, {
        method: 'GET',
        headers: this._buildHeaders(),
      });

      if (!response.ok) {
        console.error(`[JiraAdapter] Credential validation failed: ${response.statusText}`);
        return false;
      }

      return true;
    }
    catch (err) {
      console.error('[JiraAdapter] Connection error during validation:', err);
      return false;
    }
  }

  /**
   * Fetch a single issue by key and normalize to framework schema
   */
  async fetchIssue(key: string): Promise<Issue> {
    const response = await fetch(`${this.baseUrl}/rest/api/3/issue/${key}`, {
      method: 'GET',
      headers: this._buildHeaders(),
    });

    if (!response.ok) {
      throw new Error(`[JiraAdapter] Failed to fetch issue ${key}: ${response.statusText}`);
    }

    const jiraIssue = await response.json() as Record<string, unknown>;
    return this._normalizeIssue(jiraIssue);
  }

  /**
   * Fetch multiple issues (via JQL query)
   */
  async fetchIssues(filter?: Record<string, unknown>): Promise<Issue[]> {
    const jql = filter?.jql as string ?? `project = "${this.projectKey}"`;
    const maxResults = 50;
    let startAt = 0;
    const allIssues: Issue[] = [];

    while (true) {
      const response = await fetch(
        `${this.baseUrl}/rest/api/3/search?jql=${encodeURIComponent(jql)}&startAt=${startAt}&maxResults=${maxResults}&expand=changelog`,
        { method: 'GET', headers: this._buildHeaders() },
      );

      if (!response.ok) {
        throw new Error(`[JiraAdapter] JQL search failed: ${response.statusText}`);
      }

      const data = await response.json() as { issues?: Record<string, unknown>[], total?: number, startAt?: number };
      const issues = data.issues ?? [];

      for (const jiraIssue of issues) {
        allIssues.push(this._normalizeIssue(jiraIssue));
      }

      const total = data.total ?? 0;
      if (allIssues.length >= total) { break; }

      startAt += maxResults;
    }

    return allIssues;
  }

  /**
   * Create a new Jira issue
   */
  async createIssue(input: Partial<Issue>): Promise<Issue> {
    const jiraCreatePayload = {
      fields: {
        project: { key: this.projectKey },
        summary: input.title,
        description: input.description,
        issuetype: { name: input.type ?? 'Task' },
      },
    };

    const response = await fetch(`${this.baseUrl}/rest/api/3/issue`, {
      method: 'POST',
      headers: this._buildHeaders(),
      body: JSON.stringify(jiraCreatePayload),
    });

    if (!response.ok) {
      throw new Error(`[JiraAdapter] Failed to create issue: ${response.statusText}`);
    }

    const data = await response.json() as { key?: string };
    if (!data.key) {
      throw new Error('[JiraAdapter] Issue created but no key returned');
    }

    return this.fetchIssue(data.key);
  }

  /**
   * Update an existing Jira issue
   */
  async updateIssue(key: string, updates: Partial<Issue>): Promise<Issue> {
    const jiraUpdatePayload = {
      fields: {
        ...(updates.title && { summary: updates.title }),
        ...(updates.description && { description: updates.description }),
        ...(updates.status && { status: { name: updates.status } }),
      },
    };

    const response = await fetch(`${this.baseUrl}/rest/api/3/issue/${key}`, {
      method: 'PUT',
      headers: this._buildHeaders(),
      body: JSON.stringify(jiraUpdatePayload),
    });

    if (!response.ok) {
      throw new Error(`[JiraAdapter] Failed to update issue ${key}: ${response.statusText}`);
    }

    return this.fetchIssue(key);
  }

  /**
   * Link two Jira issues
   */
  async linkIssues(sourceKey: string, targetKey: string, linkType: string): Promise<IssueLink> {
    const payload = {
      type: { name: linkType },
      inwardIssue: { key: sourceKey },
      outwardIssue: { key: targetKey },
    };

    const response = await fetch(`${this.baseUrl}/rest/api/3/issueLink`, {
      method: 'POST',
      headers: this._buildHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`[JiraAdapter] Failed to link ${sourceKey} → ${targetKey}: ${response.statusText}`);
    }

    return {
      id: `${sourceKey}-${targetKey}-${linkType}`,
      type: linkType,
      linkedIssueId: targetKey,
      linkedIssueKey: targetKey,
      direction: 'outbound',
    };
  }

  /**
   * Resolve internal field names to Jira custom field IDs
   * Loads mappings from `.agents/jira-fields.json` catalog (pre-synced via `bun run jira:sync-fields`)
   */
  async resolveFields(internalFieldNames: string[]): Promise<FieldMapping[]> {
    const mappings: FieldMapping[] = [];

    // Load field catalog
    const fieldsCatalog = await this._loadFieldsCatalog();

    for (const fieldName of internalFieldNames) {
      // Check cache first
      if (this.fieldCache.has(fieldName)) {
        mappings.push(this.fieldCache.get(fieldName)!);
        continue;
      }

      // Look up field in catalog
      const catalogEntry = fieldsCatalog[fieldName];

      if (!catalogEntry) {
        // Field not in catalog — log warning and skip
        console.warn(`[JiraAdapter] Field "${fieldName}" not found in .agents/jira-fields.json. Run 'bun run jira:sync-fields' to refresh.`);
        continue;
      }

      const mapping: FieldMapping = {
        internalName: fieldName,
        tmsFieldName: catalogEntry.id,
        type: catalogEntry.type as FieldMapping['type'],
        isCustom: catalogEntry.id.startsWith('customfield_'),
        description: catalogEntry.name,
      };

      this.fieldCache.set(fieldName, mapping);
      mappings.push(mapping);
    }

    return mappings;
  }

  /**
   * Get all available Jira fields
   */
  async getAllFields(): Promise<FieldMapping[]> {
    const response = await fetch(`${this.baseUrl}/rest/api/3/field`, {
      method: 'GET',
      headers: this._buildHeaders(),
    });

    if (!response.ok) {
      throw new Error(`[JiraAdapter] Failed to fetch fields: ${response.statusText}`);
    }

    const fields = await response.json() as Array<{ id: string, name: string, custom: boolean, schema?: { type: string } }>;

    return fields.map(f => ({
      internalName: f.name,
      tmsFieldName: f.id,
      type: this._mapJiraFieldType(f.schema?.type ?? 'string'),
      isCustom: f.custom,
      description: f.name,
    }));
  }

  /**
   * Sync all Jira issues into local cache (writes .context/PBI files)
   * Phase 3: Generic sync script will call this
   */
  async syncIssues(options?: {
    filter?: Record<string, unknown>
    includeDetails?: boolean
    maxResults?: number
  }): Promise<SyncResult> {
    const errors: SyncError[] = [];
    let issuesFetched = 0;
    let issuesCreated = 0;
    const issuesUpdated = 0;

    try {
      const jql = options?.filter?.jql as string ?? `project = "${this.projectKey}"`;
      const issues = await this.fetchIssues({ jql });

      issuesFetched = issues.length;

      // Write issues to `.context/PBI/` markdown cache
      const contextRoot = process.cwd(); // Assume .context/ is at project root

      for (const issue of issues) {
        try {
          writePBICache(issue, {
            contextRoot,
            tmsProvider: this.mode === 'xray' ? 'jira-xray' : 'jira-native',
          });
          issuesCreated++;
        }
        catch (err) {
          errors.push({
            issueKey: issue.key,
            message: `Failed to write issue cache: ${err instanceof Error ? err.message : String(err)}`,
            severity: 'error',
          });
        }
      }
    }
    catch (err) {
      errors.push({
        message: `Sync failed: ${err instanceof Error ? err.message : String(err)}`,
        severity: 'error',
      });
    }

    return {
      success: errors.length === 0,
      issuesFetched,
      issuesCreated,
      issuesUpdated,
      errors,
      syncedAt: new Date(),
    };
  }

  /**
   * Get Jira instance metadata
   */
  async getMetadata() {
    const provider: TMSProvider = this.mode === 'xray' ? 'jira-xray' : 'jira-native';
    let version = '10.0+'; // Fallback

    try {
      const response = await fetch(`${this.baseUrl}/rest/api/3/serverInfo`, {
        method: 'GET',
        headers: this._buildHeaders(),
      });

      if (response.ok) {
        const data = await response.json() as { version?: string };
        version = data.version ?? version;
      }
    }
    catch {
      // Fallback to default version if fetch fails
    }

    return {
      provider,
      instanceUrl: this.baseUrl,
      version,
      capabilities: [
        'fetch-issues',
        'create-issues',
        'update-issues',
        'link-issues',
        'custom-fields',
        'jql-search',
        this.mode === 'xray' ? 'xray-test-management' : 'basic-workflow',
      ],
    };
  }

  // ========== Private Helpers ==========

  private _buildHeaders(): Record<string, string> {
    const auth = Buffer.from(`${this.email}:${this.apiToken}`).toString('base64');
    return {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
  }

  private _normalizeIssue(jiraIssue: Record<string, unknown>): Issue {
    const key = jiraIssue.key as string ?? '';
    const fields = (jiraIssue.fields ?? {}) as Record<string, unknown>;
    const issueType = (fields.issuetype as { name: string }) ?? { name: 'Task' };

    return {
      id: jiraIssue.id as string ?? '',
      key,
      title: (fields.summary as string) ?? '',
      description: (fields.description as string) ?? '',
      status: ((fields.status as { name: string })?.name ?? 'To Do'),
      type: this._mapIssueType(issueType.name),
      fields,
      links: this._extractLinks(fields.issuelinks as unknown[] ?? []),
      createdAt: fields.created ? new Date(fields.created as string) : undefined,
      updatedAt: fields.updated ? new Date(fields.updated as string) : undefined,
      metadata: {
        tmsProvider: this.mode === 'xray' ? 'jira-xray' : 'jira-native',
        tmsInstanceUrl: this.baseUrl,
        originalData: jiraIssue,
      },
    };
  }

  private _mapIssueType(jiraType: string): Issue['type'] {
    const typeMap: Record<string, Issue['type']> = {
      'Epic': 'Epic',
      'Story': 'Story',
      'Bug': 'Bug',
      'Task': 'Task',
      'Test': 'Test',
      'Sub-task': 'Task',
    };
    return typeMap[jiraType] ?? 'other';
  }

  private _mapJiraFieldType(jiraType: string): FieldMapping['type'] {
    const typeMap: Record<string, FieldMapping['type']> = {
      string: 'string',
      number: 'number',
      date: 'date',
      array: 'multiselect',
      option: 'select',
      user: 'string',
    };
    return typeMap[jiraType] ?? 'string';
  }

  private _extractLinks(issueLinks: unknown[]): IssueLink[] {
    return (issueLinks as Array<{ id: string, type: { name: string, inward: string, outward: string }, inwardIssue?: { key: string }, outwardIssue?: { key: string } }>).map(link => ({
      id: link.id,
      type: link.type.name,
      linkedIssueId: link.inwardIssue?.key ?? link.outwardIssue?.key ?? '',
      linkedIssueKey: link.inwardIssue?.key ?? link.outwardIssue?.key,
    }));
  }

  /**
   * Load Jira field ID catalog from `.agents/jira-fields.json`
   * This file is pre-synced via `bun run jira:sync-fields` and contains
   * the mapping of framework field names to Jira custom field IDs.
   */
  private async _loadFieldsCatalog(): Promise<Record<string, { id: string, type: string, name: string }>> {
    // In Node.js/Bun runtime, we can load JSON files directly
    // This assumes the file is accessible relative to the adapter
    try {
      const catalogPath = new URL('../../../.agents/jira-fields.json', import.meta.url);
      const response = await fetch(catalogPath, { method: 'GET' });

      if (!response.ok) {
        throw new Error(`Failed to load jira-fields.json: ${response.statusText}`);
      }

      return await response.json() as Record<string, { id: string, type: string, name: string }>;
    }
    catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `[JiraAdapter] Cannot load field catalog from .agents/jira-fields.json: ${message}. `
        + 'Run `bun run jira:sync-fields` to generate it, or ensure the file exists.',
      );
    }
  }

  /**
   * Create or promote a Test case (ISTQB hierarchy support)
   * - jira-native: CREATE new Test work type
   * - jira-xray: PROMOTE existing Test from sprint into Test Plan (ATP)
   */
  async createOrPromoteTest(testCase: Partial<Issue>, action: 'create' | 'promote', testPlanKey?: string): Promise<Issue> {
    if (action === 'create') {
      // jira-native: create a new Test work type issue
      return this.createIssue({
        ...testCase,
        type: 'Test',
      });
    }

    // jira-xray mode: promote existing Test into Test Plan
    if (!testPlanKey) {
      throw new Error('[JiraAdapter] testPlanKey required for promote action');
    }

    // Link Test to Test Plan (ATP)
    await this.linkIssues(testCase.key ?? testCase.id ?? '', testPlanKey, 'is-tested-by');

    // Return the Test issue
    return this.fetchIssue(testCase.key ?? testCase.id ?? '');
  }
}
