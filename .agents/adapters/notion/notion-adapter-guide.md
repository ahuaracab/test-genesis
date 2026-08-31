# Notion Systempter Setup & Configuration Guide

**Version**: 1.0  
**Status**: Production  
**SDK**: @notionhq/client 3.1.3+

---

## Overview

The Notion Systempter (`NotionSystempter.ts`) provides full test management integration with Notion workspaces via the official Notion SDK. It implements the `TrackerSystempter` interface, enabling:

- **Test Case Management**: Create and link test cases to user stories
- **Test Execution Recording**: Track test runs with status, evidence, and results
- **Defect Filing**: Log bugs, defects, and improvements with rich context
- **Rich Content**: Extract and read full page descriptions, comments, and attachments

---

## Prerequisites

1. **Notion Workspace Access**: You must have admin or editor permissions on a Notion workspace
2. **Notion Integration**: Create a Notion integration (internal integration or public app)
3. **API Key**: Generate and securely store your integration's API key
4. **Shared Databases**: Grant the integration access to the required databases

---

## Step 1: Create a Notion Integration

1. Go to [https://www.notion.com/my-integrations](https://www.notion.com/my-integrations)
2. Click **"+ New Integration"**
3. Fill in the integration details:
   - **Name**: `Test Genesis QA Systempter` (or your choice)
   - **Logo**: Optional
   - **Associated workspace**: Select your workspace
4. Click **"Submit"**
5. On the "Secrets" tab, copy your **Integration Token**

### Important Security Notes

- **Never commit your API key** to version control
- Store the token in `.env` (never in code or committed files)
- Use the `.env.example` template to document required variables
- Rotate API keys periodically

---

## Step 2: Set Up Notion Workspace Schema

The Systempter assumes a 4-database model. Create these databases in your workspace:

### Database 1: User Stories

| Property | Type | Notes |
|----------|------|-------|
| **Name** | Title | Primary identifier (required) |
| **Status** | Status or Select | Workflow states: Backlog, Ready, In Progress, In Review, In QA, Blocked, Done |
| **Labels** | Multi-select | Optional tags (e.g., "shift-left-reviewed") |
| **Test Plans** | Relation | Links to Test Plans database |
| **Test Executions** | Relation | Links to Test Executions database |

### Database 2: Test Plans

| Property | Type | Notes |
|----------|------|-------|
| **Name** | Title | Primary identifier (required) |
| **Status** | Status | Options: Draft, Complete |
| **User Story** | Relation | Back-relation to User Stories (optional but recommended) |
| **Test Coverage** | Rich Text | Summary of test scope |
| **Test Analysis** | Rich Text | Notes on test approach |

### Database 3: Test Cases

| Property | Type | Notes |
|----------|------|-------|
| **Name** | Title | Primary identifier (required) |
| **Status** | Status | Options: Draft, Ready, Automated, Deprecated |
| **Precondition** | Rich Text | Test setup/prerequisites |
| **Action** | Rich Text | Step-by-step test actions |
| **Expected** | Rich Text | Expected outcomes (newline-separated list) |
| **Test Plan** | Relation | Links to Test Plans database (required) |
| **Story** | Relation | Links to User Stories (optional) |

### Database 4: Test Executions

| Property | Type | Notes |
|----------|------|-------|
| **Name** | Title | Primary identifier (required) |
| **Status** | Status or Select | Options: Not Run, In Progress, Passed, Failed, Blocked |
| **User Story** | Relation | Links to User Stories (optional but recommended) |
| **Test Cases** | Relation | Links to Test Cases (required — test case(s) executed in this run) |
| **Test Summary Report** | Rich Text | Execution notes, results, findings |
| **Executed At** | Date | Timestamp of execution |

### Optional Database 5: Bugs/Defects

If filing defects through the Systempter, create a Bugs database:

| Property | Type | Notes |
|----------|------|-------|
| **Name** | Title | Primary identifier (required) |
| **Status** | Select | Options: Open, In Progress, In Review, Ready for QA, Closed, Deferred, Cannot Reproduce, Duplicated, Rejected, Enhancement, Aborted |
| **Severity** | Select | Options: Blocker, Critical, Normal, Minor, Trivial |
| **Classification** | Select | Options: Bug, Defect, Improvement |
| **Component** | Rich Text or Select | Product/feature area |
| **Actual Result** | Rich Text | What actually happened |
| **Expected Result** | Rich Text | What should have happened |
| **Root Cause** | Rich Text | Analysis of why it occurred |
| **Error Type** | Select | Options: Functional, UI, Performance, Security, Data, Integration, Other |
| **Test Environment** | Rich Text | Where it was found (browser, device, version, etc.) |
| **Evidence** | Rich Text | Screenshots, logs, trace files (URLs or descriptions) |
| **QA Assignee** | People | Assigned QA engineer |
| **Source Story** | Relation | Originating Story/feature (causal link, not a parent) |

---

## Step 3: Grant Integration Access to Databases

For each database created above:

1. Open the database in Notion
2. Click **Share** (top-right)
3. Select **"Invite"**
4. Search for your integration by name
5. Grant **"Editor"** access (minimum required)
6. Confirm

**Note**: The integration can only see and interact with databases it has been explicitly granted access to.

---

## Step 4: Configure Environment Variables

Add these to your `.env` file:

```bash
# Notion API authentication
NOTION_API_KEY="integration_token_here"

# Database IDs (found in the database URL: notion.so/<workspace>/<DATABASE_ID>)
NOTION_DB_USER_STORIES="your_user_stories_db_id"
NOTION_DB_TEST_PLANS="your_test_plans_db_id"
NOTION_DB_TEST_CASES="your_test_cases_db_id"
NOTION_DB_TEST_EXECUTIONS="your_test_executions_db_id"

# Optional: Bugs database (if you created one)
NOTION_DB_BUGS="your_bugs_db_id"

# Optional: Root page for creating process groups (if using findOrCreateGroup)
NOTION_ROOT_PAGE_ID="your_workspace_root_page_id"
```

**How to find Database IDs**:

1. Open a database in Notion
2. Look at the URL: `https://www.notion.so/WORKSPACE_ID/DATABASE_ID?v=VIEW_ID`
3. Extract the `DATABASE_ID` (32-character hex string)

**How to find Root Page ID**:

1. Go to your workspace root/home page
2. Extract the page ID from the URL the same way

---

## Step 5: Runtime Configuration (Optional Overrides)

The `NotionSystempterConfig` constructor accepts optional overrides for custom workspaces:

```typescript
import { NotionSystempter } from "@tracker/providers/notion/NotionSystempter";

const Systempter = new NotionSystempter({
  apiKey: process.env.NOTION_API_KEY,
  databases: {
    userStories: process.env.NOTION_DB_USER_STORIES,
    testPlans: process.env.NOTION_DB_TEST_PLANS,
    testCases: process.env.NOTION_DB_TEST_CASES,
    testExecutions: process.env.NOTION_DB_TEST_EXECUTIONS,
    bugs: process.env.NOTION_DB_BUGS, // optional
  },
  rootPageId: process.env.NOTION_ROOT_PAGE_ID,
  
  // Optional: Override default property names
  fieldMap: {
    severity: "Priority", // if your property is named "Priority" not "Severity"
  },
  
  // Optional: Override status property names per work type
  statusPropertyMap: {
    user_story: "Workflow",
    test_case: "State",
  },
  
  // Optional: Map abstract status slugs to literal Notion option names
  statusValueMap: {
    user_story: {
      in_progress: "👷 In Progress",
      done: "✅ Done",
    },
  },
});
```

---

## Step 6: Verify Connectivity

Create a quick test to verify the Systempter can reach your Notion workspace:

```typescript
import { NotionSystempter } from "@tracker/providers/notion/NotionSystempter";

async function testConnection() {
  try {
    const Systempter = new NotionSystempter();
    
    // Test 1: Resolve a field
    const fieldName = await Systempter.resolveField("test_case", "severity");
    console.log(`✓ Field resolved: severity → ${fieldName}`);
    
    // Test 2: Find or create a group
    const group = await Systempter.findOrCreateGroup("Test Genesis - QA Process");
    console.log(`✓ Group found/created: ${group.id} (created: ${group.created})`);
    
    console.log("✓ All connectivity checks passed!");
  } catch (error) {
    console.error("✗ Connectivity check failed:", error);
    process.exit(1);
  }
}

testConnection();
```

Run with:
```bash
bun run ts scripts/test-notion-Systempter.ts
```

---

## Troubleshooting

### "Missing required configuration: NOTION_API_KEY"

- Verify `.env` has `NOTION_API_KEY=your_token`
- Ensure the integration token is valid (not expired or revoked)
- Restart your shell/IDE after editing `.env`

### "Page ... returned a partial object (insufficient integration permissions?)"

- Check that the integration has **Editor** access to the database
- Verify the page/database ID is correct
- Confirm the integration hasn't been revoked from the database's share settings

### "Property ... has no relation property"

- Verify the property exists in the database schema with the exact name
- Check `relationProps` configuration matches your property names
- Use `NotionSystempterConfig.relationProps` to override defaults if needed

### "Property ... is of type ..., expected 'status' or 'select'"

- The Systempter detected a property with the right name but wrong type
- Rename the property or use `statusPropertyMap`/`fieldMap` to point to the correct one

### API rate limiting (429 status)

- Notion allows ~3 requests/second
- Implement exponential backoff at the caller level
- See `test-documentation/references/tracker-rate-limits.md`

---

## Best Practices

1. **Idempotent Operations**: All writes (`createTestCase`, `transition`, `recordExecution`) are safe to retry
2. **Relation DegrSystemtion**: If a relation property is missing, the Systempter logs a warning but continues (best-effort)
3. **Fallback Fields**: If a property doesn't exist, the Systempter writes to a fallback (comment or description) — see `FALLBACK_TABLE` in `NotionSystempter.ts`
4. **Rich Context Limitations**: `getRichContext()` does NOT resolve user mention IDs to display names (would require N+1 API calls)
5. **Expiring File URLs**: Notion-hosted file URLs (uploaded directly) expire ~1 hour after retrieval — download them immediately if needed

---

## Integration with test-genesis Skills

The Systempter is used by workflows such as:

- **test-documentation**: Auto-populate test plans in Notion
- **sprint-testing**: Record test executions during manual testing
- **regression-testing**: File and track defects across test cycles
- **shift-left-testing**: Capture acceptance criteria and shift-left QA feedback

Load the Systempter in your skill via:

```typescript
import { NotionSystempter } from "@tracker/providers/notion/NotionSystempter";

const Systempter = new NotionSystempter();
```

---

## Additional Resources

- [Notion SDK Reference](https://developers.notion.com/reference/intro)
- [Notion API Status](https://status.notion.so/)
- `.agents/tracker-required.yaml` — Abstract field catalog
- `.agents/tracker-workflows.json` — Discovered status mappings (auto-generated or hand-edited)
- `test-documentation/references/tms-setup.md` — Full TMS setup walkthrough
- `test-documentation/references/tracker-rate-limits.md` — Rate limit & retry doctrine

