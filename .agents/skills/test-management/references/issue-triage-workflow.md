# Issue Triage Workflow — Severity, Priority & Escalation

Establishes the issue-triage process (Phase 4 of test-management) for classifying discovered defects, assigning severity and priority, and routing to the right assignee.

---

## Pre-Triage: Classification (Bug vs Defect vs Improvement)

Before severity & priority, classify the issue type per `agentic-qa-core/references/defect-management-doctrine.md`.

**Three-way classification** (by feature lifecycle, NOT where found):

1. **Bug** = affected feature is already live above Staging (end-user visible in Production). Example: "Payment flow works in Staging but fails for some users in Production."
   - Action: Priority 1–2 (urgent). Escalate immediately. User impact is real.

2. **Defect** = feature is still pre-release (Staging or below). Normal output of sprint testing. Example: "New password-reset flow throws 500 in Staging; not yet released."
   - Action: Priority 2–3. Plan fix in dev sprint; verify in Staging before release.

3. **Improvement** = not a broken AC (enhancement, under-specified AC, or capability gap surfaced by testing). Example: "Search feature works but lacks sorting by date; suggestion for future sprint."
   - Action: Priority 3–4. Backlog for future sprint; not a blocker.

**Decision Rule**: Classify by the FEATURE's lifecycle stage, not where the test found the problem. A test discovered in Staging can surface a Production Bug (if the feature was already live).

---

## Severity Assignment: Impact × Reproducibility Matrix

**Severity** measures the severity of the defect IF it reaches production. Orthogonal to priority (business ranking).

**Impact Scale** (1–5):

| Level | Description | Example |
|-------|-------------|---------|
| 1 (None) | User not affected; cosmetic, system still functional | Font color typo; label missing |
| 2 (Minor) | Workaround exists; user experiences small inconvenience | Button label wrong; takes 1 extra click |
| 3 (Moderate) | No workaround; significant inconvenience; feature partially broken | Search returns results but in wrong order |
| 4 (Major) | Feature critical path broken; user cannot complete primary task | Login fails for some user types |
| 5 (Catastrophic) | System down, data corruption, security breach, or user data loss | Payment processing fails; all orders lost |

**Reproducibility Scale** (probability of reoccurring):

| Level | Description | Frequency |
|-------|-------------|-----------|
| 1 (Rare) | Happens once in 100+ executions; edge case, hard to reproduce | Occurs under very specific timezone + locale combo |
| 2 (Occasional) | Happens 1–10% of executions; intermittent, but repeatable | Happens ~5% of the time; network glitch? |
| 3 (Frequent) | Happens 10–50% of executions; intermittent but trending toward consistent | Happens ~30% when DB is slow |
| 4 (Consistently) | Happens >50% of executions; nearly always reproducible | Happens every time with specific input |
| 5 (Always) | Happens 100% of executions; fully reproducible | Always fails for all users in Staging |

**Severity Matrix** (Impact × Reproducibility → Severity Level):

```
              Rare   Occasional   Frequent   Consistently   Always
None (1)      Low    Low          Low        Low            Medium
Minor (2)     Low    Low          Medium     Medium         Medium
Moderate (3)  Low    Medium       High       High           Critical
Major (4)     Medium High         High       Critical       Critical
Catastrophic  High   Critical     Critical   Critical       Critical
```

**Severity Labels**:
- **Critical**: Catastrophic impact or major feature broken consistently. Fix immediately.
- **High**: Significant impact (workaround exists); happens occasionally or frequently. Fix within 4 hours.
- **Medium**: Moderate impact; minor impact but consistent. Fix within 8 hours.
- **Low**: Rare or cosmetic; minimal user impact. Fix within 24 hours or defer.
- **Trivial**: Almost never occurs, cosmetic only. Backlog, no SLA.

**Example**:
- "Login fails for Safari on iOS 15" → Impact: Major (users can't log in via Safari), Reproducibility: Always (100% in testing) → Severity: **Critical**.
- "Tooltip appears 1 pixel off on ultrawide monitors" → Impact: None (functional), Reproducibility: Rare (only on 1 monitor type) → Severity: **Low**.

---

## Priority Assignment (Business Ranking)

**Priority** is orthogonal to Severity. It represents business ranking: which issues matter most to stakeholders?

**Priority Scale** (1–5):

| Level | Definition | Example |
|-------|-----------|---------|
| 1 (Critical) | Blocks release or blocks another team's work; customer-facing; revenue impact | Payment processing down; customer can't pay |
| 2 (High) | Planned for this sprint; high business value; customer-facing | Feature promised in this release; missing it delays shipping |
| 3 (Medium) | Planned for this sprint; moderate business value or technical debt | Nice-to-have feature; improves UX but not essential |
| 4 (Low) | Backlog for future sprint; low business value; can defer | Cosmetic improvement; polish for later |
| 5 (Trivial) | Probably never fixed; very low business priority | Typo in UI string; non-customer-facing |

**Decision Logic**:
1. Read the Story or Epic that owns this feature. What's the business priority of the feature itself?
2. Does the defect block that priority? (e.g., if Feature is "Critical: payment processing," and the defect is "payment processing fails," then Priority = 1.)
3. Does the defect affect other teams? (e.g., if backend team is blocked waiting for this fix, Priority = 1.)
4. If no external dependency, Priority = Severity rounded down, or one level higher if business dictates.

**Examples**:

| Defect | Feature Priority | Defect Impact | Assigned Priority |
|--------|-----------------|---------------|--------------------|
| Login broken (iOS) | Critical (auth required for all features) | Blocks feature | 1 (Critical) |
| Search sorts wrong | Medium (nice-to-have) | Doesn't block feature, workaround exists | 3 (Medium) |
| Button color off | Low (cosmetic) | Cosmetic only | 4 (Low) |

**High-Severity + High-Priority** (Severity=Critical + Priority=1) → **Escalate Immediately** (Phase 4 → Phase 5 → potentially emergency release).

---

## Triage Workflow (≤30 min SLA)

**Time gate**: From issue discovery to Jira issue filed and assigned, ≤30 min. SLA breach triggers escalation.

**Step 1** (5 min): Collect evidence.
- Defect description: what went wrong?
- Reproduce: can you repeat it? If so, provide steps.
- Environment: Staging? Production? Specific browser/OS?
- Test that uncovered it: which TC?
- Logs / screenshots: attach evidence.

**Step 2** (5 min): Classify & assign severity.
- Read defect classification rule: is it a Bug, Defect, or Improvement?
- Apply impact × reproducibility matrix. Assign Severity level.

**Step 3** (5 min): Assign priority.
- Read the feature's business priority from Story or Epic.
- Assign Priority (1–5) based on defect-to-feature impact.
- Mark if Priority differs from Severity; if so, justify in 1 line.

**Step 4** (10 min): File Jira issue & route assignee.
- **Create issue**: Jira Bug (if Bug), Defect (if Defect), or Improvement (if Improvement).
- **Components**: Set to affected product module (inherited from Story or identified during testing).
- **Parent**: Link to QA Defect Management epic (`qa.qa_epics.defect_epic` from `project.yaml`).
- **Link to source**: "relates to" or "is related to" the Story that was being tested (for traceability).
- **Severity field**: Set to Severity (Critical/High/Medium/Low/Trivial). This populates custom field `qa_severity`.
- **Priority field**: Set to Priority (derived from Severity or business ranking). This populates custom field `qa_priority`.
- **Assignee**: Match to tester with highest skill in affected module + lowest current workload. If none available, escalate to QA lead for override.
- **qa_assignee** (custom field): Set to authenticated session user (self-assign at triage time); updates on every defect modification.

**Step 5** (≤30 min total): Deliver to Phase 3 dashboard.
- Log triage timestamp in Jira (via comment or dedicated field).
- Update Phase 3 monitoring dashboard: add issue to "Pending Triage" → "Triaged" column.
- If Priority=1 or Severity=Critical, notify QA lead + dev lead immediately (Slack, email).

---

## SLA Tracking for Triaged Issues

After triage, SLA clock starts for subsequent workflows:

**High-Severity Fix SLA** (<4 hours):
- Triage: 14:00 (timestamp logged).
- Fix committed to codebase: 17:00 (or earlier).
- Fix deployed to Staging: 17:30 (or earlier).
- Retest: 18:00 (or earlier).
- **SLA Met**: if retest passes before 18:00.

**Critical Fix SLA** (<1 hour):
- Triage: 14:00.
- Fix committed: 14:30.
- Deployed: 14:45.
- Retest: 14:55.
- **SLA Met**: if retest passes before 15:00.

**Medium & Low SLAs** (≤8h and ≤24h respectively): less urgent, but still log and track.

**SLA Breach** → escalate to dev lead: "Critical defect triage at 14:00; fix SLA expires 15:00. Current status: [fix status]. Escalating for priority override."

---

## False-Positive Detection (Optional Quality Gate)

To avoid noisy triage queues, implement a brief "is this a real defect?" gate:

**False-Positive Checklist** (≤2 min, on suspicious findings):

1. **Test Case Issue?** Is the test case itself flawed? (e.g., wrong assertion, timing race in test harness?)
   - If YES → Mark "test harness defect" in ticket; fix test, not app.

2. **Test Data Issue?** Did test use bad seed data or preconditions? (e.g., wrong user type, expired API key?)
   - If YES → Fix test data / precondition; re-run test. If still fails, escalate.

3. **Known Limitation?** Is this a pre-known environment gap or tech-debt issue?
   - If YES → Link to existing backlog item or tech-debt epic. Assign to backlog, not sprint.

4. **Tester Error?** Did tester misunderstand the feature or misread the AC?
   - If YES → Educate tester; discard non-issue. Log pattern (if recurring).

5. **Race Condition in Test?** Does test pass when run in isolation but fail when run with others?
   - If YES → Test isolation issue, not app defect. Mark for test-automation team.

If 2+ false-positive signals trigger, **skip filing the issue and document**: "Suspected false positive; reason: [reason]. Tester to retest in isolation or with QA lead pairing."

---

## Reassignment & Load Balancing

During triage, if assignee is over-capacity:

```
Assignee workload check:
  Current open issues: 5
  Avg hours to fix per issue: 3h (for this severity level)
  Total time: 15h
  Available capacity: 4h (before triage SLA expires)
  
Decision: Over-capacity by 11h.

Action: 
  1. Reassign this issue to Tester B (currently assigned 1 issue, 3h committed).
  2. Notify Tester A + Tester B + QA lead of reassignment + reason.
  3. Update Phase 2 resource plan: adjust workload numbers.
```

**Reassignment SLA**: <5 min (do NOT delay triage by waiting for owner acceptance).

---

## Triage Output Template

```yaml
triage_record:
  issue_key: "PROJ-2847"
  summary: "Payment processing fails intermittently on iOS Safari"
  
  discovered_by_test: "TC-005 (Critical: payment flow end-to-end)"
  discovered_at: "2026-09-05T14:15:00Z"
  triage_timestamp: "2026-09-05T14:22:00Z"  # 7 min from discovery
  
  classification:
    type: "Bug"  # (Bug | Defect | Improvement)
    reason: "Feature is live in Production; customer impact real"
  
  severity:
    impact: 4  # Major (users can't pay via Safari)
    reproducibility: 3  # Frequent (~30% of payment attempts on Safari iOS)
    level: "Critical"  # (Critical | High | Medium | Low | Trivial)
  
  priority:
    business_rank: 1  # Revenue impact; blocks feature
    feature_priority: 1  # Payment is critical
    assigned_priority: 1
    justification: "Payment processing is revenue-critical; Safari iOS is 15% of user base."
  
  routing:
    assigned_to: "Bob (API specialist, currently 40% capacity)"
    qa_assignee: "Alice (QA lead, self-assign at triage)"
    parent_epic: "QA Defect Management"
    source_story_link: "PROJ-2840 (Payment Flow Feature)"
  
  sla:
    critical_fix_sla: "2026-09-05T15:22:00Z"  # <1 hour from triage
    status: "IN_PROGRESS"
```

Use this template to log every triaged issue for post-sprint SLA analysis.

---

## Triage Dashboard (Real-Time)

Update during Phase 3–4 (execution + escalation):

```
TRIAGE QUEUE (15:00):

Pending (to be triaged):  5 issues (oldest: 3 min)
  - TC-010 failed: Login flow
  - TC-015 failed: Search sorting
  - TC-020 error: Payment processing (CRITICAL)
  - TC-025 blocked: Mobile WebView
  - TC-030 failed: Email validation

Triaged (awaiting developer action):  8 issues
  - PROJ-2845 (High, assigned Alice, 2h old) — fix ETA: +30 min
  - PROJ-2846 (Medium, assigned Bob, 45 min old)
  - PROJ-2847 (Critical, assigned Charlie, 8 min old) ⚠️ ESCALATE TO DEV LEAD NOW

Resolved (verified fixed in Staging):  3 issues
  - PROJ-2843 ✅
  - PROJ-2844 ✅
  - PROJ-2842 ✅

SLA COMPLIANCE:
  Triage SLA (<30 min):  15/15 met ✅ 100%
  High-Sev Fix SLA (<4h):  4/6 met ⚠️ 67% (2 pending)
  Critical Fix SLA (<1h):  1/1 met ✅ 100%
```

This dashboard drives Phase 4 escalation decisions in real-time.
