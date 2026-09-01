# Adapter Usage Guide — TMS-Agnóstic Operations

**For skills**: project-discovery, shift-left-testing, sprint-testing, test-automation, test-documentation, regression-testing

**Purpose**: Unified reference for using the TMS adapter pattern instead of hardcoded Jira APIs.

---

## When to Use Adapter vs. Other Approaches

| Operation | Use | Reason |
|-----------|-----|--------|
| Read single issue (key + fields) | `adapter.fetchIssue(key)` | Unified schema across all TMSs |
| Query multiple issues | `adapter.fetchIssues(filter)` | Agnóstic filtering (WIQL for Azure, JQL for Jira, etc.) |
| Create issue | `adapter.createIssue(input)` | Normalized Issue schema; adapter handles TMS-specific field mapping |
| Update issue | `adapter.updateIssue(key, updates)` | Field names normalized; no hardcoded customfield_* |
| Link issues | `adapter.linkIssues(sourceKey, targetKey, linkType)` | Link types normalized across TMSs |
| Resolve field names | `adapter.resolveFields(internalNames)` | Map internal names (e.g., "storyPoints") to TMS-specific paths |
| Sync full backlog | `bun run context:hydrate` (calls `adapter.syncIssues()`) | Writes .context/PBI/ cache in universal format |
| Validate TMS connection | `adapter.validateCredentials()` | Before using adapter in a session |

---

## Field Resolution Pattern

### Problem
Jira uses `customfield_10001`, Notion uses `properties.Story Points`, Azure uses `System.Title`. Skills shouldn't hardcode these.

### Solution
Use `adapter.resolveFields()` to get the TMS-specific path:

```typescript
// In a skill (pseudocode):
const fieldMappings = await adapter.resolveFields(['storyPoints', 'testStatus']);

// fieldMappings[0] = 
// {
//   internalName: 'storyPoints',
//   tmsFieldName: 'customfield_10001' (Jira) | 'properties.Story Points' (Notion) | 'System.Custom_StoryPoints' (Azure)
//   type: 'number',
//   isCustom: true
// }

// Now use tmsFieldName when reading/writing to the TMS:
issue.fields[fieldMappings[0].tmsFieldName]  // Works for all TMSs
```

---

## Issue Schema Normalization

All adapters return `Issue` objects with this unified schema:

```typescript
interface Issue {
  id: string;           // TMS-specific ID (Jira KEY, Notion page_id, Azure work_item_id)
  key: string;          // Human-readable key (PROJ-123, or synthesized)
  title: string;
  description?: string;
  status: string;       // Normalized: "Open", "In Progress", "Done" (maps from TMS states)
  type: 'Epic' | 'Story' | 'Bug' | 'Task' | 'Test' | 'other';
  fields: Record<string, unknown>;  // Raw TMS fields for reference
  links: IssueLink[];   // Relationships (normalized across TMSs)
  createdAt?: Date;
  updatedAt?: Date;
  metadata: {
    tmsProvider: 'jira-native' | 'jira-xray' | 'notion' | 'azure-devops';
    tmsInstanceUrl: string;
    originalData?: any;  // Raw TMS response
  };
}
```

### Key Points
- **status field**: Adapter normalizes TMS states to common values (Open, In Progress, Done, etc.)
- **type field**: Mapped from TMS-specific type names (Jira "Bug" = Issue.type "Bug", Azure "Bug" = Issue.type "Bug", Notion inferred from properties)
- **fields object**: Raw TMS fields preserved for reference; prefer normalized fields when possible
- **metadata**: Always includes provider + URL for error messages or TMS-specific logic

---

## Error Handling

Adapter errors are TMS-agnóstic. Catch and handle based on error message, not TMS-specific codes:

```typescript
try {
  const issue = await adapter.fetchIssue('PROJ-123');
} catch (err) {
  // Error message will be agnóstic:
  // "[JiraAdapter] Failed to fetch issue PROJ-123: 404 Not Found"
  // "[NotionAdapter] Failed to fetch page <id>: 401 Unauthorized"
  // "[AzureAdapter] Failed to fetch work item 123: 403 Forbidden"
  
  // React to common error patterns, not TMS-specific codes:
  if (err.message.includes('401') || err.message.includes('Unauthorized')) {
    // Credentials invalid
  }
  if (err.message.includes('404') || err.message.includes('Not Found')) {
    // Issue doesn't exist
  }
}
```

---

## Sync Workflow: Single Source of Truth

The pattern for all skills:

```
User runs skill (project-discovery, sprint-testing, etc.)
  ↓
Skill needs to read/write issues
  ↓
Skill loads adapter: await loadAdapter(config.tms.provider)
  ↓
Adapter validates credentials (throws if invalid)
  ↓
Skill calls adapter.fetchIssue() / updateIssue() / etc.
  ↓
Adapter calls appropriate TMS API (Jira REST, Notion SDK, Azure API)
  ↓
Adapter normalizes response to Issue schema
  ↓
Skill receives unified Issue object (same shape for all TMSs)
  ↓
Skill can reference .context/PBI/ cache (created by context:hydrate)
```

---

## TMS Capability Detection

Not all TMSs support all operations. Check adapter capabilities:

```typescript
const metadata = await adapter.getMetadata();
// metadata.capabilities: string[] (e.g., ["fetch-issues", "create-issues", "link-issues", "jql-search"])

if (!metadata.capabilities.includes('link-issues')) {
  // This TMS doesn't support linking; skip that step or prompt user
}
```

---

## Common Patterns by Skill

### project-discovery
- Read backlog: `adapter.fetchIssues(filter)` (filter is TMS-specific but agnóstic to caller)
- Resolve fields: `adapter.resolveFields(['acceptanceCriteria', ...])` for PBI structure

### shift-left-testing
- Read story details: `adapter.fetchIssue(storyKey)`
- Update story: `adapter.updateIssue(storyKey, { fields: { acceptanceTestPlan: "..." } })`
- Validate status: Check `issue.status` (normalized)

### sprint-testing
- Create Test Plan issue: `adapter.createIssue({ type: 'Test', title: "..." })`
- Link to story: `adapter.linkIssues(storyKey, testKey, 'tests')`
- Update Test Execution: `adapter.updateIssue(execKey, { status: 'Passed' })`

### test-automation
- Fetch test cases: `adapter.fetchIssues({ filter: { type: 'Test' } })`
- Link automation: `adapter.linkIssues(testKey, componentKey, 'is-tested-by')`

### test-documentation
- Score existing code: Read from adapter, score, no writes needed (or writes to story as comment)
- Resolve automation priority: `adapter.fetchIssues()` then score Automation Priority Score per existing code

### regression-testing
- Query coverage: `adapter.fetchIssues(filter)` for regression-test-scoped items
- Link defect: `adapter.linkIssues(storyKey, defectKey, 'causes')`

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| "TMS credentials invalid" | `.env` missing or wrong credentials | Check `.env` for TMS-specific vars (ATLASSIAN_*, NOTION_*, AZURE_DEVOPS_*) |
| "Unknown TMS provider" | `project.yaml` has invalid `tracker.provider` | Set to one of: jira-native, jira-xray, notion, azure-devops |
| "Feature not supported" | Adapter says capability missing | Use `adapter.getMetadata().capabilities` to check before calling |
| Skill references hardcoded field ID | Leftover Jira-ism | Replace with `adapter.resolveFields(['fieldName']).tmsFieldName` |
| "No TMS provider configured" | `tracker.provider` set to 'none' | Configure actual TMS in `.agents/project.yaml` |

---

## Migration Checklist

For each skill you refactor:

- [ ] Replace `/acli` tool references with adapter usage
- [ ] Replace `bun run jira:*` with agnóstic equivalents (`context:hydrate`, `tms:check`)
- [ ] Replace hardcoded field IDs with `adapter.resolveFields()`
- [ ] Replace `[ISSUE_TRACKER_TOOL]` tokens with adapter calls
- [ ] Test with Jira-native (backward compatibility)
- [ ] Test with Notion (new code path)
- [ ] Test with Azure DevOps (new code path)
- [ ] Verify error messages don't assume Jira

---

## Reference Links

- **Adapter Interface**: `config/adapter.interface.ts` (ITMSAdapter contract)
- **Adapter Loader**: `config/adapter-loader.ts` (loadAdapter() factory)
- **Jira Implementation**: `.agents/adapters/jira-native/JiraAdapter.ts`
- **Notion Implementation**: `.agents/adapters/notion/NotionAdapter.ts`
- **Azure Implementation**: `.agents/adapters/azure-devops/AzureAdapter.ts`
- **Generic Sync**: `scripts/sync-issues.ts` (calls adapter.syncIssues())
