# TMS Operations Guide — Agnóstic Reads & Writes

**Purpose**: Replaces `acli-integration.md` (Jira-only) with agnóstic guidance for reading and writing to ANY TMS (Jira, Azure DevOps, Notion, etc.).

**Reference**: Cited by sprint-testing, test-documentation, test-automation, shift-left-testing, regression-testing

---

## Principle: Reads vs. Writes (Agnóstic)

Every TMS operation falls into one of two categories with different tool choices:

### READS (Read-only access to tracker data)

**Use case**: Getting Story ACs, ATP/ATR content, comments, custom fields, issue status.

**Why separate from writes**: Read operations are **high-volume, low-risk**. We can use cheaper, faster tools and can tolerate delays (read-once-per-session is fine).

**Tool choice per TMS**:

| TMS | Tool | Method | Speed | Notes |
|-----|------|--------|-------|-------|
| **Jira** | `bun run jira:sync-issues` | REST API sync to `.context/PBI/` markdown cache | Fast (cached) | Read synced `.md` files, not Jira directly |
| **Azure DevOps** | `bun run azure:sync-workitems` | ADO REST API sync to `.context/PBI/` cache | Fast (cached) | Same pattern as Jira |
| **Notion** | `bun run notion:sync-pages` | Notion API sync to `.context/PBI/` cache | Medium | Same pattern, different source |

**CRITICAL**: Never read directly from the tracker in real-time.
- **DO**: `bun run jira:sync-issues get STORY-123 --include-comments` → read `.context/PBI/stories/STORY-123-slug/story.md`
- **DON'T**: `acli workitem view STORY-123` (Jira-only, slow, breaks with other TMS)

**Why**: Once synced to markdown, ALL TMS Systempters look identical downstream. Skills read the same `.md` format regardless of source.

---

### WRITES (Update tracker data)

**Use case**: Commenting on a Story, transitioning status, linking issues, updating custom fields, creating Test cases, filing bugs.

**Why separate from reads**: Write operations are **low-volume, high-risk**. We need precise error handling and full-fidelity to each TMS's native schema.

**Tool choice per TMS**:

| TMS | Tool | Method | Complexity | Notes |
|-----|------|--------|-----------|-------|
| **Jira** | `[TRACKER_TOOL]` MCP | GraphQL (Xray) or REST (native) | Medium | Rich-text publishing via ADF (see tms-richtext-publishing-guide.md) |
| **Azure DevOps** | `[TRACKER_TOOL]` MCP | ADO REST API | Medium | Work items, state machine, area paths |
| **Notion** | `[TRACKER_TOOL]` MCP | Notion API | Medium | Database updates, relations, properties |

**CRITICAL**: Use `[TRACKER_TOOL]` abstraction, NOT hardcoded Jira.
- **DO**: `[TRACKER_TOOL] Create Issue: type=Bug, summary=...` (works with any TMS)
- **DON'T**: `acli workitem create` (Jira-only, breaks with other TMS)

**How it works**:
1. `.agents/project.yaml` declares `tracker.provider: notion` (or jira-xray, azure-devops, etc.)
2. `[TRACKER_TOOL]` resolves to the correct Systempter at runtime
3. Each Systempter translates the abstract operation to its native API
4. No skill knows or cares which TMS is active

---

## Read Operation Examples

### Example 1: Get Story's Acceptance Criteria (Jira)

```bash
# Sync once per session
bun run jira:sync-issues get STORY-123 --include-comments

# Read from synced cache (not from Jira directly)
cat .context/PBI/stories/STORY-123-user-login/story.md

# Extract ACs from markdown
grep -A 20 "## Acceptance Criteria" story.md
```

### Example 2: Get Story's Acceptance Criteria (Notion)

```bash
# Sync once per session (same command as Jira, abstracted)
bun run notion:sync-workitems get STORY-ID --include-comments

# Read from synced cache (identical format)
cat .context/PBI/stories/STORY-ID-user-login/story.md

# Extract ACs (identical logic)
grep -A 20 "## Acceptance Criteria" story.md
```

**Key insight**: After sync, the skill reads the same markdown regardless of TMS source.

---

## Write Operation Examples

### Example 1: File a Defect (Jira)

```bash
[TRACKER_TOOL] Create Issue:
  type: Defect
  summary: "Login fails with empty password"
  description: "User clicks Sign In without entering password.\nExpected: Error message.\nActual: Page freezes."
  parent: QA Defect Management epic
  components: [authentication]
  severity: normal
```

### Example 2: File a Defect (Notion or Azure DevOps)

```bash
# IDENTICAL command — [TRACKER_TOOL] Systempter translates to Notion/ADO native API
[TRACKER_TOOL] Create Issue:
  type: Defect
  summary: "Login fails with empty password"
  description: "User clicks Sign In without entering password.\nExpected: Error message.\nActual: Page freezes."
  parent: QA Defect Management epic  
  components: [authentication]
  severity: normal
```

**Same command, different output per TMS**.

---

## Error Handling

### Write operations can fail. Common cases:

| Error | Cause | Fix |
|-------|-------|-----|
| "Project key not found" | Tracker not configured or {{PROJECT_KEY}} is wrong | Check `.agents/project.yaml` `tracker.provider` and `project_key` |
| "Custom field not found" | TMS doesn't have that field (e.g. Notion DB is missing "Severity" property) | Check TMS field exists; add to Systempter config if needed |
| "Rich-text format invalid" | ADF/Markdown/DB-property format mismatch | See tms-richtext-publishing-guide.md |
| "Insufficient permissions" | Auth token expired or lacks required scope | Re-authenticate: `bun run agents:setup` → re-enter TMS credentials |

### Read operations are forgiving:

- Sync fails silently if TMS unreachable; use cached `.md` from prior session
- Missing fields in cached `.md` are treated as absent (no error)
- Skills handle "field not found" by treating as empty (no crash)

---

## Per-Skill Guidelines

### sprint-testing

**Reads**: 
- Synced Story (ACs, custom fields) via `bun run jira:sync-issues get`
- Existing ATP/ATR if story was already tested

**Writes**:
- Create / update ATP (Test Plan)
- Create ATS (Test Set) if new
- Create ATR (Test Execution)
- Comment on Story with test status
- File defects (Bug/Defect/Improvement)

### test-documentation

**Reads**:
- Synced Story + ATP from prior sprint-testing run
- Existing Test Cases in TMS (if regression-worthy)

**Writes**:
- Create Test Cases (after ROI gate)
- Update Test Case status
- Link Test ↔ Story
- Comment with automation verdict

### test-automation

**Reads**:
- Synced Story (to get test plan, acceptance criteria)
- Test Case status (to know what to automate)

**Writes**:
- Update Test Case with automation status
- Comment on Story with automation readiness
- Link test results back to Test Execution (if integrated CI)

---

## Credential Management

Every `[TRACKER_TOOL]` operation needs authentication. Set credentials once:

```bash
bun run agents:setup
# Interactive prompt asks:
#   - Which TMS? (jira-xray | jira-native | azure-devops | notion)
#   - TMS credentials (API key, token, etc. per setup guide)
# Stores in .env (gitignored)
```

After setup, all operations use the same credentials until explicitly changed.

---

## Testing the Operations

To verify reads and writes work:

```bash
# Test READ
bun run jira:sync-issues get {{PROJECT_KEY}}-1 --include-comments
cat .context/PBI/stories/*/story.md | head -20

# Test WRITE (create a temporary test issue)
[TRACKER_TOOL] Create Issue:
  type: Improvement
  summary: "Test write from CLI"
  description: "Verify write operations work"
  parent: QA Defect Management epic

# Test comment
[TRACKER_TOOL] Comment:
  issue: {{LAST_CREATED_ID}}
  text: "This is a test comment"

# Clean up
[TRACKER_TOOL] Transition:
  issue: {{LAST_CREATED_ID}}
  state: Done  # or equivalent for this TMS
```

---

## Reference

- **TMS Concepts**: `.context/business/TMS-CONCEPTS.md` (what is ATP, ATS, etc.)
- **Implementation per TMS**: `.context/business/<tms>-implementation.md` (Jira, Notion, Azure, etc.)
- **Rich-text Publishing**: `.context/business/tms-richtext-publishing-guide.md` (ADF, Markdown, DB format)
