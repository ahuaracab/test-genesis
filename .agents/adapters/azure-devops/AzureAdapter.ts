/**
 * Azure DevOps Adapter — implements ITMSAdapter for Azure DevOps Work Items
 *
 * Maps Azure DevOps work items to framework Issue schema.
 *
 * TODO: Phase 4.2 — Implement Azure DevOps API sync
 * Requires: AZURE_DEVOPS_ORG, AZURE_DEVOPS_PAT, AZURE_DEVOPS_PROJECT (from .env and project.yaml)
 */

import type { ITMSAdapter, Issue, IssueLink, SyncResult, FieldMapping } from '../../../config/adapter.interface.js';

export class AzureAdapter implements ITMSAdapter {
  private org: string;
  private pat: string;
  private project: string;

  constructor() {
    this.org = process.env.AZURE_DEVOPS_ORG ?? '';
    this.pat = process.env.AZURE_DEVOPS_PAT ?? '';
    this.project = process.env.AZURE_DEVOPS_PROJECT ?? '';
  }

  async validateCredentials(): Promise<boolean> {
    if (!this.org || !this.pat || !this.project) {
      console.error('[AzureAdapter] Missing: AZURE_DEVOPS_ORG, AZURE_DEVOPS_PAT, or AZURE_DEVOPS_PROJECT');
      return false;
    }

    try {
      const auth = Buffer.from(`:${this.pat}`).toString('base64');
      const response = await fetch(
        `https://dev.azure.com/${this.org}/_apis/projects/${this.project}?api-version=7.0`,
        { headers: { 'Authorization': `Basic ${auth}` } },
      );

      if (!response.ok) {
        console.error(`[AzureAdapter] Credential validation failed: ${response.statusText}`);
        return false;
      }

      return true;
    }
    catch (err) {
      console.error('[AzureAdapter] Connection error:', err);
      return false;
    }
  }

  async fetchIssue(_key: string): Promise<Issue> {
    throw new Error('[AzureAdapter] fetchIssue not yet implemented (Phase 4.2)');
  }

  async fetchIssues(): Promise<Issue[]> {
    throw new Error('[AzureAdapter] fetchIssues not yet implemented (Phase 4.2)');
  }

  async createIssue(_input: Partial<Issue>): Promise<Issue> {
    throw new Error('[AzureAdapter] createIssue not yet implemented (Phase 4.2)');
  }

  async updateIssue(_key: string, _updates: Partial<Issue>): Promise<Issue> {
    throw new Error('[AzureAdapter] updateIssue not yet implemented (Phase 4.2)');
  }

  async linkIssues(_sourceKey: string, _targetKey: string, _linkType: string): Promise<IssueLink> {
    throw new Error('[AzureAdapter] linkIssues not yet implemented (Phase 4.2)');
  }

  async resolveFields(_internalFieldNames: string[]): Promise<FieldMapping[]> {
    throw new Error('[AzureAdapter] resolveFields not yet implemented (Phase 4.2)');
  }

  async getAllFields(): Promise<FieldMapping[]> {
    throw new Error('[AzureAdapter] getAllFields not yet implemented (Phase 4.2)');
  }

  async syncIssues(): Promise<SyncResult> {
    throw new Error('[AzureAdapter] syncIssues not yet implemented (Phase 4.2)');
  }

  async getMetadata() {
    return {
      provider: 'azure-devops' as const,
      instanceUrl: `https://dev.azure.com/${this.org}/${this.project}`,
      version: '7.0',
      capabilities: [],
    };
  }
}
