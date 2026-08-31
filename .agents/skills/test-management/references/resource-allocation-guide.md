# Resource Allocation Guide — Capacity Planning & Team Assignment

Establishes the team capacity model, skills-matrix construction, and assignment algorithm per ISTQB CTAL-TM Phase 2.

---

## Team Modality: Homogeneous vs Heterogeneous

**Homogeneous Model** (single skill pool, e.g., "all testers can run any test"):
- Best for: small teams (<5), uniform test modality (manual smoke suite only).
- Capacity calculation: straightforward sum of available hours.
- Assignment: round-robin or greedy (assign to lowest-current-workload tester).
- Risk: skill gaps hidden until execution; no specialization leverage.

**Heterogeneous Model** (multi-specialty teams with UI/API/DB/Mobile/Exploratory specialists):
- Best for: mid-to-large teams (5+), mixed test modality (UI + API + exploratory), or long-running regression.
- Capacity calculation: per-specialty bucket (e.g., 200h available for UI testers, 100h for API, 50h for DB).
- Assignment: match test type to specialty; balance within specialty (no UI tester >120%).
- Risk: specialization can bottleneck (e.g., only 1 DB expert, heavily booked). Mitigation: cross-training queue.

**Decision**: Determine modality upfront. Heterogeneous requires building the skills matrix (see below). Homogeneous is faster for small scope but limits scalability.

---

## Skills Matrix Construction

A **skills matrix** maps each tester → specialties and seniority level.

**Format** (spreadsheet or YAML):

```yaml
team:
  - name: Alice
    specialties: [UI, Mobile]
    seniority: senior
    hours_available_per_week: 40
    current_utilization_pct: 45  # already committed to other work
    
  - name: Bob
    specialties: [API, DB]
    seniority: mid
    hours_available_per_week: 40
    current_utilization_pct: 60
    
  - name: Charlie
    specialties: [Exploratory, Security]
    seniority: junior
    hours_available_per_week: 30
    current_utilization_pct: 10
```

**Specialties** (adjust per your tech stack; these are typical):
- **UI/Frontend**: Playwright, Cypress, or Selenium scripts; visual regression; accessibility; mobile UI.
- **API/Backend**: REST/GraphQL endpoint testing; authentication flows; contract testing; performance baselines.
- **Database**: Schema validation; data integrity; seed/fixture setup; SQL query verification.
- **Mobile**: iOS/Android native; responsive layouts; touch/gesture; platform-specific defects.
- **Exploratory**: Risk-based testing; charter-driven sessions; unusual edge cases; user workflows.
- **Security**: OWASP top-10 checks; auth/authn; encryption; injection; access control.
- **Performance**: Load testing; stress testing; memory/CPU profiling; latency SLA validation.

**Seniority Levels**:
- **Senior**: 5+ years; can own complex test suites, mentor juniors, triage ambiguous defects, adjust scope on the fly.
- **Mid**: 2–5 years; reliable execution of standard test cases, identifies blockers, some mentoring.
- **Junior**: <2 years; executes straightforward test cases under supervision, escalates novel issues.

**Why it matters**: Assign senior testers to critical-path, complex, or high-risk tests. Use juniors for straightforward cases and smoke suites. Pair junior+mid for cross-training.

---

## Capacity Forecast Calculation

**Formula**:

```
Available Hours = (team_size × hours_per_person_per_week × weeks) × (1 − current_utilization_pct) − contingency_buffer

Contingency Buffer = Available Hours × 20%   (typical; adjust if sprints have history of surprises)

Usable Capacity = Available Hours − Contingency Buffer
```

**Example** (5 testers, 1-week sprint):
- Team: Alice (40h, 45% used), Bob (40h, 60% used), Charlie (30h, 10% used), Dana (40h, 50% used), Eve (40h, 30% used).
- Available (unused) hours: (40×55%) + (40×40%) + (30×90%) + (40×50%) + (40×70%) = 22 + 16 + 27 + 20 + 28 = 113h.
- Contingency (20%): 113h × 20% = 22.6h → round to 23h.
- **Usable Capacity: 90h** (113h − 23h).

**Compare to Test Workload**:

```
Test Workload = Σ(test_case_i × avg_hours_per_case_by_type_i)

Examples of avg_hours_per_case:
- Manual smoke test (happy-path): 0.25–0.5h
- UI regression (multi-step): 0.5–1.5h
- API endpoint test (single endpoint): 0.25–0.75h
- Exploratory session (charter-driven): 2–4h
- Mobile app test (responsive check): 1–2h
- Database integrity test: 0.5–1h
- Security/OWASP check: 1–3h
```

**Example Workload** (sprint with 80 smoke + 150 regression + 20 exploratory):
- Smoke: 80 × 0.5h = 40h
- Regression: 150 × 1h = 150h
- Exploratory: 20 × 2.5h = 50h
- **Total Workload: 240h**

**Capacity Gap Analysis**:
- Usable Capacity 90h vs Workload 240h → **Over-allocated by 150h (266% overrun)**.
- **Decision required**: Descope (remove 150h worth of tests), hire temp staff, or extend sprint (not recommended — changes timeline).
- In this example, recommend: keep smoke (40h) + critical regression (50h, prioritized) = 90h fit within capacity. De-prioritize remaining regression for next sprint.

---

## Assignment Algorithm

**Goal**: Distribute test cases among team members, respecting skill match + workload balance, such that no tester exceeds 120% utilization.

**Step 1**: Sort test cases by priority (critical → high → medium → low) and by type (UI / API / DB / Exploratory). This ensures high-risk tests get assigned first (to most-available testers).

**Step 2**: For each test case (in priority order):
1. Identify required specialty (e.g., "API endpoint test" needs API-capable tester).
2. Find testers with that specialty. Filter out testers at >100% utilization.
3. Among remaining candidates, pick the one with lowest current assignment (workload %).
4. Assign test to that tester. Increment their workload.
5. If all testers with the required specialty are >100% utilization, escalate: "No available API tester for this case" → flag for priority override or descope.

**Step 3** (load balancing check): After all assignments, verify no tester is >120% utilization. If one is, consider:
- Reassigning some of their tests to other testers (if specialties match).
- Splitting a complex test into smaller sub-cases (if possible).
- Escalating for prioritization or scope reduction.

**Example** (heterogeneous team):

```
Team (after Step 0):
- Alice (UI): 0h assigned, 22h available (55% of 40h minus 10% current)
- Bob (API): 0h assigned, 16h available
- Charlie (Exploratory): 0h assigned, 27h available

Tests (sorted by priority):
1. TC-001: Critical path (UI) — 1.5h
2. TC-002: API integration (API) — 0.75h
3. TC-003: Smoke (UI) — 0.5h × 5 cases = 2.5h total

Assignments:
- TC-001 → Alice (1.5h). Alice now 7% utilized (1.5/22).
- TC-002 → Bob (0.75h). Bob now 5% utilized.
- TC-003 → Alice (2.5h total). Alice now 18% utilized (4h/22h).

Final Utilization: Alice 18%, Bob 5%, Charlie 0%. Balanced ✓. All <120%.
```

---

## Skill Pairing & Cross-Training

**Pairing Strategy** (junior + senior on same test):
- Best for: onboarding, mentoring, complex test cases, high-risk paths.
- Cost: 1.5x–2x execution time per paired test (both testers needed).
- Benefit: junior learns; senior can triage ambiguities; escalation risk reduced.
- Example: "TC-005: Payment flow" → pair Junior Charlie with Senior Alice. Execution time 1.5 + 1.5 = 3h (if parallel). Valuable for critical-path tests.

**Cross-Training Queue** (addressing specialization bottlenecks):
- If only 1 API tester and they're bottlenecked, schedule 1 mid-level tester for "API fundamentals" pairing (6h over 2 weeks). After training, that tester can handle 40% of API workload, freeing up the expert.
- Document training in Phase 2 output: "API Tester Bob paired with Charlie for cross-training. Expected capacity gain: +15h/week by Sprint 17."

---

## Parallel Execution Strategy

**Test Dependency Graph** (DAG):
- Tests with no dependencies run in parallel.
- Tests with dependencies (e.g., "Test B waits for Test A's result") serialize.
- Critical path = longest chain of dependent tests = determines minimum cycle time.

**Example DAG** (smoke suite):

```
Test-A (setup, 0.5h) 
  ↓ (depends on)
Test-B (happy path, 1h) 
  ↓ (depends on)
Test-C (edge cases, 1h)

Critical path: 0.5h + 1h + 1h = 2.5h wall-clock (if run serially by 1 tester).

Parallel breakdown:
- If 2 testers available: Test-A runs on Tester1 (0.5h). While A runs, Tester2 does unrelated Test-D (1h parallel). Test-B starts after A finishes (1h), concurrent with remainder of Test-D. Wall-clock time: max(0.5, 1) + 1 = 1.5h. **50% cycle time reduction**.
```

**Load Balancing for Parallel Execution**:
- Calculate critical path length (longest dependency chain).
- Assign non-dependent tests to "parallel lanes" (other testers) to fill idle time.
- Rebalance if one lane is behind baseline (>20% slower than forecast).

---

## Escalation Triggers (Phase 2 → Phase 1 Feedback)

**Over-Allocation Warning**:
- If Workload > Usable Capacity × 120%, escalate to QA lead: "Sprint scope (240h) exceeds capacity (90h) by 166%. Recommend descope 150h or hire 2 contractors."

**Specialization Bottleneck Warning**:
- If >1 critical test requires a specialty with only 1 available tester at >100% utilization: "Only 1 API tester (Bob at 110% capacity) can execute 20 API tests. Recommend: cross-train mid-level tester or descope 10 tests."

**Skill Gap Warning**:
- If test type (e.g., mobile security testing) has no tester with matching specialty: "No tester has both Mobile + Security specialties. Recommend: hire contractor, pair external specialist with internal team, or defer mobile-security tests."

---

## Sizing Guidelines (Historical Baselines)

Use these as starting estimates if your org hasn't built a history:

- **Smoke tests** (happy path, known good path): 0.25–0.5h per case.
- **Functional regression** (multi-step, ACs from sprint): 0.75–1.5h per case.
- **Edge case / boundary** (EP, BVA): 1–2h per case.
- **Exploratory charters** (risk-based, open-ended): 2–4h per session.
- **Mobile tests** (responsive, gesture, platform-specific): 1–2h per case.
- **API endpoint tests** (single endpoint, auth + payload permutations): 0.5–1h per case.
- **Database integrity checks** (seed, query, data consistency): 0.5–1h per case.
- **Security/OWASP spot checks** (XSS, injection, auth): 1–3h per check.
- **Performance/load baseline** (latency, throughput, stress): 2–4h per scenario.

**Adjust based on team seniority and complexity**:
- Senior team, well-documented feature → multiply by 0.7–0.8 (faster).
- Junior team, new/complex feature → multiply by 1.2–1.5 (slower).

---

## Contingency Buffer Rationale

Default 20% contingency accounts for:
- **Flaky tests** (2–5% of cases require retry).
- **Unexpected defects** (discovery during test execution adds investigation time).
- **Environment instability** (timeouts, network glitches, deployment issues).
- **Tester sick leave** (unplanned absence mid-sprint).
- **Scope creep** (urgent tests added mid-sprint).

**Adjust contingency** based on historical risk:
- Stable environment, predictable scope → 15% contingency.
- Volatile environment, exploratory scope → 25–30% contingency.
- First sprint with new team → 30% contingency.

---

## Reference: Capacity Template (YAML)

```yaml
phase_2_capacity_plan:
  sprint_identifier: "Sprint 15"
  sprint_dates: "2026-09-02 to 2026-09-13"
  weeks: 2
  
  team:
    - name: "Alice"
      specialty: "UI"
      seniority: "senior"
      hours_per_week: 40
      current_utilization_pct: 45
      hours_available: 22
    # ... (rest of team)
  
  capacity_summary:
    total_team_hours: 113
    contingency_buffer_pct: 20
    contingency_buffer_hours: 22.6
    usable_capacity_hours: 90
  
  test_workload:
    - type: "smoke"
      count: 80
      avg_hours_per_case: 0.5
      total_hours: 40
    - type: "regression"
      count: 150
      avg_hours_per_case: 1
      total_hours: 150
    - type: "exploratory"
      count: 20
      avg_hours_per_case: 2.5
      total_hours: 50
    
    total_workload_hours: 240
  
  capacity_gap_analysis:
    status: "OVER-ALLOCATED"
    gap_hours: -150
    gap_pct: 166
    recommendation: "Descope 150h of regression tests (defer to Sprint 16) or hire 2 contractors."
  
  parallel_execution:
    critical_path_hours: 10
    critical_path_tests: ["TC-001", "TC-005", "TC-010"]
    parallel_lanes: 5
    expected_cycle_time_wall_clock_hours: 20
  
  assignments:
    - test_id: "TC-001"
      assigned_to: "Alice"
      hours: 1.5
      specialty_match: "UI ✓"
      priority: "Critical"
    # ... (rest of assignments)
```

This template becomes the source of truth for Phase 2 resource decisions and Phase 3 progress tracking.
