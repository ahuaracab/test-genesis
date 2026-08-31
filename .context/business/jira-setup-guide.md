# Jira Setup Guide for Agentic QA

**Purpose**: Step-by-step walkthrough for configuring Jira to support agentic QA workflows (TMS modality detection, custom fields, epic structure).

**Audience**: Jira Admins, Project Managers, QA Leads

---

## Pre-Requisites

- Jira Cloud or Server instance with admin access
- Xray for Jira plugin (OPTIONAL — only if Modality: jira-xray is desired)
- CLI access: `bun run acli` (issue tracker CLI)

---

## Step 1: Create QA Epics (Foundation)

Agentic QA workflows depend on three organizational epics. Create these at the project root:

### 1.1 QA Master Test Plan Epic

**Name**: QA Master Test Plan  
**Key**: Suggest `{PROJECT}-MASTER-ATP`  
**Description**:
```
Aggregate container for all Acceptance Test Plans (ATP) across the project.
- Holds all Test Plan issues (Modality: jira-xray) or ATP fields (Modality: jira-native)
- Populated by test-documentation skill
- Parent: (none — top-level epic)
```

**Jira Configuration**:
1. Create issue type: Epic
2. Set issue key pattern: `{PROJECT}-MASTER-ATP`
3. Leave other defaults

### 1.2 QA Test Artifacts Epic

**Name**: QA Test Artifacts  
**Key**: Suggest `{PROJECT}-ARTIFACTS`  
**Description**:
```
Holds all test execution records, results, and defect artifacts.
- Test Execution issues (Modality: jira-xray) or ATR fields (Modality: jira-native)
- Defect/Bug tickets filed during testing
- Parent: (none — top-level epic)
```

### 1.3 QA Defect Management Epic

**Name**: QA Defect Management  
**Key**: Suggest `{PROJECT}-DEFECTS`  
**Description**:
```
Central registry for bugs/defects found by agentic QA.
- Populated by sprint-testing, regression-testing skills
- Links to root-cause investigation subtasks
- Parent: (none — top-level epic)
```

---

## Step 2: Configure Custom Fields

### 2.1 Story-Level Custom Fields

These fields are critical for agentic QA metSystemta:

#### `qa_assignee` (User Picker)
- **Name**: QA Assignee
- **Type**: User Picker (single)
- **Applies to**: Story (issue type)
- **Default**: Empty
- **Visibility**: Visible to all
- **Description**: First QA engineer to pick up this Story for pre-sprint refinement. Set by shift-left-testing skill.

#### `acceptance_test_plan` (Text)
- **Name**: Acceptance Test Plan (ATP)
- **Type**: Long Text Field
- **Applies to**: Story, Test Plan (if jira-xray)
- **Default**: Empty
- **Description**: Full ATP body (outline names, coverage estimate). Populated pre-sprint by shift-left-testing; Test Plan item created in-sprint by sprint-testing Stage 1 from this field.
- **Example**:
  ```
  ## ATP Outline Names
  - Positive: User can update profile with valid email
  - Negative: Update fails if email already in use
  - Boundary: Email field accepts 255 chars
  
  ## Coverage Estimate
  - Positive: 2
  - Negative: 3
  - Boundary: 2
  ```

#### `acceptance_test_results` (Text)
- **Name**: Acceptance Test Results (ATR)
- **Type**: Long Text Field
- **Applies to**: Story, Test Execution (if jira-xray)
- **Default**: Empty
- **Description**: Full ATR body (test pass/fail results, evidence, timing). Populated in-sprint by sprint-testing Stages 2-3.

### 2.2 Subtask-Level Custom Fields

#### `QA Type` (Single Select)
- **Name**: QA Type
- **Type**: Single Select
- **Applies to**: Sub-task (work type)
- **Values**: `Shift-Left Review`, `Sprint Testing`, `Regression Testing`, `Defect Retest`
- **Description**: Categorizes QA subtask work. Used by orchestration skills to route work correctly.

---

## Step 3: Configure Issue Types & Workflow

### 3.1 Ensure Required Issue Types Exist

| Issue Type | Purpose | Used By |
|-----------|---------|---------|
| **Story** | User story with acceptance criteria | shift-left-testing, sprint-testing |
| **Test Plan** | Executable test plan (Xray only) | test-documentation, sprint-testing (Stage 1) |
| **Test Execution** | Test run results (Xray only) | test-documentation, regression-testing |
| **Test** | Test case definition (Xray only) | test-automation |
| **Bug** | Defect ticket | sprint-testing (Stage 3), regression-testing |
| **Sub-task** | Story sub-issue | shift-left-testing, sprint-testing |

**For Modality: jira-native only** (no Xray):
- Test Plan, Test Execution, Test work types may not exist
- Falls back to custom fields: `acceptance_test_plan`, `acceptance_test_results` on Story issue type
- "Test" issue type may be replaced with `Task` with custom `test_type` field

### 3.2 Story Workflow States

Ensure your Story workflow includes these transitions:

```
Backlog → Shift-Left QA → Estimation → Ready For Dev → In Progress → QA Approved → Done
```

**Required state transitions** (as configured in `.agents/jira-workflows.json`):
- `backlog` → `shift_left_qa` (analyze) — used by shift-left-testing Phase 3
- `shift_left_qa` → `estimation` (estimate) — used by shift-left-testing Phase 3
- `ready_for_dev` → `ready_for_qa` (story ready) — used by sprint-testing
- `ready_for_qa` → `qa_approved` (QA sign-off) — used by sprint-testing Stage 3
- Optional: `done` (completion)

---

## Step 4: Determine TMS Modality

Decide whether your project uses **Xray on Jira** (modality: jira-xray) or **Jira-native** (modality: jira-native).

### Option A: Xray on Jira (Recommended)

**Setup**:
1. Purchase and install Xray for Jira plugin (Atlassian Marketplace)
2. Activate Xray within your project
3. Test Plan, Test, Test Execution issue types auto-created by plugin

**Agentic QA implications**:
- test-documentation creates formal Test Cases in Xray
- sprint-testing creates Test Execution issues to record results
- test-automation links to Test issues created in test-documentation

**Benefits**: Enterprise test management, coverage reports, traceability

### Option B: Jira-Native (No Xray)

**Setup**:
1. No plugin needed
2. Use standard Jira issue types (Story, Bug, Task)
3. Use custom fields (`acceptance_test_plan`, `acceptance_test_results`) on Story

**Agentic QA implications**:
- test-documentation skips formal Test issue creation; records TC in markdown only
- sprint-testing records results in Story custom field (ATR)
- test-automation still codes tests but doesn't create Jira artifacts

**Benefits**: Minimal Jira footprint, faster setup, lower cost

**Record your choice** in `.agents/project.yaml` or `.context/master-test-plan.md`:
```yaml
TMS: Xray on Jira  # OR: Jira native
```

---

## Step 5: Set Up `.agents/jira-required.yaml`

Create `.agents/jira-required.yaml` with your Jira field slugs and transitions:

```yaml
# Field slugs (exact field names in your Jira instance)
fields:
  acceptance_criteria: customfield_10001  # or "acceptance_criteria" if native name works
  acceptance_test_plan: customfield_10002
  acceptance_test_results: customfield_10003
  qa_assignee: customfield_10004
  # ... others

# Status slugs
statuses:
  story:
    backlog: "Backlog"
    shift_left_qa: "In Analysis"
    estimation: "In Estimation"
    ready_for_dev: "Ready for Dev"
    ready_for_qa: "Ready for QA"
    qa_approved: "QA Approved"

# Transition slugs
transitions:
  story:
    analyze: "Start Analysis"      # backlog -> shift_left_qa
    estimate: "Move to Estimation"  # shift_left_qa -> estimation
    ready: "Mark Ready"             # estimation -> ready_for_dev
    qa_start: "Start QA"            # ready_for_qa
    qa_approve: "QA Sign-Off"       # ready_for_qa -> qa_approved
```

**Validate**: Run `bun run jira:check` to verify field/transition availability.

---

## Step 6: Populate `.agents/project.yaml`

Ensure your project YAML includes:

```yaml
project_key: "PROJ"
project_name: "My Project"
tms_modality: "jira-xray"  # or "jira-native"
qa_epics:
  master_atp: "PROJ-MASTER-ATP"
  test_artifacts: "PROJ-ARTIFACTS"
  defect_management: "PROJ-DEFECTS"
```

---

## Step 7: Test Configuration

Run the agentic QA setup validation:

```bash
bun run setup-doctor
```

**Expected output**:
```
✅ Jira credentials valid
✅ Custom field qa_assignee found (customfield_10004)
✅ Custom field acceptance_test_plan found (customfield_10002)
✅ Story workflow includes shift_left_qa state
✅ QA Master Test Plan epic exists (PROJ-MASTER-ATP)
✅ Xray plugin detected → Modality: jira-xray
```

**If any checks fail**: Review the section above that corresponds to the failed check, update your Jira config, and re-run.

---

## Troubleshooting

| Problem | Cause | Fix |
|---------|-------|-----|
| "Custom field not found" | Field doesn't exist or wrong ID in jira-required.yaml | Create field via Jira admin; update jira-required.yaml with correct ID |
| "Status shift_left_qa not in workflow" | Story workflow lacks the shift-left states | Add intermediate states to Story workflow transitions |
| "Xray not detected" but modality is jira-xray | Xray plugin not activated for this project | Install Xray; activate it in project settings |
| "Test Plan issue type not found" | Xray installed but Test Plan type not auto-created | Restart Jira; re-activate Xray for the project |

---

## Next Steps

Once setup completes:

1. Run `/project-discovery` to analyze your codebase and map features
2. Run `/shift-left-testing` on your backlog to refine acceptance criteria
3. As Stories enter sprints, run `/sprint-testing` for manual QA
4. After shipping, run `/test-documentation` to formalize test cases
5. Code tests with `/test-automation`
6. Run regression suites with `/regression-testing`

---

## Reference

- Full TMS documentation: `.context/business/tms-operations-guide.md`
- Jira workflow validation: `.agents/jira-workflows.json`
- Field resolution: `.agents/jira-required.yaml`
- Modality detection: `.agents/skills/test-documentation/SKILL.md` §Phase 0
