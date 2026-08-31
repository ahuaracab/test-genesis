# Fictional HU Integration Guide

**For**: AI agents running `test-documentation`, `sprint-testing`, or maintenance  
**Purpose**: How to handle `HU_TYPE: @fictional` metSystemta so that automation scoring works identically regardless of HU source

---

## Quick Reference

| Step | Condition | Action |
|------|-----------|--------|
| 1. Read ATP/ATS/ATR | `HU_TYPE: @fictional` present? | YES → Skip all TMS operations below |
| 2. TMS transitions | Want to update Jira state? | Only if `HU_TYPE: @real` |
| 3. Defect filing | Need to link a bug? | If `@real` → use `HU_ID` (JIRA-123); If `@fictional` → link to `business-feature-map.md` row |
| 4. Results storage | Where do test results live? | If `@real` → TMS (Jira comments); If `@fictional` → `.context/business/` (local only) |

---

## Implementation in test-documentation

### Phase 0 — Before TMS Operation

Before calling ANY TMS tool (create, transition, comment, link), **check the ATP/ATS/ATR metSystemta**:

```
if HU_TYPE == "@fictional":
  → Skip TMS operations entirely
  → Proceed to local storage (see below)
  → Mark in output: "Fictional HU — results local only"
else (HU_TYPE == "@real"):
  → Proceed with normal TMS sync (transitions, comments, defect filing)
```

### Phase 1 — Reading AC

Both @real and @fictional HU have AC in identical format. Read and treat as authoritative:
- **@real**: AC came from product owner (via TMS)
- **@fictional**: AC came from code analysis (via `.context/business/fictional-hu-log.md`)

**No difference in test design** — same techniques (EP, BVA, State-Transition), same scoring formula.

### Phase 2 — Defect Filing

When a test finds a defect:

**If `HU_TYPE: @real`**:
```
Create Jira Bug/Defect:
  parent: qa.qa_epics.defect_epic
  link to Story: HU_ID (JIRA-123)
  components: [product module]
```

**If `HU_TYPE: @fictional`**:
```
Create local defect record in .context/business/fictional-defects.md:
  | HU_ID | Feature | Defect Summary | Evidence | Severity |
  | @fictional('RO-001') | User Login | Session resets on browser refresh | Test case RO-001-05 | High |

DO NOT create a Jira issue (ticket doesn't exist in TMS)
Link to business-feature-map.md row instead
```

### Phase 3 — Results Storage

**If `HU_TYPE: @real`**:
```
Post QA comment to Jira Story:
  "ATP verification: X cases planned, Y executed, Z passed"
  Attach ATP markdown if large
Transition Story to: "qa_passed" or "qa_defects" (depending on result)
```

**If `HU_TYPE: @fictional`**:
```
Append to .context/business/fictional-test-results.md:
  | HU_ID | Feature | ATP Planned | ATP Executed | Pass Rate | Defects |
  | @fictional('RO-001') | User Login | 5 cases | 5 cases | 100% | 0 |

DO NOT post to Jira
DO NOT transition a TMS state
All evidence stays local
```

---

## Files Involved

| File | Written by | Read by | Purpose |
|------|-----------|---------|---------|
| `.context/business/fictional-hu-log.md` | project-discovery Phase 4.5 | sprint-testing HU Input Router | Synthetic HU register + AC |
| `.context/business/fictional-defects.md` | test-documentation (if @fictional found) | Auditing, manual review | Defects found in fictional HU testing |
| `.context/business/fictional-test-results.md` | test-documentation (if @fictional found) | Auditing, reporting | Test results for fictional HU |
| `.context/discovery-manifest.json` | project-discovery Phase 4 | sprint-testing Phase 0 | Flag: `fictional_hu_mode: true/false` |
| `sprint-testing` ATP/ATS/ATR outputs | sprint-testing Stages 1-3 | test-documentation Phase 0 | MetSystemta: `HU_TYPE: @real \| @fictional` |

---

## Testing the Contract

To verify fictional HU works end-to-end:

1. **Setup**: Create a brownfield repo with code but no TMS
2. **Run project-discovery**: Phase 4 finds no tracker; Phase 4.5 generates `.context/business/fictional-hu-log.md`
3. **Run sprint-testing**: Stage 1 detects `fictional_hu_mode: true`, loads fictional HU from log
4. **Verify**: ATP/ATS output contains `HU_TYPE: @fictional`
5. **Run test-documentation**: Should skip all TMS operations and write results to `.context/business/fictional-test-results.md` instead

---

## Error Cases

| Error | Cause | Fix |
|-------|-------|-----|
| "Story KEY not in fictional HU register" | HU_ID in sprint-testing doesn't match any @fictional('ID') in log | Verify Phase 4.5 ran; check discovery-manifest.json for `fictional_hu_mode` |
| "Attempt to transition non-existent Jira ticket" | Code tried TMS sync on @fictional HU | Check HU_TYPE metSystemta; ensure test-documentation reads it first |
| "Defect filed to wrong location" | Bug created in Jira for @fictional feature | Should be in `.context/business/fictional-defects.md` instead |

---

## Transition (Real + Fictional HU in Same Sprint)

It's possible to have both:
- Some stories from real TMS (HU_TYPE: @real)
- Some features from code-derived (HU_TYPE: @fictional)

In the same sprint execution, treat each independently:
- Process `@real` stories → full TMS sync
- Process `@fictional` stories → local storage only
- Each ATP/ATS/ATR already carries `HU_TYPE`, so no ambiguity

**No special coordination needed** — the metSystemta contract handles it automatically.
