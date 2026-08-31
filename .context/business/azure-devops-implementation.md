# Azure DevOps Implementation Guide

**For**: sprint-testing, test-documentation, test-automation when `tracker.provider: azure-devops`

**Reference**: TMS-CONCEPTS.md Azure DevOps row

---

## Setup

**Env vars**:
```bash
AZURE_DEVOPS_ORG=https://dev.azure.com/yourorg
AZURE_DEVOPS_PROJECT=YourProject
AZURE_DEVOPS_PAT=<Personal Access Token>
AZURE_DEVOPS_DEFAULT_TEST_PLAN_ID=123  # Default test plan (find in Azure DevOps UI)
```

**Create Test Plan** (if missing):
```
Azure DevOps → Test Plans → Create Test Plan
  Name: {{PROJECT_NAME}} Master Test Plan
  Copy link and extract ID
```

---

## Stage 1: ATP, ATS, ATR

### Create ATP (Test Plan)

```bash
[TRACKER_TOOL] Create Test Plan:
  project: {{AZURE_DEVOPS_PROJECT}}
  name: "ATP: {{STORY_ID}}: {{STORY_TITLE}}"
  area_path: {{PRODUCT_AREA}}
```

### Create ATS (Test Suite — nested under Test Plan)

```bash
[TRACKER_TOOL] Create Test Suite:
  test_plan: ATP_ID
  name: "ATS: {{STORY_ID}}: {{STORY_TITLE}}"
  type: "Static"  (non-dynamic)
```

### Create ATR (Test Run)

```bash
[TRACKER_TOOL] Create Test Run:
  test_plan: ATP_ID
  name: "ATR: {{STORY_ID}}: Story Testing"
  environment: {{ACTIVE_ENV}}
  tester: {{CURRENT_USER}}
```

### Link Story

```bash
# Comment on Story work item
[TRACKER_TOOL] Update Work Item:
  id: STORY_ID
  comment: |
    Test Plan: [ATP: {{ID}}]
    (manual link — no native "is tested by" equivalent)
```

---

## Stage 2: Execute Tests & Record Results

### Add Test Cases to Suite

```bash
[TRACKER_TOOL] Add Test Cases to Suite:
  test_suite: ATS_ID
  test_cases: [TC_KEY, TC_KEY, ...]
```

### Record Test Result

```bash
[TRACKER_TOOL] Update Test Result:
  test_run: ATR_ID
  test_case: TC_KEY
  outcome: passed | failed | blocked | not_applicable
  comment: |
    Evidence: [screenshot link]
    Defects: BUG-123
```

### File Defect

```bash
[TRACKER_TOOL] Create Work Item:
  type: Bug
  title: "{{TEST_SCENARIO}}: {{FAILURE}}"
  description: "Failed in TC: ...\n\nRoot cause: ..."
  area_path: {{PRODUCT_AREA}}
  iteration_path: {{CURRENT_SPRINT}}

[TRACKER_TOOL] Link Work Items:
  source: BUG_ID
  link_type: "Tests"
  target: TC_KEY
```

---

## Stage 3: Create Test Cases

### Create TC

```bash
[TRACKER_TOOL] Create Work Item:
  type: Test Case
  title: "{{STORY_KEY}}: TC#: should {{expected}}"
  description: |
    **Precondition**: {{precondition}}
    
    **Steps**:
    1. {{action1}} → {{expected1}}
    2. {{action2}} → {{expected2}}
  area_path: {{PRODUCT_AREA}}
```

### Add to Test Suite

```bash
[TRACKER_TOOL] Add Test Cases to Suite:
  test_suite: ATS_ID
  test_cases: [TC_KEY]
```

### Promote to Regression (label-based)

```bash
[TRACKER_TOOL] Update Work Item:
  id: TC_KEY
  tags: [add "regression-candidate"]
```

---

## Stage 3 Close

```bash
[TRACKER_TOOL] Complete Test Run:
  test_run: ATR_ID

[TRACKER_TOOL] Update Work Item:
  id: STORY_ID
  state: Done  # (or Blocked if defects)
  comment: "QA Passed — [ATR link]"
```

---

## Fictional HU

Skip all Azure DevOps operations. Write to `.context/business/fictional-*`.

---

## Reference

- **Azure DevOps REST API**: https://learn.microsoft.com/en-us/rest/api/azure/devops
- **Test Management**: https://learn.microsoft.com/en-us/azure/devops/test/
- **Work Items**: https://learn.microsoft.com/en-us/azure/devops/boards/work-items/
