# TMS Concepts — Agnóstic Definitions

**Purpose**: Define QA concepts (ATP, ATS, ATR, TC, Defect) in platform-neutral terms, then map each to how it's implemented in Jira, Azure DevOps, and Notion.

**How to use**: When a skill says "create an ATP", this document defines WHAT an ATP is. Then your project's `.agents/project.yaml` `tracker.provider` determines HOW to create it in your specific TMS.

---

## Core Concepts

### ATP — Acceptance Test Plan

**Concept**: A design document describing what acceptance tests will be executed for a Story, including:
- List of acceptance criteria being tested
- Test scenarios derived from each AC (Equivalence Partitioning, BVA, State-Transition, etc.)
- Execution order and dependencies
- Environment and data requirements

**Lifecycle**: Created in Stage 1 of sprint-testing (pre-execution), populated with test outlines. Updated during execution to track test status. Closed when all tests have outcomes.

### ATS — Acceptance Test Set

**Concept**: The container holding ALL test cases for a Story. Anchors coverage tracking (the story is "tested by" this set). One ATS per Story, even if the story has only one test case.

**Lifecycle**: Created in Stage 1 (or pre-sprint if test cases pre-exist). Membership is immutable once Stage 1 finishes (new findings in Stage 2+ don't add retroactive TCs to the ATS — they go to Deferred register). Closed when the Story is done.

### ATR — Acceptance Test Results (Test Execution Report)

**Concept**: The record of test execution — what was run, when, by whom, with what result (passed/failed/blocked/skipped), and captured evidence (screenshots, logs, defects filed).

**Lifecycle**: Created in Stage 1 (or re-used from prior sprint if story was already tested). Opened at Stage 2 start. Closed in Stage 3 with final verdict (all passed / some failed / blocked).

### TC — Test Case

**Concept**: A single, repeatable test scenario with a clear precondition, action, and expected result. One TC tests one behavior; one AC typically yields multiple TCs (via equivalence partitioning, boundary analysis, state transitions, etc.).

**Lifecycle**: Designed in Stage 1 (outlines only). Created/filed in Stage 3 (after ROI gate decides Candidate vs Deferred). One TC belongs to exactly one ATS (via ATS membership).

### Defect

**Concept**: A bug, defect, or improvement found during testing. Classified as **Bug** (end-user visible, live product), **Defect** (pre-release, Staging or lower), or **Improvement** (AC was under-specified; not a broken implementation). Filed with traceability to the TC or Story that discovered it.

**Lifecycle**: Created in Stage 2 (when test fails). Linked to TC + Story. Transitioned through the tracker's workflow (new → in progress → resolved → closed). Regression-worthy defects get a persistent TC created in Stage 4.

---

## Mapping by TMS

### Jira (Xray on Jira Cloud)

| Concept | Jira Container | Type | Scope | Lifecycle |
|---------|----------------|------|-------|-----------|
| **ATP** | Issue | `Test Plan` work type | Per Story | Pre-sprint field → Stage 1 creates item → Stage 3 updates with results |
| **ATS** | Issue | `Test Set` work type | Per Story (mandatory) | Stage 1 creates → holds all Story TCs → closes with Story |
| **ATR** | Issue | `Test Execution` work type | Per Story per sprint | Stage 1 creates → Stage 2 populates results → Stage 3 closes |
| **TC** | Issue | `Test` work type (Xray) | Per ATS | Designed Stage 1 → Created Stage 3 → Executed via ATR |
| **Defect** | Issue | `Bug` or `Defect` work type | Per Story | Filed Stage 2 → Tracked in standard workflow |

**Membership**:
- ATS → Story: `is tested by` link (fills Xray coverage panel)
- TC ∈ ATS: Xray-internal GraphQL (not a Jira issue link)
- TC → ATP: `is designed by` link (traceability only)
- TC → ATR: `is executed by` link (traceability only)

**Custom Fields**:
- Story `acceptance_test_plan` field: Pre-sprint ATP content (synced to Test Plan item)
- Story `components` field: Product module (inherited by ATS)

**Mutation**: `[TRACKER_TOOL] Create Issue`, `[TRACKER_TOOL] Update Issue`, `[TRACKER_TOOL] Transition`, `[TRACKER_TOOL] Link Issue`

**See**: `jira-xray-implementation.md` for concrete steps.

---

### Jira (Native, no Xray)

| Concept | Jira Container | Type | Scope | Lifecycle |
|---------|----------------|------|-------|-----------|
| **ATP** | Story field + comments | Field: `acceptance_test_plan` (custom) | Per Story | Shift-left populates field → Stage 1 updates comments if needed |
| **ATS** | Issue (optional) | `Test Set` work type (if exists) or fallback | Per Story | Stage 1 creates if work type exists, else use Story + labels |
| **ATR** | Story field + comments | Field: `acceptance_test_results` (custom) | Per Story | Stage 2 populates → Stage 3 updates with final verdict |
| **TC** | Issue | `Test` work type (custom) | Per Story | Designed Stage 1 → Created Stage 3 → Referenced in ATR comment |
| **Defect** | Issue | `Bug` or `Defect` work type | Per Story | Filed Stage 2 → Tracked in standard workflow |

**Membership**:
- Story → TC: Issue link (direct, no intermediate ATS unless work type exists)
- ATS → TC: Issue link (if Test Set work type exists)
- ATS → Story: `is tested by` link (if Test Set work type exists)

**Custom Fields**:
- Story `acceptance_test_plan`: Pre-sprint ATP content (markdown, field-only)
- Story `acceptance_test_results`: Stage 2-3 results summary (field-only)
- Story `components` field: Product module (inherited by TCs)

**Mutation**: `[TRACKER_TOOL] Create Issue`, `[TRACKER_TOOL] Update Issue`, `[TRACKER_TOOL] Transition`, `[TRACKER_TOOL] Link Issue`

**See**: `jira-native-implementation.md` for concrete steps.

---

### Azure DevOps

| Concept | ADO Container | Type | Scope | Lifecycle |
|---------|---------------|------|-------|-----------|
| **ATP** | Test Plan artifact | Native `Test Plan` | Per Story | Planned phase creates → Updated during execution |
| **ATS** | Test Suite | Native nested suite | Per Story within Plan | Created in Test Plan → Holds all Story TCs |
| **ATR** | Test Run | Native `Test Run` | Per ATS per execution | Created in Test Plan → Results collected → Closed |
| **TC** | Test Case work item | Native `Test Case` | Per ATS | Designed Planning → Filed in Test Plan → Executed via Run |
| **Defect** | Work Item | `Bug` type | Per Story | Filed from test result → Tracked in standard workflow |

**Membership**:
- Test Plan → Test Suite → Test Cases (hierarchical, first-class)
- Story → Test Plan: Parent link (traceability)
- Test Run → Test Cases: Execution reference (1:N)

**Custom Fields**:
- Test Case work item: Preconditions, Steps, Expected Results (work item fields)
- Story: Custom `Acceptance Criteria` field (synced to Test Plan description)

**Mutation**: Azure DevOps REST API (`POST /test`, `PATCH /test`, `POST /testplan`)

**See**: `azure-devops-implementation.md` for concrete steps.

---

### Notion

| Concept | Notion Container | Type | Scope | Lifecycle |
|---------|------------------|------|-------|-----------|
| **ATP** | Database entry | Record in `Test Plans` DB | Per Story | Pre-sprint entry → Linked to Story → Updated with results |
| **ATS** | Database relation | Relation property `Test Cases` | Per Story (implicit via relation) | Relation auto-created when first TC linked → Holds refs to all TCs |
| **ATR** | Database entry | Record in `Test Executions` DB | Per ATS per sprint | Created for execution → Results collected → Status updated |
| **TC** | Database entry | Record in `Test Cases` DB | Per Story via relation | Designed Planning → Filed in DB → Linked to ATS + ATP |
| **Defect** | Database entry | Record in `Defects` DB | Per Story | Created when test fails → Linked to TC + Story |

**Membership**:
- Story → ATP: Relation property
- Story → ATS: Implicit (auto-grouped TCs for Story)
- ATP ↔ TC: Relation property (bidirectional)
- ATR ↔ TC: Relation property (bidirectional)

**Custom Fields** (Notion properties):
- `Test Plans` DB: Title, Story (relation), Scenarios (rich text), Status (select)
- `Test Cases` DB: Title, Precondition, Action, Expected, ATS (relation), ATP (relation), Status
- `Test Executions` DB: Title, ATS (relation), Tester, Executed On, Results (rich text), Status
- `Defects` DB: Title, TC (relation), Severity, Status, Resolution

**Mutation**: Notion API (`POST /pages`, `PATCH /pages/{id}`, `POST /databases/{id}/query`)

**See**: `notion-implementation.md` for concrete steps.

---

## How Skills Use This Document

### In sprint-testing/SKILL.md

**Before** (Jira-hardcoded):
```markdown
Stage 1 creates a Test Plan issue and populates it with test outlines.
```

**After** (Agnóstic):
```markdown
Stage 1 creates an Acceptance Test Plan (ATP).

See .context/business/TMS-CONCEPTS.md ATP row for your TMS ({{tracker.provider}})
to understand how ATP is stored in your platform. Then follow the implementation
guide: .context/business/{{tracker.provider}}-implementation.md.
```

### In test-documentation/SKILL.md

**Before**:
```markdown
Phase 3 creates Test cases as Jira issues of type "Test".
```

**After**:
```markdown
Phase 3 creates Test Cases as defined in TMS-CONCEPTS.md.

For {{tracker.provider}}:
- See TMS-CONCEPTS.md row "TC"
- Follow .context/business/{{tracker.provider}}-implementation.md for concrete steps
```

---

## Fictional HU Mapping (All TMS)

Fictional HU (when real TMS unavailable) uses the SAME concepts:

| Concept | Storage | Format |
|---------|---------|--------|
| **ATP** | `.context/business/fictional-hu-log.md` + ATP artifacts | Markdown table + ATP markdown |
| **ATS** | Implicit (derived from fictional HU list) | Logical grouping only |
| **ATR** | `.context/business/fictional-test-results.md` | Markdown table |
| **TC** | ATP markdown (inline test scenarios) | Markdown checklist |
| **Defect** | `.context/business/fictional-defects.md` | Markdown table |

**See**: `fictional-hu-integration-guide.md` for lifecycle.

---

## Reference by Role

### QA Engineer
- Read the ATP/ATS/ATR rows for YOUR TMS
- Follow `.context/business/<your-tms>-implementation.md`
- Use sprint-testing skills as documented

### Automation Engineer
- Same as QA Engineer, focus on TC creation row
- Tests reference `.context/business/<your-tms>-implementation.md` for work-item structure

### Framework Maintainer
- Update this document when concepts change
- Create/update `<tms>-implementation.md` when a new TMS is added
- Skills always reference THIS document, never hardcode TMS specifics

---

## Adding a New TMS

1. **Add row to each concept table** above (ATP, ATS, ATR, TC, Defect)
2. **Create `.context/business/<new-tms>-implementation.md`** (~400 lines) with:
   - ATP how-to (creating, linking, updating)
   - ATS how-to (creating, membership, closing)
   - ATR how-to (creating, running, reporting)
   - TC how-to (designing, filing, executing)
   - Defect how-to (filing, linking, transitioning)
   - Concrete API/CLI examples
3. **Update scaffolding** (cli/scaffold.ts) to offer new TMS option
4. **Create Systempter** (tests/tracker/providers/<new-tms>/)
5. **Create setup guide** (tests/tracker/providers/<new-tms>/<NEW_TMS>_SETUP.md)
