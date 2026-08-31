# Trend Analysis Guide — Metric Evolution Tracking

Guide for analyzing and interpreting test metric trends over time (sprints, releases).

## Trend Calculation

**Data Collection**: Capture metrics every sprint (or release cycle)

**Trend Window**: Minimum 3 data points; recommend last 10 runs

**Slope Calculation**:
```
Slope = (Latest_Value - Oldest_Value) / (N_Runs - 1)
```

## Trend Classification

| Slope | Classification | Interpretation |
|-------|-----------------|-----------------|
| > +0.5% | IMPROVING | Quality/coverage/ROI increasing — positive trend |
| ±0.5% | STABLE | Metric consistent — steady state |
| < -0.5% | DECLINING | Quality/coverage declining — attention needed |

## Visualization

- **Line Chart**: Sprint vs metric value (easy for stakeholders)
- **Arrow Icons**: ↗ IMPROVING, → STABLE, ↘ DECLINING
- **Baseline**: Target line on chart for reference

## Interpretation & Action

**IMPROVING**:
- Celebrate progress
- Maintain practices that drove improvement
- Look for plateau — adjust goals upward

**STABLE**:
- Quality stable at current level
- Monitor for regressions
- Consider process improvements

**DECLINING**:
- Root cause analysis (scope increase? team change? environment issue?)
- Immediate action plan
- Escalate if critical metric (pass rate, escape rate)

---

**Standards**:
- IEEE 29119-2 (metrics over time)
- Statistical process control (SPC) principles
