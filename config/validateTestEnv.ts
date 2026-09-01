/**
 * KATA Architecture - Test Environment Variables Validator
 *
 * Validates required runtime variables for the active test environment:
 * - Credentials: Only for current TEST_ENV (local or staging)
 * - TMS: Only if AUTO_SYNC=true (validates Xray or Jira based on TMS_PROVIDER)
 *
 * Usage:
 *   - Importable: call validateTestEnvironment(vars) with pre-extracted env vars
 *   - Standalone: bun run config/validateTestEnv.ts
 */

// The TMS host is resolved per provider, not read from the environment.
// For Jira: lives in `.agents/project.yaml` -> `tracker.base_url`
// For Notion/Azure: lives in .env or provider-specific config
// Imports are moved to provider-specific resolvers; no hardcoded Atlassian import.

/** Variables needed for validation (subset of all env vars) */
export interface EnvVarsToValidate {
  TEST_ENV: string
  AUTO_SYNC: string
  TMS_PROVIDER?: string
  LOCAL_USER_EMAIL?: string
  LOCAL_USER_PASSWORD?: string
  STAGING_USER_EMAIL?: string
  STAGING_USER_PASSWORD?: string
  XRAY_CLIENT_ID?: string
  XRAY_CLIENT_SECRET?: string
  /**
   * The Atlassian site HOST. Despite the name, callers must NOT source this
   * from `process.env` — it is resolved from `.agents/project.yaml`. The field
   * keeps the historical name so the shape stays stable for existing callers.
   */
  ATLASSIAN_URL?: string
  ATLASSIAN_EMAIL?: string
  ATLASSIAN_API_TOKEN?: string
  // Notion credentials
  NOTION_API_TOKEN?: string
  NOTION_DATABASE_ID?: string
  // Azure DevOps credentials
  AZURE_DEVOPS_ORG?: string
  AZURE_DEVOPS_PAT?: string
  AZURE_DEVOPS_PROJECT?: string
}

/**
 * Validates test environment variables.
 * Throws Error if validation fails (fail-fast).
 *
 * @param vars - Pre-extracted environment variables (avoids multiple process.env reads)
 */
export function validateTestEnvironment(vars: EnvVarsToValidate): void {
  const errors: string[] = [];

  // Validate credentials for CURRENT environment only
  if (vars.TEST_ENV === 'local') {
    if (!vars.LOCAL_USER_EMAIL) {
      errors.push('LOCAL_USER_EMAIL is required for TEST_ENV=local');
    }
    if (!vars.LOCAL_USER_PASSWORD) {
      errors.push('LOCAL_USER_PASSWORD is required for TEST_ENV=local');
    }
  }
  else if (vars.TEST_ENV === 'staging') {
    if (!vars.STAGING_USER_EMAIL) {
      errors.push('STAGING_USER_EMAIL is required for TEST_ENV=staging');
    }
    if (!vars.STAGING_USER_PASSWORD) {
      errors.push('STAGING_USER_PASSWORD is required for TEST_ENV=staging');
    }
  }
  else {
    errors.push(`Unknown TEST_ENV: ${vars.TEST_ENV}. Valid values: local, staging`);
  }

  // Validate TMS config only if AUTO_SYNC=true
  if (vars.AUTO_SYNC === 'true') {
    const provider = vars.TMS_PROVIDER || 'jira-native';

    if (provider === 'jira-xray') {
      if (!vars.XRAY_CLIENT_ID) {
        errors.push('XRAY_CLIENT_ID is required when AUTO_SYNC=true and TMS_PROVIDER=jira-xray');
      }
      if (!vars.XRAY_CLIENT_SECRET) {
        errors.push('XRAY_CLIENT_SECRET is required when AUTO_SYNC=true and TMS_PROVIDER=jira-xray');
      }
    }
    else if (provider === 'jira-native') {
      if (!vars.ATLASSIAN_URL) {
        errors.push(
          'The Atlassian host is required when AUTO_SYNC=true and TMS_PROVIDER=jira-native. '
          + 'It is NOT an env var: set `tracker.base_url` in .agents/project.yaml '
          + '(`bun run agents:setup`), then check it with `bun run --silent tms:url`.',
        );
      }
      if (!vars.ATLASSIAN_EMAIL) {
        errors.push('ATLASSIAN_EMAIL is required when AUTO_SYNC=true and TMS_PROVIDER=jira-native');
      }
      if (!vars.ATLASSIAN_API_TOKEN) {
        errors.push('ATLASSIAN_API_TOKEN is required when AUTO_SYNC=true and TMS_PROVIDER=jira-native');
      }
    }
    else if (provider === 'notion') {
      if (!vars.NOTION_API_TOKEN) {
        errors.push('NOTION_API_TOKEN is required when AUTO_SYNC=true and TMS_PROVIDER=notion');
      }
      if (!vars.NOTION_DATABASE_ID) {
        errors.push('NOTION_DATABASE_ID is required when AUTO_SYNC=true and TMS_PROVIDER=notion');
      }
    }
    else if (provider === 'azure-devops') {
      if (!vars.AZURE_DEVOPS_ORG) {
        errors.push('AZURE_DEVOPS_ORG is required when AUTO_SYNC=true and TMS_PROVIDER=azure-devops');
      }
      if (!vars.AZURE_DEVOPS_PAT) {
        errors.push('AZURE_DEVOPS_PAT is required when AUTO_SYNC=true and TMS_PROVIDER=azure-devops');
      }
      if (!vars.AZURE_DEVOPS_PROJECT) {
        errors.push('AZURE_DEVOPS_PROJECT is required when AUTO_SYNC=true and TMS_PROVIDER=azure-devops');
      }
    }
    else if (provider !== 'none') {
      errors.push(`Unknown TMS_PROVIDER: ${provider}. Valid values: jira-xray, jira-native, notion, azure-devops, none`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Test environment validation failed:\n${errors.map(e => `  - ${e}`).join('\n')}`);
  }
}

// Standalone execution: bun run config/validateTestEnv.ts
if (import.meta.main) {
  // Only standalone mode reads process.env directly
  const vars: EnvVarsToValidate = {
    TEST_ENV: process.env.TEST_ENV || 'local',
    AUTO_SYNC: process.env.AUTO_SYNC || 'false',
    TMS_PROVIDER: process.env.TMS_PROVIDER || 'jira-native',
    LOCAL_USER_EMAIL: process.env.LOCAL_USER_EMAIL,
    LOCAL_USER_PASSWORD: process.env.LOCAL_USER_PASSWORD,
    STAGING_USER_EMAIL: process.env.STAGING_USER_EMAIL,
    STAGING_USER_PASSWORD: process.env.STAGING_USER_PASSWORD,
    XRAY_CLIENT_ID: process.env.XRAY_CLIENT_ID,
    XRAY_CLIENT_SECRET: process.env.XRAY_CLIENT_SECRET,
    // Resolved per TMS provider; only Jira uses the ATLASSIAN_URL fallback
    ATLASSIAN_URL: process.env.ATLASSIAN_URL ?? undefined,
    ATLASSIAN_EMAIL: process.env.ATLASSIAN_EMAIL,
    ATLASSIAN_API_TOKEN: process.env.ATLASSIAN_API_TOKEN,
    NOTION_API_TOKEN: process.env.NOTION_API_TOKEN,
    NOTION_DATABASE_ID: process.env.NOTION_DATABASE_ID,
    AZURE_DEVOPS_ORG: process.env.AZURE_DEVOPS_ORG,
    AZURE_DEVOPS_PAT: process.env.AZURE_DEVOPS_PAT,
    AZURE_DEVOPS_PROJECT: process.env.AZURE_DEVOPS_PROJECT,
  };

  console.log('\nValidating test environment variables...');
  console.log(`  TEST_ENV: ${vars.TEST_ENV}`);
  console.log(`  AUTO_SYNC: ${vars.AUTO_SYNC}`);
  console.log(`  TMS_PROVIDER: ${vars.TMS_PROVIDER}`);

  try {
    validateTestEnvironment(vars);
    console.log('\n✅ Test environment validated successfully');
  }
  catch (error) {
    console.error('\n❌ Validation failed:');
    console.error((error as Error).message);
    process.exit(1);
  }
}
