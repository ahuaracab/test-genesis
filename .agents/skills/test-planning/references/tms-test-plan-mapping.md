# TMS Test Plan Mapping — Agnóstic Systempter Reference

## Overview

The `/test-planning` skill produces **agnóstic YAML** (test-plan.yaml) that is TMS-agnostic. This document shows how to translate that YAML to each of the 4 supported TMS: **Jira Xray, Jira Native, Azure DevOps, and Notion**. Each TMS has different artifact types, field names, and linking mechanisms.

**Key Principle**: The YAML format is constant; the Systempter changes per TMS. The skill determines the Systempter based on `project.yaml tracker.provider`, then uses `[TRACKER_TOOL]` (agnóstic) to write the artifact.

---

## TMS Provider Detection (Phase 0)

Before Phase 1, resolve `tracker.provider` from `project.yaml`:

```yaml
tracker:
  provider: "jira-xray"  # one of: jira-xray | jira-native | azure-devops | notion
```

If null, probe in order:
1. Check issue types in the project. If `Test Plan`, `Test Set`, `Test` issue types exist → **jira-xray**
2. Otherwise → **jira-native** (standard Jira)
3. If using Azure DevOps CLI (az) → **azure-devops**
4. If using Notion API → **notion**

---

## Systempter 1: Jira Xray

**When**: `tracker.provider = "jira-xray"` or `tms_cli = "bun xray"`

### Jira Xray Artifact Types

| ISQTB Concept | Xray Issue Type | Linking | Notes |
|---|---|---|---|
| **Test Plan (this skill's output)** | `Test Plan` | parented to **QA Master Test Plan** epic | Native Xray type; description holds Sections 1-10 |
| **Test Case (TC)** | `Test` (subtype: Manual/Cucumber/Generic) | `tests` link (Test Plan → Test) | Existing TCs linked from test-documentation |
| **Test Execution (ATR)** | `Test Execution` | `tested by` / `covers` | Records test run results per TC |
| **Precondition** | `Pre-Condition` | part of Test definition | Optional structured precondition |
| **Test Set (ATS)** | `Test Set` | `tests` link (contains Tests) | Grouping container for a set of TCs |

### Phase 4 Implementation: Write Test Plan to Jira Xray

#### Step 1: Create Test Plan Issue

```python
[TRACKER_TOOL] create-issue \
  --type "Test Plan" \
  --project {{PROJECT_KEY}} \
  --title "TP-PROJ-2026-09-001: User Authentication" \
  --description "$(cat .session/test-planning/<scope>/plan.md | md_to_adf)" \
  --epic {{QA_MASTER_TEST_PLAN_EPIC_KEY}} \
  --labels "test-planning", "formal-test-plan"
```

**Output**: Returns `TEST_PLAN_KEY` (e.g., `XRAY-TP-001`)

#### Step 2: Translate YAML → ADF (Atlassian Document Format) for Description

ADF is Jira's rich-text format. Translate each ISQTB section:

```yaml
Section 1: Identification
  → ADF heading level 2 + table (ID, Title, Author, Date)

Section 2: Scope
  → ADF heading + bullet list (in-scope, out-of-scope) + scope statement

Section 3: Objectives
  → ADF heading + bullet list

... (Sections 4-10 similarly)

Section 10+: Manual TCs
  → ADF table (TC ID, Name, Precondition, Steps, Expected Result, Classification)
```

#### Step 3: Link Existing Test Cases

For each TC listed in Section 7 (Test Items):

```python
[TRACKER_TOOL] link \
  --from {{TEST_PLAN_KEY}} \
  --link-type "tests" \
  --to {{TC_KEY}}
```

Example:
```
TEST-PLAN-001 tests TEST-456
TEST-PLAN-001 tests TEST-457
```

#### Step 4: Create New Manual TCs (if not already in test-documentation)

For each manual TC in Phase 3 output:

```python
[TRACKER_TOOL] create-issue \
  --type "Test" \
  --subtype "Manual" \
  --project {{PROJECT_KEY}} \
  --title "{{TC_ID}}: {{TC_NAME}}" \
  --description "Precondition: ...\nSteps: ...\nExpected: ..." \
  --labels "manual", "test-planning"
```

Then link:
```
TEST-PLAN-001 tests TEST-999
```

#### Step 5: Record TMS Artifact ID

Update `.session/test-planning/<scope>/plan.md` §Outputs:
```
tms_artifact_id: "XRAY-TP-001"
tms_provider: "jira-xray"
```

### Jira Xray Field Mappings

| ISQTB Section | Xray Field | Format |
|---|---|---|
| Identification | Title + Description (ADF) | Title = `TP-<ID>: <Title>`; Description first row = metSystemta |
| Scope | Description (ADF) | Heading + bullet list |
| Objectives | Description (ADF) | Heading + bullet list |
| Approach | Description (ADF) | Heading + bullet list |
| Resources | Description (ADF) | Heading + table (Team, Environments, Tools, Effort) |
| Schedule | Description (ADF) | Heading + table (Dates, Milestones) |
| Test Items | `tests` link + Description traceability matrix | 1:N link from Test Plan to Test issues |
| Deliverables | Description (ADF) | Heading + table |
| Entry/Exit | Description (ADF) | Heading + bullet lists |
| Risks | Description (ADF) | Heading + table (Risk ID, Description, Probability, Impact, Mitigation, Contingency) |
| Manual TCs | Separate `Test` issues (subtype Manual) | Each TC = issue; Steps in description; linked to Test Plan via `tests` link |

---

## Systempter 2: Jira Native (No Xray)

**When**: `tracker.provider = "jira-native"` or no Xray issue types detected

### Jira Native Artifact Types

Jira Native has fewer built-in test types. The skill works around this by using custom fields and issue types:

| ISQTB Concept | Jira Native Mapping | Notes |
|---|---|---|
| **Test Plan (this skill's output)** | Custom `Test Plan` issue type (if present) OR use `Story` with custom field | If `Test Plan` work type absent, fall back to `Story` + custom field |
| **Test Case (TC)** | Custom `Test` issue type OR `Task` with custom fields | Standard Jira lacks `Test` type; created via custom workflow |
| **Test Execution (ATR)** | `Test Execution` custom type OR linked `Story` with results comment | Simpler than Xray; usually a comment thread on Story |

### Phase 4 Implementation: Write Test Plan to Jira Native

#### Step 1: Create Test Plan Issue

If `Test Plan` work type exists:

```python
[TRACKER_TOOL] create-issue \
  --type "Test Plan" \
  --project {{PROJECT_KEY}} \
  --title "TP-PROJ-2026-09-001: User Authentication" \
  --description "{{ISQTB_MARKDOWN}}" \
  --labels "test-planning"
```

If not, fall back to `Story`:

```python
[TRACKER_TOOL] create-issue \
  --type "Story" \
  --project {{PROJECT_KEY}} \
  --title "Test Plan: TP-PROJ-2026-09-001 — User Authentication" \
  --description "{{ISQTB_MARKDOWN}}" \
  --custom-field "test_plan_id=TP-PROJ-2026-09-001" \
  --labels "test-planning"
```

**Output**: Returns `TP_ISSUE_KEY` (e.g., `PROJ-999` or custom type)

#### Step 2: Translate YAML → Markdown for Description

Markdown is simpler than ADF. Sections as headings + lists:

```markdown
# TP-PROJ-2026-09-001: User Authentication

## Section 1: Identification
- **Test Plan ID**: TP-PROJ-2026-09-001
- **Title**: Feature: User Authentication
- **Author**: qa@example.com
- **Created**: 2026-09-01

## Section 2: Scope
**In-Scope:**
- User login with email + password
- Password reset via email
- Two-factor authentication

**Out-of-Scope:**
- OAuth / social login
- SAML / SSO

**Scope Statement:**
This Test Plan verifies user authentication flows...

## Section 3: Objectives
- Verify acceptance criteria conformance
- Identify boundary conditions
- Assess security posture
...

## Section 10: Manual Test Cases
| TC ID | Name | Precondition | Steps | Expected Result | Classification |
|---|---|---|---|---|---|
| TC-001 | should login successfully | Account exists | 1. Enter email 2. Enter password 3. Click Sign In | User authenticated | Candidate |
| TC-002 | should reject empty email | At login page | 1. Leave email empty 2. Blur field | Validation error | Manual |
```

#### Step 3: Link Existing Test Cases (if any)

For each TC:

```python
[TRACKER_TOOL] link \
  --from {{TP_ISSUE_KEY}} \
  --link-type "relates to" \
  --to {{TC_KEY}}
```

#### Step 4: Create New Manual TCs

```python
[TRACKER_TOOL] create-issue \
  --type "Test" \  # or Task, if Test type absent
  --project {{PROJECT_KEY}} \
  --title "{{TC_ID}}: {{TC_NAME}}" \
  --description "**Precondition:** ...\n**Steps:** ...\n**Expected Result:** ..." \
  --custom-field "classification=Manual" \
  --labels "manual", "test-planning"
```

Then link:
```
PROJ-999 relates to TEST-123
PROJ-999 relates to TEST-124
```

#### Step 5: Record TMS Artifact ID

Update `.session/test-planning/<scope>/plan.md` §Outputs:
```
tms_artifact_id: "PROJ-999"
tms_provider: "jira-native"
```

### Jira Native Field Mappings

| ISQTB Section | Jira Native Field | Format |
|---|---|---|
| All Sections | Description | Markdown nested headings + content |
| ID | Title prefix + custom field `test_plan_id` | "Test Plan: TP-PROJ-2026-09-001 — ..." |
| Manual TCs | Separate `Test` issues (or Task) with custom fields | Each TC = issue; custom field `classification` = Manual/Candidate/Deferred |

---

## Systempter 3: Azure DevOps Test Plan

**When**: `tracker.provider = "azure-devops"` or using `az test` CLI

### Azure DevOps Artifact Types

Azure has native Test Plan support (different from Jira):

| ISQTB Concept | Azure DevOps Type | Linking | Notes |
|---|---|---|---|
| **Test Plan (this skill's output)** | `Test Plan` (native object) | parented to Story / Epic | Native Azure construct |
| **Test Case (TC)** | `Test Case` work item | added to Test Plan via suite | Test Cases in a Test Suite |
| **Test Suite** | Test Suite (container) | holds N Test Cases | Organizes TCs under a Test Plan |

### Phase 4 Implementation: Write Test Plan to Azure DevOps

#### Step 1: Create Test Plan

```bash
az test plan create \
  --name "TP-PROJ-2026-09-001: User Authentication" \
  --project {{PROJECT}} \
  --iteration "Sprint 2026-Q3" \
  --description "$(cat .session/test-planning/<scope>/plan.md)"
```

**Output**: Returns `TEST_PLAN_ID` (e.g., `123`)

#### Step 2: Create Test Suite under Test Plan

```bash
az test suite create \
  --test-plan-id {{TEST_PLAN_ID}} \
  --name "User Authentication — Functional Tests" \
  --type "Static"  # Static suite (not dynamic query)
```

**Output**: Returns `SUITE_ID`

#### Step 3: Add Test Cases to Suite

For each manual TC:

```bash
az test case create \
  --project {{PROJECT}} \
  --title "{{TC_ID}}: {{TC_NAME}}" \
  --description "Precondition: ...\nSteps: ...\nExpected: ..."
```

Then add to suite:

```bash
az test suite add-test-cases \
  --test-plan-id {{TEST_PLAN_ID}} \
  --suite-id {{SUITE_ID}} \
  --test-cases {{TC_ID}} {{TC_ID}} ...
```

#### Step 4: Link Test Plan to Story

```bash
az work item link create \
  --source-id {{STORY_ID}} \
  --target-id {{TEST_PLAN_ID}} \
  --link-type "Tested By"
```

#### Step 5: Record TMS Artifact ID

Update `.session/test-planning/<scope>/plan.md` §Outputs:
```
tms_artifact_id: "123"
tms_provider: "azure-devops"
```

### Azure DevOps Field Mappings

| ISQTB Section | Azure Field | Format |
|---|---|---|
| Identification | Test Plan name + Description | Name = "TP-<ID>: <Title>"; Description = full ISQTB |
| All Sections | Test Plan Description | Markdown nested headings |
| Manual TCs | Test Case work items (one per TC) | Title = "TC-XXX: ...", Description = precondition + steps + expected |
| Classification | Test Case custom field (if configured) | custom field `test_classification` = Manual/Candidate/Deferred |

---

## Systempter 4: Notion Test Plan Database

**When**: `tracker.provider = "notion"` or using Notion API

### Notion Artifact Types

Notion is flexible (no fixed types); the skill creates database entries:

| ISQTB Concept | Notion Structure | Linking | Notes |
|---|---|---|---|
| **Test Plan (this skill's output)** | Database entry in `Test Plans` database | related to Story page via relation | One row = one Test Plan |
| **Test Case (TC)** | Database entry in `Test Cases` database | related to Test Plan via relation | Each TC is a separate row |
| **Relation** | Notion relation field | Test Plans ↔ Story; Test Cases ↔ Test Plan | Bidirectional relations |

### Phase 4 Implementation: Write Test Plan to Notion

#### Step 1: Find or Create Test Plans Database

Load or create a Notion database with schema:

```
Database: "Test Plans"
Properties:
  - Name (title)
  - Test Plan ID (text)
  - Scope (rich_text)
  - Objectives (rich_text)
  - Approach (rich_text)
  - Resources (rich_text)
  - Schedule (rich_text)
  - Deliverables (rich_text)
  - Entry/Exit Criteria (rich_text)
  - Risks (rich_text)
  - Related Story (relation → Stories database)
  - Status (select: Draft / In Progress / Complete)
  - Created Date (date)
```

#### Step 2: Create Test Plan Entry

```python
[TRACKER_TOOL] notion-create-pages \
  --database-id {{TEST_PLANS_DB_ID}} \
  --title "TP-PROJ-2026-09-001: User Authentication" \
  --properties {
      "Test Plan ID": "TP-PROJ-2026-09-001",
      "Scope": "{{scope_statement}}",
      "Objectives": ["Objective 1", "Objective 2", ...],
      "Approach": "{{approach_text}}",
      "Resources": "{{resources_text}}",
      "Schedule": "{{schedule_text}}",
      "Deliverables": "{{deliverables_text}}",
      "Entry/Exit Criteria": "{{entry_exit_text}}",
      "Risks": "{{risks_text}}",
      "Related Story": [{{STORY_PAGE_ID}}],
      "Status": "Draft"
    }
```

**Output**: Returns `TEST_PLAN_PAGE_ID`

#### Step 3: Find or Create Test Cases Database

Load or create a Notion database:

```
Database: "Test Cases"
Properties:
  - Name (title)
  - TC ID (text)
  - Precondition (rich_text)
  - Steps (rich_text)
  - Expected Result (rich_text)
  - Classification (select: Candidate / Manual / Deferred)
  - Related Test Plan (relation → Test Plans database)
  - Status (select: Pass / Fail / Blocked / Not Executed)
```

#### Step 4: Add Manual TCs

For each TC:

```python
[TRACKER_TOOL] notion-create-pages \
  --database-id {{TEST_CASES_DB_ID}} \
  --title "{{TC_NAME}}" \
  --properties {
      "TC ID": "{{TC_ID}}",
      "Precondition": "{{precondition}}",
      "Steps": "{{steps_markdown}}",
      "Expected Result": "{{expected_result}}",
      "Classification": "Manual",
      "Related Test Plan": [{{TEST_PLAN_PAGE_ID}}],
      "Status": "Not Executed"
    }
```

#### Step 5: Verify Relations

Both directions should work:
- Test Plan → Related Story (filled in Step 2)
- Test Cases → Related Test Plan (filled in Step 4)

#### Step 6: Record TMS Artifact ID

Update `.session/test-planning/<scope>/plan.md` §Outputs:
```
tms_artifact_id: "{{TEST_PLAN_PAGE_ID}}"
tms_provider: "notion"
```

### Notion Field Mappings

| ISQTB Section | Notion Property | Format |
|---|---|---|
| Identification | Title + Name property | Title = full name; Name = TC ID |
| Scope | Scope property (rich_text) | Markdown or plain text |
| Objectives | Objectives property (rich_text) | Bullet list (plain text or markdown) |
| Approach | Approach property (rich_text) | Markdown nested headings |
| Resources | Resources property (rich_text) | Markdown table |
| Schedule | Schedule property (rich_text) | Markdown table (dates, milestones) |
| Deliverables | Deliverables property (rich_text) | Markdown table |
| Entry/Exit | Entry/Exit Criteria property (rich_text) | Markdown bullet lists |
| Risks | Risks property (rich_text) | Markdown table (ID, Description, Probability, Impact, etc.) |
| Manual TCs | Separate rows in Test Cases database | Each row = one TC; Steps as markdown |

---

## Agnóstic Systempter Pattern

All 4 Systempters follow the same pattern:

1. **Translate YAML → TMS format** (ADF, Markdown, Azure schema, Notion properties)
2. **Create main Test Plan artifact** (issue, Test Plan, database entry)
3. **Create or link Test Cases** (link existing or create new)
4. **Record TMS artifact ID** for future reference
5. **Handle errors gracefully** (partial success, retry, skip, abort)

**Key Invariant**: The YAML structure is constant. Only the export format changes.

---

## Error Handling

**If TMS write fails** (quota, permissions, network):

1. **Report partial state**: Which artifacts created, which failed, TMS error message
2. **Offer options**: Retry (network), Skip (quota, continue to next TMS), Abort (fix issue manually)
3. **Do NOT auto-retry** or auto-rollback (destructive without user approval)
4. **Cache locally anyway**: `.context/test-plans/<test-plan-id>.yaml` is always saved (YAML is ground truth)

---

## References

- **test-planning/SKILL.md** — Phase 4 TMS Artifact Creation
- **test-planning/references/isqtb-10-section-template.yaml** — Example YAML output
- **test-documentation/references/jira-test-management.md** — Jira field setup (issue types, custom fields, screens)
- **Jira Xray REST API** — https://docs.getxray.app/display/XRAY/REST+API
- **Jira Cloud REST API** — https://developer.atlassian.com/cloud/jira/rest/v3/api-group-issues/
- **Azure DevOps Test Management API** — https://learn.microsoft.com/en-us/rest/api/azure/devops/testplan/
- **Notion API** — https://developers.notion.com/reference/intro
