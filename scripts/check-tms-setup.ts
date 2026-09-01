#!/usr/bin/env bun
/**
 * Check TMS Setup — Validate configured TMS credentials and connectivity
 *
 * Agnóstic script that works for any TMS (Jira, Notion, Azure DevOps).
 * Loads the appropriate adapter based on project.yaml:tracker.provider
 * and validates credentials before they're used.
 *
 * Usage:
 *   bun run tms:check
 *   bun scripts/check-tms-setup.ts
 */

import { config } from '../config/variables.js';
import { loadAdapter } from '../config/adapter-loader.js';

/**
 * Validate TMS setup
 */
async function main(): Promise<void> {
  console.log('\n🔍 TMS Setup Verification\n');

  // Check if TMS is configured
  if (config.tms.provider === 'none') {
    console.error('❌ No TMS configured in .agents/project.yaml (tracker.provider: none)');
    console.error('   Set tracker.provider to one of: jira-native, jira-xray, notion, azure-devops\n');
    process.exit(1);
  }

  console.log(`📋 TMS Provider: ${config.tms.provider}`);

  try {
    // Load adapter
    console.log('⏳ Loading adapter...');
    const adapter = await loadAdapter(config.tms.provider);
    console.log('✅ Adapter loaded\n');

    // Get metadata
    const metadata = await adapter.getMetadata();
    console.log(`🔗 Instance URL: ${metadata.instanceUrl}`);
    console.log(`📦 Capabilities: ${metadata.capabilities.join(', ')}\n`);

    // Validate credentials
    console.log('⏳ Validating credentials...');
    const isValid = await adapter.validateCredentials();

    if (!isValid) {
      console.error('❌ TMS credential validation failed\n');
      console.error('💡 Tips:');
      console.error('   1. Check .env for credentials:');

      if (config.tms.provider.startsWith('jira')) {
        console.error('      - ATLASSIAN_EMAIL');
        console.error('      - ATLASSIAN_API_TOKEN');
      } else if (config.tms.provider === 'notion') {
        console.error('      - NOTION_API_TOKEN');
        console.error('      - NOTION_DATABASE_ID');
      } else if (config.tms.provider === 'azure-devops') {
        console.error('      - AZURE_DEVOPS_ORG');
        console.error('      - AZURE_DEVOPS_PAT');
        console.error('      - AZURE_DEVOPS_PROJECT');
      }

      console.error('   2. Verify .agents/project.yaml tracker config\n');
      process.exit(1);
    }

    console.log('✅ Credentials valid\n');
    console.log('✅ TMS setup verified successfully!\n');
    process.exit(0);
  }
  catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`\n❌ Setup validation failed: ${message}\n`);
    process.exit(1);
  }
}

void main();
