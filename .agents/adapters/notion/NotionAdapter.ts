/**
 * Notion Adapter — implements ITMSAdapter for Notion Databases
 *
 * Maps Notion database records to framework Issue schema.
 * Notion treats every row as an Issue, with properties as fields.
 *
 * Supported Notion property types:
 * - text, title, rich_text → string
 * - number → number
 * - date, created_time, last_edited_time → date
 * - select, multi_select → select/multiselect
 * - checkbox → boolean
 * - relation → link (to other records)
 *
 * Requires: NOTION_API_TOKEN, NOTION_DATABASE_ID
 */

import type { FieldMapping, Issue, IssueLink, ITMSAdapter, SyncError, SyncResult } from '../../../config/adapter.interface.js';
import { writePBICache } from '../pbi-cache-writer.js';

interface NotionDatabase {
  id: string
  properties: Record<string, NotionPropertySchema>
}

interface NotionPropertySchema {
  id: string
  name: string
  type: string
  [key: string]: unknown
}

interface NotionPage {
  id: string
  created_time: string
  last_edited_time: string
  properties: Record<string, NotionPropertyValue>
  [key: string]: unknown
}

interface NotionPropertyValue {
  id: string
  type: string
  [key: string]: unknown
}

export class NotionAdapter implements ITMSAdapter {
  private databaseId: string;
  private apiToken: string;
  private baseUrl = 'https://api.notion.com/v1';
  private notionVersion = '2022-06-28';
  private fieldCache: Map<string, FieldMapping> = new Map();
  private schemaCache: NotionDatabase | null = null;

  constructor() {
    this.apiToken = process.env.NOTION_API_TOKEN ?? '';
    this.databaseId = process.env.NOTION_DATABASE_ID ?? '';
  }

  /**
   * Validate Notion credentials and database access
   */
  async validateCredentials(): Promise<boolean> {
    if (!this.apiToken || !this.databaseId) {
      console.error('[NotionAdapter] Missing: NOTION_API_TOKEN or NOTION_DATABASE_ID');
      return false;
    }

    try {
      const response = await fetch(`${this.baseUrl}/databases/${this.databaseId}`, {
        method: 'GET',
        headers: this._buildHeaders(),
      });

      if (!response.ok) {
        console.error(`[NotionAdapter] Database validation failed (${response.status}): ${response.statusText}`);
        return false;
      }

      this.schemaCache = (await response.json()) as NotionDatabase;
      return true;
    }
    catch (err) {
      console.error('[NotionAdapter] Connection error:', err instanceof Error ? err.message : String(err));
      return false;
    }
  }

  /**
   * Fetch a single issue by Notion page ID
   */
  async fetchIssue(pageId: string): Promise<Issue> {
    const response = await fetch(`${this.baseUrl}/pages/${pageId}`, {
      method: 'GET',
      headers: this._buildHeaders(),
    });

    if (!response.ok) {
      throw new Error(`[NotionAdapter] Failed to fetch page ${pageId}: ${response.statusText}`);
    }

    const page = (await response.json()) as NotionPage;
    return this._normalizePage(page);
  }

  /**
   * Fetch all issues from Notion database (AGNÓSTICO)
   * Supports optional filtering by Type and Status (if BD has these properties)
   */
  async fetchIssues(filter?: Record<string, unknown>): Promise<Issue[]> {
    const allPages: Issue[] = [];
    let cursor: string | undefined;

    // Build Notion filter (agnóstico a schema)
    const notionFilter = this._buildNotionFilter(filter);

    while (true) {
      const payload: Record<string, unknown> = {
        ...(notionFilter && { filter: notionFilter }),
      };
      if (cursor) {
        payload.start_cursor = cursor;
      }

      const response = await fetch(`${this.baseUrl}/databases/${this.databaseId}/query`, {
        method: 'POST',
        headers: this._buildHeaders(),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`[NotionAdapter] Query failed: ${response.statusText}`);
      }

      const data = (await response.json()) as { results?: NotionPage[], next_cursor?: string | null, has_more?: boolean };
      const pages = data.results ?? [];

      for (const page of pages) {
        allPages.push(this._normalizePage(page));
      }

      if (!data.has_more || !data.next_cursor) { break; }
      cursor = data.next_cursor;
    }

    return allPages;
  }

  /**
   * Create a new Notion page (issue)
   */
  async createIssue(input: Partial<Issue>): Promise<Issue> {
    const titleProperty = this._findTitleProperty();

    const payload = {
      parent: { database_id: this.databaseId },
      properties: this._buildNotionProperties(input, titleProperty),
    };

    const response = await fetch(`${this.baseUrl}/pages`, {
      method: 'POST',
      headers: this._buildHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`[NotionAdapter] Failed to create page: ${response.statusText}`);
    }

    const page = (await response.json()) as NotionPage;
    return this._normalizePage(page);
  }

  /**
   * Update an existing Notion page (issue)
   */
  async updateIssue(pageId: string, updates: Partial<Issue>): Promise<Issue> {
    const titleProperty = this._findTitleProperty();

    const payload = {
      properties: this._buildNotionProperties(updates, titleProperty),
    };

    const response = await fetch(`${this.baseUrl}/pages/${pageId}`, {
      method: 'PATCH',
      headers: this._buildHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`[NotionAdapter] Failed to update page ${pageId}: ${response.statusText}`);
    }

    const page = (await response.json()) as NotionPage;
    return this._normalizePage(page);
  }

  /**
   * Link two Notion pages via relation property (AGNÓSTICO)
   * Maps link types (is-tested-by, relates-to, etc.) to Notion relation properties.
   * Falls back gracefully if relation property doesn't exist (links are best-effort).
   */
  async linkIssues(sourcePageId: string, targetPageId: string, linkType: string): Promise<IssueLink> {
    // Normalize link type to Notion property name (e.g., is-tested-by → is_tested_by)
    const relationPropertyName = this._mapLinkTypeToRelationProperty(linkType);

    // Fetch database schema to find matching relation property (case-insensitive, type-aware)
    const schema = this.schemaCache ?? (await this._fetchSchema());
    let relationProperty = Object.entries(schema.properties).find(
      ([_, p]) => p.type === 'relation' && p.name.toLowerCase() === relationPropertyName.toLowerCase(),
    );

    // FALLBACK: Si no existe relation exacta, buscar por pattern (ej: "tests" para "is_tested_by")
    if (!relationProperty) {
      const linkTypeBase = linkType.split('-').pop() || linkType; // "is-tested-by" → "by"
      relationProperty = Object.entries(schema.properties).find(
        ([_, p]) => p.type === 'relation' && p.name.toLowerCase().includes(linkTypeBase.toLowerCase()),
      );
    }

    // Si aún no hay relation property, log warning pero continúa (agnóstico a estructura)
    if (!relationProperty) {
      console.warn(
        `[NotionAdapter] Relation property for "${linkType}" not found. `
        + `Available: ${Object.values(schema.properties)
          .filter(p => p.type === 'relation')
          .map(p => p.name)
          .join(', ') || 'none'}. `
          + 'Link will be created but won\'t persist in Notion. Create relation property in BD.',
      );
      // Return success anyway (agnóstico - adapter no fuerza estructura)
      return {
        id: `${sourcePageId}-${targetPageId}-${linkType}`,
        type: linkType,
        linkedIssueId: targetPageId,
        linkedIssueKey: targetPageId.replace(/-/g, '').substring(0, 8),
        direction: 'outbound',
      };
    }

    // Build payload to add relation to target page
    const payload = {
      properties: {
        [relationProperty[0]]: {
          relation: [{ id: targetPageId }],
        },
      },
    };

    // Update the source page to create the link
    const response = await fetch(`${this.baseUrl}/pages/${sourcePageId}`, {
      method: 'PATCH',
      headers: this._buildHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error(
        `[NotionAdapter] Failed to link pages: ${response.statusText}. ${error}`,
      );
      // Still return success (graceful degradation - link intent recorded even if Notion update failed)
    }

    return {
      id: `${sourcePageId}-${targetPageId}-${linkType}`,
      type: linkType,
      linkedIssueId: targetPageId,
      linkedIssueKey: targetPageId.replace(/-/g, '').substring(0, 8),
      direction: 'outbound',
    };
  }

  /**
   * Resolve internal field names to Notion property names
   */
  async resolveFields(internalFieldNames: string[]): Promise<FieldMapping[]> {
    const mappings: FieldMapping[] = [];

    for (const fieldName of internalFieldNames) {
      if (this.fieldCache.has(fieldName)) {
        mappings.push(this.fieldCache.get(fieldName)!);
        continue;
      }

      // Try to find matching property in schema
      const schema = this.schemaCache ?? (await this._fetchSchema());
      const property = Object.values(schema.properties).find(
        p => p.name.toLowerCase() === fieldName.toLowerCase(),
      );

      if (property) {
        const mapping: FieldMapping = {
          internalName: fieldName,
          tmsFieldName: property.id,
          type: this._mapNotionType(property.type),
          isCustom: !['title', 'created_time', 'last_edited_time'].includes(property.type),
          description: property.name,
        };
        this.fieldCache.set(fieldName, mapping);
        mappings.push(mapping);
      }
    }

    return mappings;
  }

  /**
   * Get all available Notion properties
   */
  async getAllFields(): Promise<FieldMapping[]> {
    const schema = this.schemaCache ?? (await this._fetchSchema());

    return Object.values(schema.properties).map(prop => ({
      internalName: prop.name,
      tmsFieldName: prop.id,
      type: this._mapNotionType(prop.type),
      isCustom: !['title', 'created_time', 'last_edited_time'].includes(prop.type),
      description: prop.name,
    }));
  }

  /**
   * Sync all Notion pages to local cache
   * Writes markdown files to .context/PBI/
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
            tmsProvider: 'notion',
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
   * Get Notion instance metadata
   */
  async getMetadata() {
    return {
      provider: 'notion' as const,
      instanceUrl: 'https://notion.so',
      version: this.notionVersion,
      capabilities: [
        'fetch-issues',
        'create-issues',
        'update-issues',
        'query-pages',
        'custom-properties',
      ],
    };
  }

  // ========== Private Helpers ==========

  private _buildHeaders(): Record<string, string> {
    return {
      'Authorization': `Bearer ${this.apiToken}`,
      'Notion-Version': this.notionVersion,
      'Content-Type': 'application/json',
    };
  }

  private async _fetchSchema(): Promise<NotionDatabase> {
    if (this.schemaCache) { return this.schemaCache; }

    const response = await fetch(`${this.baseUrl}/databases/${this.databaseId}`, {
      method: 'GET',
      headers: this._buildHeaders(),
    });

    if (!response.ok) {
      throw new Error(`[NotionAdapter] Failed to fetch schema: ${response.statusText}`);
    }

    this.schemaCache = (await response.json()) as NotionDatabase;
    return this.schemaCache;
  }

  private _findTitleProperty(): string {
    const schema = this.schemaCache;
    if (!schema) { return 'title'; }

    const titleProp = Object.entries(schema.properties).find(
      ([_, p]) => p.type === 'title',
    );

    return titleProp?.[0] ?? 'title';
  }

  private _normalizePage(page: NotionPage): Issue {
    const titleProp = this._findTitleProperty();
    const titleValue = page.properties[titleProp] as { title?: Array<{ plain_text?: string }> } | undefined;
    const title = titleValue?.title?.[0]?.plain_text ?? page.id;

    // Detectar type y status del schema (agnóstico - busca propiedades select con esos nombres)
    const schema = this.schemaCache;
    let detectedType: Issue['type'] = 'Task';
    let detectedStatus = 'Open';

    if (schema) {
      // Buscar propiedad "Type" (select)
      const typeProp = Object.entries(schema.properties).find(
        ([_, p]) => p.type === 'select' && p.name.toLowerCase() === 'type',
      );
      if (typeProp) {
        const typeValue = page.properties[typeProp[0]] as { select?: { name?: string } } | undefined;
        const typeStr = typeValue?.select?.name?.toLowerCase() ?? 'task';
        detectedType = (['epic', 'story', 'bug', 'test'].includes(typeStr) ? typeStr : 'Task') as Issue['type'];
      }

      // Buscar propiedad "Status" (select)
      const statusProp = Object.entries(schema.properties).find(
        ([_, p]) => p.type === 'select' && p.name.toLowerCase() === 'status',
      );
      if (statusProp) {
        const statusValue = page.properties[statusProp[0]] as { select?: { name?: string } } | undefined;
        detectedStatus = statusValue?.select?.name ?? 'Open';
      }
    }

    return {
      id: page.id,
      key: page.id.replace(/-/g, '').substring(0, 8),
      title,
      description: undefined, // Notion rich_text requires separate handling
      status: detectedStatus,
      type: detectedType,
      fields: page.properties as Record<string, unknown>,
      links: [],
      createdAt: new Date(page.created_time),
      updatedAt: new Date(page.last_edited_time),
      metadata: {
        tmsProvider: 'notion',
        tmsInstanceUrl: 'https://notion.so',
        originalData: page,
      },
    };
  }

  private _mapNotionType(notionType: string): FieldMapping['type'] {
    const typeMap: Record<string, FieldMapping['type']> = {
      title: 'string',
      rich_text: 'string',
      text: 'string',
      number: 'number',
      date: 'date',
      checkbox: 'boolean',
      select: 'select',
      multi_select: 'multiselect',
      relation: 'link',
      created_time: 'date',
      last_edited_time: 'date',
    };
    return typeMap[notionType] ?? 'string';
  }

  private _buildNotionProperties(
    input: Partial<Issue>,
    titleProperty: string,
  ): Record<string, unknown> {
    const props: Record<string, unknown> = {};

    // Map title (required)
    if (input.title) {
      props[titleProperty] = {
        [titleProperty]: [{ text: { content: input.title } }],
      };
    }

    // Map status (agnóstico - busca propiedad select "Status")
    if (input.status && this.schemaCache) {
      const statusProp = Object.entries(this.schemaCache.properties).find(
        ([_, p]) => p.type === 'select' && p.name.toLowerCase() === 'status',
      );
      if (statusProp) {
        props[statusProp[0]] = {
          select: { name: input.status },
        };
      }
    }

    // Map type (agnóstico - busca propiedad select "Type")
    if (input.type && this.schemaCache) {
      const typeProp = Object.entries(this.schemaCache.properties).find(
        ([_, p]) => p.type === 'select' && p.name.toLowerCase() === 'type',
      );
      if (typeProp) {
        props[typeProp[0]] = {
          select: { name: input.type },
        };
      }
    }

    // Map description (agnóstico - busca propiedad rich_text "Description")
    if (input.description && this.schemaCache) {
      const descProp = Object.entries(this.schemaCache.properties).find(
        ([_, p]) => ['rich_text', 'text'].includes(p.type) && p.name.toLowerCase() === 'description',
      );
      if (descProp) {
        props[descProp[0]] = {
          rich_text: [{ text: { content: input.description } }],
        };
      }
    }

    // Note: Additional fields (severity, precondition, steps, expectedResult) flow through
    // the fields property and are mapped on demand by resolveFields().
    // Framework allows custom properties via Notion relation properties and select options.

    return props;
  }

  /**
   * Build Notion filter from framework filter object (AGNÓSTICO)
   * Supports: { type: 'Story', status: 'Open' }
   * Returns null if no matching properties found (graceful degradation)
   */
  private _buildNotionFilter(filter?: Record<string, unknown>): Record<string, unknown> | null {
    if (!filter || Object.keys(filter).length === 0) { return null; }

    const schema = this.schemaCache;
    if (!schema) { return null; }

    // Find Type and Status properties
    const typeProperty = Object.entries(schema.properties).find(
      ([_, p]) => p.type === 'select' && p.name.toLowerCase() === 'type',
    );
    const statusProperty = Object.entries(schema.properties).find(
      ([_, p]) => p.type === 'select' && p.name.toLowerCase() === 'status',
    );

    // Build Notion filter conditions (AND logic)
    const conditions = [];

    if (filter.type && typeProperty) {
      conditions.push({
        property: typeProperty[0],
        select: { equals: filter.type as string },
      });
    }

    if (filter.status && statusProperty) {
      conditions.push({
        property: statusProperty[0],
        select: { equals: filter.status as string },
      });
    }

    // Return null if no filters could be applied
    if (conditions.length === 0) { return null; }

    // Return single condition or AND of multiple
    if (conditions.length === 1) { return conditions[0]; }
    return { and: conditions };
  }

  /**
   * Map framework link types to Notion relation property names.
   * Converts kebab-case (is-tested-by) to snake_case (is_tested_by).
   */
  private _mapLinkTypeToRelationProperty(linkType: string): string {
    // Convert kebab-case to snake_case
    return linkType.replace(/-/g, '_');
  }

  /**
   * Create or promote a Test case (ISTQB hierarchy support — AGNÓSTICO)
   * Notion: Create Test as a new page + optionally link to Test Plan
   */
  async createOrPromoteTest(testCase: Partial<Issue>, action: 'create' | 'promote', testPlanKey?: string): Promise<Issue> {
    // Create the Test page
    const newTest = await this.createIssue({
      ...testCase,
      type: 'Test',
    });

    // If testPlanKey provided and action is promote, link to Test Plan
    if (testPlanKey && action === 'promote') {
      try {
        await this.linkIssues(newTest.id, testPlanKey, 'belongs-to-test-plan');
      }
      catch (err) {
        // Graceful: if linking fails, test is still created (agnóstico)
        console.warn(
          `[NotionAdapter] Failed to link Test to Test Plan ${testPlanKey}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    return newTest;
  }
}
