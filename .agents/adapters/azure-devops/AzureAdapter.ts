/**
 * Azure DevOps Adapter — implements ITMSAdapter for Azure DevOps Work Items
 *
 * Maps Azure DevOps work items to framework Issue schema.
 * Supports Bug, Feature, User Story, Task, Test Case work item types.
 *
 * Key differences from Jira:
 * - Work items use "state" instead of "status"
 * - Fields are prefixed with "System." (e.g., System.Title, System.State)
 * - Work items have "links" array for relationships
 * - No native JQL; uses WIQL (Work Item Query Language)
 *
 * Requires: AZURE_DEVOPS_ORG, AZURE_DEVOPS_PAT, AZURE_DEVOPS_PROJECT
 */

import type { FieldMapping, Issue, IssueLink, ITMSAdapter, SyncError, SyncResult } from '../../../config/adapter.interface.js';
import { writePBICache } from '../pbi-cache-writer.js';

interface AzureWorkItem {
  id: number
  rev: number
  fields: Record<string, unknown>
  relations?: Array<{
    rel: string
    url: string
    attributes?: { name?: string }
  }>
  _links?: {
    self: { href: string }
    html?: { href: string }
  }
}

interface AzureWorkItemType {
  name: string
  referenceName: string
  description?: string
}

export class AzureAdapter implements ITMSAdapter {
  private org: string;
  private pat: string;
  private project: string;
  private baseUrl: string;
  private fieldCache: Map<string, FieldMapping> = new Map();
  private workItemTypesCache: AzureWorkItemType[] | null = null;

  constructor() {
    this.org = process.env.AZURE_DEVOPS_ORG ?? '';
    this.pat = process.env.AZURE_DEVOPS_PAT ?? '';
    this.project = process.env.AZURE_DEVOPS_PROJECT ?? '';
    this.baseUrl = `https://dev.azure.com/${this.org}/${this.project}/_apis`;
  }

  /**
   * Validate Azure DevOps credentials and project access
   */
  async validateCredentials(): Promise<boolean> {
    if (!this.org || !this.pat || !this.project) {
      console.error('[AzureAdapter] Missing: AZURE_DEVOPS_ORG, AZURE_DEVOPS_PAT, or AZURE_DEVOPS_PROJECT');
      return false;
    }

    try {
      const response = await fetch(
        `https://dev.azure.com/${this.org}/_apis/projects/${this.project}?api-version=7.0`,
        { headers: this._buildHeaders() },
      );

      if (!response.ok) {
        console.error(`[AzureAdapter] Credential validation failed (${response.status}): ${response.statusText}`);
        return false;
      }

      return true;
    }
    catch (err) {
      console.error('[AzureAdapter] Connection error:', err instanceof Error ? err.message : String(err));
      return false;
    }
  }

  /**
   * Fetch a single work item by ID
   */
  async fetchIssue(workItemId: string): Promise<Issue> {
    const id = Number.parseInt(workItemId, 10);
    if (Number.isNaN(id)) {
      throw new TypeError(`[AzureAdapter] Invalid work item ID: ${workItemId}`);
    }

    const response = await fetch(
      `${this.baseUrl}/wit/workitems/${id}?api-version=7.0&$expand=relations`,
      { headers: this._buildHeaders() },
    );

    if (!response.ok) {
      throw new Error(`[AzureAdapter] Failed to fetch work item ${workItemId}: ${response.statusText}`);
    }

    const workItem = (await response.json()) as AzureWorkItem;
    return this._normalizeWorkItem(workItem);
  }

  /**
   * Fetch all work items in project
   */
  async fetchIssues(): Promise<Issue[]> {
    const wiql = `
      SELECT [System.Id], [System.WorkItemType], [System.Title], [System.State]
      FROM workitems
      WHERE [System.TeamProject] = '${this.project}'
      ORDER BY [System.ChangedDate] DESC
    `;

    const response = await fetch(`${this.baseUrl}/wit/wiql?api-version=7.0`, {
      method: 'POST',
      headers: this._buildHeaders(),
      body: JSON.stringify({ query: wiql }),
    });

    if (!response.ok) {
      throw new Error(`[AzureAdapter] WIQL query failed: ${response.statusText}`);
    }

    const result = (await response.json()) as { workItems?: Array<{ id: number }> };
    const workItemIds = result.workItems?.map(w => w.id) ?? [];

    // Fetch full details for each work item (in batches)
    const issues: Issue[] = [];
    const batchSize = 20;

    for (let i = 0; i < workItemIds.length; i += batchSize) {
      const batch = workItemIds.slice(i, i + batchSize);
      const batchResponse = await fetch(
        `${this.baseUrl}/wit/workitems?ids=${batch.join(',')}&$expand=relations&api-version=7.0`,
        { headers: this._buildHeaders() },
      );

      if (!batchResponse.ok) {
        console.warn(`[AzureAdapter] Batch fetch failed for IDs ${batch.join(',')}`);
        continue;
      }

      const batchResult = (await batchResponse.json()) as { value?: AzureWorkItem[] };
      for (const workItem of batchResult.value ?? []) {
        issues.push(this._normalizeWorkItem(workItem));
      }
    }

    return issues;
  }

  /**
   * Create a new work item
   */
  async createIssue(input: Partial<Issue>): Promise<Issue> {
    const workItemType = input.type === 'Bug' ? 'Bug' : 'User Story';

    const patch = [
      { op: 'add', path: '/fields/System.Title', value: input.title ?? 'Untitled' },
      { op: 'add', path: '/fields/System.Description', value: input.description ?? '' },
    ];

    const response = await fetch(
      `${this.baseUrl}/wit/workitems/$${workItemType}?api-version=7.0`,
      {
        method: 'POST',
        headers: { ...this._buildHeaders(), 'Content-Type': 'application/json-patch+json' },
        body: JSON.stringify(patch),
      },
    );

    if (!response.ok) {
      throw new Error(`[AzureAdapter] Failed to create work item: ${response.statusText}`);
    }

    const workItem = (await response.json()) as AzureWorkItem;
    return this._normalizeWorkItem(workItem);
  }

  /**
   * Update an existing work item
   */
  async updateIssue(workItemId: string, updates: Partial<Issue>): Promise<Issue> {
    const patch = [];

    if (updates.title) {
      patch.push({ op: 'add', path: '/fields/System.Title', value: updates.title });
    }
    if (updates.description) {
      patch.push({ op: 'add', path: '/fields/System.Description', value: updates.description });
    }
    if (updates.status) {
      patch.push({ op: 'add', path: '/fields/System.State', value: updates.status });
    }

    const response = await fetch(
      `${this.baseUrl}/wit/workitems/${workItemId}?api-version=7.0`,
      {
        method: 'PATCH',
        headers: { ...this._buildHeaders(), 'Content-Type': 'application/json-patch+json' },
        body: JSON.stringify(patch),
      },
    );

    if (!response.ok) {
      throw new Error(`[AzureAdapter] Failed to update work item ${workItemId}: ${response.statusText}`);
    }

    const workItem = (await response.json()) as AzureWorkItem;
    return this._normalizeWorkItem(workItem);
  }

  /**
   * Link two work items
   */
  async linkIssues(sourceId: string, targetId: string, linkType: string): Promise<IssueLink> {
    const patch = [
      {
        op: 'add',
        path: '/relations/-',
        value: {
          rel: `System.LinkTypes.Dependency-${linkType}`,
          url: `${this.baseUrl}/wit/workitems/${targetId}?api-version=7.0`,
        },
      },
    ];

    const response = await fetch(
      `${this.baseUrl}/wit/workitems/${sourceId}?api-version=7.0`,
      {
        method: 'PATCH',
        headers: { ...this._buildHeaders(), 'Content-Type': 'application/json-patch+json' },
        body: JSON.stringify(patch),
      },
    );

    if (!response.ok) {
      console.warn(`[AzureAdapter] Failed to link ${sourceId} → ${targetId}`);
    }

    return {
      id: `${sourceId}-${targetId}`,
      type: linkType,
      linkedIssueId: targetId,
      linkedIssueKey: targetId,
      direction: 'outbound',
    };
  }

  /**
   * Resolve internal field names to Azure DevOps field references
   */
  async resolveFields(internalFieldNames: string[]): Promise<FieldMapping[]> {
    const mappings: FieldMapping[] = [];

    for (const fieldName of internalFieldNames) {
      if (this.fieldCache.has(fieldName)) {
        mappings.push(this.fieldCache.get(fieldName)!);
        continue;
      }

      // Map common internal names to Azure System fields
      const azureFieldMap: Record<string, string> = {
        title: 'System.Title',
        description: 'System.Description',
        status: 'System.State',
        type: 'System.WorkItemType',
        priority: 'Microsoft.VSTS.Common.Priority',
        assignee: 'System.AssignedTo',
        created: 'System.CreatedDate',
        updated: 'System.ChangedDate',
      };

      const azureFieldName = azureFieldMap[fieldName] ?? `Custom.${fieldName}`;
      const mapping: FieldMapping = {
        internalName: fieldName,
        tmsFieldName: azureFieldName,
        type: 'string',
        isCustom: azureFieldName.startsWith('Custom.'),
      };

      this.fieldCache.set(fieldName, mapping);
      mappings.push(mapping);
    }

    return mappings;
  }

  /**
   * Get all available Azure fields
   */
  async getAllFields(): Promise<FieldMapping[]> {
    const response = await fetch(`${this.baseUrl}/wit/fields?api-version=7.0`, {
      headers: this._buildHeaders(),
    });

    if (!response.ok) {
      throw new Error(`[AzureAdapter] Failed to fetch fields: ${response.statusText}`);
    }

    const data = (await response.json()) as { value?: Array<{ referenceName: string, name: string, type: string }> };

    return (data.value ?? []).map(field => ({
      internalName: field.name,
      tmsFieldName: field.referenceName,
      type: this._mapAzureFieldType(field.type),
      isCustom: field.referenceName.startsWith('Custom.'),
    }));
  }

  /**
   * Sync all work items to local cache
   */
  async syncIssues(): Promise<SyncResult> {
    const errors: SyncError[] = [];
    let issuesFetched = 0;
    let issuesCreated = 0;

    try {
      const issues = await this.fetchIssues();
      issuesFetched = issues.length;

      // Write issues to .context/PBI/ markdown cache
      const contextRoot = process.cwd(); // Assume .context/ is at project root

      for (const issue of issues) {
        try {
          writePBICache(issue, {
            contextRoot,
            tmsProvider: 'azure-devops',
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
      issuesUpdated: 0,
      errors,
      syncedAt: new Date(),
    };
  }

  /**
   * Get Azure DevOps instance metadata
   */
  async getMetadata() {
    return {
      provider: 'azure-devops' as const,
      instanceUrl: `https://dev.azure.com/${this.org}/${this.project}`,
      version: '7.0',
      capabilities: [
        'fetch-issues',
        'create-issues',
        'update-issues',
        'wiql-query',
        'custom-fields',
        'work-item-types',
      ],
    };
  }

  // ========== Private Helpers ==========

  private _buildHeaders(): Record<string, string> {
    const auth = Buffer.from(`:${this.pat}`).toString('base64');
    return {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/json',
    };
  }

  private _normalizeWorkItem(workItem: AzureWorkItem): Issue {
    const fields = workItem.fields;
    const title = (fields['System.Title'] as string) ?? '';
    const workItemType = (fields['System.WorkItemType'] as string) ?? 'Task';
    const state = (fields['System.State'] as string) ?? 'New';

    return {
      id: String(workItem.id),
      key: `${workItem.id}`,
      title,
      description: (fields['System.Description'] as string) ?? undefined,
      status: state,
      type: this._mapWorkItemType(workItemType),
      fields,
      links: this._extractLinks(workItem.relations),
      createdAt: fields['System.CreatedDate'] ? new Date(fields['System.CreatedDate'] as string) : undefined,
      updatedAt: fields['System.ChangedDate'] ? new Date(fields['System.ChangedDate'] as string) : undefined,
      metadata: {
        tmsProvider: 'azure-devops',
        tmsInstanceUrl: `https://dev.azure.com/${this.org}/${this.project}`,
        originalData: workItem as unknown as Record<string, unknown>,
      },
    };
  }

  private _mapWorkItemType(azureType: string): Issue['type'] {
    const typeMap: Record<string, Issue['type']> = {
      'Bug': 'Bug',
      'Feature': 'Story',
      'User Story': 'Story',
      'Task': 'Task',
      'Test Case': 'Test',
      'Epic': 'Epic',
    };
    return typeMap[azureType] ?? 'other';
  }

  private _mapAzureFieldType(azureType: string): FieldMapping['type'] {
    const typeMap: Record<string, FieldMapping['type']> = {
      'System.String': 'string',
      'System.Integer': 'number',
      'System.DateTime': 'date',
      'System.Boolean': 'boolean',
    };
    return typeMap[azureType] ?? 'string';
  }

  private _extractLinks(relations?: Array<{ rel: string, url: string, attributes?: { name?: string } }>): IssueLink[] {
    return (relations ?? []).map(rel => ({
      id: rel.url,
      type: (rel.rel.split('-')[1] ?? 'relates-to'),
      linkedIssueId: rel.url.split('/').pop() ?? '',
      linkedIssueKey: rel.attributes?.name,
    }));
  }

  /**
   * Create or promote a Test case (ISTQB hierarchy support)
   * Azure DevOps: Create Test Case work item or link to Test Plan
   */
  async createOrPromoteTest(testCase: Partial<Issue>, action: 'create' | 'promote', testPlanKey?: string): Promise<Issue> {
    // Azure: Create Test Case work item
    const newTest = await this.createIssue({
      ...testCase,
      type: 'Test',
    });

    // If promoting (linking to Test Plan), add the relation
    if (action === 'promote' && testPlanKey) {
      await this.linkIssues(newTest.id, testPlanKey, 'is-tested-by');
    }

    return newTest;
  }
}
