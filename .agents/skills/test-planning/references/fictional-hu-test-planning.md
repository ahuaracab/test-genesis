# Fictional HU Test Planning — Local-Only Workflow

## Overview

**Fictional Human User (HU)** projects are used during **development** when a real user story does not yet exist in the TMS, but the team wants to create formal Test Plans with test cases. Common scenarios:

- **Proof of concept**: Testing a new feature idea before it's written up as a Story
- **Spike/research**: Exploring API behavior, third-party library compatibility
- **Pre-development**: Test planning happens before the Story is created in Jira
- **Fictional personas**: Testing against a hypothetical user flow (not tied to a real Sprint)

**Fictional HU Test Plans are LOCAL-ONLY**: they generate NO TMS artifacts, cache test planning locally, and can seamlessly migrate to a real TMS later when a Story key becomes available.

---

## HU Type Detection (Phase 0)

The skill detects HU type via 3 signals:

### Signal 1: Story Key Provided

- Input: `PROJ-123` (real Jira Story key)
- Detection: `HU_TYPE: @real` → Normal Phase 0 TMS gate applies
- Path: Proceed to TMS modality resolution; write artifacts to TMS

### Signal 2: @fictional() Syntax

- Input: `@fictional('PROJ-001')` or `@fictional('auth-spike')`
- Detection: `HU_TYPE: @fictional` → Skip Phase 0 TMS gate; local-only mode
- Path: Skip all TMS operations; cache locally

### Signal 3: Standalone (No Story Key)

- Input: No Story key provided; user runs skill without a `-key` argument
- Detection: Ask user: "Do you have a Story key, or is this exploratory/fictional?" 
  - "Story key" → HU_TYPE: @real (probe TMS modality)
  - "Exploratory / fictional" → HU_TYPE: @fictional (proceed to Phase 1 locally)
  - "Standalone" → Treat as `@fictional('adhoc-<YYYY-MM-DD>')`

---

## Phase 0 Skip: Fictional HU

When `HU_TYPE: @fictional`:

```
Phase -1 Resume check → Check `.session/test-planning/fictional-<hu-id>/` (if resuming existing plan)
    ↓
Phase 0 HU Type detection → RESULT: `HU_TYPE: @fictional`, SKIP TMS modality gate
    ↓
Phase 1 Gather Scope (locally, no TMS)
    ↓
Phase 2 Author Resources/Schedule (if formal mode, locally)
    ↓
Phase 3 Design Manual TCs (locally, no TMS)
    ↓
Phase 4 CREATE LOCAL CACHE (no TMS write)
```

**Key difference from real HU**: Phase 4 (TMS artifact creation) is SKIPPED. Instead, Phase 4 caches the YAML locally.

---

## Local Storage: Fictional HU Cache Paths

### Primary Cache: `.context/business/fictional-test-plans/<hu-id>/`

All fictional HU Test Plans live here, organized by HU ID:

```
.context/business/fictional-test-plans/
  ├── auth-spike/
  │   ├── test-plan.yaml                    # Complete ISQTB 10-section Test Plan
  │   ├── manual-test-cases.md              # Markdown export of manual TCs
  │   ├── traceability-matrix.md            # AC ↔ TC ↔ Risk matrix
  │   └── metSystemta.json                     # HU type, created date, status
  │
  ├── login-ux-exploration/
  │   ├── test-plan.yaml
  │   ├── manual-test-cases.md
  │   └── metSystemta.json
  │
  └── PROJ-adhoc-2026-09-01/  # Standalone, auto-named by date
      ├── test-plan.yaml
      ├── manual-test-cases.md
      └── metSystemta.json
```

**Why this path?** `.context/business/` is where business artifacts (fictional HU log, acceptance criteria, risk registers) live. Test Plans for fictional HUs are business-level artifacts, not TMS artifacts.

### Session Storage: `.session/test-planning/<hu-id>/`

Session-level working files (resume state, progress):

```
.session/test-planning/auth-spike/
  ├── plan.md                              # Session plan + ISQTB sections (in-progress)
  ├── progress.md                          # Session checkpoint log (resume state)
  └── test-cases.yaml                      # Derived manual TCs (Phase 3 output)
```

---

## Fictional HU MetSystemta

Each fictional HU Test Plan stores metSystemta in `metSystemta.json`:

```json
{
  "hu_id": "auth-spike",
  "hu_type": "fictional",
  "created_date": "2026-09-01T10:30:00Z",
  "created_by": "qa@example.com",
  "status": "active",  // active | archived | migrated
  "notes": "Proof of concept for passwordless auth. Testing FIDO2 flow before design is finalized.",
  "real_story_key": null,  // populated after migration to real TMS
  "migration_date": null,
  "tms_artifact_id": null
}
```

**Statuses**:
- **active**: Test Plan is current, under development or active testing
- **archived**: Test Plan is old, kept for historical reference
- **migrated**: Test Plan was promoted to a real Story key and moved to TMS

---

## Phase 4 for Fictional HU: Local Cache Creation

When `HU_TYPE: @fictional`, Phase 4 does NOT write to TMS. Instead:

### Step 1: Verify Local Cache Directory

```bash
mkdir -p .context/business/fictional-test-plans/{{HU_ID}}/
```

### Step 2: Write Test Plan YAML

Copy the complete ISQTB YAML from `.session/test-planning/<hu-id>/plan.md` to:

```
.context/business/fictional-test-plans/{{HU_ID}}/test-plan.yaml
```

**Content**: Full YAML matching `test-planning/references/isqtb-10-section-template.yaml` structure.

### Step 3: Export Manual TCs to Markdown

Convert manual TCs from `.session/test-planning/<hu-id>/test-cases.yaml` to:

```
.context/business/fictional-test-plans/{{HU_ID}}/manual-test-cases.md
```

**Format** (Markdown table):

```markdown
# Manual Test Cases

| TC ID | Name | Precondition | Steps | Expected Result | Classification |
|---|---|---|---|---|---|
| TC-001 | should login successfully | Account exists | 1. Enter email 2. Enter pwd 3. Click Sign In | User authenticated | Candidate |
| TC-002 | should reject empty email | At login page | 1. Leave email empty 2. Blur field | Validation error | Manual |
| TC-003 | should enforce min password length | At login page | 1. Enter 7-char pwd | Error: min 8 chars | Candidate |
```

### Step 4: Write Traceability Matrix

Create:

```
.context/business/fictional-test-plans/{{HU_ID}}/traceability-matrix.md
```

**Format**:

```markdown
# Traceability Matrix: AC ↔ TC ↔ Risk

## AC-1: User can log in with valid email + password
- **TCs**: TC-001 (Candidate), TC-002 (Manual), TC-003 (Candidate)
- **Risks**: R-001 (Auth bypass), R-002 (Brute force)
- **Coverage**: 100% (3 TCs, all critical aspects covered)

## AC-2: Login fails with invalid credentials
- **TCs**: TC-004 (Candidate), TC-005 (Candidate)
- **Risks**: R-002 (Brute force protection)
- **Coverage**: 100%

## Risk: R-001 Auth Bypass
- **TCs**: TC-001, TC-006 (token tampering), TC-007 (session fixation)
- **Coverage**: 3 TCs dedicated to auth bypass scenarios

## Risk: R-002 Brute Force
- **TCs**: TC-002, TC-004, TC-008 (rate limiting)
- **Coverage**: 3 TCs dedicated to brute force prevention
```

### Step 5: Write MetSystemta

Create:

```
.context/business/fictional-test-plans/{{HU_ID}}/metSystemta.json
```

**Content** (JSON):

```json
{
  "hu_id": "auth-spike",
  "hu_type": "fictional",
  "created_date": "2026-09-01T10:30:00Z",
  "created_by": "qa@example.com",
  "status": "active",
  "notes": "Passwordless auth PoC. FIDO2 flow verification before final design.",
  "real_story_key": null,
  "migration_date": null,
  "tms_artifact_id": null,
  "sections_completed": [1, 2, 3, 4, 10],  // ISQTB sections
  "test_case_count": {
    "total": 8,
    "candidate": 5,
    "manual": 2,
    "deferred": 1
  }
}
```

### Step 6: Update Session Record

Append to `.session/test-planning/<hu-id>/progress.md`:

```
## Phase 4 — Create Artifacts — Complete
- Status: SUCCESS (local cache created)
- HU Type: fictional
- Cache Path: .context/business/fictional-test-plans/auth-spike/
  - test-plan.yaml: CREATED
  - manual-test-cases.md: CREATED
  - traceability-matrix.md: CREATED
  - metSystemta.json: CREATED
- Next: Export & Archive (optional)
```

---

## Using Fictional HU Test Plans

### Viewing a Fictional HU Plan

```bash
cat .context/business/fictional-test-plans/auth-spike/test-plan.yaml
cat .context/business/fictional-test-plans/auth-spike/manual-test-cases.md
cat .context/business/fictional-test-plans/auth-spike/traceability-matrix.md
```

### Sharing a Fictional HU Plan

Export to PDF or HTML (optional Phase 4.5 action):

```bash
# Convert YAML + Markdown to HTML
pandoc .context/business/fictional-test-plans/auth-spike/test-plan.yaml \
       .context/business/fictional-test-plans/auth-spike/manual-test-cases.md \
       -o /tmp/auth-spike-test-plan.html

# Share with team
```

### Archiving a Fictional HU Plan

If a fictional HU is no longer needed, archive it:

```bash
# Move to archive directory
mv .context/business/fictional-test-plans/auth-spike/ .context/business/.archived/fictional-test-plans/auth-spike-2026-09-30/

# Update metSystemta.json
# status: "archived"
```

---

## Migration: Fictional HU → Real Story (Re-run with Real Key)

When a fictional HU matures into a real Story in Jira:

### Pre-Migration Checklist

1. Real Story created in Jira (e.g., `PROJ-123`)
2. Story has acceptance criteria matching (or expanded from) fictional HU scope
3. Team ready to import Test Plan into TMS

### Migration Steps

#### Step 1: Re-run the skill with real Story key

```bash
/test-planning PROJ-123
```

The skill detects:

```
Phase 0 HU Type detection:
  - Input: PROJ-123 (real Story key)
  - HU_TYPE: @real
  - Check if `.context/business/fictional-test-plans/*/` has related plan
    (smart: if fictional plan scope matches Story AC, prompt to reuse)
```

#### Step 2: Skill offers merge / reuse options

**Scenario A**: Fictional plan scope MATCHES Story AC exactly

```
Q: Fictional Test Plan found (auth-spike) with scope matching PROJ-123.
   Reuse it? (Merge manual TCs, link to real Story, write to TMS)
   Options:
   A. Yes, reuse and migrate to TMS
   B. No, start fresh with new scope
```

If A: Proceed to Phase 2 (Resources/Schedule if formal mode), then Phase 4 (write to TMS).

**Scenario B**: Fictional plan scope DIFFERS from Story AC

```
Q: Fictional Test Plan found (auth-spike) but scope differs from PROJ-123 AC.
   Start fresh with new Story AC?
   A. Yes, new Test Plan for PROJ-123
   B. No, abort
```

If A: Proceed normally (Phase 1 scopes from Story AC).

#### Step 3: Phase 4 writes to TMS

When reusing:

1. Update Test Plan metSystemta:
   ```json
   {
     "hu_id": "auth-spike",
     "hu_type": "real",  // CHANGED
     "real_story_key": "PROJ-123",  // POPULATED
     "migration_date": "2026-09-15T14:00:00Z",
     "status": "migrated",
     "tms_artifact_id": "XRAY-TP-001"  // POPULATED
   }
   ```

2. Write Test Plan to TMS (normal Phase 4 for real HU).

3. Keep fictional cache as archive (rename to `.context/business/.archived/`).

---

## Integration: Fictional HU Defects

During fictional HU testing, defects are found. They're stored locally:

```
.context/business/fictional-defects.md
```

When migrating to real TMS, defects can be filed as real Jira bugs:

```markdown
# Fictional Defects (Migrated to Real TMS)

## Defect: D-001 (MIGRATED → PROJ-125)
- **Title**: Password field should mask input
- **Fictional HU**: auth-spike
- **Found by**: TC-012
- **Status**: Open (in fictional); Migrated to PROJ-125 (real)
- **Real Jira Bug**: PROJ-125

## Defect: D-002 (OPEN in fictional)
- **Title**: 2FA timeout is too short (2 min)
- **Fictional HU**: auth-spike
- **Found by**: TC-015
- **Status**: Open (not yet migrated to real TMS; can be filed when Story goes live)
```

---

## Benefits of Fictional HU Test Planning

1. **Early planning**: Create formal Test Plans before Stories are written
2. **Local iteration**: Refine scope, objectives, TCs without polluting TMS
3. **Seamless migration**: Promote to real TMS when ready (no re-work)
4. **Proof of concept**: Validate test strategy before committing to a Sprint
5. **Offline work**: Test planning can happen without TMS access (network issues, etc.)

---

## Limitations of Fictional HU Test Planning

- **No TMS integrations**: Can't link to real Stories, Sprints, Epics
- **Manual export**: Sharing requires manual PDF/HTML export (not live TMS sync)
- **No automated testing feedback**: CI/CD results are not auto-synced to fictional TCs
- **No team collaboration via TMS**: Team must coordinate via git/email, not TMS comments

**Solution**: Migrate to real TMS (Step 3 above) to unlock full collaboration and automation.

---

## References

- **test-planning/SKILL.md** — Phase 0 HU Type detection, Phase 4 Fictional HU path
- **test-planning/references/isqtb-10-section-template.yaml** — Template structure (same for fictional and real)
- **.context/business/fictional-hu-integration-guide.md** — Full fictional HU integration (across skills)
