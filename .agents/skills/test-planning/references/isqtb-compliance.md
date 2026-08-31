# ISQTB Foundation Level Compliance — Test Planning Doctrine

## Overview

This document maps the ISO/IEC/IEEE 29119-3:2013 Test Plan standard (ISQTB Foundation Level) to the `/test-planning` skill workflow. The 10-section structure is **mandatory** for formal Test Plan creation; each section is addressed in phases Phase 1-4 of the skill with specific DoD gates.

**Why ISQTB?** ISQTB is the international standard for test management. It ensures:
- Clear scope boundaries (in-scope vs out-of-scope)
- Explicit objectives and risk coverage
- Resource planning and realistic estimates
- Measurable entry/exit criteria (not vague readiness)
- Documented contingency for risk mitigation
- Traceability from requirements (AC) through test cases to defects

---

## Section 1: Identification — Phase 1, Step 1 (inline, 5 min)

**ISQTB Requirement**: The Test Plan must be uniquely identified and versioned for traceability.

**What to gather**:
- Test Plan ID (format: `TP-<PROJECT>-<YYYY>-<MM>-<SEQ>`, e.g., `TP-PROJ-2026-09-001`)
- Title (e.g., "Feature: User Authentication — Test Plan")
- Author name and email
- Creation date (auto: today's date)
- Version (start at 1.0)
- Related documents (Story key, Risk Register, ATP if present)

**Phase 1 Q&A**:
```
Q: What is the Test Plan ID? (auto-suggest: TP-<project>-<date>-<seq> or user-provided?)
Q: What is the formal title? (e.g., "Feature X — Test Plan" or "Module Y — Test Plan")
Q: Who is authoring this plan? (default: current user)
Q: Related Story, Epic, or Risk Register? (optional links)
```

**Output**: Section 1 written to `.session/test-planning/<scope>/plan.md` §Identification.

**DoD**: Identification complete, Test Plan ID is unique (not duplicated in `.context/test-plans/`).

---

## Section 2: Scope — Phase 1, Step 2 (inline, 10 min)

**ISQTB Requirement**: Explicitly define what IS tested and what IS NOT, and why.

**Why scope matters**:
- Prevents scope creep (out-of-scope requests stay out)
- Clarifies risk assumptions (e.g., "OAuth is out-of-scope, owned by separate sprint")
- Enables exit criteria definition (scope bounds = success metrics)

**What to gather**:

1. **Features in-scope**: List the capabilities under test (from Story AC or user input).
   - Example: `["login", "password_reset", "two_factor_auth"]`

2. **Features out-of-scope**: Explicitly list what's NOT tested (and where it's owned, if anywhere).
   - Example: `["oauth_social": "owned by separate feature spike", "sso": "enterprise feature, tested separately"]`

3. **Scope statement** (1-2 sentences): Business-language summary.
   - Example: "This Test Plan verifies user authentication flows: login, password reset, 2FA. Out-of-scope: social login and SSO, owned by other initiatives."

**Phase 1 Q&A**:
```
Q: What are the features in-scope for this Test Plan? (list them, or read from Story AC)
Q: What features are explicitly out-of-scope? Why? (e.g., owned by another sprint, future phase, etc.)
Q: Write a 1-2 sentence scope statement summarizing the above.
```

**Source data**:
- Story AC (if real HU scope)
- Risk Register (if available — scopes may exclude high-risk items explicitly)
- User input (if standalone or fictional HU)

**Output**: Section 2 written to `.session/test-planning/<scope>/plan.md` §Scope.

**DoD**: Scope statement is clear and unambiguous; in-scope and out-of-scope items are distinct; every out-of-scope item names an owner (or is marked "future phase").

---

## Section 3: Objectives — Phase 1, Step 3 (inline, 5-10 min)

**ISQTB Requirement**: Define the high-level goals of testing. Answer: "Why are we testing this?"

**Types of objectives** (per ISQTB + risk-based testing):
- **Conformance**: Verify acceptance criteria are met (every Test Plan has this)
- **Risk coverage**: Identify and test high-risk scenarios (security, data loss, performance)
- **Quality attributes**: Usability, accessibility, performance, compatibility, maintainability
- **Defect detection**: Find bugs before release
- **Risk mitigation**: Prove mitigations for known risks work

**Phase 1 Q&A**:
```
Q: What is the primary objective? (default: AC conformance)
Q: Are there security/performance/usability concerns to test for?
Q: Are there known risks from the Risk Register to mitigate?
Q: What does success look like? (e.g., 100% AC coverage, no Critical defects, performance > 200 req/s)
```

**Example objectives**:
```
- Verify acceptance criteria #1-4 are fully met
- Identify boundary conditions: min/max field lengths, rate limiting
- Assess security posture: password masking, CSRF token, session timeout
- Verify compatibility: modern browsers (Chrome, Safari, Firefox)
- Ensure usability: error messages are clear, recovery flows intuitive
```

**Output**: Section 3 written as a bulleted list to `.session/test-planning/<scope>/plan.md` §Objectives.

**DoD**: ≥3 objectives listed; primary objective (AC conformance) is present; risk/quality objectives align with known risks in Risk Register (if present).

---

## Section 4: Testing Approach — Phase 1, Step 4 (inline, 15-20 min)

**ISQTB Requirement**: Explain HOW testing will be done and WHICH techniques apply.

**Part 1: Test-design techniques** (per agentic-qa-core/test-design-doctrine.md)

Techniques are **triggered by characteristics of the feature**, not arbitrary:

| Technique | When to apply | Example |
|-----------|---------------|---------|
| **Equivalence Partitioning (EP)** | Always | Partition email inputs: valid / invalid format / empty |
| **Boundary Value Analysis (BVA)** | Ranges, limits, lengths, date windows exist | Password: min 8 chars, max 128 chars → test 7, 8, 127, 128 |
| **State-Transition** | Stateful entities (login flow, order status) | States: Unauthenticated → Authenticated → Session-Expired |
| **Decision Table** | 2+ independent conditions interact | Conditions: role + department + tenure → 8 combinations |
| **Pairwise** | 3+ combinable factors | Factors: browser + OS + screen size → reduce from 27 → 9 pairs |
| **Error Guessing** | Domain knowledge of likely bugs | Auth bypass via token tampering, XSS in email, SQL injection |

**Phase 1 Q&A** (load test-design-doctrine before asking):
```
Q: Which test-design techniques apply? (EP always; BVA if ranges exist; State-Transition if stateful; etc.)
Q: How will you derive test cases from acceptance criteria? (technique-by-technique walkthrough)
Q: What common bugs should we guard against? (error guessing)
```

**Output**: Document techniques + reasoning in Section 4.Techniques.

**Part 2: Automation strategy** (classification breakdown)

Determine the split: Candidate (automate) vs Manual vs Deferred.

**Phase 1 Q&A**:
```
Q: Which test cases are good automation candidates? (rules: repeatable, data-driven, no human judgment needed)
Q: Which require manual testing? (UX feedback, visual design, accessibility, exploratory follow-up)
Q: Which are Deferred? (performance, cross-browser, owned by app-level suites)
Q: What % automation are we aiming for? (typical: 60-80%)
```

**Automation verdict rules** (per test-documentation/references/test-design-doctrine.md):
- **Candidate**: Repeatable, deterministic, data-driven, no human judgment. Examples: login validation, API contract testing, happy-path flows.
- **Manual**: Requires human judgment, visual assessment, accessibility inspection. Examples: UX clarity, error message tone, color contrast, mobile responsiveness.
- **Deferred**: Owned by another suite (performance, cross-browser, security scanning) or requires env setup beyond scope. Examples: perf regression (perf suite), XSS (SAST suite).

**Output**: Section 4.Automation_Strategy written with total TC count and breakdown.

**Part 3: Priority order** (risk-based)

**Phase 1 Q&A**:
```
Q: Which are the highest-risk test cases? (test those first)
Q: Should we use risk-based prioritization or just follow AC order?
Q: Known risks from the Risk Register that map to TCs?
```

**Example risk mapping**:
```
Critical: Auth bypass via token manipulation → TC-005, TC-006 (Candidate, test first)
High: Session hijacking → TC-007, TC-008 (Candidate, test day 1)
High: Password exposed in logs → TC-012 (Manual, visual inspection)
Medium: Rate limiting bypass → TC-013, TC-014 (Candidate, test day 2)
```

**Output**: Section 4.Priority_Order written with risk-to-TC mapping.

**DoD**: ≥3 techniques listed with rationale; automation breakdown totals 100%; top 5 risk items named with corresponding TCs; written approach is internally consistent (e.g., if "2 state-transition tests needed" is stated, Phase 3 TC design must include exactly 2 State-Transition TCs).

---

## Section 5: Resources — Phase 2 (formal mode only; inline, 15 min)

**ISQTB Requirement**: Identify people, environments, tools, and effort needed.

**Phase 2 Q&A**:
```
Q: Who will execute this test plan? (names, roles, hours per person)
Q: Which environments are available? (dev, staging, prod — list URLs, data readiness, reset capability)
Q: Which tools do we need? (Playwright, Postman, Chrome DevTools, etc.)
Q: Estimated effort in hours? (sum person-hours, add contingency 10-20%)
Q: Calendar duration? (effort_hours / avg_parallel_contributors → calendar_days)
```

**Output**: Section 5 written with team roster, environments, tools, effort breakdown, contingency.

**DoD**: All three testers named; total effort ≥16 hours and ≤160 hours (sanity check); contingency is 10-20% of base effort; calendar duration is 3-10 working days (typical Test Plan sprint window).

---

## Section 6: Schedule — Phase 2 (formal mode only; inline, 10 min)

**ISQTB Requirement**: Timeline with milestones and dependencies.

**Phase 2 Q&A**:
```
Q: When does testing start? (date)
Q: When must testing finish? (date)
Q: What are the key milestones? (smoke test pass, functional complete, manual complete, defect triage, final sign-off)
Q: What dependencies exist? (build deployment, staging env stability, test data availability)
```

**Example milestones**:
```
Day 1: Smoke test (login happy path) — GREEN gate
Day 2: Functional tests complete
Day 3: Manual tests complete
Day 4: Defect triage and dev fixes
Day 5: Final regression pass, report sign-off
```

**Output**: Section 6 written with start/end dates and milestone table.

**DoD**: Test window is 3-10 working days; ≥4 milestones defined; each milestone has a clear dependency or gate condition.

---

## Section 7: Test Items — Phase 3 (inline, 30-60 min)

**ISQTB Requirement**: What is being tested — acceptance criteria, test cases, risks. Traceability matrix.

**Part 1: Read and map acceptance criteria** (Phase 3, Step 1)

Load Story AC (if real HU) or user-provided requirements.

**Phase 3 Q&A**:
```
Q: What are the acceptance criteria? (list or fetch from Story)
Q: For each AC, how many test cases will you design? (e.g., AC-1 → 2 TCs; AC-2 → 3 TCs)
```

**Part 2: Derive test cases using techniques** (Phase 3, Step 2-3)

For each AC, apply the techniques listed in Section 4. See manual-tc-design-guide.md for full process.

**Example AC → TC derivation**:
```
AC-1: User can log in with valid email + password
  Technique: EP + BVA
  Derived TCs:
    TC-001: valid email + valid password → login success (EP partition: valid/valid)
    TC-002: valid email + wrong password → login fail (EP partition: valid/invalid)
    TC-003: invalid email format + valid password → validation error (EP partition: invalid/valid)
    TC-004: boundary case: 8-char password (min valid) → login success (BVA)
    TC-005: boundary case: 7-char password (below min) → validation error (BVA)
```

**Part 3: Build traceability matrix**

Map AC ↔ TC ↔ Risk:

```yaml
traceability_matrix:
  - ac: "AC-1"
    tcs: ["TC-001", "TC-002", "TC-003", "TC-004", "TC-005"]
    risks: ["R-001: Auth bypass", "R-002: Brute force"]
  - ac: "AC-2"
    tcs: ["TC-006", "TC-007"]
    risks: ["R-002: Brute force"]
  ...
```

**Output**: Section 7 written with traceability matrix (AC ↔ TC ↔ Risk).

**DoD**: ≥1 TC per AC (floor); ≥1 risk-specific TC; total TC count = expected from Section 4 (Automation Strategy).

---

## Section 8: Deliverables — Phase 2 (formal mode only; inline, 5 min)

**ISQTB Requirement**: What artifacts will be produced? When? Who owns them?

**Standard deliverables**:
1. **Test Plan document** (this YAML, exported as PDF/HTML/Markdown)
2. **Test Execution Report** (test run results per TC per environment)
3. **Defect Report** (bugs found, severity, status, linked TCs)
4. **Traceability Matrix** (AC ↔ TC ↔ Risk ↔ Defect)
5. **Coverage Report** (% AC coverage, % technique coverage, automation %%)

**Phase 2 Q&A**:
```
Q: Which of these 5 standard deliverables are required? (usually all 5)
Q: Any additional deliverables? (e.g., performance profile, accessibility audit)
Q: Who owns each? (QA Engineer, QA Lead, etc.)
```

**Output**: Section 8 written as a table with deliverable name, description, owner, due date.

**DoD**: ≥4 of 5 standard deliverables listed; each has an owner and due date; due dates are before or on Test Plan end date (Section 6).

---

## Section 9: Entry / Exit Criteria — Phase 2 (formal mode only; inline, 15 min)

**ISQTB Requirement**: When can testing start (entry) and finish (exit)?

**Entry criteria** are gates that must be TRUE before testing starts. If any are FALSE, STOP and escalate.

**Phase 2 Q&A**:
```
Q: What must be true before testing starts? (Story ready for QA? Build deployed? Env stable? Data loaded?)
Q: What conditions would block testing? (env down, missing credentials, AC unclear)
Q: What does "ready" mean? (define operationally, not vaguely)
```

**Example entry criteria**:
- Story status: "Ready for QA" (not "In Progress")
- Acceptance criteria clearly defined and approved
- Staging environment stable (no outages last 24 hours)
- Build deployed to staging (version matches commit hash)
- Test user accounts created and credentials in password manager
- All team members available (no competing commitments)

**Exit criteria** are gates that must be TRUE before testing is considered done. Tie to objectives.

**Phase 2 Q&A**:
```
Q: What does "testing is done" mean? (100% TCs executed? All defects closed? Coverage target met?)
Q: What defect levels can we release with? (Critical: ZERO; High: all fixed or justified; Medium/Low: acceptable backlog)
Q: What coverage must we achieve? (% AC covered, % automation pass rate, % risk coverage)
```

**Example exit criteria**:
- All test cases executed (pass/fail recorded in TMS)
- All Candidate test cases automated and passing
- All Critical-severity defects closed and re-tested
- ≥80% of High-severity defects closed (remainder in backlog with justification)
- Test Execution Report signed off by QA Lead
- Traceability matrix complete and reviewed

**Suspension criteria** (optional but recommended): Conditions that pause testing pending resolution.

**Example suspension criteria**:
- Staging environment down >30 minutes
- Critical blocker discovered affecting >50% of tests
- Test data lost or corrupted

**Output**: Section 9 written with entry criteria, exit criteria, suspension/resumption criteria.

**DoD**: ≥3 entry criteria; ≥5 exit criteria; each criterion is operational (testable, not vague); exit criteria align with Section 3 Objectives (e.g., if objective is "100% AC coverage", exit criterion must include "100% AC coverage achieved").

---

## Section 10: Risks & Contingencies — Phase 1, Step 5 (inline, 10-15 min)

**ISQTB Requirement**: Known risks to testing. Mitigation and contingency strategies.

**Phase 1 Q&A**:
```
Q: What could go wrong during testing? (env downtime, missing data, critical bug, staff unavailability)
Q: How likely is each risk? (Probability: High/Medium/Low)
Q: What's the impact if it happens? (Impact: High/Medium/Low)
Q: How can we prevent it? (Mitigation: proactive actions)
Q: If it happens anyway, what's the fallback? (Contingency: reactive actions)
```

**Example risk template**:

```yaml
- risk_id: "R-001"
  description: "Staging environment downtime"
  probability: "High"  # happened 2-3x last sprint
  impact: "High"  # blocks all testing
  mitigation: "Coordinate with Ops; keep dev env as fallback"
  contingency: "Extend test window by 1 day; reduce scope to Critical items only"

- risk_id: "R-002"
  description: "Critical bug discovered late (day 4 of 5)"
  probability: "Medium"
  impact: "Medium"  # delays sign-off
  mitigation: "Run smoke tests on day 1; prioritize Critical-path TCs"
  contingency: "Accept 1 Critical defect if root cause documented"
```

**Output**: Section 10 written with risk table (ID, description, probability, impact, mitigation, contingency).

**DoD**: ≥3 risks identified; each has mitigation and contingency; at least one risk is tied to a known event (e.g., "env downtime" happened 2x last sprint, not hypothetical).

---

## Integration with Test Planning Workflow

### Phase 1 → Sections 1-4, 10

Phase 1 gathers Sections 1-4 (Identification, Scope, Objectives, Approach) and Section 10 (Risks). This is the **scope and strategy phase**.

**PHASE 1.5 CHECKPOINT**: Surface Sections 1-4, 10 to user. Ask: "Are the scope, objectives, approach, and risks correct?" If NO, iterate Phase 1. If YES, proceed to Phase 2.

### Phase 2 → Sections 5-9 (formal mode only)

Phase 2 gathers Sections 5-9 (Resources, Schedule, Deliverables, Entry/Exit, Risks). This is the **resource and planning phase**.

**PHASE 2.5 CHECKPOINT**: Surface Sections 5-9 to user. Ask: "Are resources, schedule, and entry/exit criteria correct?" If NO, iterate Phase 2. If YES, proceed to Phase 3.

### Phase 3 → Section 7 + Section 10+ (manual TCs)

Phase 3 designs manual test cases (Section 7 test items + Section 10+ manual TCs). This is the **test design phase**.

**PHASE 3.5 CHECKPOINT**: Surface TC count and classification breakdown. Ask: "Are the test cases correct? Proceed to TMS creation?" If NO, iterate Phase 3. If YES, proceed to Phase 4.

### Phase 4 → TMS artifact creation (real HU) or local cache (fictional HU)

Phase 4 writes the complete ISQTB Test Plan to the TMS (or caches locally for fictional HU).

---

## Compliance Verification Checklist

Use this checklist after Phase 4 to verify ISQTB compliance:

- [ ] **Section 1**: Test Plan ID is unique; title is descriptive; author and date present
- [ ] **Section 2**: In-scope and out-of-scope features clearly listed; scope statement is 1-2 sentences; every out-of-scope item names an owner or phase
- [ ] **Section 3**: ≥3 objectives; primary objective (AC conformance) present; risk/quality objectives listed
- [ ] **Section 4**: ≥3 techniques with rationale; automation breakdown totals 100%; top 5 risks named with TC mapping
- [ ] **Section 5**: Team roster, environments, tools, effort (total hours), contingency (10-20%)
- [ ] **Section 6**: Start/end dates; ≥4 milestones; each milestone has a gate/dependency
- [ ] **Section 7**: Traceability matrix with AC ↔ TC ↔ Risk; total TC count matches Section 4 expected count
- [ ] **Section 8**: ≥4 of 5 standard deliverables; each has owner and due date
- [ ] **Section 9**: ≥3 entry criteria; ≥5 exit criteria; each criterion is operational; exit criteria align with Section 3 objectives
- [ ] **Section 10**: ≥3 risks; each has probability, impact, mitigation, contingency

**Pass**: All checkboxes ticked → Test Plan is ISQTB Foundation Level compliant.

---

## References

- **ISO/IEC/IEEE 29119-3:2013** — International standard for test management (Section 6.4: Test Plan)
- **ISQTB Foundation Level Syllabus** — Learning objectives for test planning
- **agentic-qa-core/test-design-doctrine.md** — Test-design techniques (EP, BVA, State-Transition, Decision Table, Pairwise)
- **test-documentation/references/jira-test-management.md** — TMS field mappings for ISQTB sections
- **test-planning/SKILL.md** — This skill's workflow and phase definitions
