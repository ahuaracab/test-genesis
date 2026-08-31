# Integration with test-documentation Skill

## Overview

The `/test-planning` skill produces formal Test Plans that GROUP and GOVERN test cases; the `/test-documentation` skill produces individual Test Cases for a single Story and documents them in the TMS. These skills have **complementary scopes**:

| Skill | Scope | Output | Audience |
|-------|-------|--------|----------|
| **test-documentation** | Single Story (ticket-driven) | Individual TCs documented in TMS; Story-level ATP/ATR | QA engineer executing a sprint |
| **test-planning** | Multi-story Initiative / Module / Formal QA Program | Master Test Plan (ISQTB 10 sections) that governs strategy; may reuse existing TCs | QA lead / test manager planning test governance |

**Key principle**: Test Planning reads existing TCs (from test-documentation) and **links them** to the Test Plan without duplication. Test Planning is the "parent" strategy layer; test-documentation is the "child" execution layer.

---

## Input: Read Existing Test Cases from test-documentation

### Scenario 1: Story Already Has TCs (test-documentation was run first)

**When**:
- Story `PROJ-123` has an Acceptance Test Plan (ATP)
- That ATP was documented via `/test-documentation` skill
- TCs already exist in TMS (linked to the Story)

**How to read them**:

#### Option A: Query TMS directly (real HU only)

```python
# If test-documentation was run and created TCs in Jira:
[TRACKER_TOOL] search \
  --jql "story_key = PROJ-123 AND type = Test" \
  --fields "key, summary, description"
```

**Output**: List of TC keys (e.g., `TEST-456`, `TEST-457`, `TEST-458`)

#### Option B: Read cached copies

If test-documentation cached TCs locally:

```bash
cat .context/PBI/epics/EPIC-*/stories/PROJ-123/test-cases/*.md
```

**Content**: Markdown files, one per TC, with full TC definition.

#### Option C: Read from story's ATP

The Story itself may have an ATP (Acceptance Test Plan) cached:

```bash
cat .context/PBI/epics/EPIC-*/stories/PROJ-123/acceptance-test-plan.md
```

**Format**:

```markdown
# ATP: PROJ-123 — User Authentication

## Test Cases
- TC-001: should log in successfully (Candidate)
  - Precondition: ...
  - Steps: ...
  - Expected: ...

- TC-002: should reject invalid credentials (Candidate)
  - Precondition: ...
  - ...
```

### Scenario 2: Story Exists but Has NO TCs Yet (test-documentation not run)

**When**:
- Story `PROJ-123` exists in TMS
- No ATP, ATS, or TC yet
- test-planning is the FIRST skill to derive TCs

**How to proceed**:

1. Phase 3 (Manual TC Design) derives TCs from Story AC (via test-planning)
2. These TCs are designed locally first (`.session/test-planning/<scope>/test-cases.yaml`)
3. Phase 4 creates them in TMS (or caches locally for fictional HU)
4. Later, `/test-documentation` can reuse these TCs (deduplication logic in test-documentation § Repair-traceability mode)

---

## Reading Strategy: TC Deduplication

When Test Planning discovers existing TCs during Phase 3/4, it must **NOT duplicate them**. Follow this deduplication strategy:

### Step 1: List existing TC IDs for this Story

```python
existing_tc_keys = [
  "TEST-456",  # from TMS query or cached file
  "TEST-457",
  "TEST-458"
]
```

### Step 2: Compare with Phase 3 derived TC list

```
Phase 3 designed:
  - TC-001: should log in successfully
  - TC-002: should reject invalid credentials
  - TC-003: should handle empty email

Existing in TMS:
  - TEST-456: should log in successfully ← DUPLICATE of TC-001
  - TEST-457: should reject invalid credentials ← DUPLICATE of TC-002
  - TEST-458: should handle rate limiting ← NEW (not in our design)
```

### Step 3: Deduplicate

**For each Phase 3 TC**:

1. **Search existing TCs** for same or similar TC name / AC coverage
   - If found (90%+ name similarity or same precondition + expected result): **REUSE** existing TC key
   - If not found: **CREATE** new TC in TMS

**Example mapping**:

```
Phase 3 (test-planning):        Existing TMS (test-documentation):
  TC-001 (design)          →    TEST-456 (already created) — LINK
  TC-002 (design)          →    TEST-457 (already created) — LINK
  TC-003 (design)          →    (not found) — CREATE new
  TC-004 (design)          →    (not found) — CREATE new
```

### Step 4: Update Phase 4 TMS Write

During Phase 4, instead of creating N new TCs:

```python
Phase 4 Pseudocode:
  for tc in phase_3_derived_tcs:
    if tc matches existing TMS TC:
      [TRACKER_TOOL] link TEST-PLAN-001 tests {{EXISTING_TC_KEY}}
    else:
      [TRACKER_TOOL] create-issue --type Test ...  # create new
      [TRACKER_TOOL] link TEST-PLAN-001 tests {{NEW_TC_KEY}}
```

---

## Output: Link TCs to Test Plan (Section 7)

### ISQTB Section 7: Test Items (Traceability Matrix)

Test Planning Section 7 must list **all TCs** (both reused from test-documentation and newly created):

```yaml
test_items:
  traceability_matrix:
    - acceptance_criteria: "AC-1: User can log in with valid email + password"
      test_cases:
        - id: "TEST-456"  # REUSED from test-documentation
          name: "should log in successfully with valid email + password given active account"
          classification: "Candidate"
          source: "test-documentation (PROJ-123)"
        - id: "TC-003"  # NEWLY CREATED in test-planning
          name: "should handle concurrent login attempts"
          classification: "Candidate"
          source: "test-planning (derived from risk assessment)"
      related_risks:
        - "R-001: Auth bypass"

  # Total count includes reused + new
  test_case_summary:
    total: 15
    reused_from_test_documentation: 3
    newly_created_in_test_planning: 12
    candidates: 12
    manual: 2
    deferred: 1
```

---

## TC Count Reconciliation

After Phase 4, the Test Plan should show:

```
Total TCs in Test Plan:
  = (reused TCs from test-documentation) + (newly created TCs from test-planning)
  = 3 + 12
  = 15
```

This is recorded in `.session/test-planning/<scope>/plan.md` §Section 7:

```yaml
section_7_test_items:
  reused_from_test_documentation: 3  # TC keys: TEST-456, TEST-457, TEST-458
  newly_created_in_test_planning: 12
  total: 15
```

---

## Downstream: Feed to test-automation

After Test Planning creates the Test Plan and links all TCs, **Candidate-classified TCs** flow downstream to the `/test-automation` skill.

### Input to test-automation

test-automation reads:

1. **Test Plan artifact** (TMS or local cache)
2. **Candidate TCs** (filtered from Section 7 traceability matrix where `classification: Candidate`)
3. **Test data** (from each TC's `data` field)

**Example feed**:

```yaml
# Input to test-automation
test_plan_id: "TP-PROJ-2026-09-001"
test_plan_tcs_for_automation:
  - tc_id: "TEST-456"
    tc_name: "should log in successfully with valid email + password given active account"
    classification: "Candidate"
    data:
      email: "user@example.com"
      password: "SecurePass123"
    automation_roi: 2.9  # HIGH ROI

  - tc_id: "TC-003"
    tc_name: "should handle concurrent login attempts"
    classification: "Candidate"
    data:
      concurrent_attempts: 5
      expected_behavior: "all redirected to login queue"
    automation_roi: 2.1  # MEDIUM-HIGH ROI

  - tc_id: "TC-004"
    tc_name: "should enforce password min length"
    classification: "Candidate"
    data:
      password_below_min: "Secret1"  # 7 chars
      expected_error: "Password must be at least 8 characters"
    automation_roi: 2.7  # HIGH ROI

  # Manual TCs (TC-015, TC-016, TC-017) are SKIPPED for test-automation
```

test-automation then:

1. Chooses which Candidates to automate (may select all, or prioritize by ROI)
2. Creates `kata.manifest.json` entries for chosen TCs
3. Designs automation code (Playwright page objects, API test fixtures, etc.)
4. Executes automated tests during CI/CD

---

## Scenario: test-documentation → test-planning Handoff

### Timeline

```
Sprint 1:
  Day 1: Story PROJ-123 is QA Approved (ACs clear)
         /test-documentation runs, creates 8 TCs, links to Story
         Result: ATP-PROJ-123 created with 8 TCs

Sprint 2 (or later):
  Day 1: QA Lead plans formal Test Plan for Module Auth (encompasses PROJ-123 + PROJ-124 + PROJ-125)
         /test-planning runs with scope = "auth-module"
         Phase 3 derives TCs per auth module risks
         Discovers: 8 TCs already exist from test-documentation (PROJ-123)
         Decision: Reuse 6 of them, create 14 new ones
         Result: TP-AUTH-MODULE has 20 TCs (6 reused, 14 new)

Sprint 3:
  Day 1: test-automation reads TP-AUTH-MODULE, selects 18 Candidate TCs to automate
         Creates kata.manifest.json with Playwright tests for these 18
         Remaining 2 Manual TCs stay as manual (human-executed)
```

---

## Troubleshooting: Gaps Between Skills

### Gap 1: TC Exists in test-documentation but is Deferred

**Situation**:
- test-documentation classified TC-456 as **Deferred** (owned by perf suite)
- test-planning discovers TC-456 when deriving TCs
- Should test-planning link it?

**Answer**: **NO, do not link Deferred TCs to Test Plan**. Deferred TCs are not active regression tests; they're documentation-only. If you need to reference them, note it in a comment, but don't add to the traceability matrix.

### Gap 2: test-documentation creates TC but wrong classification

**Situation**:
- test-documentation created TC-456 classified as **Manual** (requires human judgment)
- test-planning discovers it and wants to mark as **Candidate** (automate it)

**Answer**: **Ask for re-classification via a note in the Test Plan**. Document the discrepancy:

```
Note: TC-456 (should log in successfully) is classified as Manual in test-documentation, 
      but this Test Plan marks it Candidate because automated UI testing is feasible. 
      Recommend re-classifying in test-documentation for consistency.
```

Then, escalate to the QA lead to verify the classification change with the team.

### Gap 3: New AC added after test-documentation ran

**Situation**:
- Story PROJ-123 originally had AC-1, AC-2, AC-3
- test-documentation created 8 TCs for those 3 ACs
- Story AC is updated to include AC-4 (new requirement)
- test-planning needs to add TCs for AC-4

**Answer**:

1. In Phase 1, note the AC change:
   ```
   Original AC (test-documentation): AC-1, AC-2, AC-3 (8 TCs)
   Updated AC (in progress): AC-1, AC-2, AC-3, AC-4 (NEW)
   ```

2. In Phase 3, derive TCs for AC-4 only:
   ```
   AC-4 + EP → TC-009, TC-010, TC-011 (new TCs for new AC)
   ```

3. In Phase 4, link all TCs:
   - TC-456, TC-457, TC-458 (reused from test-documentation, covering AC-1)
   - TC-459, TC-460, TC-461 (reused from test-documentation, covering AC-2)
   - TC-462, TC-463, TC-464 (reused from test-documentation, covering AC-3)
   - TC-009, TC-010, TC-011 (newly created, covering AC-4)

---

## Best Practices

1. **Always query existing TCs first** (Phase 3, before deriving)
   - Avoid duplication
   - Reuse stable, already-documented TCs
   - Document the source (test-documentation vs test-planning)

2. **Document reuse explicitly** (in Test Plan Section 7)
   - Name the source skill and Story key
   - Show counts: "3 reused, 12 new"

3. **Link (don't copy) existing TCs**
   - Link in TMS (Jira link type: "tests")
   - Never duplicate TC definitions

4. **Mark Candidate TCs for test-automation handoff**
   - Include ROI scores (frequency, maintenance, confidence, complexity)
   - Feed clean JSON to test-automation

5. **Flag Manual and Deferred TCs**
   - Manual: included in Test Plan but executed by humans
   - Deferred: documented for context but owned by another suite

---

## References

- **test-documentation/SKILL.md** — TC creation, classification, ROI scoring
- **test-documentation/references/test-design-doctrine.md** — Candidate/Manual/Deferred criteria
- **test-planning/SKILL.md** — Phase 3 Manual TC Design, Phase 4 TMS artifact creation
- **test-automation/SKILL.md** — Candidate TC automation planning
