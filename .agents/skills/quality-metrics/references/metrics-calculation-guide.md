# Metrics Calculation Guide — IEEE 29119-2 Formulas

Framework for calculating test quality metrics using IEEE 29119-2:2013 standard definitions.

## Core Metrics

### Pass Rate
```
Pass Rate (%) = (Tests Passed / Total Tests Executed) × 100
Target: ≥85%
```

### Defect Density
```
Defect Density = (Total Defects / SLOC) × 1000 lines of code
Target: ≤5 defects per 1000 LOC
```

### Test Coverage
```
Coverage (%) = (Features with Test Cases / Total Features) × 100
Target: ≥60% (minimum), ≥80% (ideal)
```

### Escape Rate
```
Escape Rate (%) = (Defects Found in Production / Total Defects) × 100
Target: ≤5%
```

### Automation ROI
```
Automation ROI (%) = (Automated Tests / Total Tests) × 100
Target: ≥40%
```

## Trend Analysis

Calculate slope over N runs:
```
Slope = (Latest - Oldest) / (N - 1)
Classification: IMPROVING (>+0.5%), STABLE (±0.5%), DECLINING (<-0.5%)
```

---

**Standards**:
- IEEE 29119-2:2013 (Test Metrics)
- ISTQB Quality Metrics
