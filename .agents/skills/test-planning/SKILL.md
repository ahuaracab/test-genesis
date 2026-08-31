---
name: test-planning
description: "Create formal, ISQTB-compliant Test Plans (ISO/IEC/IEEE 29119) for any TMS: Jira Xray, Jira Native, Azure DevOps, or Notion. Design manual test cases, establish traceability to acceptance criteria, and produce production-ready Test Plan artifacts that can be immediately uploaded to your TMS or cached locally for fictional HU projects."
license: MIT
compatibility: [claude-code, copilot, cursor, codex, opencode]
complementary_categories: [tms, issue-tracker, qa-planning]
compact_rules: |
  - ISQTB Foundation Level compliant: Test Plan is a formal 10-section document (Identification, Scope, Objectives, Approach, Resources, Schedule, Test Items, Deliverables, Entry/Exit Criteria, Risks) that GROUPS test cases and establishes strategy, distinct from individual Test Cases (TC) and Acceptance Test Plans (ATP). A Test Plan is REQUIRED for formal QA governance; ATP is OPTIONAL per story.
  - Agnóstic across TMS: same YAML format, same workflow, different export Systempters (Jira Xray Test Plan, Jira Native custom issue type, Azure DevOps Test Plan object, Notion database entry). No hardcoded TMS names. Configuration lives in project.yaml tracker.provider.
  - Fictional HU support: Test Plans with @fictional('ID') create NO TMS artifacts, cache locally at .context/business/fictional-test-plans/<hu-id>/, and seamlessly migrate to real TMS when re-run with a real Story key.
  - Manual TC design is baked in (precondition + steps with expected results + data). Derive via test-design-doctrine (EP, BVA, State-Transition per AC or risk assessment). Classification: Candidate (automate), Manual (human-only), Deferred (no test, strategy doc only).
  - Integration: reads existing TC ids from test-documentation (if any), links them to Test Plan; feeds Candidate TCs downstream to test-automation; outputs master traceability matrix (Story AC ↔ Test Cases ↔ Risks).
  - Phase 0 resume check (per agentic-qa-core session-management.md) MANDATORY. HU_TYPE detection before phase 0 (real vs fictional). No TMS operations for fictional HU.
---

## Forbidden invocations

**NEVER invoke `/sdd-*` skills from this workflow.** Test Planning is self-contained and does not chain SDD. If you need to refactor test-design patterns or test-data fixtures, exit this skill first and invoke `/framework-development` — which itself runs Plan → Code → Verify natively.

This boundary is mechanical: `scripts/lint-skills.ts` rejects any `/sdd-` mention outside this section. See: `.agents/skills/agentic-qa-core/references/skill-composition-strategy.md` §4.

# Test Planning — Formal QA Governance

Create a formal, ISQTB-compliant Test Plan that groups acceptance criteria, test cases, and risk assessment into a single authoritative document. Use this when you need a master test strategy for a feature, module, or product initiative — something to upload to your TMS as the governance backbone for quality.

Test Plans are **distinct from** Test Cases (individual tests) and Acceptance Test Plans (story-level sprint artifacts). A Test Plan is a **formal document** that establishes scope, strategy, and resource allocation across N test cases and extends beyond a single story into multi-story initiatives or regression testing programs.

Three phases, always in this order: **Modality & Scope → Author Plan → Design Manual TCs → Create TMS Artifacts**. Phase 0 (resume check) is mandatory; human checkpoints after Phase 1 (confirm scope) and Phase 2 (confirm TC count before TMS publish).

---

## Dependencies

Requires `agentic-qa-core`. Loads on demand:

- `agentic-qa-core/references/test-design-doctrine.md` — **MANDATORY** before deriving manual TCs from acceptance criteria. Governs the 1:N TC explosion via formal techniques (EP, BVA, State-Transition, Decision Table, Pairwise).
- `agentic-qa-core/references/defect-management-doctrine.md` — **MANDATORY** before linking Test Plan to QA-process epics. Test Plan issues parent to the **QA Master Test Plan** epic; defects discovered during test execution are filed against the **QA Defect Management** epic.
- `agentic-qa-core/references/briefing-template.md`, `dispatch-patterns.md`, `orchestration-doctrine.md`, `session-management.md`, `preflight-gate.md`, `traceability-linking.md` — cited inline per phase.
- `test-documentation/references/jira-test-management.md` — TMS field mappings and setup for Jira modality (Xray vs Jira-native).
- This skill's own `/test-planning/references/` (6 docs loaded inline per phase).

---

## Compact Rules

**ISQTB Foundation Level Structure (10 sections — binding canon: references/isqtb-10-section-template.yaml + references/isqtb-compliance.md):**

- Section 1: Identification (Test Plan ID, Name, Author, Date)
- Section 2: Scope (features in-scope/out-of-scope, scope statement)
- Section 3: Objectives (high-level testing goals, risk coverage)
- Section 4: Testing Approach (techniques: EP/BVA/State-Transition/Decision-Table/Pairwise, automation strategy %, risk priority)
- Section 5: Resources (testers, environments, tools, effort hours)
- Section 6: Schedule (start/end dates, milestones)
- Section 7: Test Items (traceability matrix: Story AC ↔ TC ↔ Risk)
- Section 8: Deliverables (Test Plan, Execution Report, Defect Report, Coverage Matrix)
- Section 9: Entry/Exit Criteria (readiness gates, success metrics)
- Section 10: Risks & Contingencies (known risks, fallback plans)

**Agnóstic TMS Format:**

- Same YAML template, TMS-agnostic fields. Systempters translate per TMS (jira-xray, jira-native, azure-devops, notion).
- `tracker.provider` in project.yaml drives the export Systempter. No hardcoded TMS conditionals in the skill.
- Test Plan artifact storage per TMS: Jira issues, Azure DevOps Test Plan objects, Notion database entries.
- Fictional HU → local YAML cache at `.context/business/fictional-test-plans/<hu-id>/test-plan.yaml`.

**Manual TC Design (canon: references/manual-tc-design-guide.md):**

- Derive TCs from Story AC or risk assessment using test-design-doctrine techniques.
- Structure per TC: `id | name | precondition | steps (action + expected) | expected_result | classification | data`.
- Classification: Candidate (automate via test-automation), Manual (human-only), Deferred (strategy doc, no test).
- Naming rule: `TC-XXX: should <expected outcome> [<connector> <condition>] [given <precondition>]`.

**Integration with Existing Skills:**

- **Input from test-documentation**: Read existing TC ids if Story already has TCs; link them to Test Plan; do NOT duplicate.
- **Input from sprint-testing**: Scope comes from Sprint's User Story AC and ATP (if present).
- **Output to test-automation**: Candidate TCs feed downstream to `/test-automation` planning.
- **Output for regression-testing**: Test Plan serves as master checklist for regression suite scoping.

**HU Type is immutable for this session:**

- `HU_TYPE: @real` → Normal TMS path (Phase 0 TMS modality gate applies).
- `HU_TYPE: @fictional` → Skip TMS operations, cache locally, migrate seamlessly later (Phase 0 TMS gate is bypassed).
- Persist `HU_TYPE` into `.session/test-planning/<scope>/plan.md` §Inputs.

---

## Mode routing

Resolve mode BEFORE Phase -1 session resume check.

- `formal-test-plan` (default): Standard ISQTB 10-section workflow.
- `quick-scope`: Fast TC design only, skip formal sections 5-9 (Resources, Schedule, Deliverables, Entry/Exit, Risks). Output minimal YAML for quick projects.

If the user has not supplied the Story key or scope (ticket, module, standalone), ask before Phase -1.

---

## Subagent Dispatch Strategy

This skill follows `agentic-qa-core/references/orchestration-doctrine.md` (main thread is command center) and `agentic-qa-core/references/session-management.md` (Phase 0 resume check, plan persistence at `.session/test-planning/<scope>/`, archive on completion).

This skill is **per-scope**: `<scope>` = `<JIRA-KEY>` (story/initiative scope), `<module-slug>` (module scope), or `<YYYY-MM-DD>-adhoc` (standalone scope).

| Phase                                                   | Pattern    | Subagent role                                                                                                              |
|-------------------------------------------------------|------------|------------------------------------------------------------------------------------------------------------------------------|
| Phase -1 — Session resume check                      | inline     | orchestrator only; reads `.session/test-planning/<scope>/progress.md` if present, offers resume / restart / abort            |
| Phase 0 — HU Type detection & TMS modality gate       | inline     | orchestrator only; probe for HU_TYPE, resolve TMS modality (jira-xray/jira-native/azure-devops/notion)                     |
| Phase 1 — Gather & confirm scope (Sections 1-4, 10)  | inline     | Q&A with user; planning lives in orchestrator                                                                              |
| Phase 1.5 — Checkpoint: Confirm scope, objectives, approach | Human checkpoint | User verifies Sections 1-4, 10 before committing to TC design                                                              |
| Phase 2 — Author formal sections (5-9 if formal mode) | inline     | Q&A for Resources, Schedule, Deliverables, Entry/Exit, Risks; skip if quick-scope mode                                     |
| Phase 2.5 — Checkpoint: Confirm resource plan       | Human checkpoint | (Formal mode only) User approves Resources, Schedule, Entry/Exit before Phase 3                                             |
| Phase 3 — Design manual TCs (per Story AC / risk)    | Single     | Derive 1:N TCs using test-design-doctrine; apply classification (Candidate/Manual/Deferred); design precondition+steps      |
| Phase 3.5 — Checkpoint: Confirm TC count & list      | Human checkpoint | User reviews TC list, counts, classifications before TMS creation                                                            |
| Phase 4 — Create TMS artifacts (if HU_TYPE: @real)   | Single     | Write Test Plan to TMS; link existing/new TCs; cache locally; record success/error per TMS                                  |
| Phase 4.5 — Export & archive                         | Single     | Export Test Plan as PDF/HTML/Markdown; archive session state                                                                |

- **Error protocol**: On any phase failure (TMS write, TC design validation, file I/O), STOP, report partial state, present retry / skip / abort options.
- **Concurrency cap = none for this skill** (no parallel subagents; Test Planning is orchestrator-driven inline).

---

## Readiness Preflight Gate (MANDATORY — runs before Phase -1)

Full doctrine: `agentic-qa-core/references/preflight-gate.md`. **Two laws**: (1) **args-as-answers** — scope and modality are provided args; ask only gaps. (2) **probe, don't assume**.

| Capability | Need | Why |
|---|---|---|
| Issue-tracker (`[ISSUE_TRACKER_TOOL]`) | REQUIRED if real HU | Test Plan creation, linking, TC search (if fetching existing TCs from test-documentation). Load `/acli`; validate via `bun run jira:check` |
| TMS modality (jira-xray / jira-native / azure-devops / notion) | REQUIRED if real HU | Phase 0 gate probes this. Resolve before Phase 1. |
| Source repos reSystemble (backend/frontend) | OPTIONAL | Phase 3 TC design may grep code for route handlers, test IDs, API paths. No live env needed. |
| `.context/business/fictional-hu-log.md` OR `.context/business/fictional-test-plans/` | REQUIRED if fictional HU | Resume: read existing fictional HU records. New: create if needed. |

After gate clears, continue to Phase -1 below.

---

## Phase -1 — Session resume check (MANDATORY, inline)

Runs BEFORE Phase 0. Compute prospective `<scope>` from invocation: `<JIRA-KEY>` for story scope, `<module-slug>` for module scope, `<YYYY-MM-DD>-adhoc` for standalone. Then:

1. Check `.session/test-planning/<scope>/progress.md`.
2. If it does NOT exist → proceed to Phase 0 (HU Type detection).
3. If it DOES exist:
   - Read `plan.md` (chosen scope, HU_TYPE, mode, ISQTB sections completed, TC count).
   - Read tail of `progress.md` (last completed phase + next planned phase).
   - Surface: scope, HU_TYPE, mode, completed phases, next phase, any pending TMS writes.
   - Offer **resume / restart / abort**. On `restart`, archive to `.session/.archive/`.

---

## Phase 0 — HU Type detection & TMS modality gate (MANDATORY, inline)

### Step 1: Detect HU Type (Pre-TMS gate)

Before resolving TMS modality, determine whether incoming scope is real or fictional:

- **Real HU**: Story key provided (`PROJ-123`) → resolves to a real Jira issue / Azure DevOps work item / Notion page.
- **Fictional HU**: Scope provided as `@fictional('PROJ-001')` or standalone (no story key) → local-only, no TMS writes.
- **Missing**: STOP and ask the user for the Story key or scope.

Persist `HU_TYPE` into `.session/test-planning/<scope>/plan.md` §Inputs (immutable for this session).

**If HU_TYPE: @fictional → SKIP Phase 0 Step 2 (TMS modality gate). Proceed directly to Phase 1.**

### Step 2: Resolve TMS Modality (Real HU only)

If `HU_TYPE: @real`, resolve which TMS the project uses:

1. **Check project.yaml `tracker.provider`**. Value is one of: `jira-xray | jira-native | azure-devops | notion` → **auto-resolved**.
2. **If project.yaml is null**, probe in order:
   - List issue types in the project. If `Test Plan` / `Test Set` / `Test` issue types exist, **Modality jira-xray**.
   - Otherwise, **Modality jira-native** (standard Jira only).
3. **Only if all probes fail**, ask the user: "Which TMS does this project use? (jira-xray / jira-native / azure-devops / notion)"

Persist `TMS_MODALITY` into `.session/test-planning/<scope>/plan.md` §Inputs (sticky within session).

---

## Phase 1 — Gather & Author ISQTB Sections 1-4, 10 (Interactive Q&A, inline)

Gather the formal sections of the Test Plan via interactive Q&A. This phase establishes scope, strategy, and risk.

### Inputs you must gather

| ISQTB Section | Questions | Source |
|---|---|---|
| **1. Identification** | What is the Test Plan ID? (auto: TP-<project>-<date>-<seq> or user-provided). Name? Author? | User input or defaults |
| **2. Scope** | Which features are in-scope? (from Story AC / user input). Which are out-of-scope? (risks excluded). Scope statement (1-2 sentences). | Story AC or Risk Register |
| **3. Objectives** | What are the primary testing goals? (AC conformance, risk coverage, performance, usability, compatibility, security). | User + Risk Register |
| **4. Approach** | Which test-design techniques apply? (EP, BVA, State-Transition, Decision Table, Pairwise). Automation strategy (% Candidate vs Manual vs Deferred). Priority order (risk-based?). | test-design-doctrine + Risk Register |
| **10. Risks** | Known risks to test for? (auth bypass, data loss, performance regression, etc.). Contingencies? | Risk Register or brainstorm |

### Outputs of Phase 1

Write ISQTB sections 1-4, 10 into `.session/test-planning/<scope>/plan.md` §ISQTB. Format as YAML:

```yaml
isqtb:
  identification:
    test_plan_id: "TP-PROJ-2026-09-001"
    title: "Feature: User Authentication — Test Plan"
    author: "qa@example.com"
    created_date: "2026-09-01"
  scope:
    features_in_scope: ["login", "password_reset", "2fa"]
    features_out_of_scope: ["oauth_social"]
    scope_statement: "Testing covers standard authentication: login, password reset, 2FA. Out-of-scope: social login."
  objectives:
    - "Verify AC conformance"
    - "Identify boundary conditions"
    - "Assess security posture"
  approach:
    techniques: ["Equivalence Partitioning", "Boundary Value Analysis", "State-Transition"]
    automation_strategy: "12 Candidates, 4 Manual, 2 Deferred"
    priority: "High-risk items first"
  risks:
    known_risks:
      - "Auth bypass via token manipulation"
      - "Session hijacking via weak timeout"
    contingencies:
      - "If env down, use staging"
```

### PHASE 1.5 CHECKPOINT — Confirm scope & strategy

Surface Sections 1-4, 10 to the user. Ask: "Are the scope, objectives, approach, and identified risks correct?" If NO → iterate Phase 1. If YES → proceed to Phase 2.

---

## Phase 2 — Author Formal Sections 5-9 (Formal mode only; inline)

If mode is `formal-test-plan`, gather Sections 5-9 via Q&A. Skip if `quick-scope` mode.

| ISQTB Section | Questions |
|---|---|
| **5. Resources** | Testers (names/roles)? Environments (dev, staging, prod)? Tools (Playwright, Postman, etc.)? Estimated effort (hours)? |
| **6. Schedule** | Start date? End date? Milestones (smoke test complete, functional complete, regression complete)? |
| **7. Test Items** | Existing TCs from test-documentation? (will link them). New TCs to design in Phase 3? Traceability matrix format? |
| **8. Deliverables** | This Test Plan artifact. Execution Report. Defect Report. Coverage Matrix. Any others? |
| **9. Entry/Exit Criteria** | Entry: Story status ready? AC complete? Exit: X% pass rate? All Critical/High bugs closed? |

Write Sections 5-9 into `.session/test-planning/<scope>/plan.md` §ISQTB.

### PHASE 2.5 CHECKPOINT — Confirm resource plan

Surface Sections 5-9 to the user. Ask: "Are the resources, schedule, and entry/exit criteria correct?" If NO → iterate Phase 2. If YES → proceed to Phase 3.

---

## Phase 3 — Design Manual Test Cases (Inline)

For each Story AC or user-specified requirement, derive 1:N manual test cases using test-design-doctrine (per references/manual-tc-design-guide.md).

### Steps

1. **Load Story AC** (if real HU) or user-provided requirements.
2. **Apply test-design techniques**:
   - **Always EP** (equivalence partitioning)
   - **BVA** where ranges/limits/lengths/date-windows exist
   - **State-Transition** for stateful entities
   - **Decision Table** when 2+ conditions interact
   - **Pairwise** when 3+ combinable factors
3. **For each derived TC**:
   - Assign **id**: TC-001, TC-002, ...
   - Assign **name** (must-should rule): `should <expected outcome> [<connector> <condition>] [given <precondition>]`
   - Write **precondition**: state before test execution
   - Write **steps**: list of (action, expected_result) pairs
   - Write **expected_result**: summary outcome
   - Assign **classification**: Candidate (automate) / Manual (human) / Deferred (skip test, doc only)
   - Provide **data**: test data (emails, passwords, IDs, etc.)

### Example structure (from references/manual-tc-design-guide.md)

```yaml
manual_test_cases:
  - id: "TC-001"
    name: "should log in successfully with valid email + password given active account"
    precondition: "User account exists, browser at login page, email field focused"
    steps:
      - action: "Enter email: user@example.com"
        expected: "Email accepted, [Next] button enabled"
      - action: "Click [Next]"
        expected: "Password field shown"
      - action: "Enter password: SecurePass123"
        expected: "Password masked, [Sign In] button enabled"
      - action: "Click [Sign In]"
        expected: "Login success, redirect to dashboard"
    expected_result: "User authenticated, session active, dashboard displayed"
    classification: "Candidate"
    data:
      email: "user@example.com"
      password: "SecurePass123"

  - id: "TC-002"
    name: "should reject login with invalid email format"
    precondition: "Browser at login page"
    steps:
      - action: "Enter email: notanemail"
        expected: "[Next] button disabled"
      - action: "Blur email field"
        expected: "Error: Invalid email format"
    expected_result: "Validation error shown, login blocked"
    classification: "Manual"
    data:
      email: "notanemail"
```

### Output

Write all manual TCs into `.session/test-planning/<scope>/test-cases.yaml`.

### PHASE 3.5 CHECKPOINT — Confirm TC count & classifications

Surface TC count and classification breakdown (e.g., "12 Candidate, 4 Manual, 2 Deferred"). Ask: "Are the test cases correct? Proceed to TMS creation?" If NO → iterate Phase 3. If YES → proceed to Phase 4.

---

## Phase 4 — Create TMS Artifacts (If HU_TYPE: @real; Single, inline)

### Real HU Path (HU_TYPE: @real)

Write Test Plan to the TMS (using agnóstic [TRACKER_TOOL] interface and TMS Systempter):

1. **Determine Systempter** based on `TMS_MODALITY` (from Phase 0):
   - `jira-xray` → load `references/tms-test-plan-mapping.md` §Jira Xray Systempter
   - `jira-native` → load `references/tms-test-plan-mapping.md` §Jira Native Systempter
   - `azure-devops` → load `references/tms-test-plan-mapping.md` §Azure DevOps Systempter
   - `notion` → load `references/tms-test-plan-mapping.md` §Notion Systempter

2. **Translate YAML to TMS format** (Systempter handles this; orchestrator provides raw YAML).

3. **Write Test Plan to TMS**:
   - Create Test Plan issue / object (title: Section 1 title).
   - Populate description: ISQTB Sections 1-10 as formatted text (Markdown for Notion/Azure, ADF for Jira).
   - Assign epic: **QA Master Test Plan epic** (per defect-management-doctrine.md Part 4).

4. **Link Test Cases**:
   - Search test-documentation for existing TCs matching Story AC (if any).
   - Link existing TCs to this Test Plan (method per TMS: Xray GraphQL, Jira native links, Azure Test Suite, Notion relations).
   - Create new TCs for any unlinked manual TCs designed in Phase 3.
   - **Do NOT duplicate TCs**; reuse if already in test-documentation.

5. **Record success**:
   - Cache locally: `.context/test-plans/<test-plan-id>.yaml` (contains full YAML + TMS artifact IDs).
   - Update `.session/test-planning/<scope>/plan.md` §Outputs with TMS artifact IDs.

### Fictional HU Path (HU_TYPE: @fictional)

Skip all TMS operations. Instead:

1. **Cache locally** at `.context/business/fictional-test-plans/<hu-id>/test-plan.yaml` (full YAML, all 10 sections).
2. **Cache manual TCs** at `.context/business/fictional-test-plans/<hu-id>/manual-test-cases.md` (Markdown format).
3. **Record in `.session/test-planning/<scope>/plan.md` §Outputs**: `"Test Plan cached locally (fictional HU) — ready to migrate to real TMS on Story key change."`
4. **Do NOT attempt TMS writes**; no TMS artifacts exist.

---

## Phase 4.5 — Export & Archive (Optional, inline)

1. **Export Test Plan** as PDF / HTML / Markdown (via templates in `references/`).
2. **Archive session state** to `.session/.archive/<YYYY-MM-DD>-test-planning-<scope>-completed/`.
3. **Final report**: surface Test Plan artifact ID, TC count, traceability matrix, and next steps (test-automation, regression-testing).

---

## Integration with test-documentation

**Input from test-documentation**:

If the Story already has TCs documented in test-documentation, this skill reads them (via test-documentation's TMS output or cached `.context/PBI/` files) and links them to this Test Plan. Do NOT duplicate TCs.

**Output to test-automation**:

Candidate TCs (classification: Candidate) flow downstream to `/test-automation` as automation-planning inputs. Manual and Deferred TCs remain here.

**Traceability**:

Test Plan Section 7 (Test Items) contains a traceability matrix:

```
Story AC #1
  ├─ TC-001 (Candidate)
  ├─ TC-002 (Manual)
  ├─ TC-003 (Deferred: performance regression, owned by perf suite)
Story AC #2
  ├─ TC-004 (Candidate)
  ...
Risk: Auth bypass
  ├─ TC-005 (Candidate)
```

---

## File operations & storage

- **Input**: Story AC (from TMS or user), Risk Register (if present).
- **Output**: `.session/test-planning/<scope>/plan.md` (session plan + all ISQTB sections), `.session/test-planning/<scope>/test-cases.yaml` (manual TCs).
- **Artifact**: `.context/test-plans/<test-plan-id>.yaml` (production cache) and TMS artifact (real HU only).
- **Archive**: `.session/.archive/<YYYY-MM-DD>-test-planning-<scope>-completed/` (on completion).

All files are agnóstic YAML + Markdown (no TMS-specific syntax in local caches).

---

