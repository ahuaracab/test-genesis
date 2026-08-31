# Jira Xray Implementation Guide

**For**: sprint-testing, test-documentation, test-automation when `tracker.provider: jira-xray`

**Reference**: TMS-CONCEPTS.md Jira (Xray) row

---

## Setup (One-time)

**Prerequisites**:
- Jira Cloud instance with Xray app installed
- Xray Client ID + Client Secret (for GraphQL API)
- Test Plan, Test Execution, Test Set work types enabled

**Env vars** (in `.env`):
```bash
JIRA_BASE_URL=https://company.atlassian.net
JIRA_EMAIL=user@company.com
JIRA_API_TOKEN=<PAT from account.atlassian.net/manage>
JIRA_PROJECT_KEY=PROJ
XRAY_CLIENT_ID=<from Xray → Settings → API Clients>
XRAY_CLIENT_SECRET=<same>
```

**Verify connection**:
```bash
bun run project-discovery    # Phase 0 probes tracker
```

---

## Stage 1: Create ATP, ATS, ATR

### 1. Create ATP (Acceptance Test Plan issue)

```bash
[TRACKER_TOOL] Create Issue:
  project: {{JIRA_PROJECT_KEY}}
  type: Test Plan
  summary: "ATP: {{STORY_KEY}}: {{STORY_TITLE}}"
  parent: QA Master Test Plan epic
  description: |
    # Acceptance Test Plan
    
    Story: [{{STORY_KEY}}|{{STORY_URL}}]
    
    ## Scenarios
    (populate from planning output)
```

**Link to Story**:
```bash
[TRACKER_TOOL] Link Issues:
  source: ATP_KEY
  link_type: tests
  target: STORY_KEY
```

### 2. Create ATS (Acceptance Test Set) — MANDATORY per Story

```bash
[TRACKER_TOOL] Create Issue:
  project: {{JIRA_PROJECT_KEY}}
  type: Test Set
  summary: "ATS: {{STORY_ID}}: {{STORY_TITLE}}"
  parent: QA Test Artifacts epic
  components: [inherited from Story — MANDATORY]
```

**Link to Story** (this fills Xray coverage panel):
```bash
[TRACKER_TOOL] Link Issues:
  source: ATS_KEY
  link_type: is tested by
  target: STORY_KEY
```

### 3. Create ATR (Test Execution)

```bash
[TRACKER_TOOL] Create Issue:
  project: {{JIRA_PROJECT_KEY}}
  type: Test Execution
  summary: "ATR: {{STORY_KEY}}: Story Testing"
  parent: QA Test Artifacts epic
  environment: {{ACTIVE_ENV}}  # MANDATORY per stage-gate
```

**Link ATP → ATR** (bidirectional):
```bash
[TRACKER_TOOL] Link Issues:
  source: ATP_KEY
  link_type: is executed by
  target: ATR_KEY
```

---

## Stage 2: Update ATR with Test Results

### Recording Test Status (via Xray GraphQL)

During execution, for each TC in the ATR:

```bash
[TMS_TOOL] Record Test Result:
  test_execution: ATR_KEY
  test_case: TC_KEY
  status: passed | failed | blocked | skipped
  evidence:
    screenshots: [paths]
    logs: [content]
    defect_linked: BUG_KEY (if failed)
```

**Filing a Defect when test fails**:

```bash
[TRACKER_TOOL] Create Issue:
  project: {{JIRA_PROJECT_KEY}}
  type: Defect (or Bug if end-user visible)
  summary: "{{TEST_SCENARIO}}: {{FAILURE_REASON}}"
  description: |
    Failed test: [{{TC_KEY}}|{{TC_URL}}]
    
    Root cause: (from logs/screenshot)
    
    Steps to reproduce: (from TC)
  parent: QA Defect Management epic
  components: [product module]
  priority: {{severity}}  # derived from severity field

[TRACKER_TOOL] Link Issues:
  source: DEFECT_KEY
  link_type: tests
  target: TC_KEY (and/or STORY_KEY)
```

---

## Stage 3: Create Test Cases (after ROI gate)

### Creating Xray Test Cases (Xray Cloud two-step for Manual)

For **Manual** tests (auto-wait issues with inline steps):

```bash
# Step 1: Create Test without steps
[TMS_TOOL] Create Test:
  type: Manual
  summary: "{{STORY_KEY}}: TC#: should {{expected}} [given {{precondition}}]"
  description: (full TC template)
```

```bash
# Step 2: Add steps one-by-one
[TMS_TOOL] Add Test Step:
  test: TC_KEY
  step: "{{action}}"
  expected: "{{expected_result}}"
  data: "{{test_data}}"
```

**Verify steps landed**:
```bash
[TMS_TOOL] Get Test:
  test: TC_KEY
  # Confirm steps array has N entries
```

For **Gherkin/Cucumber** tests (automation-candidate):

```bash
[TMS_TOOL] Create Test:
  type: Cucumber
  summary: "{{STORY_KEY}}: TC#: should {{expected}}"
  gherkin: |
    Feature: {{FEATURE}}
    
    Scenario: {{SCENARIO}}
      Given {{precondition}}
      When {{action}}
      Then {{expected}}
```

### Link TC to ATS (Xray GraphQL — Membership)

```bash
[TMS_TOOL] Add Test to Set:
  test: TC_KEY
  test_set: ATS_KEY
  # (Xray-internal, not an issue link)
```

### Link TC to ATP + ATR (Traceability)

```bash
[TRACKER_TOOL] Link Issues:
  source: TC_KEY
  link_type: is designed by
  target: ATP_KEY

[TRACKER_TOOL] Link Issues:
  source: TC_KEY
  link_type: is executed by
  target: ATR_KEY
```

### Promote to Regression (if Candidate)

```bash
[TMS_TOOL] Add Test to Set:
  test: TC_KEY
  test_set: TS_KEY  # feature-level Test Set (optional)

[TMS_TOOL] Add to Regression Plan:
  test: TC_KEY
  regression_plan: {{REGRESSION_TEST_PLAN_KEY}}

[TRACKER_TOOL] Update Issue:
  issue: TC_KEY
  labels: [add "regression-candidate"]
```

---

## Stage 3 (Reporting): Close ATR

```bash
[TRACKER_TOOL] Update Issue:
  issue: ATR_KEY
  status: Done

# Transition Story based on results:
if all_passed:
  [TRACKER_TOOL] Transition:
    issue: STORY_KEY
    state: qa_passed

else if some_failed AND formal_blocked_gate=true:
  [TRACKER_TOOL] Transition:
    issue: STORY_KEY
    state: blocked  # (blocked state available)
  [TRACKER_TOOL] Link Issues:
    source: STORY_KEY
    link_type: is blocked by
    target: DEFECT_KEY

else:
  # formal_blocked_gate=false, leave in in_qa with defect linked
  [TRACKER_TOOL] Link Issues:
    source: STORY_KEY
    link_type: relates to
    target: DEFECT_KEY
```

---

## Common Operations

### Get Story's ATS

```bash
[TRACKER_TOOL] Search Issues:
  query: 'type = "Test Set" AND summary ~ "ATS: {{STORY_KEY}}"'
```

### Get ATP from Story Field

```bash
[TRACKER_TOOL] Read Field:
  issue: STORY_KEY
  field: acceptance_test_plan  # shift-left content
```

### List All TCs in ATS (Xray GraphQL)

```bash
[TMS_TOOL] Get Tests in Set:
  test_set: ATS_KEY
  # Returns: [TC_KEY, TC_KEY, ...]
```

### Update ATP Description

```bash
[TRACKER_TOOL] Update Issue:
  issue: ATP_KEY
  description: (updated test scenarios)
```

---

## Fictional HU (When Real TMS Unavailable)

If `fictional_hu_mode: true` in discovery-manifest:

**Skip all operations above.** Instead:

- Read ATP from `.context/business/fictional-hu-log.md`
- Record results to `.context/business/fictional-test-results.md`
- File defects to `.context/business/fictional-defects.md`
- Do NOT create any Jira issues

See `fictional-hu-integration-guide.md` for full lifecycle.

---

## Troubleshooting

| Error | Cause | Fix |
|-------|-------|-----|
| "Test Plan work type not found" | Xray not installed | Install Xray from Atlassian Marketplace |
| "Xray API 401 Unauthorized" | Bad Client ID/Secret | Verify XRAY_CLIENT_ID/SECRET in `.env` |
| "Test Set work type absent" | Old Jira version | Upgrade Jira or create Test Set manually |
| "Xray silently drops inline steps" | Manual Test + inline steps | Use two-step creation (Create + Add Step) |
| "Coverage panel empty" | ATP/ATR linked instead of ATS | Link ATS→Story with "is tested by" |

---

## Reference

- **Xray GraphQL API**: https://docs.getxray.app/display/XRAY/GraphQL+API
- **Xray REST API**: https://docs.getxray.app/display/XRAY/REST+API
- **Jira Work Types**: https://support.atlassian.com/jira-cloud-administration/docs/manage-issue-types/
