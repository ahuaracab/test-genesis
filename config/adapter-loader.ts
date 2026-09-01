/**
 * Adapter Loader — Factory pattern for loading TMS adapters
 *
 * Central place to load the correct adapter based on `tracker.provider` from project.yaml.
 * Skills and workflows call loadAdapter() without needing to know which TMS is configured.
 *
 * Usage:
 *   const adapter = await loadAdapter(config.tms.provider);
 *   const issue = await adapter.fetchIssue('PROJ-123');
 */

import { TMSProvider, type ITMSAdapter } from './adapter.interface.js';

let cachedAdapter: ITMSAdapter | null = null;
let cachedProvider: TMSProvider | null = null;

/**
 * Load TMS adapter based on provider
 * Caches the adapter after first load to avoid repeated instantiation
 *
 * @param provider TMS provider ('jira-native', 'jira-xray', 'notion', 'azure-devops')
 * @returns Initialized adapter instance
 * @throws Error if provider is unknown or 'none'
 */
export async function loadAdapter(provider: TMSProvider): Promise<ITMSAdapter> {
  // Return cached adapter if provider hasn't changed
  if (cachedAdapter && cachedProvider === provider) {
    return cachedAdapter;
  }

  let adapter: ITMSAdapter;

  switch (provider) {
    case 'jira-native': {
      const { JiraAdapter } = await import('../.agents/adapters/jira-native/JiraAdapter.js');
      adapter = new JiraAdapter('native');
      break;
    }

    case 'jira-xray': {
      const { JiraAdapter: XrayAdapter } = await import('../.agents/adapters/jira-xray/JiraAdapter.js');
      adapter = new XrayAdapter('xray');
      break;
    }

    case 'notion': {
      const { NotionAdapter } = await import('../.agents/adapters/notion/NotionAdapter.js');
      adapter = new NotionAdapter();
      break;
    }

    case 'azure-devops': {
      const { AzureAdapter } = await import('../.agents/adapters/azure-devops/AzureAdapter.js');
      adapter = new AzureAdapter();
      break;
    }

    case 'none':
      throw new Error('No TMS provider configured. Set tracker.provider in .agents/project.yaml');

    default: {
      const _exhaustiveCheck: never = provider;
      throw new Error(`Unknown TMS provider: ${String(_exhaustiveCheck)}`);
    }
  }

  // Validate credentials before returning
  const isValid = await adapter.validateCredentials();
  if (!isValid) {
    throw new Error(`TMS credentials invalid for provider: ${provider}`);
  }

  // Cache for future calls
  cachedAdapter = adapter;
  cachedProvider = provider;

  return adapter;
}

/**
 * Clear adapter cache (useful for testing or credential rotation)
 */
export function clearAdapterCache(): void {
  cachedAdapter = null;
  cachedProvider = null;
}

/**
 * Get currently loaded adapter without loading a new one
 * @returns Cached adapter or null if none loaded
 */
export function getCachedAdapter(): ITMSAdapter | null {
  return cachedAdapter;
}
