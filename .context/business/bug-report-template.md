# Bug Report Template — ISQTB-Based, Agnóstic

**Purpose**: Standardized defect reporting for UI, API, and DB bugs. Follows ISQTB Foundation Level best practices. Agnóstic across all TMS (Jira, Azure DevOps, Notion, etc.).

**When to use**: Filing any Bug, Defect, or Improvement issue from sprint-testing or test-automation.

---

## Template Structure

Copy this template verbatim. Fill only the sections marked `{{REQUIRED}}` or `{{IF APPLICABLE}}`. Delete empty optional sections.

```markdown
# {{TITLE}}

**Test Case**: [{{TC_KEY_OR_NAME}}]
**Environment**: {{ENVIRONMENT}} (Local / Staging / Pre-Prod / Prod)
**Severity**: {{SEVERITY}} (Critical / High / Medium / Low)
**Date Reported**: {{DATE}}

---

## 1. Summary

{{ONE_LINE_DESCRIPTION}}

**Business Impact**: {{IMPACT}} (e.g., "User cannot log in", "Data corruption on bulk export", "API returns 500 for valid input")

---

## 2. Reproduction Steps

### Prerequisites
{{PRECONDITION}}

(Example: "Logged-in user with admin role", "Database populated with 1000+ test records", "Browser: Chrome 126+")

### Exact Steps to Reproduce
1. {{ACTION_1}}
2. {{ACTION_2}}
3. {{ACTION_3}}

(Be specific: don't say "click login", say "Click the blue 'Sign In' button in the top-right corner")

### Test Data Used
{{TEST_DATA}}

(Example: "Username: testuser@example.com, Password: Test@123456", "Order ID: ORD-2026-001", "File size: 50MB CSV")

---

## 3. Expected vs. Actual Result

### Expected
{{EXPECTED_RESULT}}

(What the system SHOULD do per acceptance criteria or documentation)

### Actual
{{ACTUAL_RESULT}}

(What it ACTUALLY does)

### Difference
{{DELTA}}

(Specific gap between expected and actual)

---

## 4. Evidence

### Screenshots / Logs
- [Screenshot 1: {{DESCRIPTION}}]({{PATH_OR_URL}})
- [Screenshot 2: {{DESCRIPTION}}]({{PATH_OR_URL}})

### Browser Console Errors (if applicable)
```
{{ERROR_TEXT}}
```

### API Response (if applicable)
```json
{{RESPONSE_BODY}}
```

### Database State (if applicable)
```sql
SELECT * FROM {{TABLE}} WHERE id = '{{ROW_ID}}';
```

(Result: {{ACTUAL_STATE}})

### Logs / Traces
- Application log: `{{LOG_PATH}}:{{LINE_NUMBER}}`
- Network trace: [HAR file]({{ATTACHMENT}})
- Database transaction log: [excerpt]({{EXCERPT}})

---

## 5. System Information

| Property | Value |
|----------|-------|
| **Browser** | {{BROWSER_NAME}} {{BROWSER_VERSION}} |
| **OS** | {{OS_NAME}} {{OS_VERSION}} |
| **Device** | {{DEVICE_TYPE}} (Desktop / Mobile / Tablet) |
| **API Client** | {{CLIENT}} (Postman / curl / custom) |
| **Database** | {{DB_NAME}} {{DB_VERSION}} |
| **Application Version** | {{APP_VERSION}} |

---

## 6. Root Cause Analysis (if known)

**Suspected cause**: {{ROOT_CAUSE}}

(Example: "Off-by-one error in pagination logic", "Missing null check on API response", "Race condition on concurrent updates")

**Evidence for cause**: {{EVIDENCE}}

(Cite code, logs, or behavior that points to the cause)

---

## 7. Severity Justification (ISQTB Classification)

| Dimension | Assessment | Justification |
|-----------|------------|---------------|
| **Frequency** | Always / Often / Intermittent / Rare | {{FREQUENCY_JUSTIFICATION}} |
| **Visibility** | User-facing / Hidden / Cascading effect | {{VISIBILITY_JUSTIFICATION}} |
| **Recoverability** | User can workaround / Requires restart / Data lost | {{RECOVERY_JUSTIFICATION}} |
| **Impact Area** | Core feature / Adjacent feature / Config / Docs | {{IMPACT_AREA_JUSTIFICATION}} |

**Final Severity**: {{SEVERITY}} — {{BRIEF_WHY}}

(Example: "Critical — blocks all users from logging in; affects 100% of feature set; no workaround")

---

## 8. Related Issues

- Depends on: {{RELATED_BUG_KEY}}
- Blocks: {{BLOCKED_FEATURE_STORY}}
- Duplicate of: {{DUPLICATE_BUG_KEY}}
- Related to: {{FEATURE_EPIC}}

(Leave blank if none)

---

## 9. Recommended Fix (if known)

{{SUGGESTED_FIX}}

(Example: "Add null check before accessing `response.data.user.profile`", "Use database transaction lock to prevent concurrent writes", "Update sorting logic to handle ties")

---

## Classification

**Defect Type** (pick one):
- [ ] **Bug** — Feature works in Staging but fails in Production (end-user visible, already released)
- [ ] **Defect** — Feature in Staging or Pre-Prod doesn't meet acceptance criteria (caught before release)
- [ ] **Improvement** — Feature works but is under-specified or missing edge-case handling

**Components Affected**:
- [ ] Authentication
- [ ] API
- [ ] Database
- [ ] UI / Frontend
- [ ] Integration
- [ ] Configuration
- [ ] Other: {{OTHER}}

**Reproducibility**:
- [ ] Always (100% reproducible)
- [ ] Often (80-99% reproducible)
- [ ] Intermittent (20-79% reproducible)
- [ ] Rare (<20% reproducible)

---

## Filling Guide (Per Bug Type)

### UI Bug Template

Use this when the bug is on a web/mobile screen.

| Field | Guidance |
|-------|----------|
| **Test Case** | Name of the test case that exposed it, or "Ad-hoc exploratory" |
| **Severity** | Based on: user impact (can they continue using the feature?) + user population (1 user vs. all users?) |
| **Precondition** | User role, login state, page state before the action |
| **Steps** | Click-by-click path; include element selectors if helpful |
| **Expected** | What AC or specification says should happen |
| **Actual** | Screenshot + description of what you see |
| **Root Cause** | UI rendering bug, missing validation, API integration failure, etc. |

### API Bug Template

Use this when the bug is in an HTTP endpoint or backend service.

| Field | Guidance |
|-------|----------|
| **Test Case** | API test name (e.g., "POST /users — create with empty email") |
| **Environment** | Staging / Prod (separate endpoints, separate behavior) |
| **Severity** | Based on: scope (1 endpoint vs. all endpoints?), impact (wrong data, 500 error, slowness?) |
| **Test Data** | Request body, headers, query params — sanitize secrets |
| **Expected** | HTTP status code + response schema per OpenAPI spec |
| **Actual** | Actual HTTP code + actual response (redact secrets) |
| **Root Cause** | Validation gap, business logic error, DB query error, etc. |

### Database Bug Template

Use this when the bug is data corruption, missing update, or query anomaly.

| Field | Guidance |
|-------|----------|
| **Test Case** | "Bulk order export" or "Concurrent payment processing" |
| **Environment** | Which database instance? (Staging DB often has stale data) |
| **Precondition** | Initial state: "10 orders in status PENDING" |
| **Steps** | "Run bulk export job → check output file" |
| **Expected** | DB state after operation: "10 orders transitioned to EXPORTED; export log written" |
| **Actual** | Actual DB state: "5 orders updated, 5 not touched; log is silent" |
| **Root Cause** | Transaction isolation issue, failed batch job, missing WHERE clause, etc. |

---

## Common Mistakes (Anti-Patterns)

| Mistake | Why It Fails | Fix |
|---------|------------|-----|
| "The login doesn't work" (no steps) | Impossible to reproduce; wastes triager time | Name the exact error; include step-by-step; include credentials (sanitized) |
| "Fix this ASAP" (urgency, no justification) | Every bug feels urgent to the reporter | Justify severity with business impact (e.g., "Affects 100% of active users") |
| "Browser console shows `undefined`" (no context) | Triager doesn't know which line or state | Screenshot + full stack trace + URL + user action before the error |
| "It happened once" (no reproducibility) | Might be environmental flake, not a real bug | Try 5 more times; include reproducibility % (Intermittent, Rare, etc.) |
| "The API is slow" (no metric) | "Slow" is subjective | Measure: "Expected <500ms; actual 15000ms; 50 retries over 2 min" |
| "Fix the database" (no diagnosis) | Root cause unknown; dev guesses wrong fix | Run the query that shows the state; compare expected vs. actual rows |

---

## ISQTB Classification Reference

**Severity** (ISQTB Foundation Level, Systempted):

| Level | Definition | Example |
|-------|-----------|---------|
| **Critical** | Feature completely unusable; data corruption possible; security breach | Cannot log in; payment processing fails; SQL injection exists |
| **High** | Feature significantly impaired; workaround exists but cumbersome | Login works but times out every 5th attempt; export incomplete but manual retry works |
| **Medium** | Feature works but with noticeable defect; low-risk workaround | Typo in error message; sorting order wrong in one view; missing validation on optional field |
| **Low** | Cosmetic or documentation issue; no functional impact | Button text cut off on 4K display; tooltip missing; doc example is outdated |

---

## Publishing to TMS

**Plain Markdown content above automatically translates to:**
- Jira: ADF (Atlassian Document Format)
- Azure DevOps: HTML
- Notion: Rich block objects

**Write only Markdown.** Do not hardcode TMS-specific formats.

---

## Version History

- **v1.0** (2026-08-31): Initial template, ISQTB Foundation Level, agnóstic across TMS
