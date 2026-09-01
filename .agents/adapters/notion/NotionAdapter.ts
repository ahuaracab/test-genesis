/**
 * Notion Adapter — implements ITMSAdapter for Notion Databases
 *
 * Maps Notion database properties to framework Issue schema.
 *
 * TODO: Phase 4.1 — Implement Notion API sync
 * Requires: NOTION_API_TOKEN, NOTION_DATABASE_ID (from .env and project.yaml)
 */

import type { ITMSAdapter, Issue, IssueLink, SyncResult, FieldMapping } from '../../../config/adapter.interface.js';

export class NotionAdapter implements ITMSAdapter {
  private databaseId: string;
  private apiToken: string;
  private notionVersion = '2022-06-28';

  constructor() {
    this.apiToken = process.env.NOTION_API_TOKEN ?? '';
    this.databaseId = process.env.NOTION_DATABASE_ID ?? '';
  }

  async validateCredentials(): Promise<boolean> {
    if (!this.apiToken || !this.databaseId) {
      console.error('[NotionAdapter] Missing: NOTION_API_TOKEN or NOTION_DATABASE_ID');
      return false;
    }

    try {
      const response = await fetch(`https://api.notion.com/v1/databases/${this.databaseId}`, {
        method: 'GET',
        headers: this._buildHeaders(),
      });

      if (!response.ok) {
        console.error(`[NotionAdapter] Database validation failed: ${response.statusText}`);
        return false;
      }

      return true;
    }
    catch (err) {
      console.error('[NotionAdapter] Connection error:', err);
      return false;
    }
  }

  async fetchIssue(_key: string): Promise<Issue> {
    throw new Error('[NotionAdapter] fetchIssue not yet implemented (Phase 4.1)');
  }

  async fetchIssues(): Promise<Issue[]> {
    throw new Error('[NotionAdapter] fetchIssues not yet implemented (Phase 4.1)');
  }

  async createIssue(_input: Partial<Issue>): Promise<Issue> {
    throw new Error('[NotionAdapter] createIssue not yet implemented (Phase 4.1)');
  }

  async updateIssue(_key: string, _updates: Partial<Issue>): Promise<Issue> {
    throw new Error('[NotionAdapter] updateIssue not yet implemented (Phase 4.1)');
  }

  async linkIssues(_sourceKey: string, _targetKey: string, _linkType: string): Promise<IssueLink> {
    throw new Error('[NotionAdapter] linkIssues not yet implemented (Phase 4.1)');
  }

  async resolveFields(_internalFieldNames: string[]): Promise<FieldMapping[]> {
    throw new Error('[NotionAdapter] resolveFields not yet implemented (Phase 4.1)');
  }

  async getAllFields(): Promise<FieldMapping[]> {
    throw new Error('[NotionAdapter] getAllFields not yet implemented (Phase 4.1)');
  }

  async syncIssues(): Promise<SyncResult> {
    throw new Error('[NotionAdapter] syncIssues not yet implemented (Phase 4.1)');
  }

  async getMetadata() {
    return {
      provider: 'notion' as const,
      instanceUrl: 'https://notion.so',
      version: this.notionVersion,
      capabilities: [],
    };
  }

  private _buildHeaders(): Record<string, string> {
    return {
      'Authorization': `Bearer ${this.apiToken}`,
      'Notion-Version': this.notionVersion,
      'Content-Type': 'application/json',
    };
  }
}
