# Jira Native Implementation Guide (No Xray)

**For**: sprint-testing, test-documentation, test-automation when `tracker.provider: jira-native`

**Reference**: TMS-CONCEPTS.md Jira (Native) row

---

## Key Differences from Xray

- **ATP**: Stored in Story custom field `acceptance_test_plan` (pre-sprint), updated as comments if needed
- **ATR**: Stored in Story custom field `acceptance_test_results`
- **ATS**: Optional — if Test Set work type exists, use it; otherwise direct TC→Story links
- **TC**: Custom `Test` issue type (create if doesn't exist)
- **No GraphQL**: Use Jira REST API only

---

## Setup (One-time)

**Env vars**:
```bash
JIRA_BASE_URL=https://company.atlassian.net
JIRA_EMAIL=user@company.com
JIRA_API_TOKEN=<PAT>
JIRA_PROJECT_KEY=PROJ
```

**Create custom issue type "Test"** (if missing):
```
Jira Settings → Issue Types → Create
  Type: Standard
  Name: Test
  Scheme: Apply to {{JIRA_PROJECT_KEY}}
```

---

## Stage 1: ATP & ATS

### ATP (Story field, not an issue)

```bash
# Read shift-left ATP from field
[TRACKER_TOOL] Read Field:
  issue: STORY_KEY
  field: acceptance_test_plan

# If empty, populate from Stage 1 planning
[TRACKER_TOOL] Update Issue:
  issue: STORY_KEY
  fields:
    acceptance_test_plan: |
      # Acceptance Test Plan
      
      ## Scenarios Derived
      - TC#1: should...
      - TC#2: should...
```

### ATS (Optional — if Test Set work type exists)

```bash
# Check if Test Set work type exists
[TRACKER_TOOL] Search Issues:
  query: 'type = "Test Set"'

# If yes, create:
[TRACKER_TOOL] Create Issue:
  type: Test Set
  summary: "ATS: {{STORY_ID}}: {{STORY_TITLE}}"
  parent: QA Test Artifacts epic

# If no, skip and use direct TC→Story links (see below)
```

---

## Stage 2: Record Results (Field-based)

```bash
[TRACKER_TOOL] Update Issue:
  issue: STORY_KEY
  fields:
    acceptance_test_results: |
      # Test Results
      
      Executed: {{DATE}}
      Tester: {{USER}}
      
      ## Test Status Summary
      - TC#1: PASSED
      - TC#2: FAILED (Screenshot: [...])
      
      ## Defects Filed
      - [BUG-123|...]: Login fails after...
```

---

## Stage 3: Create Test Cases

```bash
# Create Test issue
[TRACKER_TOOL] Create Issue:
  type: Test
  summary: "{{STORY_KEY}}: TC#: should {{expected}}"
  description: |
    # Test Case
    
    **Related Story**: [{{STORY_KEY}}|...]
    **Precondition**: {{precondition}}
    **Action**: {{action}}
    **Expected**: {{expected}}

# Link to Story (direct, or via ATS if it exists)
[TRACKER_TOOL] Link Issues:
  source: TC_KEY
  link_type: is tested by
  target: STORY_KEY

# If ATS exists, also link TC→ATS
[TRACKER_TOOL] Link Issues:
  source: TC_KEY
  link_type: is tested by
  target: ATS_KEY
```

---

## Defect Filing

```bash
[TRACKER_TOOL] Create Issue:
  type: Bug (or Defect)
  summary: "{{TC}}: {{FAILURE}}"
  description: "Failed in: [{{TC_KEY}}|...]\n\nRoot cause: ..."
  parent: QA Defect Management epic
  components: [product module]

[TRACKER_TOOL] Link Issues:
  source: BUG_KEY
  link_type: tests
  target: TC_KEY
```

---

## Regression Promotion

```bash
# Add label
[TRACKER_TOOL] Update Issue:
  issue: TC_KEY
  labels: [add "regression-candidate"]

# If feature-level TS exists, link
[TRACKER_TOOL] Link Issues:
  source: TC_KEY
  link_type: is part of
  target: TS_KEY
```

---

## Stage 3 Close

```bash
[TRACKER_TOOL] Update Issue:
  issue: STORY_KEY
  fields:
    acceptance_test_results: |
      (same as Stage 2, final verdict added)
      
      ## VERDICT: ✅ ALL PASSED

[TRACKER_TOOL] Transition:
  issue: STORY_KEY
  state: qa_passed  # (or blocked if formal_blocked_gate=true)
```

---

## Fictional HU

Skip all Jira operations. Write results to local `.context/business/fictional-*` files.

See `fictional-hu-integration-guide.md`.

---

## Reference

- **Jira REST API**: https://developer.atlassian.com/cloud/jira/rest/
- **Custom Fields**: Jira Settings → Custom Fields
- **Issue Types**: Jira Settings → Issue Types
