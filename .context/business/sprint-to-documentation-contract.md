# Data Contract: ATP/ATS/ATR → test-documentation Handoff

**Scope**: Formal specification of metSystemta and guarantees that `sprint-testing` provides to `test-documentation` so that downstream automation prioritization works identically regardless of HU source (real TMS vs. fictional code-derived).

---

## MetSystemta Contract

Every ATP (Acceptance Test Plan), ATS (Acceptance Test Set), and ATR (Acceptance Test Report) produced by `sprint-testing` **MUST** carry the following metSystemta fields:

| Field | Type | Values | Meaning |
|-------|------|--------|---------|
| `HU_TYPE` | enum | `@real` \| `@fictional` | Source of the HU: real TMS ticket vs. code-derived |
| `HU_ID` | string | `JIRA-123` \| `@fictional('RO-001')` | Identifier for downstream traceability |
| `AC_SOURCE` | string | `tms` \| `code-derived` | Whether AC was negotiated (TMS) or synthesized from code analysis |
| `HU_TITLE` | string | free text | User Story / Feature title for ATP/ATR artifact naming |

---

## Handoff Behavior

### When HU_TYPE = @real

- **ATP/ATS/ATR are real TMS artifacts** (Jira issues, Xray Test Sets, etc.)
- **test-documentation behavior**:
  - Reads ATP/ATS/ATR from the TMS (or from synced `.context/PBI/stories/` markdown cache)
  - Scores existing code for automation ROI (Automation Priority Score) against these AC
  - Produces artifact recommendations (Candidate → Gherkin, Manual → Manual, Deferred → report only)
  - **Syncs results back to TMS**: Updates Jira transitions, posts QA comments, links Test Cases
  - **Defect filing**: Uses `HU_ID` (JIRA-123) as the parent / traceability link

### When HU_TYPE = @fictional

- **ATP/ATS/ATR are synthetic artifacts** stored in `.context/business/fictional-hu-log.md`
- **test-documentation behavior**:
  - Reads ATP/ATS/ATR from `.context/business/fictional-hu-log.md` (no TMS call)
  - Scores existing code for automation ROI identically to @real HU
  - Produces identical artifact recommendations (same ROI formula, same prioritization)
  - **DOES NOT sync to TMS**: No Jira transitions, no TMS comments, no attempt to create tickets
  - **Defect filing**: Links to business-feature-map.md row (not a Jira Story)
  - **Output storage**: All ATP/ATS/ATR results stay local in `.context/business/` (not pushed to TMS)

---

## Guarantees from sprint-testing

1. **Every ATP/ATS/ATR carries `HU_TYPE`** — no ambiguity at handoff
2. **AC is treated identically**: Whether @real or @fictional, AC is passed through as authoritative; no re-negotiation happens in `test-documentation`
3. **Both paths produce identical test design** — same techniques (EP, BVA, State-Transition), same defect classification, same coverage expectations
4. **Defect routing is unambiguous**:
   - `HU_TYPE: @real` → defect links to TMS Story
   - `HU_TYPE: @fictional` → defect links to business-feature-map entry

---

## Why This Contract Exists

Without this contract, `test-documentation` would need to know whether a Story came from TMS or code — creating a branch in logic, a source of bugs, and operational confusion. Instead:

- **sprint-testing tags every artifact** with its source
- **test-documentation treats both identically** in all test-design decisions
- **Only the downstream action changes** (TMS sync vs. local-only)
- **Result**: One code path, two behaviors, determined by a single metSystemta field

---

## Implementation Checklist

- [ ] `sprint-testing` Phase 4.5 generates `.context/business/fictional-hu-log.md` with `@fictional('ID')` entries
- [ ] `sprint-testing` Stage 1-3 add `HU_TYPE` to every ATP/ATS/ATR artifact
- [ ] `test-documentation` reads `HU_TYPE` before any TMS operation
- [ ] `test-documentation` skips TMS sync if `HU_TYPE: @fictional`
- [ ] Defect filing respects `HU_TYPE` (Jira link for @real, feature-map link for @fictional)
