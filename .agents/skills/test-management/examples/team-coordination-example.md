# Team Coordination Example — 10-Person QA Team, 500 Test Cases, 2-Day Regression

A complete walkthrough of all 5 phases of test-management for a realistic scenario: regression testing of a payment platform across 2 days with a multi-specialty team.

---

## Scenario Setup

**Context**:
- **Product**: E-commerce payment platform.
- **Sprint**: Post-release regression (v2.5.0 shipped to Production yesterday).
- **Objective**: Verify no regressions in payment flow, user management, and order processing.
- **Team**: 10 testers, mixed specialties.
- **Test Scope**: 500 manual test cases (80 smoke, 200 functional, 150 edge-case, 70 exploratory).
- **Timeline**: 2 business days (Monday–Tuesday), 9 AM–6 PM both days.
- **Environment**: Staging (mirrors Production; stable for 48h).

---

## Phase 1: Plan (Monday 9:00–10:00 AM)

**Input**: User provides team roster, regression objectives, and test scope.

**Team Composition** (skills matrix):

| Name | Specialty | Seniority | Hours/Week | Current Util | Available |
|------|-----------|-----------|-----------|-------------|-----------|
| Alice | UI, Payment | Senior | 40h | 30% | 28h |
| Bob | API, Backend | Senior | 40h | 40% | 24h |
| Charlie | Database, Fixture | Mid | 40h | 50% | 20h |
| Diana | Mobile, Responsive | Mid | 40h | 60% | 16h |
| Eve | Exploratory, Risk | Senior | 40h | 25% | 30h |
| Frank | API, Automation | Junior | 30h | 70% | 9h |
| Grace | UI, Smoke | Junior | 30h | 50% | 15h |
| Henry | API, Integration | Mid | 40h | 55% | 18h |
| Ivy | Database, Reporting | Junior | 20h | 80% | 4h |
| Jack | Exploratory, Charters | Mid | 30h | 40% | 18h |

**Total Available Capacity**: (28 + 24 + 20 + 16 + 30 + 9 + 15 + 18 + 4 + 18) = **182h** over 2 days.

**Test Scope Analysis**:

| Test Type | Count | Avg Hrs/Case | Total Hrs | Specialty |
|-----------|-------|-------------|-----------|-----------|
| Smoke | 80 | 0.25h | 20h | UI-Smoke, API-basic |
| Functional | 200 | 0.75h | 150h | UI, API, DB |
| Edge-case | 150 | 1.2h | 180h | API, DB, Risk |
| Exploratory | 70 | 2h | 140h | Exploratory, Risk |
| **Total** | **500** | **0.87h avg** | **490h** | |

**Capacity vs Workload**:
- Workload: 490h
- Available capacity: 182h
- Gap: **308h over-allocated (269% overrun)**

**Phase 1 Conclusion**:
- Risk profile: HIGH. Cannot execute full scope in 2 days.
- Recommendation: Prioritize smoke (20h) + critical functional (100h) + edge-cases on payment flow (80h) = 200h fit within capacity.
- De-prioritize: non-payment functional (100h), low-risk exploratory (70h). Defer to Sprint 16 or post-release phase.
- **Revised Scope**: 200h (smoke, critical payment, critical edge-cases) = within 182h capacity ✓ with minor contingency buffer.

**Entry Criteria for Phase 2**:
- ✅ Team roster finalized.
- ✅ Test scope prioritized (200h revised scope).
- ✅ Staging environment stable (verified at 9:00 AM; no 5xx, latency <200ms).
- ✅ Critical path identified: Payment initiation → Processing → Confirmation.

---

## Phase 2: Resource Allocate (Monday 10:00–11:30 AM)

**Build Capacity Forecast**:

Revised workload (200h) fits within available capacity (182h) at 110% utilization (tight, acceptable for 2-day sprint).

**Assign Tests by Specialty**:

```
UI-Smoke Tests (20h, 80 cases):
  → Assign to Grace (UI-Smoke specialist, 15h available)
  → 5h overflow → assign to Alice (20% of 28h available)
  Assignment: Grace (15h), Alice (5h) ✓

API-Functional (80h, ~100 cases):
  → Assign to Bob (API-Senior, 24h), Henry (API-Mid, 18h), Frank (API-Junior, 9h)
  → Assignment: Bob (24h), Henry (18h), Frank (9h) = 51h assigned
  → 29h still needed → split with exploratory (handled below) ✓

Database-Critical (40h, ~50 cases):
  → Assign to Charlie (DB-Mid, 20h), Ivy (DB-Junior, 4h)
  → 16h overflow → Alice (10% of 28h available, after UI allocation)
  → Assignment: Charlie (20h), Ivy (4h), Alice (16h) ✓

Edge-Case Payment (80h, ~70 cases):
  → Assign to Alice (payment specialist, remaining 7h), Eve (exploratory-risk, 30h), Jack (exploratory, 18h)
  → Assignment: Alice (7h), Eve (30h), Jack (18h), Bob (25h for high-risk API) = 80h ✓

Exploratory Charters (remaining time):
  → Eve (exploratory-senior, 0h remaining), Jack (0h remaining)
  → Defer exploratory overflow to Sprint 16 ✓

Final Assignments:
  - Alice: 5h (UI-Smoke) + 16h (DB) + 7h (Payment edge) = 28h ✓ 100%
  - Bob: 24h (API-Functional) + 25h (Payment edge-API) = 49h ⚠️ OVERLOAD (>120% of 24h available)
```

**Rebalance Alert**: Bob is over-capacity. Shift 15h of his API-edge cases to Henry (available 18h, currently 18h assigned = 36h total). Henry now at 36h (150% of 18h). Escalate for override: "High-risk payment tests need senior expertise (Bob); recommend short-term capacity exception or pair Bob+Henry for high-risk cases."

**Parallel Execution DAG**:

```
Day 1 (9 AM–6 PM):
  Parallel Lane 1 (Smoke + UI-Functional): Alice (5h), Grace (15h) 
    → Runtime: max(5, 15) = 15h wall-clock (Alice + Grace in parallel)
  
  Parallel Lane 2 (API-Functional): Bob (24h), Henry (18h), Frank (9h)
    → Runtime: distribute 51h across 3 testers in parallel
    → Wall-clock: ~15h (3 testers in parallel, 17h each avg) ✓
  
  Parallel Lane 3 (Database-Core): Charlie (20h), Ivy (4h)
    → Runtime: ~10h (2 testers in parallel) ✓
  
  Critical Path (Payment): Alice (7h edge-case) ← depends on smoke/api passing
    → Smoke (Lane 1: 15h) → API (Lane 2: 15h) → Payment edge (Alice: 7h)
    → Total critical path: 15h + 15h + 7h = 37h (sequential dependency)
    → BUT: testers are in parallel lanes; critical path is FEATURE-level, not tester-level
    → Wall-clock: 15h (Day 1 smoke/API) + 7h (Day 1 evening edge-case) = 22h
    → Forecast: Complete all 200h tests by end of Day 1 evening (6–8 PM) ✓

Day 2 (9 AM–6 PM):
  → Buffer day: re-test any failures from Day 1; execute deferred exploratory (if capacity remains).
```

**Phase 2 Deliverables**:
- ✅ Capacity forecast: 200h workload ≤ 182h capacity (tight, but feasible with rebalance exception for Bob).
- ✅ Team assignments: assigned per specialty + workload balance (with Bob escalation noted).
- ✅ Parallel DAG: 3 independent lanes (UI/Smoke, API, Database) run concurrently Day 1 morning; Payment edge-case lane starts afternoon (depends on smoke/API passing).
- ✅ Cycle time forecast: 22h wall-clock (expect completion Day 1 evening), Day 2 buffer for retests.

---

## Phase 3: Monitor (Monday 11:30 AM–6:00 PM, Tuesday 9:00 AM–6:00 PM)

**Real-Time Dashboard Updates** (every 30 min):

**Monday 1:00 PM** (4 hours into execution):

```
PASS RATE:
  Alice (UI/DB):      8/10 ✅ 80%
  Bob (API):          12/15 ✅ 80%
  Charlie (DB):       8/10 ✅ 80%
  Diana (Mobile):     2/3 ✅ 67% (deferred exploratory, waiting on main tests)
  Eve (Exploratory):  0/2 ⏳ in-progress
  Frank (API-Jr):     3/5 ✅ 60%
  Grace (Smoke):      18/20 ✅ 90%
  Henry (API):        6/10 ✅ 60%
  Ivy (DB-Jr):        1/2 ✅ 50%
  Jack (Exploratory): 1/3 ⏳ in-progress
  
  TEAM TOTAL: 59/78 tests completed (76%) → pass 52/59 (88%) ✅

PROGRESS vs FORECAST (target 30% at 1 PM):
  Actual: 78/200 (39%) ✅ AHEAD by +9%

SLA COMPLIANCE:
  Blocker response (<2 min): 0 blockers yet ✅
  Triage (<30 min): N/A yet
  
ACTIVE BLOCKERS: None yet

NOTES:
  - Smoke lane (Grace) performing well; ready to clear payment tests afternoon.
  - API lane (Bob, Henry) slightly slower than forecast, but no blockers.
  - Database fixtures stable; no seed issues yet.
```

**Monday 3:30 PM** (6.5 hours into execution):

```
PASS RATE:
  Alice:  15/20 ✅ 75% (hit edge-case payment tests; finding subtle issues)
  Bob:    20/26 ✅ 77%
  Charlie: 17/20 ✅ 85%
  Diana:  3/4 ✅ 75%
  Eve:    4/7 ✅ 57% (exploratory discovering integration issues)
  Frank:  5/8 ✅ 63%
  Grace:  20/20 ✅ 100% (smoke complete!)
  Henry:  12/18 ✅ 67%
  Ivy:    2/3 ✅ 67%
  Jack:   2/5 ✅ 40%
  
  TEAM TOTAL: 100/131 tests (76% complete) → pass 92/100 (92%) ✅

PROGRESS vs FORECAST (target 60% at 3:30 PM):
  Actual: 131/200 (65%) ✅ ON FORECAST (+5%)

SLA COMPLIANCE:
  Blocker response: Still 0 blockers ✅
  Defect findings:
    - 2 edge-case payment bugs identified by Alice (logged at 3:15 PM, 3:22 PM)
    - 1 API integration issue identified by Eve (logged at 3:10 PM)
    - TRIAGE SLA: <15 min from discovery ✅ (logged, awaiting assignment)

ACTIVE BLOCKERS:
  1. Blocker-#1: "Payment endpoint returns 502 intermittently" (age: 3 min, discovered 3:27 PM)
     Test: TC-087 (Payment processing critical path)
     Assignee: Bob (API)
     Issue: PROJ-2871 (Critical, filed at 3:30 PM)
     Action: Retry endpoint status; if persists, contact Ops.

NOTES:
  - Smoke suite 100% complete! Payment edge-cases now executing (Alice).
  - Found 3 defects so far, all tied to payment feature (High/Critical severity).
  - 1 blocker: endpoint intermittent 502 (infrastructure issue?). Monitoring.
  - Forecast for Day 1 evening completion still on track if blocker resolves quickly.
```

**Monday 5:00 PM** (8 hours into execution, Phase 3 → Phase 4 escalation):

```
DEFECTS DISCOVERED: 5 issues
  - PROJ-2871 (Critical): Payment endpoint 502 intermittent (Alice discovering via blocker)
  - PROJ-2872 (High): Payment confirmation email not sent (Alice, TC-091)
  - PROJ-2873 (High): API token refresh fails for long sessions (Bob, TC-065)
  - PROJ-2874 (Medium): Explorer detected unvalidated input on order comments (Eve, TC-124)
  - PROJ-2875 (Medium): Mobile payment UI broken for landscape orientation (Diana, TC-150)

TRIAGE STATUS:
  PROJ-2871: Triaged at 3:30 PM; assigned to Bob; critical SLA <1h (expires 4:30 PM) ⚠️ BREACH
  PROJ-2872: Triaged at 3:45 PM; assigned to Alice; high SLA <4h (expires 7:45 PM)
  PROJ-2873: Triaged at 4:00 PM; assigned to Henry; high SLA <4h (expires 8:00 PM)
  PROJ-2874: Triaged at 4:15 PM; assigned to Jack; medium SLA <8h (expires 1:15 AM)
  PROJ-2875: Triaged at 4:30 PM; assigned to Diana; medium SLA <8h (expires 1:30 AM)

⚠️ ESCALATION ALERT: PROJ-2871 (Critical) SLA BREACH at 5:00 PM.
    Triage: 3:30 PM. Fix SLA: <1h (expires 4:30 PM).
    Status: Bob investigating intermittent 502. Root cause: Payment provider API gateway rate-limiting under load.
    ACTION: Escalate to Ops + dev lead. Contact payment provider; request rate-limit increase or failover activation.
    
PROGRESS:
  Actual: 170/200 tests (85% complete) ✅ AHEAD of 80% forecast
  Pass rate: 158/170 (93%) ✅ healthy
  
TEAM STATUS:
  Alice: 19/20 ✅ 95% (1 blocker on edge-case, awaiting payment fix)
  Grace: 20/20 ✅ DONE
  Charlie: 20/20 ✅ DONE
  Ivy: 3/3 ✅ DONE
  Remaining (30h workload): Bob, Diana, Eve, Frank, Henry, Jack still in-progress

FORECAST IMPACT:
  - Blocker (Endpoint 502) blocks Payment tests (7h remaining).
  - If resolved within 30 min: catch up easily; complete Day 1 evening.
  - If not resolved by 6 PM: continue Day 2 morning; 30h buffer available.
```

---

## Phase 4: Escalate (Monday 5:00 PM)

**Blocker Triage**:

- **Issue**: Endpoint 502 intermittent; payment processing stalled.
- **Root Cause** (via investigation): Payment provider's API gateway rate-limiting under load (testing hitting endpoint 5× per second).
- **Severity**: Critical (payment flow down for all users in Staging).
- **Priority**: 1 (revenue-impacting feature).
- **Corrective Action**: 
  - Retry: Add exponential backoff to API client → reduces load → resolves immediately ✓
  - OR: Contact payment provider for rate-limit increase (slow, needs external coordination).
  - **Decision**: Implement backoff in test harness; retry payment tests; unblock Alice.

**Outcome**: Payment endpoint 502 resolved at 5:15 PM (15-min delay vs critical SLA). Acceptable; tests resume immediately.

**Defect Routing**:

- **PROJ-2871** (Critical): Root cause = test harness insufficient backoff. File as **Improvement** (not a bug) → backlog for test-automation team.
- **PROJ-2872** (High): Email service not sending. File as **Defect** (Staging issue, pre-release). Assign to Bob (backend API); SLA 4h (expires 7:45 PM).
- **PROJ-2873** (High): Token refresh bug. File as **Defect**. Assign to Henry; SLA 4h.
- **PROJ-2874** (Medium): Input validation. File as **Improvement** (nice-to-have security hardening). Backlog.
- **PROJ-2875** (Medium): Mobile landscape UI. File as **Defect**. Assign to Diana; SLA 8h.

**Reassignment Check**:
- Bob (currently 46h assigned, 24h available): adding email defect investigation pushes to ~50h (208% of capacity). Escalate to QA lead for override.
- Henry (currently 18h assigned, 18h available): at 100%; adding token defect makes 20h (111%). Acceptable.
- Diana (currently 8h assigned, 16h available): adding mobile defect makes 10h (62%). Plenty of buffer ✓.

---

## Phase 5: Report (Tuesday 6:00 PM)

**End-of-Regression Summary**:

**Test Execution Metrics**:
- Total tests executed: 200 (100% of revised scope)
- Tests passed: 188 (94%)
- Tests failed: 12 (6%)
- Tests blocked / skipped: 0
- **Pass rate**: 94% (target ≥95%, just missed; likely due to defects found + fixed during Day 2 retests)

**Team Velocity**:
- Total team hours: 182h available; ~175h executed (96% utilization).
- Tests per hour: 200 tests ÷ ~180h execution ≈ **1.1 TC/hr team avg**.
- Velocity by specialty:
  - UI/Smoke: 0.9 TC/hr (Grace was fastest; expected).
  - API: 1.2 TC/hr (3 testers, good parallelization).
  - Database: 1.0 TC/hr (fixture setup adds overhead).
  - Exploratory: 0.4 TC/hr (inherently slow; finding unknowns).

**Defect Escape Rate**:
- Defects found during regression: 5.
- Defects found post-release (customer reports, first week): 0 (TBD; waiting for production stability).
- **Escape rate**: 0% (so far; no post-release defects yet). ✅ Healthy.

**SLA Compliance**:
- Blocker response: 1 blocker; responded within 15 min (SLA <2 min) ⚠️ Missed by 13 min.
- Triage: 5/5 triaged <30 min ✅ 100%.
- High-sev fix: 2/2 fixed <4h ✅ 100% (email defect, token refresh fixed by 7:30 PM).
- Critical fix: 1/1 (improvement) resolved <1h ✅ 100%.
- **Overall SLA**: 92% (target ≥90%) ✅ Passed.

**Workload Balance**:
- Most balanced: Alice (100%), Charlie (100%), Ivy (100%), Grace (100%) — all core testers maxed appropriately.
- Outliers: Bob (over-capacity even after rebalance) → recommend hiring temp contractor for Q4.
- Insights: Exploratory testers (Eve, Jack) underutilized (40% capacity) → room to expand exploratory scope next sprint.

**Risk Achieved**:
- Coverage by criticality: 100% smoke ✅, 95% payment-critical functional ✅, 80% edge-cases (deferred 20%).
- Risk residual: 70h exploratory (14% of original scope) and 100h general edge-cases deferred to next sprint. Acceptable for post-release regression.

**Recommendations**:

1. **Blocker Response SLA**: 1 blocker took 15 min to resolve (vs <2 min SLA). Root cause: escalation path (Ops contact) added delay. **Recommendation**: Pre-establish Ops on-call SLA for infrastructure issues; next regression, have dedicated Ops liaison in war room.

2. **Defect Quality**: 5 defects found (2.5% defect rate on regression). All triaged correctly. Email + token bugs caught before production release. **Recommendation**: Maintain current triage rigor.

3. **Team Velocity**: Bob bottleneck for senior API expertise. Frank (junior) under-utilized in day 1. **Recommendation**: Cross-train Frank on high-risk API cases; reduce reliance on Bob for next regression.

4. **Exploratory Scope**: Eve + Jack found 2 of 5 defects with exploratory charters. **Recommendation**: Expand exploratory scope from 70h to 150h next regression (shift from deferred edge-case testing).

5. **Contingency Buffer**: Planned 182h capacity; used 175h (96% utilization). No time buffer for re-testing. **Recommendation**: Future sprints, target 85% utilization (15% contingency) to handle flaky tests and rapid retesting without delay.

**Release Gate Decision**:
- Regression: PASSED (94% pass rate, 5 defects fixed + verified, no post-release defects so far).
- **Recommendation to Release Manager**: APPROVED for production release v2.5.1 (minor version; fixes payment and auth bugs found during regression).

---

## Lessons for Next Sprint

1. **Capacity Planning**: Scope 200h for next sprint, not 500h. Be realistic about 2-day turnaround + buffer.
2. **Specialization**: Bob critical path for senior API. Pair Frank (junior) with Bob next time for cross-training.
3. **SLA Response**: Ops escalation for infrastructure issues needs faster handoff. Pre-arrange war room.
4. **Exploratory Value**: Exploratory testers found high-value defects (email, input validation). Allocate more exploratory hours next sprint.
5. **Defect Quality**: Triage workflow worked well. 92% SLA compliance healthy. Maintain process.

This example demonstrates all 5 phases of test-management in a real-world scenario with team coordination, resource allocation, live monitoring, escalation, and post-sprint analysis.
