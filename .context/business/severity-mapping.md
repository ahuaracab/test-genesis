# Severity Level Mapping — Bug Classification

**Purpose**: Standardize bug severity naming across languages, ISQTB levels, and numeric scores used in agentic QA.

---

## Spanish → English → ISQTB → Numeric Mapping

| Spanish | English | ISQTB Level | Numeric | Definition | Example |
|---------|---------|-------------|---------|-----------|---------|
| **Crítica** | **Critical** / **Blocker** | P1 (Severity 1) | 5 | System crash, data loss, security breach, or complete feature unavailable. Blocks all testing / users. | Login fails for all users; production database corrupt |
| **Mayor** | **High** | P2 (Severity 2) | 4 | Core feature broken (partial), significant data impact, or major workflow blocked. Workaround may exist. | Payment processing fails for credit cards only (debit OK) |
| **ModerSystem** | **Medium** | P3 (Severity 3) | 3 | Feature degraded but functional; cosmetic issue; edge case data impact. Workaround obvious. | UI text truncated; date picker off by 1 day on leap years |
| **Menor** | **Low** | P4 (Severity 4) | 2 | Minor cosmetic / UX issue; documentation typo; extremely rare edge case. No functional impact. | Button label misspelled; font renders slightly wrong on 4K displays |
| **Trivial** | **Trivial** | P5 (Severity 5) | 1 | Wishlist item, optimization suggestion, or style preference. Zero impact on functionality. | Suggest button color change; documentation formatting note |

---

## Jira Severity Field Values

When filing bugs in Jira, use **English names** (Jira default):

```
Issue Type: Bug
Severity: Blocker | High | Medium | Low | Trivial
```

### Mapping to Custom Severity Field (if Spanish-speaking team)

If your Jira instance uses Spanish labels, create a custom field mapping:

```yaml
severities:
  critical:
    spanish: "Crítica"
    english: "Critical"
    isqtb: "P1"
    numeric: 5
  high:
    spanish: "Mayor"
    english: "High"
    isqtb: "P2"
    numeric: 4
  medium:
    spanish: "ModerSystem"
    english: "Medium"
    isqtb: "P3"
    numeric: 3
  low:
    spanish: "Menor"
    english: "Low"
    isqtb: "P4"
    numeric: 2
  trivial:
    spanish: "Trivial"
    english: "Trivial"
    isqtb: "P5"
    numeric: 1
```

---

## Impact vs. Urgency Matrix

Use this matrix when deciding severity (impact + urgency):

|  | **High Urgency** | **Medium Urgency** | **Low Urgency** |
|---|---|---|---|
| **High Impact** | **Critical (5)** | **High (4)** | **Medium (3)** |
| **Medium Impact** | **High (4)** | **Medium (3)** | **Low (2)** |
| **Low Impact** | **Medium (3)** | **Low (2)** | **Trivial (1)** |

**Impact factors**:
- Does it affect production?
- How many users affected?
- Can users work around it?
- Risk of data loss?

**Urgency factors**:
- When was it discovered (pre-release vs. post-release)?
- Frequency of occurrence (every use vs. rare)?
- Customer-visible vs. internal?

---

## Classification Rules

### Critical (5) — Blocker

**Automatic Critical if ANY of these**:
- ✅ Production is down (0% availability)
- ✅ Data loss or corruption
- ✅ Security vulnerability (authentication bypass, SQL injection, etc.)
- ✅ Legal / compliance violation (GDPR, SOX, etc.)
- ✅ All users cannot use core feature

**Action**: Page on-call team; resolve same day.

### High (4)

**Automatic High if ANY of these**:
- ✅ Core feature broken (partial functionality)
- ✅ >50% of users affected
- ✅ Financial impact (payment processing, billing)
- ✅ Data integrity risk (non-critical fields)
- ✅ Workaround requires complex steps

**Action**: Escalate to dev lead; schedule for current/next sprint.

### Medium (3)

**Automatic Medium if ANY of these**:
- ✅ Feature degraded but operational (cosmetic + functional issues)
- ✅ 10-50% of users affected
- ✅ Obvious workaround exists
- ✅ Edge case (rare scenario)
- ✅ Incorrect UI text or minor UX issue

**Action**: Backlog; prioritize in sprint planning.

### Low (2)

**Automatic Low if ANY of these**:
- ✅ Cosmetic-only issue
- ✅ <10% of users affected
- ✅ No functional impact
- ✅ Extremely rare edge case
- ✅ Documentation typo

**Action**: Backlog; schedule when capacity available.

### Trivial (1)

**Automatic Trivial if ANY of these**:
- ✅ Style suggestion (font, color, spacing)
- ✅ Optimization wishlist
- ✅ Not a defect (working as designed)
- ✅ Zero impact on users

**Action**: Consider declining; log as enhancement if accepting.

---

## Severity Assignment in Defect Workflow

### Shift-Left Testing (Phase 2 Analysis)

During AC refinement, note potential severity of edge cases:

```markdown
## Edge Cases Identified

1. **User logs in with expired password**
   - Potential Severity: High (auth workflow broken)
   - Recommend testing with expired credentials
```

### Sprint Testing (Stage 3 — Defect Filing)

When filing a bug:

```markdown
## [BUG] Login fails for corporate email domains

- Severity: High (core feature broken for subset of users)
- Reproducibility: 100% (every corporate email fails)
- Affected Users: ~200 (all corporate employees)
- Workaround: None (must resolve to proceed)
```

### Regression Testing (Phase 3 — Issue Classification)

When analyzing regression failures:

```
REGRESSION CLASSIFIED: CRITICAL
Reason: Payment processing offline; customers cannot checkout
Affected SLA: 100% revenue impact
Recommendation: Rollback or hotfix same-day
```

---

## Severity Escalation

Severity can increase if:

1. **Scope expands** (1 user affected → all users)
2. **Workaround removed** (user finds it no longer works)
3. **New blockers emerge** (bug prevents other features from working)
4. **Customer impact grows** (late discovery on larger customer base)

Escalation example:

```
Initial: Medium (UI text truncated on mobile)
Later: High (text truncation blocks user input on all mobile users)
Action: Re-grade to High; prioritize mobile fix
```

---

## Sprint Velocity Impact

Use numeric severity to weight sprint planning:

```
Priority = Impact_numeric + Urgency_numeric

Example:
- Critical bug: 5 + 5 = 10 (immediate)
- High bug: 4 + 3 = 7 (this sprint)
- Medium bug: 3 + 2 = 5 (next sprint)
- Low bug: 2 + 1 = 3 (backlog)
- Trivial: 1 + 0 = 1 (decline or enhance)
```

---

## Reference

- **ISQTB Guidelines**: https://www.istqb.org/
- **Defect Management Doctrine**: `.agents/skills/agentic-qa-core/references/defect-management-doctrine.md`
- **Jira Issue Classification**: `.context/business/jira-setup-guide.md` (Bug work type)
- **Regression Failure Classification**: `.agents/skills/regression-testing/references/failure-classification.md`
