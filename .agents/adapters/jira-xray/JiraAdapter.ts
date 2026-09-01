/**
 * Jira Xray Adapter — implements ITMSAdapter for Jira + Xray Test Management
 *
 * Extends Jira Native adapter with Xray-specific APIs for:
 * - Test issue creation and management
 * - Test Set creation and membership (via GraphQL)
 * - Test Plan (ATP) and Test Execution (ATR) operations
 * - Test result import and syncing
 *
 * Phase 4.2: Full Xray sync implementation
 */

import type { Issue } from '../../../config/adapter.interface.js';
import { config } from '../../../config/variables.js';
import { JiraAdapter as JiraNativeAdapter } from '../jira-native/JiraAdapter.js';

interface XrayTestCase {
  key?: string
  summary: string
  description?: string
  type: 'Test' // Xray issue type
  precondition?: string
  steps?: Array<{ action: string, expected: string }>
  labels?: string[]
  components?: string[]
}

interface XrayTestSet {
  key?: string
  name: string
  description?: string
  testIds: string[] // Test keys to add as members
}

interface XrayTestPlan {
  key?: string
  name: string
  description?: string
  scope?: string
  objectives?: string
  testIds: string[]
}

interface XrayTestExecution {
  key?: string
  name: string
  description?: string
  planId?: string // Parent Test Plan
  testIds: string[]
  status?: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED'
}

interface XrayTestResult {
  testId: string
  status: 'PASS' | 'FAIL' | 'SKIPPED'
  evidence?: string
  duration?: number
  defects?: string[] // Jira issue keys
}

type JiraMode = 'native' | 'xray';

export class JiraAdapter extends JiraNativeAdapter {
  private xrayGraphQLEndpoint: string;
  private xrayProjectKey: string;

  constructor() {
    super('xray');
    this.xrayGraphQLEndpoint = `${config.tms.jira.url}/graphql`;
    this.xrayProjectKey = process.env.XRAY_PROJECT_KEY || process.env.JIRA_PROJECT_KEY || '';
  }

  /**
   * Create a Test issue in Xray
   */
  async createTest(testCase: XrayTestCase): Promise<Issue> {
    const payload = {
      fields: {
        project: { key: this.xrayProjectKey },
        summary: testCase.summary,
        description: testCase.description || '',
        issuetype: { name: 'Test' }, // Xray Test type
        ...(testCase.precondition && { customfield_precondition: testCase.precondition }),
        ...(testCase.labels && { labels: testCase.labels }),
        ...(testCase.components && { components: testCase.components.map(c => ({ name: c })) }),
      },
    };

    // Add test steps as custom field (Xray uses a JSON structure)
    if (testCase.steps && testCase.steps.length > 0) {
      const stepsJson = JSON.stringify(testCase.steps);
      (payload.fields as Record<string, unknown>).customfield_teststeps = stepsJson;
    }

    const response = await fetch(`${config.tms.jira.url}/rest/api/3/issue`, {
      method: 'POST',
      headers: this._getHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`[XrayAdapter] Failed to create Test: ${response.statusText}`);
    }

    const data = await response.json() as { key?: string };
    if (!data.key) {
      throw new Error('[XrayAdapter] Test created but no key returned');
    }

    return this.fetchIssue(data.key);
  }

  /**
   * Create a Test Set in Xray (collection of tests)
   */
  async createTestSet(testSet: XrayTestSet): Promise<Issue> {
    const payload = {
      fields: {
        project: { key: this.xrayProjectKey },
        summary: testSet.name,
        description: testSet.description || '',
        issuetype: { name: 'Test Set' }, // Xray Test Set type
      },
    };

    const response = await fetch(`${config.tms.jira.url}/rest/api/3/issue`, {
      method: 'POST',
      headers: this._getHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`[XrayAdapter] Failed to create Test Set: ${response.statusText}`);
    }

    const data = await response.json() as { key?: string };
    if (!data.key) {
      throw new Error('[XrayAdapter] Test Set created but no key returned');
    }

    const testSetIssue = await this.fetchIssue(data.key);

    // Add tests to the Test Set via GraphQL mutation
    if (testSet.testIds && testSet.testIds.length > 0) {
      await this._addTestsToTestSetGraphQL(data.key, testSet.testIds);
    }

    return testSetIssue;
  }

  /**
   * Create a Test Plan (ATP) in Xray
   */
  async createTestPlan(testPlan: XrayTestPlan): Promise<Issue> {
    const payload = {
      fields: {
        project: { key: this.xrayProjectKey },
        summary: testPlan.name,
        description: testPlan.description || '',
        issuetype: { name: 'Test Plan' }, // Xray Test Plan type
        ...(testPlan.scope && { customfield_testplan_scope: testPlan.scope }),
        ...(testPlan.objectives && { customfield_testplan_objectives: testPlan.objectives }),
      },
    };

    const response = await fetch(`${config.tms.jira.url}/rest/api/3/issue`, {
      method: 'POST',
      headers: this._getHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`[XrayAdapter] Failed to create Test Plan: ${response.statusText}`);
    }

    const data = await response.json() as { key?: string };
    if (!data.key) {
      throw new Error('[XrayAdapter] Test Plan created but no key returned');
    }

    const testPlanIssue = await this.fetchIssue(data.key);

    // Link Test Plan to Test issues
    if (testPlan.testIds && testPlan.testIds.length > 0) {
      for (const testId of testPlan.testIds) {
        await this.linkIssues(data.key, testId, 'tests');
      }
    }

    return testPlanIssue;
  }

  /**
   * Create a Test Execution (ATR) in Xray
   */
  async createTestExecution(testExecution: XrayTestExecution): Promise<Issue> {
    const payload = {
      fields: {
        project: { key: this.xrayProjectKey },
        summary: testExecution.name,
        description: testExecution.description || '',
        issuetype: { name: 'Test Execution' }, // Xray Test Execution type
        ...(testExecution.status && { customfield_testexecution_status: testExecution.status }),
        ...(testExecution.planId && { customfield_parent_test_plan: testExecution.planId }),
      },
    };

    const response = await fetch(`${config.tms.jira.url}/rest/api/3/issue`, {
      method: 'POST',
      headers: this._getHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`[XrayAdapter] Failed to create Test Execution: ${response.statusText}`);
    }

    const data = await response.json() as { key?: string };
    if (!data.key) {
      throw new Error('[XrayAdapter] Test Execution created but no key returned');
    }

    const testExecutionIssue = await this.fetchIssue(data.key);

    // Link Test Execution to Test issues
    if (testExecution.testIds && testExecution.testIds.length > 0) {
      for (const testId of testExecution.testIds) {
        await this.linkIssues(data.key, testId, 'executes');
      }
    }

    return testExecutionIssue;
  }

  /**
   * Import test results into a Test Execution
   */
  async importTestResults(executionId: string, results: XrayTestResult[]): Promise<void> {
    const payload = {
      testExecutionKey: executionId,
      results: results.map(r => ({
        testKey: r.testId,
        status: r.status,
        evidence: r.evidence,
        duration: r.duration,
        defects: r.defects || [],
      })),
    };

    const response = await fetch(`${config.tms.jira.url}/rest/raven/2.0/import/execution`, {
      method: 'POST',
      headers: this._buildHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`[XrayAdapter] Failed to import test results: ${response.statusText}`);
    }
  }

  /**
   * Get Authorization headers (reuses parent's logic)
   */
  private _getHeaders(): Record<string, string> {
    const auth = Buffer.from(`${config.tms.jira.user}:${config.tms.jira.apiToken}`).toString('base64');
    return {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
  }

  /**
   * Add tests to a Test Set via GraphQL mutation
   * (Xray Test Sets use GraphQL for membership)
   */
  private async _addTestsToTestSetGraphQL(testSetKey: string, testIds: string[]): Promise<void> {
    const mutation = `
      mutation AddTestsToTestSet($testSetKey: String!, $testKeys: [String!]!) {
        addTestsToTestSet(input: {
          testSetKey: $testSetKey
          testKeys: $testKeys
        }) {
          success
          message
        }
      }
    `;

    const payload = {
      query: mutation,
      variables: {
        testSetKey,
        testKeys: testIds,
      },
    };

    try {
      const response = await fetch(this.xrayGraphQLEndpoint, {
        method: 'POST',
        headers: {
          ...this._getHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        console.warn(`[XrayAdapter] GraphQL mutation failed: ${response.statusText}`);
        return;
      }

      const data = await response.json() as { errors?: unknown[], data?: unknown };

      if (data.errors) {
        console.warn('[XrayAdapter] GraphQL errors when adding tests to Test Set:', data.errors);
      }
    }
    catch (err) {
      console.warn('[XrayAdapter] GraphQL request failed:', err);
    }
  }

}
