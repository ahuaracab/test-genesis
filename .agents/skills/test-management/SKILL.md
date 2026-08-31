---
name: test-management
description: "Orchestrate test-team resource allocation, real-time execution monitoring, issue triage, and escalation workflows per ISTQB CTAL-TM. Manages capacity planning, skills matrices, parallel test execution, blocker detection, SLA tracking, and severity-based issue routing. Use for sprint QA team coordination, regression-testing program management, execution bottleneck resolution, and team SLA governance. Do NOT use for test-case design (test-planning / sprint-testing), test automation scaffolding (test-automation), or TMS artifact publishing (test-documentation)."
license: MIT
compatibility: [claude-code, copilot, cursor, codex, opencode]
complementary_categories: [qa-planning, issue-tracker, reporting]
# compact_rules is consumed VERBATIM by scripts/build-skill-registry.ts
compact_rules: |
  - ISTQB CTAL-TM aligned: five-phase workflow (Plan → Resource Allocate → Monitor → Escalate → Report) per IEEE 29119-3 testing governance standards.
  - Team modality: homogeneous (single skill pool) or heterogeneous (multi-specialty: UI/API/DB testers, automation engineers, exploratory specialists). Skills matrix drives assignment logic.
  - Capacity forecast: total_available_hours = (team_size × hours_per_person × % utilization) - contingency_buffer (typically 20%). Compare against test_case_count × avg_hours_per_case to flag over/under-allocation.
  - Parallel execution: dependency graph (test DAG) identifies blocks and sequential constraints; tests without dependencies run concurrently. Monitor cycle time per dependency chain.
  - SLA tracking (HARD GATE): real-time dashboards track blocker <2min, bug triage <30min, high-severity fix <4h, critical fix <1h SLAs. Breaches trigger escalation immediately.
  - Issue triage: severity (Critical, High, Medium, Low, Trivial via impact × reproducibility matrix) + priority (business ranking, 1–5) + assignee (skill match + availability). Triage time ≤30min HARD GATE.
  - Defect categorization: NEVER hardcode "Bug". Use defect-management-doctrine (Bug vs Defect vs Improvement per feature lifecycle) — triage severity independently of classification.
  - Blocker detection rules: test execution hangs >2min, integration endpoint unavailable, fixture setup fails, environment instability detected. Auto-escalate immediately; do NOT retry silently.
  - Corrective actions: (1) Retry (flaky test, transient infrastructure), (2) Investigate (trace root cause, file defect if applicable), (3) Skip & Continue (acceptable risk, document reasoning), (4) Escalate (infra outage, blocking defect). Each triggers different rollback/resume logic.
  - Post-execution metrics: pass/fail rate, avg execution time, blocker frequency, defect escape rate (bugs found post-regression vs in-sprint), coverage delta (test count vs risk vs TC count).
  - Load balancing: dynamic reassignment if a tester falls behind. Rebalance when execution progress drops below forecast baseline or >2 blockers accumulate.
  - Team coordination: parallel execution plan lists independent test chains; dependencies are explicitly routed (e.g., Test B waits for Test A's result). A dependency dashboard shows real-time blockage.
  - On subagent failure: STOP, report partial state, surface SLA breach if applicable, offer retry / reassign / escalate. No auto-skip of high-severity cases.
  - Never quote a script name from memory — read package.json and confirm the bun run command exists.
  - Manifest is the source of truth: read kata-manifest.json before proposing new test components.

---

## Forbidden invocations

**NEVER invoke `/sdd-*` skills from this workflow.** Test Management is self-contained and does not chain SDD for workflow execution. If you need to refactor KATA fixtures or automation patterns, exit this skill first and invoke `/framework-development`.

This boundary is mechanical: `scripts/lint-skills.ts` rejects any `/sdd-` mention outside this section. See: `.agents/skills/agentic-qa-core/references/skill-composition-strategy.md` §4.

# Test Management — Team Coordination, Execution Monitoring, Triage

Coordinate test-team resource allocation, monitor live execution, triage discovered issues, and escalate blockers per ISTQB CTAL-TM standards. Use this when managing multi-person QA teams, tracking real-time test execution, or orchestrating issue routing and SLA governance across a sprint or regression program.

Test Management complements (not replaces) individual test design (sprint-testing / test-planning) and test automation (test-automation). It bridges the gap between what tests exist and how a team executes them under time and resource constraints, with real-time visibility into blockers and defect workflows.

Five phases, always in this order: **Phase 1 (Plan) → Phase 2 (Resource Allocate) → Phase 3 (Monitor) → Phase 4 (Escalate) → Phase 5 (Report)**. Coordinate with sprint-testing for ticket-level flows; coordinate with test-documentation for TMS integration.

---

## Dependencies

Requires `agentic-qa-core`. Loads on demand:

- `agentic-qa-core/references/defect-management-doctrine.md` — **MANDATORY before triaging any issue or assigning severity.** Governs Bug vs Defect vs Improvement classification (by feature lifecycle, not where found), QA-Assignee self-assign, mandatory Components, and Severity→Priority derivation.
- `agentic-qa-core/references/stage-gates.md` — **MANDATORY for Phase completion gates.** Defines Definition of Done per workflow phase.
- `agentic-qa-core/references/briefing-template.md`, `dispatch-patterns.md`, `orchestration-doctrine.md`, `session-management.md`, `preflight-gate.md` — cited inline per phase.
- This skill's own `/test-management/references/` (4 docs loaded inline per phase).

---

## Compact Rules

**ISTQB CTAL-TM Governance (binding — full canon: `references/ctal-tm-phase-model.md` + IEEE 29119-3):**

- Five phases always in order: Plan → Resource Allocate → Monitor → Escalate → Report.
- Phase 1 defines team composition, skills matrix, test scope, and risk profile.
- Phase 2 translates scope into capacity forecast and parallel execution plan (dependency graph).
- Phase 3 runs dashboards: pass/fail %, SLA tracking, blocker queue, progress delta, defect escape rate.
- Phase 4 fires on SLA breach or blocker threshold: auto-escalate, reassign, skip-with-justification, or investigate-and-retry.
- Phase 5 produces post-execution metrics: team velocity (TC/hr), defect-escape rate, SLA compliance %, coverage achieved vs planned.

**Resource Allocation (binding — full canon: `references/resource-allocation-guide.md`):**

- Skills matrix: each tester has a competency profile (UI/API/DB/Mobile/Security/Performance, senior/mid/junior).
- Capacity planning: available_hours = (team_size × hours_per_person × utilization %) - 20% contingency. Over-allocation → escalate early.
- Assignment logic: match test type to skill (UI test → UI-capable tester); balance workload (no tester >120% capacity); pair junior+senior for cross-training.
- Parallel execution: identify test DAG (dependencies); spawn independent chains; serialize only where blockers exist.

**Execution Monitoring (binding — full canon: `references/execution-monitoring-guide.md`):**

- Real-time dashboard: pass rate, progress (test count ÷ total), execution time trend, blocker queue, SLA status.
- Blocker detection: test hangs >2min, endpoint unavailable, fixture setup fails, env instability. Trigger <2min SLA.
- SLA thresholds (HARD GATES): blocker response <2min, triage <30min, high-severity fix <4h, critical fix <1h.
- Corrective actions: Retry (flaky), Investigate (root cause), Skip (acceptable risk + doc), Escalate (infra/blocking defect).

**Issue Triage (binding — full canon: `references/issue-triage-workflow.md`):**

- Severity: impact (1–5: None, Minor, Moderate, Major, Catastrophic) × reproducibility (Rare, Occasional, Frequent, Consistently) = Critical/High/Medium/Low/Trivial.
- Priority: business ranking (1–5, orthogonal to severity). High-severity + High-priority → escalate immediately.
- Assignment: skill match + current workload. Reassign if assignee over-capacity (>120%).
- SLA tracking: triage ≤30min, investigation ≤2h, fix validation ≤4h for high-severity. Miss → escalate to QA lead.

**Team Coordination (binding — full canon: `examples/team-coordination-example.md`):**

- Parallel execution plan: lists test chains (independent groups that can run in parallel) + dependencies between chains.
- Reassignment triggers: tester falls >20% behind forecast, >2 blockers on one person, skill mismatch detected.
- Progress dashboard: % complete per tester, cycle time per test type, blockers per tester, SLA status by severity.

---

## Inputs — read these first, in this order

Canonical reading order for any AI starting cold on a test-management workflow.

1. `.agents/project.yaml` — project identity, active environment, team size / roles.
2. `.agents/jira-required.yaml` — custom-field slugs (qa_severity, qa_priority, qa_assignee) and status catalog.
3. `.context/master-test-plan.md` — regression epic pointer, test scope, modality (Xray vs native).
4. `.context/PBI/epics/EPIC-<KEY>-<slug>/` — folder for the sprint or initiative being managed; test artifacts (ATP, ATS, ATR) live here.
5. `kata-manifest.json` — registry of existing test components (ATCs, manual cases). Check before proposing new tests.
6. `.env` — `LOCAL_USER_*` / `STAGING_USER_*` credentials for environment login (if running live tests).
7. Current team roster (provided inline by user or from Jira's team field, if populated): names, specialties, hours available, current capacity %.
8. Test scope: how many test cases? What types (UI/API/DB/E2E)? What's the risk profile (critical path vs exploratory)?
9. Environment status: is Staging/Production accessible? Any known infra issues that should be pre-escalated?

---

## Subagent Dispatch Strategy

This skill dispatches execution phases to subagents when:

- **Phase 2 (Resource Allocate)**: Complexity >5 testers or >100 test cases. Call `/general-purpose` to build the capacity forecast, parallel DAG, and team assignments.
- **Phase 3 (Monitor)** (long-running): Open a Monitor session to stream real-time dashboard updates (pass %, SLA status, blockers) while tests execute.
- **Phase 4 (Escalate)** (reactive): Call `/general-purpose` to triage an incoming blocker or to rebalance team assignments on the fly.
- **Phase 5 (Report)** (post-execution): Summarize metrics and delta vs forecast; surface SLA breaches and recommendations.

Subagent briefing must include: current team capacity state, SLA thresholds, active test list, any blocking defects, and the user's escalation policy (who escalates to whom at what threshold).

---

## Session Start Entry Points

**Mode: `sprint-team-coordination`** (default)

Managing a sprint QA team (5–20 testers, 100–500 test cases). Typical flow:

1. User provides team roster, sprint test scope, available hours.
2. Phase 1 (Plan): Define team structure, extract test scope from `.context/master-test-plan.md`, assess risk.
3. Phase 2 (Resource Allocate): Build capacity forecast, parallel execution plan (dependency DAG), team assignments.
4. Phase 3 (Monitor): Open dashboard; stream real-time progress (pass %, SLA status, blockers) until sprint closes.
5. Phase 4 (Escalate): Triage incoming blockers/defects; reassign if needed; track SLAs.
6. Phase 5 (Report): Summarize sprint metrics (team velocity, defect escape %, SLA compliance).

**Mode: `regression-program-management`**

Managing a long-running regression suite (multi-week, 500–2000 test cases, stable team). Typical flow:

1. Phase 1: Define regression objectives, baseline coverage, environment stability requirements.
2. Phase 2: Allocate testers across regression slices (smoke → functional → edge-case); build batch execution DAG.
3. Phase 3: Run dashboard per test batch; track cumulative pass rate, blockers, environment issues.
4. Phase 4: Escalate environment degrSystemtion or high-defect clusters; rebalance if regression falls behind.
5. Phase 5: Report regression completeness (% coverage achieved, defect escape rate post-release).

**Mode: `live-bottleneck-resolution`**

In-sprint, high-priority triage. A blocker lands; need to reassign or escalate immediately.

1. Phase 4 (Escalate) fires first: triage blocker, assess impact, propose corrective action (retry / investigate / skip / escalate).
2. Phase 2 (Resource Allocate): if reassignment needed, rebalance team; show delta vs original forecast.
3. Phase 3 (Monitor): watch the recovery.

---

## Phase 1: Plan

**Inputs**: User's team roster + sprint/regression scope. Read: `.context/master-test-plan.md`, `.agents/project.yaml` (team size hint), current `.context/PBI/` artifacts.

**Outputs**: Phase-1 summary (team structure, test scope, risk profile, entry criteria for Phase 2).

**Checklist**:

- [ ] Team composition defined: testers by name, specialty (UI/API/DB/Mobile/Exploratory), seniority (junior/mid/senior), current utilization %.
- [ ] Skills matrix built: map specialty → available_testers.
- [ ] Test scope quantified: TC count by type (manual/automation/exploratory), risk distribution (critical/high/medium/low).
- [ ] Environment status assessed: any known infra issues that pre-impact capacity forecast?
- [ ] Risk profile noted: is this a regression sprint (stabilizing existing features) or new-feature sprint (higher exploratory risk)?
- [ ] SLA policy confirmed: what are the org's blocker response, triage, and fix SLAs? (Default: <2min blocker, <30min triage, <4h high-sev fix, <1h critical fix.)

**Definition of Done**: Phase-1 summary reviewed and approved before Phase 2 begins.

---

## Phase 2: Resource Allocate

**Inputs**: Phase-1 summary. Build capacity forecast, team assignments, parallel execution plan.

**Outputs**: Capacity forecast report, team assignments per test, parallel DAG, expected cycle time per test type.

**Checklist**:

- [ ] Available hours calculated: (team_size × 8h/day × sprint_days × utilization %) - 20% contingency.
- [ ] Test workload estimated: test_case_count × avg_hours_per_case_by_type (manual: 0.5–2h, API: 0.25–1h, exploratory: 1–4h).
- [ ] Capacity gap identified: Is workload ≤ available hours? If >110%, flag over-allocation; recommend descoping or hiring temp staff.
- [ ] Skills matrix applied: assign each test to a tester with matching specialty + minimum current workload.
- [ ] Test DAG (dependency graph) built: which tests are sequential (blocker), which can run in parallel?
- [ ] Parallel execution plan documented: list independent test chains; identify critical path (longest chain).
- [ ] Tester workloads balanced: no tester assigned >120% capacity. If imbalanced, redistribute or raise escalation.
- [ ] Cycle time forecast: estimate total cycle time = critical_path_length (longest dependency chain). Compare vs available time; raise alarm if overrun >20%.

**Definition of Done**: Capacity report approved; team assignments distributed; no over-allocation; parallel DAG validated.

---

## Phase 3: Monitor

**Inputs**: Phase-2 resource plan. Open live dashboard during test execution.

**Outputs**: Real-time dashboard (pass rate, SLA status, blocker queue, progress %), end-of-phase metrics snapshot.

**Dashboard Elements** (update every 15–30 min during active testing):

- **Pass Rate**: % tests passed (green), failed (red), blocked (yellow), skipped (gray) by tester.
- **Progress**: % complete (test count ÷ total) for each tester; compare vs forecast baseline.
- **SLA Status**: blocker response time (target <2min), triage time (target <30min), fix validation time (target <4h). Mark breach in red.
- **Blocker Queue**: list of active blockers (test hangs, endpoint down, fixture fail, env instability); age; assignee.
- **Defect Escape Rate**: bugs found post-regression vs in-sprint; trend over time.
- **Execution Time**: average time per test by type; variance (identify slow/flaky cases).

**Blocker Detection Rules** (auto-escalate immediately):

- Test execution hangs >2 min (timeout threshold).
- Integration endpoint returns 5xx or timeout.
- Fixture setup or teardown fails (database seed, auth token, environment state).
- Environment instability detected (e.g., intermittent 503, performance degrSystemtion >50%, DNS resolution delays).

**Corrective Action Triggers** (Phase 4):

- If blocker detected → Escalate immediately.
- If progress falls >20% behind forecast → Reassign; check for skill gaps or unanticipated dependencies.
- If SLA breach (blocker response >2min, triage >30min, fix >4h) → Escalate to QA lead.
- If pass rate drops below baseline (e.g., <85% when sprint expected 95%) → Investigate cluster (common defect? env issue?); escalate if unexplained.

**Definition of Done**: Dashboard open and monitored for duration of test execution. Blockers logged and escalated on detection. No silent SLA breaches.

---

## Phase 4: Escalate

**Inputs**: Blocker detected during Phase 3, or a high-priority issue triage request. Apply issue-triage workflow.

**Outputs**: Triage decision (root cause, corrective action), reassignment plan (if needed), escalation summary (if SLA breach).

**Triage Workflow** (≤30 min):

1. **Classify**: Is this a Bug, Defect, or Improvement? (Read `agentic-qa-core/references/defect-management-doctrine.md` Part 1 if unsure.)
2. **Assign Severity**: Impact × Reproducibility matrix → Critical / High / Medium / Low / Trivial. (See `references/issue-triage-workflow.md` for matrix.)
3. **Assign Priority**: Business ranking (1–5, orthogonal to severity). High-severity + High-priority → escalate immediately.
4. **Route to Assignee**: Match to tester with skill + availability. If assignee currently >120% capacity, reassign to next-available.
5. **Set SLA**: Map severity to SLA (Critical: <1h, High: <4h, Medium: <8h, Low: <24h). Log triage timestamp.
6. **File Issue**: Create Jira Bug / Defect / Improvement, link to parent QA Defect Management epic, set Components, set Priority.

**Corrective Actions** (after triage):

- **Retry** (Flaky Test): If blocker is test harness or transient infra, retry up to 2x with longer timeouts. Log "retry: <reason>" in test notes.
- **Investigate** (Root Cause): If blocker is app defect, file a Bug and pause that test chain until fix validated. Escalate to dev lead if critical.
- **Skip + Document** (Acceptable Risk): If blocker is pre-known env limitation, skip test and document risk in sprint recap. Requires QA lead approval.
- **Escalate** (Infrastructure Outage): If blocker is environment-wide (endpoint down, database unavailable, network outage), escalate to ops/infra team; pause sprint testing; open war room if critical.

**Reassignment Logic**:

- If original assignee over-capacity, reassign to tester with matching skill + lowest current workload.
- If no matching skill available, escalate to QA lead for priority override or scope reduction.
- Update Phase 2 resource plan with new assignments; notify team of changes.

**Definition of Done**: Triage ≤30 min; SLA logged; issue filed (or skip approved); reassignment (if any) communicated; escalation (if any) raised.

---

## Phase 5: Report

**Inputs**: End-of-sprint or end-of-regression-batch test execution. Gather Phase 3 metrics and Phase 4 escalations.

**Outputs**: Execution Report (team velocity, defect escape rate, SLA compliance, recommendations).

**Metrics to Capture**:

- **Team Velocity**: tests executed per hour per tester; overall team throughput (TC/hr).
- **Pass Rate**: % passed (target ≥85% for sprint, ≥95% for regression).
- **Blocker Frequency**: blockers per 100 TC executed. Baseline by env/modality; trend over time.
- **Defect Escape Rate**: bugs found post-release vs found in-sprint. (Post-release = signal of coverage gap or tester skill gap.)
- **SLA Compliance**: % blocker responses <2min, % triages <30min, % high-sev fixes <4h. Red if <90%.
- **Execution Time Variance**: which test types run fastest / slowest? Which individual cases are outliers?
- **Team Workload Balance**: was workload evenly distributed? Which tester(s) bottlenecked?
- **Risk Achieved**: what % of risk coverage was executed? (Risk = test count weighted by criticality.)

**Recommendations Section**:

- Velocity delta: If cycle time overran forecast, why? (Skill gaps, unplanned scope creep, env instability?)
- SLA breaches: If >10% of blockers missed <2min SLA, recommend: escalation process change, more senior responders, automation of common blockers.
- Defect escape analysis: If escape rate >5%, recommend: coverage review (missing risk areas), tester re-training, automation for smoke tests.
- Load balancing: If one tester executed >50% of workload, recommend: skill cross-training, workload pre-planning adjustment.
- Environment: If blocker frequency >10%, recommend: env stability hardening, failover strategy, pre-test smoke check.

**Definition of Done**: Report generated; SLA compliance ≥90% or escalation-worthy gaps documented; recommendations actionable for next sprint.

---

## Mandatory Reading — Load These Before Starting

Before Phase 1, read:

1. `this skill's references/` (4 guides — linked inline above)
2. `agentic-qa-core/references/defect-management-doctrine.md` (Part 1: classification; Part 2: QA-Assignee; Part 4: three-axis model; Part 5: severity→priority)
3. `agentic-qa-core/references/stage-gates.md` (Phase completion gates)

---

## Example Invocations

**Sprint Team Coordination (10-person QA team, 250 test cases, 1-week sprint)**:

```
User: "Manage our QA team for Sprint 15. We have 10 testers (5 UI, 3 API, 2 mobile), 250 manual test cases, regression smoke suite (80 cases), and exploratory charters. Available 40 hours/person/week, minus 2 days for bug retesting. Run all 5 phases."

1. Phase 1: Extract scope from .context/master-test-plan.md (regression epic). Quantify: 250 manual + 80 smoke = 330 cases. Risk distribution: 10 critical, 40 high, 200 medium, 80 low. Team: 5 UI specialists (40h each = 200h), 3 API (30h each = 90h), 2 mobile (20h each = 40h). Total available: 330h. Contingency (20%): 264h. Test workload estimate: 330 × 1h (avg manual) = 330h. Capacity gap: 0. Risk: high (exploratory component). Entry criteria: test cases finalized, environment Staging stable for 48h, team available.

2. Phase 2: Capacity forecast OK (330h workload ≤ 264h available after contingency = AT CAPACITY, 99% utilization). Build DAG: 330 cases, parallel chains (80 smoke cases run first, independent; 250 manual run after smoke passes). Smoke cycle time: 20h (80 cases ÷ 4 parallel testers) = 5h wall-clock. Manual cycle: 250 cases ÷ 9 testers ≈ 28 cases/tester. Cycle time: 28h per tester. Critical path: 5h + 28h = 33h (4 days). Forecast: complete by EOW. Assignments: [UI Test 1 → UI Tester 1 (20h), ...]. Balanced: all testers 95–100% capacity. Rebalance flagged: recommend hiring 1 contractor for risk buffer.

3. Phase 3: Monitor Phase. Dashboard live. Update every 30min. Current state: Smoke cases 30% done (24/80), pass rate 90% (21/24), 2 blockers (endpoint timeout, fixture setup fail), blocker response time 8min (within <2min SLA but trending). SLA status: green. Continue.

4. Phase 4 (Escalate when needed): Blocker 1 (endpoint timeout) → retry with longer timeout → passes on retry 2. Blocker 2 (fixture setup fail) → investigate → discover race condition in DB seed → file Defect against backend → severity High → priority 2 → assign to API Tester 1 (lowest current capacity) → pause dependent manual tests on that module until fix validated → escalate to dev lead (ETA fix?).

5. Phase 5: End of sprint. Metrics: Team velocity 5.8 TC/hr (330 executed in 56.9h). Pass rate 94% (311/330). Blocker frequency 0.6 per 100 TC. Defect escape rate: 2 bugs found post-release vs 15 found in-sprint (escape rate 12%). SLA compliance: 95% (blocker response <2min, triage <30min, high-sev fixes <4h met except 1 cascade). Recommendations: (1) Defect escape above 5% — recommend deeper coverage analysis, (2) Fixture setup blocker recurred — recommend env stability review, (3) Contractor for capacity buffer confirmed as necessary.
```

**Live Bottleneck Resolution (High-Priority Bug Triage)**:

```
User: "Blocker: Environment degrSystemtion on Staging. Critical payment-flow test hangs >5min. My API tester is already at 110% capacity. What do I do?"

Phase 4 fires immediately:
- Triage: Is payment flow a critical path test? YES. Impact: Catastrophic (payment failure). Reproducibility: Consistently (happens on retry). Severity: Critical. Priority: 1.
- Corrective action: Test hang + environment issue = Escalate. Contact ops/infra to assess Staging DB / API gateway. Meantime, Skip that test chain with doc: "Payment flow blocked by Staging infra degrSystemtion, <incident-id>. Resuming when ops confirms recovery."
- Reassignment: If needed after env stabilizes, reassign payment-flow retesting to senior API Tester (not your overloaded tester).
- Dashboard update: Mark payment test as "Blocked-Escalated" in phase 3 dashboard. Show SLA: Escalation time <5min ✓.
```

---

## Glossary of Terms

- **Blocker**: Test cannot proceed due to infrastructure, app defect, or environment issue. Auto-escalated. SLA: <2 min response.
- **Defect Escape Rate**: % bugs discovered post-release (after regression passed). Signals coverage gap or tester skill gap.
- **Phase N Definition of Done**: Gate per `agentic-qa-core/references/stage-gates.md`. Must pass before next phase.
- **Severity** (impact + reproducibility matrix, orthogonal to priority): Critical, High, Medium, Low, Trivial.
- **Priority** (business ranking, 1–5): Orthogonal to severity. High-severity + High-priority = escalate immediately.
- **SLA** (Service Level Agreement): Blocker response <2min, Triage <30min, High-sev fix <4h, Critical fix <1h.
- **Skills Matrix**: Map of each tester → specialties (UI/API/DB/Mobile/Security) + seniority (junior/mid/senior).
- **Test DAG** (Directed Acyclic Graph): Dependency graph of tests. Parallelizable tests (no dependencies) run concurrently; sequential tests (blockers) run serially.
- **Utilization %**: Current capacity % = (hours_assigned ÷ hours_available) × 100. Warn if >120%.
