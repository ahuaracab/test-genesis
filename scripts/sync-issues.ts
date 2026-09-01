#!/usr/bin/env bun
/**
 * Sync Issues — TMS-agnóstic issue synchronization
 *
 * Generic script that syncs issues from ANY TMS (Jira, Notion, Azure DevOps)
 * by loading the appropriate adapter based on project.yaml:tracker.provider.
 *
 * Replaces hardcoded sync-jira-issues.ts, sync-jira-fields.ts, etc.
 *
 * Usage:
 *   bun run context:hydrate              # calls this script internally
 *   bun scripts/sync-issues.ts           # direct invocation
 *   bun scripts/sync-issues.ts --filter jql="project = PROJ"
 *
 * Output: Writes .context/PBI/ markdown cache (same structure for all TMSs)
 */

import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { config } from '../config/variables.js';
import { loadAdapter } from '../config/adapter-loader.js';

const REPO_ROOT = resolve(import.meta.dir, '..');
const PBI_CACHE_DIR = join(REPO_ROOT, '.context', 'PBI');

/**
 * Parse CLI arguments to extract filter options
 */
function parseArgs(): Record<string, unknown> {
  const filter: Record<string, unknown> = {};

  for (const arg of process.argv.slice(2)) {
    const match = arg.match(/^--(\w+)=(.+)$/);
    if (match) {
      const [, key, value] = match;
      filter[key] = value;
    }
  }

  return filter;
}

/**
 * Main sync orchestration
 *
 * 1. Load adapter for configured TMS
 * 2. Sync issues from TMS
 * 3. Write to .context/PBI/ cache
 * 4. Report results
 */
async function main(): Promise<void> {
  const startTime = Date.now();

  try {
    console.log(`\n🔄 TMS Sync — Provider: ${config.tms.provider}`);
    console.log(`📂 Cache directory: ${PBI_CACHE_DIR}\n`);

    // Ensure cache directory exists
    await mkdir(PBI_CACHE_DIR, { recursive: true });

    // Load the appropriate adapter
    console.log(`⏳ Loading adapter for TMS: ${config.tms.provider}...`);
    const adapter = await loadAdapter(config.tms.provider);
    console.log(`✅ Adapter loaded: ${config.tms.provider}`);

    // Get metadata
    const metadata = await adapter.getMetadata();
    console.log(`📋 TMS Instance: ${metadata.instanceUrl}`);
    console.log(`🔧 Capabilities: ${metadata.capabilities.join(', ')}\n`);

    // Parse CLI filters
    const userFilter = parseArgs();
    console.log(`🔍 Sync filter: ${JSON.stringify(userFilter || {}) || '(default)'}\n`);

    // Sync all issues
    console.log(`⏳ Syncing issues from ${config.tms.provider}...`);
    const result = await adapter.syncIssues(userFilter ? { filter: userFilter } : undefined);

    // Report results
    console.log(`\n📊 Sync Results:`);
    console.log(`   ✅ Fetched: ${result.issuesFetched} issues`);
    console.log(`   ➕ Created: ${result.issuesCreated} cache files`);
    console.log(`   🔄 Updated: ${result.issuesUpdated} cache files`);

    if (result.errors.length > 0) {
      console.log(`\n⚠️  Errors (${result.errors.length}):`);
      for (const err of result.errors) {
        const prefix = err.issueKey ? `[${err.issueKey}]` : '[SYNC]';
        const icon = err.severity === 'error' ? '❌' : '⚠️ ';
        console.log(`   ${icon} ${prefix} ${err.message}`);
      }
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    const statusIcon = result.success ? '✅' : '⚠️ ';
    console.log(`\n${statusIcon} Sync complete in ${duration}s`);

    process.exit(result.success ? 0 : 1);
  }
  catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`\n❌ Sync failed: ${message}`);
    console.error(`\n💡 Tips:`);
    console.error(`   1. Check credentials in .env (ATLASSIAN_EMAIL, NOTION_API_TOKEN, etc.)`);
    console.error(`   2. Verify tracker.provider in .agents/project.yaml`);
    console.error(`   3. Run 'bun run tms:check' to validate TMS connection`);
    process.exit(1);
  }
}

void main();
