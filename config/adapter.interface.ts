/**
 * TMS Adapter Interface — abstract base for all test management systems
 *
 * All TMS implementations (Jira, Notion, Azure DevOps) implement this interface.
 * Skills and workflows call these methods without knowing which TMS is behind them.
 *
 * Adapter implementations live in `.agents/adapters/<tms-provider>/`.
 */

export type TMSProvider = 'jira-native' | 'jira-xray' | 'notion' | 'azure-devops' | 'none';

/** Issue as seen from the framework (normalized across all TMSs) */
export interface Issue {
  id: string // Unique ID (Jira: KEY-123, Notion: record_id, Azure: work_item_id)
  key: string // Human-readable key (PROJ-123, or synthesized for Notion/Azure)
  title: string
  description?: string
  status: string // Normalized status (e.g., "Open", "In Progress", "Done")
  type: 'Epic' | 'Story' | 'Bug' | 'Task' | 'Test' | 'other'
  fields: Record<string, unknown> // Custom fields, normalized per adapter
  links: IssueLink[]
  createdAt?: Date
  updatedAt?: Date
  metadata?: {
    tmsProvider: TMSProvider
    tmsInstanceUrl: string
    originalData?: Record<string, unknown> // Raw TMS response
  }
}

export interface IssueLink {
  id: string
  type: 'relates-to' | 'blocks' | 'is-blocked-by' | 'is-tested-by' | 'tests' | 'is-child-of' | 'is-parent-of' | 'duplicates' | 'is-duplicated-by' | string
  linkedIssueId: string
  linkedIssueKey?: string
  direction?: 'inbound' | 'outbound'
}

/** Sync result (what was fetched/created/updated) */
export interface SyncResult {
  success: boolean
  issuesFetched: number
  issuesCreated: number
  issuesUpdated: number
  errors: SyncError[]
  syncedAt: Date
}

export interface SyncError {
  issueKey?: string
  message: string
  code?: string
  severity: 'error' | 'warning'
}

/** Field resolver — maps TMS-specific field names to internal schema */
export interface FieldMapping {
  internalName: string // e.g., "storyPoints", "testStatus"
  tmsFieldName: string // e.g., "customfield_10001" (Jira), "properties.Story Points" (Notion)
  type: 'string' | 'number' | 'boolean' | 'date' | 'select' | 'multiselect' | 'link'
  isCustom: boolean
  description?: string
}

/**
 * Abstract TMS Adapter Interface
 *
 * Every TMS adapter (JiraAdapter, NotionAdapter, AzureAdapter) must implement all these methods.
 * The framework calls these, never TMS-specific APIs directly.
 */
export interface ITMSAdapter {
  // ========== Credential & Connection ==========

  /**
   * Validate that credentials are set and reachable
   * @returns true if valid, throws if invalid
   */
  validateCredentials: () => Promise<boolean>

  // ========== Issue Fetching ==========

  /**
   * Fetch a single issue by key
   * @param key Issue key (PROJ-123, or ID for Notion/Azure)
   * @returns Issue normalized to framework schema
   */
  fetchIssue: (key: string) => Promise<Issue>

  /**
   * Fetch multiple issues (e.g., all in a sprint, all in a Notion DB, etc.)
   * @param filter Query filter (JQL for Jira, filter for others)
   * @returns Array of Issues
   */
  fetchIssues: (filter?: Record<string, unknown>) => Promise<Issue[]>

  // ========== Issue Creation & Update ==========

  /**
   * Create a new issue
   * @param input Partial Issue (key will be assigned by TMS)
   * @returns Created Issue with assigned key
   */
  createIssue: (input: Partial<Issue>) => Promise<Issue>

  /**
   * Update an existing issue
   * @param key Issue key
   * @param updates Fields to update
   * @returns Updated Issue
   */
  updateIssue: (key: string, updates: Partial<Issue>) => Promise<Issue>

  /**
   * Link two issues
   * @param sourceKey Source issue key
   * @param targetKey Target issue key
   * @param linkType Link type (e.g., "tests", "blocks")
   * @returns IssueLink
   */
  linkIssues: (sourceKey: string, targetKey: string, linkType: string) => Promise<IssueLink>

  // ========== Field Mapping ==========

  /**
   * Resolve internal field names to TMS-specific field names
   * @param internalFieldNames e.g., ["storyPoints", "testStatus"]
   * @returns Field mapping for each
   */
  resolveFields: (internalFieldNames: string[]) => Promise<FieldMapping[]>

  /**
   * Get all available fields for this TMS instance
   * @returns All fields with metadata
   */
  getAllFields: () => Promise<FieldMapping[]>

  // ========== Sync & Bulk Operations ==========

  /**
   * Sync all issues from TMS into local cache
   * @param options Sync options (e.g., filter by sprint, epic, etc.)
   * @returns SyncResult with count of fetched/created/updated
   */
  syncIssues: (options?: {
    filter?: Record<string, unknown>
    includeDetails?: boolean
    maxResults?: number
  }) => Promise<SyncResult>

  // ========== Test Case Management (ISTQB Hierarchy) ==========

  /**
   * Create or promote a Test Case in ATP/ATS/ATR workflow.
   * - jira-native: CREATE a new Test issue
   * - jira-xray: PROMOTE existing Test from sprint into Test Plan
   * - notion/azure: CREATE Test record in respective hierarchy
   *
   * @param testCase Test case to create/promote
   * @param action 'create' (new Test) or 'promote' (existing Test into Plan)
   * @param testPlanKey Optional: key of ATP (Test Plan) to add TC to
   * @returns Created/promoted Test issue
   */
  createOrPromoteTest: (testCase: Partial<Issue>, action: 'create' | 'promote', testPlanKey?: string) => Promise<Issue>

  // ========== Metadata ==========

  /**
   * Get TMS metadata (version, instance URL, capabilities)
   */
  getMetadata: () => Promise<{
    provider: TMSProvider
    instanceUrl: string
    version?: string
    capabilities: string[]
  }>
}
