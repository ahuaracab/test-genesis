# Execution Monitoring Guide — Real-Time Dashboards & SLA Tracking

Establishes real-time monitoring dashboards, blocker detection rules, and corrective action workflows during test execution (Phase 3 of test-management).

---

## Dashboard Architecture

A **test-execution dashboard** surfaces five key metrics that drive corrective action (Phase 4).

**Update frequency**: Every 15–30 minutes during active testing, or on-demand when critical events occur (blocker detected, SLA breach).

**Data sources** (where the metrics come from):
- Test harness logs (Playwright, API client, shell scripts) → pass/fail status, execution time.
- Environment monitors (Datadog, CloudWatch, custom dashboards) → API latency, endpoint health, database connectivity.
- Issue tracker (Jira API) → defect count, triage time, assignment changes.
- Session notes (spreadsheet or `.session/test-execution.md`) → manual annotations (skipped tests, environmental notes, triage decisions).

---

## Five Core Dashboard Metrics

### 1. Pass Rate (Real-Time)

**Definition**: % tests passed (green), failed (red), blocked (yellow), skipped (gray) by tester.

**Formula**:
```
Pass Rate = (Tests Passed / (Tests Passed + Tests Failed)) × 100
Fail Rate = (Tests Failed / (Tests Passed + Tests Failed)) × 100
Block Rate = (Tests Blocked / Total Tests Executed) × 100
Skip Rate = (Tests Skipped / Total Tests) × 100   [if applicable]
```

**Display** (example):
```
Alice (UI):    ✅ 24/25 passed (96%) — 1 failed, 0 blocked, 0 skipped
Bob (API):     ✅ 18/20 passed (90%) — 2 failed, 0 blocked, 0 skipped
Charlie (Exp): ⚠️  8/12 passed (67%) — 2 failed, 2 blocked, 0 skipped
---
TEAM TOTAL:    ✅ 50/57 passed (88%) — 5 failed, 2 blocked, 0 skipped
```

**Baseline & Alert Thresholds**:
- Target: ≥85% pass rate for sprint, ≥95% for regression/production-critical.
- Alert: If live pass rate drops >10 percentage points below baseline, escalate (Phase 4): investigate cause (flaky tests, environment issue, defect cluster?).

### 2. Progress (Test Count vs. Forecast)

**Definition**: % of planned test cases executed by tester; compare actual progress vs. forecast baseline.

**Formula**:
```
Progress % = (Tests Executed So Far / Total Tests Planned for Tester) × 100

Forecast Baseline = (Planned Hours Elapsed / Total Planned Hours) × 100

Delta = Actual Progress % − Forecast %
```

**Example** (Alice assigned 20 cases, sprint day 3 of 5):
- Forecast (60% of sprint elapsed): should have done ≥12 cases (60% of 20).
- Actual: Alice has done 10 cases (50% of 20).
- Delta: −10 percentage points (behind forecast).
- **Action**: Monitor next 6 hours; if delta widens to −20%, escalate for reassignment or skill issue diagnosis.

**Display**:
```
Alice (UI):    [████████░░] 10/20 cases (50%) — forecast 60% → BEHIND by −10%
Bob (API):     [███████████] 14/15 cases (93%) — forecast 60% → AHEAD by +33%
Charlie (Exp): [██░░░░░░░░]  2/12 cases (17%) — forecast 60% → BEHIND by −43% ⚠️ ESCALATE
```

**Corrective Trigger**: If >1 tester is >20% behind forecast, Phase 4 fires: reassign, identify skill gaps, or re-prioritize their test queue.

### 3. SLA Status (Blocker Response, Triage, Fix)

**Definition**: Real-time tracking of Service Level Agreement compliance for key workflow steps.

**SLA Thresholds** (adjust per org policy):
- **Blocker response**: Acknowledge & triage blocker within <2 minutes.
- **Issue triage**: Assign severity + priority within <30 minutes of filing.
- **High-severity fix validation**: Verify fix (or close as intended-behavior) within <4 hours.
- **Critical fix validation**: <1 hour.
- **Medium-severity fix**: <8 hours.

**Display**:
```
SLA COMPLIANCE:
  Blocker Response (<2 min):    ✅ 12/13 met (92%)  — 1 breach (Blocker-#47 is 8 min old)
  Triage (<30 min):             ✅ 15/15 met (100%) 
  High-Sev Fix (<4h):           ⚠️  4/6 met (67%)   — 2 pending (Defect-#102, Defect-#104)
  Critical Fix (<1h):           ✅ 1/1 met (100%)

OVERALL SLA COMPLIANCE: 86%  (Target ≥90% → APPROACHING BREACH)
```

**Breach Detection**: If SLA compliance drops below org threshold (typically 90%), escalate immediately (Phase 4). Root cause: understaffed triage, complex defects, or env instability delaying fixes.

### 4. Blocker Queue (Active Blockers)

**Definition**: Real-time list of tests that cannot proceed and why.

**Display**:
```
ACTIVE BLOCKERS (3):
  1. Blocker-#47: "Payment endpoint returning 503" (age: 8 min)
     Test: TC-005 (Critical Path)
     Assignee: Bob (API)
     Assigned at: 14:23
     Action needed: Contact Ops; escalate if not resolved in 2 min
  
  2. Blocker-#48: "DB fixture seed timeout" (age: 2 min)
     Test: TC-010, TC-011, TC-012 (3 tests blocked)
     Assignee: Charlie (Exploratory)
     Assigned at: 14:28
     Action needed: Retry with longer timeout; if fails, investigate DB.
  
  3. Blocker-#49: "Mobile WebView crash" (age: 25 sec)
     Test: TC-015 (Mobile)
     Assignee: Diana (Mobile)
     Assigned at: 14:30
     Action needed: Monitor for pattern; capture logs.

Estimated Impact: 5 tests blocked (8% of workload). ETA recovery: TBD.
```

**Blocker Log** (historical tracking):
- Every blocker enters the queue with timestamp.
- On resolution, log: (1) root cause, (2) corrective action taken, (3) resolution time.
- End-of-sprint analysis: sum blocker-minutes per tester; identify patterns (e.g., "60% of blockers are env-related").

### 5. Defect Escape Rate (Post-Release Trend)

**Definition**: % bugs found post-release (after regression suite passed) vs. bugs found in-sprint. Indicator of coverage gaps or tester skill gaps.

**Formula**:
```
Escape Rate % = (Bugs Found Post-Release / (Bugs Found In-Sprint + Bugs Found Post-Release)) × 100
```

**Example** (Sprint 15 final metrics):
- Bugs found in-sprint during regression: 15.
- Bugs reported by customers post-release (within 1 week): 2.
- Escape rate: 2 / (15 + 2) = 11.8%.
- Baseline (healthy): ≤5%. Your escape rate is 2× baseline → indicates undercoverage or tester skill gap.

**Display** (trend over multiple sprints):
```
DEFECT ESCAPE RATE TREND:
Sprint 13: 3%  ✅
Sprint 14: 4%  ✅
Sprint 15: 12% ⚠️ DEGRSystemTION — investigate
Sprint 16: ??? (pending)
```

**Action**: If escape rate >5%, Phase 4 escalates post-release: (1) review untested edge cases, (2) re-train or pair testers on high-risk areas, (3) automate smoke tests to catch regressions earlier.

---

## Blocker Detection Rules (Automated or Manual)

**Automated detection** (if CI/env monitoring in place):

1. **Test Execution Timeout** (>2 min): Test harness or environment hangs; not completing. Trigger: test framework timeout exceeded or manual observation.

2. **Endpoint Unavailable** (5xx or connection refused): API integration test hits service that's down. Detected: HTTP 5xx in response, or connection timeout.

3. **Fixture Setup Failure** (database seed, auth token, env state setup): Test precondition cannot be established. Detected: DB insert fails, auth token unreachable, or env variable missing.

4. **Environment Instability** (intermittent 503, performance degrSystemtion, DNS delays): Infrastructure issue affecting multiple tests. Detected: >20% of requests timeout or fail within a 5-min window.

**Manual detection** (human observation during test execution):

- Tester notices unusual behavior (app crash, infinite loop, unexpected navigation).
- Tester observes environment issue (Staging down, database slow).
- Tester encounters unplanned dependency (e.g., "Test B cannot run until Test A completes, but they were supposed to be independent").

**Action on Detection**:
- Log blocker immediately: timestamp, test(s) affected, assignee, severity (critical if blocking critical-path test, else high).
- Fire Phase 4 (Escalate) immediately. Do NOT retry silently or mark as skip without escalation.

---

## Corrective Action Workflows

When a blocker is detected, choose one of four corrective actions.

### Action 1: Retry (Flaky Test)

**When to use**: Test failed due to transient infra (temporary timeout, connection glitch) or test harness flakiness (timing race).

**Process**:
1. Retry immediately (up to 2 more attempts, with exponential backoff: 1 sec, 3 sec, 10 sec).
2. If retry passes → log "flaky test, passed on retry 2" in test notes. Continue.
3. If retry fails → escalate to Phase 4 (Investigate).

**Risk**: Retrying masks real defects. Use only when confident the failure is environmental, not app behavior.

### Action 2: Investigate (Root Cause Analysis)

**When to use**: Test failed, and it's likely an app defect or a previously unknown env issue.

**Process**:
1. Collect evidence: (a) test logs, (b) app error messages / stack traces, (c) env state (database, API responses, browser console).
2. Determine root cause: Is this a confirmed app defect, a test-data issue, or an env setup bug?
3. If app defect → file a Jira Bug / Defect (Phase 4, issue-triage workflow).
4. If test-data issue → fix test data or preconditions; re-run test.
5. If env issue → contact infra/ops; pause that test chain until env recovers.
6. Log investigation outcome in test notes.

**SLA**: Investigation + decision ≤2 hours (if high-severity). If investigation stalls, escalate to QA lead for override.

### Action 3: Skip & Document (Acceptable Risk)

**When to use**: Blocker is a known pre-existing env limitation, or the test is lower-priority and skipping doesn't impact sprint risk assessment.

**Process**:
1. Obtain QA lead approval (or escalate for override).
2. Document: (a) reason for skip, (b) risk accepted, (c) mitigation plan (will retest in next sprint, or automated check added).
3. Mark test as "SKIPPED" in results with justification.
4. Log in sprint recap: "Skipped due to [reason]; risk: [assessment]."

**Risk**: Skipping reduces coverage. Use sparingly and only for low-priority tests or known-accepted env gaps.

### Action 4: Escalate (Infrastructure or Blocking Defect)

**When to use**: Blocker is environment-wide (endpoint down, database unavailable) or a critical-path test is blocked by a high-severity defect.

**Process**:
1. Declare the blocker severity (critical if blocking critical path; high otherwise).
2. Escalate to ops/infra (if env issue) or dev lead (if blocking defect).
3. Pause the entire test chain affected by blocker; do NOT retry or skip.
4. Set ETA for resolution (ask owner: "When will payment endpoint recover?").
5. If resolution ETA is >2 hours and blocker is critical-path, consider: (a) descoping affected tests from sprint, (b) asking for resources, (c) redirecting team to non-blocked tests.
6. Log escalation in phase-4 notes.

**War Room Protocol** (if critical-path blocker lasts >15 min):
- Open chat/video with ops/infra + dev + QA leads.
- Status: what's down, ETA recovery, workarounds.
- Frequency: update every 5 min until resolved.

---

## Progress Tracking Template

**Update during Phase 3 execution** (suggested every 30 min):

```
=== TEST EXECUTION DASHBOARD ===
Date: 2026-09-05
Time: 14:30
Sprint: 15 (Day 3 of 5)

PASS RATE:
  Alice (UI):     24/25 ✅ 96%
  Bob (API):      18/20 ✅ 90%
  Charlie (Exp):  8/12  ⚠️ 67% (2 blocked)
  Team Total:     50/57 ✅ 88% (target ≥85%)

PROGRESS vs FORECAST:
  Alice:  10/20 cases (50%) — forecast 60% → BEHIND by −10%
  Bob:    14/15 cases (93%) — forecast 60% → AHEAD by +33% ✅
  Charlie: 2/12 cases (17%) — forecast 60% → BEHIND by −43% ⚠️

SLA COMPLIANCE:
  Blocker Response (<2 min):  ✅ 12/13 (92%) — 1 breach
  Triage (<30 min):           ✅ 15/15 (100%)
  High-Sev Fix (<4h):         ⚠️ 4/6 (67%) — 2 pending
  Overall:                    86% (target ≥90%)

ACTIVE BLOCKERS (3):
  [See blocker queue section above]

ESCAPE RATE (post-release):
  Current: N/A (sprint in-flight)
  Sprint 14 baseline: 4%

NEXT ACTIONS:
  1. Watch Charlie's progress (now 43% behind). Pair with Alice for 2 cases at 15:00 to accelerate.
  2. Monitor high-sev fix queue. If not resolved by 15:30, escalate to dev lead.
  3. Retry Blocker-#48 at 15:35 (2-min SLA approaching).

NOTES:
  - Staging env stable (no latency spikes in last 2h).
  - Test-data issue discovered in TC-010; using alternate fixture.
```

This template becomes the source of truth for Phase 4 escalation decisions and Phase 5 post-sprint analysis.

---

## Reference: SLA Escalation Decision Tree

```
Blocker Detected
  ├─ Is pass rate <80%? YES → ESCALATE (pattern of failures)
  │  └─ Action: Pause sprint; investigate cluster root cause
  │
  ├─ Blocker age >2 min? YES → ESCALATE
  │  ├─ Is it infrastructure? 
  │  │  └─ YES → Contact Ops; activate war room if >15 min
  │  ├─ Is it app defect?
  │  │  └─ YES → File Bug; contact dev lead for priority override
  │  └─ Is it test flakiness?
  │     └─ YES → Retry (up to 2x); if still fails, investigate
  │
  ├─ Triage pending >30 min? YES → ESCALATE (SLA breach)
  │  └─ Assign QA senior for expedited triage
  │
  ├─ High-sev fix unresolved >4h? YES → ESCALATE (SLA breach)
  │  └─ Notify dev lead; request emergency fix or scope reduction
  │
  └─ Otherwise → Continue monitoring; no escalation yet
```

Use this decision tree to make Phase 4 (Escalate) calls consistent and fast.
