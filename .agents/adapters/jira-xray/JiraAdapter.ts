/**
 * Jira Xray Adapter — implements ITMSAdapter for Jira + Xray Test Management
 *
 * Extends Jira Native adapter with Xray-specific APIs for Test management.
 *
 * TODO: Phase 4.2 — Implement full Xray sync (Test issues, Test Executions, Test Sets)
 */

import { JiraAdapter as JiraNativeAdapter } from '../jira-native/JiraAdapter.js';

export class JiraAdapter extends JiraNativeAdapter {
  constructor() {
    super('xray');
  }

  // Xray-specific methods will be added in Phase 4.2
  // For now, inherits all Jira Native behavior
}
