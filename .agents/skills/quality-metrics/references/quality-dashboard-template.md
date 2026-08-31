# Quality Dashboard Template — Reporting Format

HTML/Markdown template for generating executive quality dashboards.

## Dashboard Structure

### 1. Executive Summary
- Overall health score (Red/Yellow/Green)
- Pass rate this sprint
- Critical issues count
- Go/No-Go recommendation

### 2. Key Metrics Table
| Metric | Value | Target | Status | Trend |
|--------|-------|--------|--------|-------|
| Pass Rate | X% | ≥85% | ✓/✗ | ↗/→/↘ |
| Coverage | X% | ≥60% | ✓/✗ | ↗/→/↘ |
| Escape Rate | X% | ≤5% | ✓/✗ | ↗/→/↘ |
| Automation ROI | X% | ≥40% | ✓/✗ | ↗/→/↘ |

### 3. Defect Breakdown
- Critical: N issues
- Major: N issues
- Minor: N issues
- Trend: pie chart or table

### 4. Test Execution Summary
- Total tests: N
- Passed: N (X%)
- Failed: N (X%)
- Skipped: N (X%)

### 5. Risk Assessment
- High-risk features with coverage %
- Low-coverage areas
- Blockers for deployment

### 6. Recommendations
- GO / CAUTION / NO-GO decision
- Conditions for deployment
- Follow-up actions

---

**Standards**:
- IEEE 29119-2 reporting
- ISTQB Quality Gate criteria
