# Notion Implementation Guide

**For**: sprint-testing, test-documentation, test-automation when `tracker.provider: notion`

**Reference**: TMS-CONCEPTS.md Notion row

---

## Setup

**Env vars**:
```bash
NOTION_API_KEY=secret_xxx...  # Internal integration token
NOTION_DB_USER_STORIES=xxxxxxx  # Database ID (from URL)
NOTION_DB_TEST_PLANS=xxxxxxx
NOTION_DB_TEST_CASES=xxxxxxx
NOTION_DB_TEST_EXECUTIONS=xxxxxxx
```

**Create Notion Databases** (if missing):

1. **User Stories DB**:
   - Title (text)
   - Status (select: Open, Testing, Done)
   - Acceptance Criteria (rich text)
   - Test Plans (relation to Test Plans DB)

2. **Test Plans DB**:
   - Title (text)
   - Story (relation to User Stories DB)
   - Scenarios (rich text)
   - Status (select: Draft, Active, Closed)
   - Test Executions (relation)

3. **Test Cases DB**:
   - Title (text)
   - Precondition (rich text)
   - Action (rich text)
   - Expected (rich text)
   - Test Plan (relation)
   - Story (relation)
   - Status (select: Draft, Ready, Executed)

4. **Test Executions DB**:
   - Title (text)
   - Test Plan (relation)
   - Tester (people)
   - Executed On (date)
   - Results (rich text)
   - Status (select: Running, Completed)

**Share each DB with Notion integration** (Critical!):
```
Database → ⋯ → Connections → Connect to [integration name]
```

---

## Stage 1: ATP & ATS

### Create ATP (Test Plans DB entry)

```bash
[TRACKER_TOOL] Create Page:
  database: NOTION_DB_TEST_PLANS
  properties:
    Title: "ATP: {{STORY_ID}}: {{STORY_TITLE}}"
    Story: [link to Story page]
    Scenarios: |
      ## Scenarios Derived
      - TC#1: should...
      - TC#2: should...
    Status: "Active"
```

### Create ATS (Implicit via relation)

No separate container — ATS is the implicit grouping of all TCs related to a Story.

### Create ATR (Test Executions DB entry)

```bash
[TRACKER_TOOL] Create Page:
  database: NOTION_DB_TEST_EXECUTIONS
  properties:
    Title: "ATR: {{STORY_ID}}: Story Testing"
    Test Plan: [link to ATP]
    Tester: {{CURRENT_USER}}
    Executed On: {{TODAY}}
    Results: ""  # populated in Stage 2
    Status: "Running"
```

### Link Story to ATP

```bash
[TRACKER_TOOL] Update Page:
  page_id: STORY_ID
  properties:
    Test Plans: [add ATP page]
```

---

## Stage 2: Record Results

### Update ATR with Test Results

```bash
[TRACKER_TOOL] Update Page:
  page_id: ATR_ID
  properties:
    Results: |
      ## Test Status Summary
      - TC#1: PASSED
      - TC#2: FAILED (Evidence: [screenshot])
      
      ## Defects
      - [Defect page link]: Login fails after...
```

### File Defect (Defects DB)

```bash
[TRACKER_TOOL] Create Page:
  database: NOTION_DB_DEFECTS  # (create if missing)
  properties:
    Title: "{{TEST_CASE}}: {{FAILURE}}"
    Test Case: [link to failed TC]
    Story: [link to Story]
    Severity: "High"
    Status: "Open"
    Description: |
      Failed in: [TC link]
      Root cause: [logs/screenshot]
```

---

## Stage 3: Create Test Cases

### Create TC

```bash
[TRACKER_TOOL] Create Page:
  database: NOTION_DB_TEST_CASES
  properties:
    Title: "{{STORY_KEY}}: TC#: should {{expected}}"
    Precondition: "{{precondition}}"
    Action: "{{action}}"
    Expected: "{{expected}}"
    Test Plan: [link to ATP]
    Story: [link to Story]
    Status: "Ready"
```

### Promote to Regression

```bash
[TRACKER_TOOL] Update Page:
  page_id: TC_ID
  properties:
    Tags: [add "regression-candidate"]
```

---

## Stage 3 Close

### Update ATR Status

```bash
[TRACKER_TOOL] Update Page:
  page_id: ATR_ID
  properties:
    Status: "Completed"
    Results: |
      (final summary)
      
      VERDICT: ✅ ALL PASSED
```

### Update Story Status

```bash
[TRACKER_TOOL] Update Page:
  page_id: STORY_ID
  properties:
    Status: "Done"
```

---

## Common Operations

### Get Story's Test Plans

```bash
[TRACKER_TOOL] Query Database:
  database: NOTION_DB_TEST_PLANS
  filter: {
    "Story": {
      "relation": {
        "contains": STORY_ID
      }
    }
  }
```

### Get Test Cases for ATP

```bash
[TRACKER_TOOL] Query Database:
  database: NOTION_DB_TEST_CASES
  filter: {
    "Test Plan": {
      "relation": {
        "contains": ATP_ID
      }
    }
  }
```

### Get Rich Context (Notion strength)

Notion's `getRichContext()` Systempter returns:
- Full comment thread (from page comments)
- All attachments (with URLs)
- Rich-text content (full formatting preserved)
- Related pages (via relations)

Use this for comprehensive ATP/ATS review before Stage 2.

---

## Fictional HU

Skip all Notion operations. Write to `.context/business/fictional-*`.

---

## Reference

- **Notion API**: https://developers.notion.com/reference/intro
- **Database Relations**: https://www.notion.so/help/relations-rollups-and-templates
- **Internal Integrations**: https://www.notion.so/my-integrations
