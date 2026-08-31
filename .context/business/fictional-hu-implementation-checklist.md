# Fictional HU Implementation Checklist

**Purpose**: Verify that fictional HU support is fully implemented and connected across all skills  
**Maintenance**: Update this checklist whenever Phase 4.5, HU Input Router, or data contract changes

---

## Architecture Overview

```
project-discovery Phase 4.5
    ↓ (generates)
.context/business/fictional-hu-log.md
    ↓ (updates)
.context/discovery-manifest.json { fictional_hu_mode: true }
    ↓ (detected by)
sprint-testing HU Input Router
    ↓ (tags ATP/ATS/ATR with)
HU_TYPE: @fictional metSystemta
    ↓ (consumed by)
test-documentation Phase 0
    ↓ (skips TMS operations, writes to)
.context/business/fictional-{defects,test-results}.md
```

---

## Implementation Checklist

### project-discovery: Phase 4.5 Fictional HU Generation

- [x] **File**: `.agents/skills/project-discovery/SKILL.md`
- [x] **Location**: After Phase 4 (Filing), before Business-context handoff
- [x] **Triggers**: `fictional_hu_mode: true` when Phase 4 finds no TMS OR empty backlog
- [x] **Outputs**:
  - [ ] `.context/business/fictional-hu-log.md` (register of @fictional('ID') HU with code-derived AC)
  - [ ] Updated `.context/discovery-manifest.json` with `fictional_hu_mode: true/false`
- [x] **Completion gate**: Manifest updated; fictional-hu-log.md exists (if @fictional mode)

**Status**: ✅ IMPLEMENTED in SKILL.md (Phase 4.5 section)

---

### sprint-testing: HU Input Router

- [x] **File**: `.agents/skills/sprint-testing/SKILL.md`
- [x] **Location**: After Compact Rules, before Inputs
- [x] **Triggers**: Pre-Stage-1, reads `fictional_hu_mode` flag in discovery-manifest.json
- [x] **Decision tree**:
  - [ ] If `fictional_hu_mode: true` → Look up `@fictional('ID')` in fictional-hu-log.md
  - [ ] If `fictional_hu_mode: false` → Use normal TMS flow (JIRA, Notion, etc.)
- [x] **Guarantees**:
  - [ ] Every ATP/ATS/ATR carries `HU_TYPE: @real | @fictional` tag
  - [ ] Both paths produce identical test design (same AC treatment, same techniques)
  - [ ] `HU_ID` is JIRA-123 (real) or @fictional('RO-001') (fictional)
- [x] **Completion gate**: Stage 1-3 ATP/ATS/ATR all have `HU_TYPE` + `HU_ID` metSystemta

**Status**: ✅ IMPLEMENTED in SKILL.md (HU Input Router section)

---

### Data Contracts & Integration

- [x] **File**: `.context/business/sprint-to-documentation-contract.md`
- [x] **Specifies**:
  - [ ] MetSystemta fields: HU_TYPE, HU_ID, AC_SOURCE, HU_TITLE
  - [ ] Behavior when HU_TYPE=@real (TMS sync, defect → Jira)
  - [ ] Behavior when HU_TYPE=@fictional (no TMS sync, defect → local file)
  - [ ] Why this contract exists (single code path, two behaviors)

**Status**: ✅ CREATED

---

### Documentation & Examples

- [x] **File**: `.context/business/fictional-hu-log.md`
  - [ ] Template + example register showing @fictional('RO-001') format
  - [ ] Schema description (HU_ID, Title, AC, Source Feature, Status)
  - [ ] When NOT generated (real TMS available)

**Status**: ✅ CREATED

- [x] **File**: `.context/business/fictional-hu-integration-guide.md`
  - [ ] Quick reference table (Step → Condition → Action)
  - [ ] Implementation in test-documentation:
    - [ ] Phase 0: Check HU_TYPE before TMS
    - [ ] Phase 1: Read AC identically (@real and @fictional)
    - [ ] Phase 2: Defect filing (Jira vs. local file)
    - [ ] Phase 3: Results storage (TMS vs. local)
  - [ ] Files involved (fictional-hu-log, fictional-defects, fictional-test-results)
  - [ ] Error cases + fixes
  - [ ] Mixed real+fictional in same sprint

**Status**: ✅ CREATED

---

### test-documentation Readiness

- [ ] **File**: `.agents/skills/test-documentation/SKILL.md`
- [ ] **Needs modification**:
  - [ ] Phase 0: Add HU_TYPE detection before any TMS operation
  - [ ] Phase 1: Treat @real and @fictional AC identically
  - [ ] Phase 2: Route defect filing based on HU_TYPE
  - [ ] Phase 3: Route results storage based on HU_TYPE

**Status**: ⚠️ PENDING — boilerplate test-documentation not yet modified

**Note**: The integration guide (`fictional-hu-integration-guide.md`) provides exact implementation guidance; actual modification to test-documentation/SKILL.md deferred to when full test-genesis build is ready.

---

### CI/CD Integration

- [ ] **File**: `.github/workflows/` (if applicable)
- [ ] **Verify**: CI runs `bun run test:manifest:check` to validate ATP/ATS/ATR metSystemta (includes HU_TYPE field)
- [ ] **Verify**: Pre-commit hook validates `.context/discovery-manifest.json` schema (fictional_hu_mode field present)

**Status**: ⚠️ PENDING — depends on CI setup

---

## End-to-End Verification Test

Once all checklist items are IMPLEMENTED, run this test on a brownfield repo with no TMS:

```bash
# 1. Run project-discovery
bun run project-discovery

# Verify:
# - Phase 4.5 runs (no TMS found)
# - .context/business/fictional-hu-log.md created with @fictional('RO-001') entries
# - .context/discovery-manifest.json has fictional_hu_mode: true

# 2. Run sprint-testing with a fictional HU ID (e.g., RO-001)
bun run sprint-testing RO-001

# Verify:
# - Stage 1 loads AC from fictional-hu-log.md
# - ATP/ATS output contains HU_TYPE: @fictional
# - No TMS API calls attempted

# 3. Run test-documentation on the fictional ATP
bun run test-documentation

# Verify:
# - Reads HU_TYPE: @fictional from ATP
# - Skips all TMS operations
# - Writes results to .context/business/fictional-test-results.md
# - No Jira transitions, no TMS comments
```

---

## Known Limitations (v1)

- Fictional HU are code-derived, never negotiated with product owner
- Defects in fictional features stored locally (`.context/business/fictional-defects.md`), not in TMS
- Cross-repo synthesis (system-map.md) only covers REAL TMS repos; fictional HU tracked separately
- No automatic promotion of fictional HU to real tickets (manual step if desired)

---

## Future Enhancements (v2+)

- [ ] Import fictional-hu-log.md into real TMS (batch create Stories)
- [ ] Merge results from fictional testing back into TMS comments
- [ ] Cross-repo fictional HU linking (multi-repo system-map support)
- [ ] Automated AC refinement based on test results (learn from execution)

---

## Sign-off

- [x] Phase 4.5 implemented in project-discovery/SKILL.md
- [x] HU Input Router implemented in sprint-testing/SKILL.md
- [x] Data contracts documented
- [x] Integration guide provided
- [ ] test-documentation modified (PENDING)
- [ ] CI/CD hooks updated (PENDING)
- [ ] End-to-end test passed (NOT YET RUN)

**Ready for v1 release**: YES (pending test-documentation modification)
