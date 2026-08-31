---
name: quality-metrics
description: "Generates unified quality dashboards and metrics reports by reading pass rates, defect counts, test coverage, and automation ROI from all testing skills (sprint-testing, test-documentation, regression-testing, test-automation). Calculates ISQTB metrics (Pass Rate, Defect Density, Escape Rate, Coverage %), produces trend analysis, and exports HTML/Markdown dashboards with health scoring. Use for: executive quality reports, post-sprint retrospectives, trend analysis, quality gate assessments, ROI reporting. Triggers on: quality dashboard, metrics report, health status, pass rate trend, quality scorecard, aggregate testing metrics, generate quality report. Do NOT use for: modifying test data or defect records (read-only), adapting automation frameworks (use adapt-framework), or orchestrating test execution (use sprint-testing/regression-testing)."
license: MIT
compatibility: [claude-code, copilot, cursor, codex, opencode]
complementary_categories: [testing-e2e, testing-metrics, reporting]
---

## Forbidden invocations

**NEVER invoke `/sdd-*` skills from this workflow.** SDD is an optional user-installed ceremony; this skill ships self-contained and does not chain SDD under any condition.

This boundary is mechanical, not advisory: `scripts/lint-skills.ts` rejects any `/sdd-` mention outside this section.

# Quality Metrics — Unified Dashboard & Reporting

Generate unified quality dashboards that aggregate metrics from all testing phases (sprint-testing, test-documentation, regression-testing, test-automation) and produce actionable quality reports.

Four phases, always in this order: **Resume → Collect → Calculate → Export**. All reads are non-destructive (no modifications to any test artifacts).

---

## Dependencies

Requires `agentic-qa-core`. Loads on demand:

- `agentic-qa-core/references/behavioral-communication.md` — metrics reporting style
- `agentic-qa-core/references/session-checkpoint-doctrine.md` — Phase 0 resume check
- Optional: visualization library (for chart rendering)

## Compact Rules

**Read-only aggregation** (IEEE 29119-2):
- Pass Rate = (passed / total) × 100
- Defect Density = (critical+major / SLOC) × 1000
- Escape Rate = (production defects / total discovered) × 100
- Coverage = (features with TC / total features) × 100
- Automation ROI = (automated tests / total tests) × 100
- Health Score = (PR×0.40)+(Cov×0.30)+((100-ER)×0.20)+(ROI×0.10)

**Red flags** (alerting thresholds):
- Pass Rate < 85% → RED
- Coverage < 60% → RED
- Escape Rate > 5% → RED
- Health Score < 70 → RED

**Backward compatibility**: Zero impact on sprint-testing, test-documentation, regression-testing, or test-automation. Read-only from all sources.

---

## Phase Workflow

### Phase 0 — Resume Check & Data Verification

Resume from prior session if exists (`.session/quality-metrics/<scope>/`). Verify data sources are available:
- sprint-testing ATP/ATS/ATR artifacts
- test-documentation TC list + ROI scores
- regression-testing execution results
- test-planning coverage report
- Historical snapshots (for trend calculation)

### Phase 1 — Collect Metrics from All Skills

Read (non-destructive) from:
- **sprint-testing**: ATP/ATS/ATR (pass/fail counts, defect severity)
- **test-documentation**: TC inventory (automated, manual, deferred classification)
- **regression-testing**: Test execution results, pass rate, defects filed
- **test-automation**: Automation count (Candidate TCs automated)
- **test-planning**: Coverage metrics (features with TCs, risk breakdown)
- **Historical snapshots**: Prior runs (for trend calculation)

No modifications to any source. Aggregate into common metrics schema.

### Phase 2 — Calculate Metrics & Trends

Compute:
- **Pass Rate** (this run + last 10 runs)
- **Defect Density** (this run + trend)
- **Escape Rate** (if production defects available + trend)
- **Coverage %** (this run, breakdown by risk level)
- **Automation ROI** (this run + trend)
- **Health Score** (weighted 0-100)

Trend calculation (minimum 3 snapshots):
- Slope = (latest - oldest) / (count - 1)
- Classification: IMPROVING (>+0.5%), STABLE (±0.5%), DECLINING (<-0.5%)

Red-flag detection: Compare each metric against thresholds; flag if breached.

### Phase 3 — Export Dashboard & Reports

Generate and output:
- **HTML Dashboard** (interactive, CSS embedded, no CDN)
- **Markdown Report** (archive-friendly, ASCII charts)
- **JSON Snapshot** (machine-readable for next-run trend calculation)
- **Text Summary** (console output, key metrics only)

Choose export format per user request. Save to `.context/PBI/<epic>/<scope>/quality-metrics/`.

---

## Use Cases

| Use Case | Trigger | Output |
|----------|---------|--------|
| **Executive Scorecard** | "quality dashboard" | HTML dashboard + summary (1 page) |
| **Sprint Retrospective** | "quality metrics report" | Markdown report with trends + recommendations |
| **Release Decision** | "quality gate assessment" | GO/NO-GO decision + risk summary |
| **Trend Analysis** | "pass rate trend" | 10-run trend chart + slope analysis |
| **ROI Reporting** | "automation ROI" | Automation % + time saved + investment payoff |

---

## Inputs

- Sprint execution results (pass/fail, defects)
- Test case inventory (count, automation status)
- Coverage data (% features with TCs, by risk level)
- Historical metrics (prior runs for trend calc)

## Outputs

- Quality Dashboard (HTML / Markdown)
- Metrics Report (PDF-ready or text)
- Health Score (0-100, status: RED/YELLOW/GREEN)
- Trend Analysis (10-run window, slope classification)
- Red Flags (breached thresholds)

---

## References

- `.claude/skills/quality-metrics/references/quality-dashboard-template.md` — HTML/Markdown templates
- `.claude/skills/quality-metrics/references/metrics-calculation-guide.md` — IEEE 29119-2 formulas
- `.claude/skills/quality-metrics/references/trend-analysis-guide.md` — Trend interpretation

---

## Backward Compatibility

✅ **ZERO impact on any existing skill**  
✅ **Read-only** from all sources (no modifications)  
✅ **Standalone** (independent of other skills)  
✅ **Optional** (dormant until explicitly invoked)  

Use it for post-sprint reporting, quality gates, or executive dashboards. Ignore it if you prefer manual metric tracking.

---

## Standards

- IEEE 29119-2:2013 (Test Metrics)
- ISQTB Foundation Level (Quality Reporting)
- ISO/IEC/IEEE 29119-1 (Test Processes)

