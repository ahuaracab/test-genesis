# Fictional HU Register

**Purpose**: When a repository has no TMS tickets but has existing code with features worth testing, Phase 4.5 of `project-discovery` generates synthetic User Story records here. Each entry is marked `@fictional('ID')` so that `sprint-testing` can find and use it.

**Populated by**: `project-discovery` Phase 4.5 (only if real TMS unavailable or backlog empty)  
**Consumed by**: `sprint-testing` HU Input Router (detects `@fictional` in discovery-manifest.json, looks up AC here)

---

## Example Register

| HU_ID | Title | AC (Code-Derived) | Source Feature | Source Flows | Status |
|-------|-------|------------------|-----------------|--------------|--------|
| @fictional('RO-001') | User Authentication | User can log in with email + password; session persists across page reload | User login / auth | critical-flows: login_flow, session_restore | draft |
| @fictional('RO-002') | Data Export | User can export filtered results to CSV; file contains all columns shown in UI | Data export | critical-flows: data_export_flow | draft |

---

## Schema

Each row carries:
- **HU_ID**: `@fictional('RO-NNN')` — synthetic identifier, repo-scoped counter
- **Title**: Feature name (from `business-feature-map.md`)
- **AC (Code-Derived)**: Acceptance criteria synthesized from:
  - Feature description + code paths in `business-feature-map.md`
  - Traces from `critical-flows.md` that touch this feature
  - Non-functional signals found in `repo-analysis.md` (auth mechanism, rate-limiting, etc.)
- **Source Feature**: Row number or name from `business-feature-map.md`
- **Source Flows**: Which `critical-flows.md` traces implement this feature
- **Status**: Always `draft` (synthetic, code-derived; never negotiated with product owner)

---

## Downstream Handling

`sprint-testing` Stage 1 Planning, when invoked with a story key like `RO-001`:
1. Reads `discovery-manifest.json`, finds `fictional_hu_mode: true`
2. Looks up `@fictional('RO-001')` in this register
3. Uses the AC (Code-Derived) as authoritative — no product owner negotiation
4. Produces ATP/ATS with `HU_TYPE: @fictional` metSystemta
5. `test-documentation` receives ATP/ATS, reads the metSystemta, and skips TMS sync

---

## When NOT Generated

If `project-discovery` Phase 4 finds a real TMS (Jira, Azure DevOps, Notion, etc.) with accessible backlog, Phase 4.5 does not run. Set `fictional_hu_mode: false` in `.context/discovery-manifest.json` instead.
