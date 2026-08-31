# Manual Test Case Design Guide

## Overview

This document explains how to **design manual test cases (TCs) during the `/test-planning` skill Phase 3**. Manual TCs are distinct from automated tests: they require human judgment, visual assessment, or exploratory verification. Every manual TC in a Test Plan follows a standard structure: `precondition → steps (with expected results) → classification → data`.

**Why "manual"?** Some test cases are best run by humans because:
- **UX feedback required** (error messages, visual design, flow clarity)
- **Accessibility checking** (color contrast, ARIA labels, screen reader behavior)
- **Visual validation** (styling, animation smoothness, responsive layout)
- **Exploratory follow-up** (edge cases discovered during execution, not pre-scripted)
- **Ad-hoc interactions** (user frustration points, unusual navigation paths)

Automated test cases (Candidate classification) are run by code; manual test cases (Manual classification) are run by people reading the TC steps and recording results.

---

## TC Structure

Every manual TC has 7 required fields:

```yaml
id: "TC-001"  # Unique identifier (TC-001, TC-002, ...)
name: "should <expected outcome> [<connector> <condition>] [given <precondition>]"  # Narrative name
precondition: "State of the system BEFORE test execution"  # What must be true to start
steps:  # List of (action, expected_result) pairs
  - action: "User does X"
    expected: "System shows Y"
  - action: "User does Z"
    expected: "System shows W"
expected_result: "Summary of the final outcome"  # High-level result after all steps
classification: "Manual"  # one of: Candidate | Manual | Deferred
data: {}  # Test data (emails, passwords, IDs, etc.)
```

---

## Field Definitions & Rules

### 1. ID: Unique Identifier

Format: `TC-NNN` (3-digit zero-padded, e.g., `TC-001`, `TC-042`, `TC-101`)

- Must be unique within this Test Plan
- Stable across iterations (do NOT renumber if a TC is removed — keep gaps)
- Enables traceability back to AC and risks

**Example**: `TC-001`, `TC-015`, `TC-042`

---

### 2. Name: Narrative Description (MUST-SHOULD rule)

The TC name tells a reader what behavior is being verified WITHOUT reading the steps.

**Rules**:

1. **Start with `should`** (assertion-driven naming)
2. **End with outcome** (what the user/system should do)
3. **Optional connector + condition** (when / if / as long as / given)
4. **Optional precondition** (what state the user/account/system is in)

**Pattern**: `should <expected outcome> [<connector> <condition>] [given <precondition>]`

**Examples** (GOOD):

```
TC-001: should log in successfully with valid email + password given active account
TC-002: should reject login with empty email
TC-003: should accept only email formats with @ symbol given invalid email
TC-004: should show password reset link in error message when account exists
TC-005: should enforce password minimum 8 characters given new account creation
```

**Examples** (BAD — REJECT these):

```
❌ Login test (vague — what aspect of login?)
❌ TC-1: Test form (no outcome, no narrative)
❌ Login — error (two concepts, no "should")
❌ Validate User (reserved for Test Set grouping, not individual TC)
❌ should login (missing condition/precondition — too generic)
```

**Why this rule matters**: When a TC fails in test execution, you want to know WHAT failed by reading the name alone. "should log in successfully with valid email + password given active account" tells you exactly what went wrong if it fails. "Login test" tells you nothing.

---

### 3. Precondition: System State Before Test Starts

What must be TRUE before you start executing the test steps. Precondition is a **contract**: if the precondition is false, the test is inconclusive (not a failure of the feature, but a test setup problem).

**What to include**:
- User state (authenticated / unauthenticated / specific role)
- Account state (active / disabled / new / verified email)
- Browser state (page loaded, field focused, modal open)
- Database state (test data created, specific record exists)
- Environment state (staging, dev, production — usually staging)

**Examples**:

```
Precondition: User account exists (email: user@example.com, password: SecurePass123); browser at login page; email field focused
```

```
Precondition: Authenticated user with role=Admin; product details page loaded; product has ≥5 reviews
```

```
Precondition: Password reset request sent 2 hours ago; reset token in email; token expires in 22 hours
```

**Anti-patterns** (REJECT):

```
❌ Precondition: "user is logged in" (vague — which user? which account state?)
❌ Precondition: "test data exists" (which test data? created how?)
❌ Precondition: "system is working" (unprofessional, not verifiable)
```

---

### 4. Steps: Action + Expected Result Pairs

Steps are the **execution instructions** for a human tester. Each step is atomic (one action per step) with a clear expected result.

**Structure**:

```yaml
steps:
  - action: "User does X (input, click, navigate, etc.)"
    expected: "System shows Y (feedback, state change, etc.)"
  - action: "User does Z"
    expected: "System shows W"
```

**Rules for `action`**:

1. **Start with "User" or "System"** (who is acting?)
   - "User enters email: test@example.com" ✓
   - "System validates email format" ✓
   - "Enter email" ✗ (who?)

2. **One action per step** (atomic)
   - "User enters email and clicks Next" ✗ (two actions)
   - "User enters email: test@example.com" ✓
   - "User clicks [Next]" ✓ (separate steps)

3. **Include test data inline** (or refer to the `data` field)
   - "User enters email: alice@example.com" ✓ (data inline)
   - "User enters valid email" ✗ (no example)
   - "User enters email from data.test_email" ✓ (refers to `data` field)

4. **Name UI elements clearly**
   - "User clicks [Sign In] button" ✓ (button name in brackets)
   - "User presses Tab" ✓ (keyboard action)
   - "User waits 3 seconds" ✓ (timing)
   - "User opens DevTools and inspects Network tab" ✓ (browser tools)

**Rules for `expected`**:

1. **What the user or system does/shows after the action**
   - "Email field accepted, focus moves to password field" ✓
   - "Error message: 'Invalid email'" ✓
   - "[Next] button enabled" ✓
   - "Redirect to dashboard" ✓

2. **Include observable state changes**
   - "Email field shows red border" ✓ (visual)
   - "Error text displays below field" ✓ (message)
   - "Network tab shows POST to /api/auth/login" ✓ (backend)
   - "localStorage contains authToken" ✓ (state)

3. **Avoid vague outcomes**
   - "It works" ✗
   - "System responds correctly" ✗
   - "User is logged in" ✗ (too broad; what's the observable signal?)

**Example (Login flow)**:

```yaml
steps:
  - action: "User enters email: user@example.com in the email field"
    expected: "Email field accepts input; [Next] button becomes enabled; focus stays on email field"

  - action: "User clicks [Next] button"
    expected: "Email field is disabled; password field appears and is focused; '[Sign In]' button is visible but disabled"

  - action: "User enters password: SecurePass123 (characters appear as dots)"
    expected: "Password field accepts input; password characters masked; [Sign In] button becomes enabled"

  - action: "User clicks [Sign In] button"
    expected: "Loading spinner appears; POST request sent to /api/auth/login with email + password; page redirects to /dashboard after 2-3 seconds"

  - action: "User verifies dashboard loaded"
    expected: "Dashboard page displayed; user's name shown in header; URL is https://myapp.com/dashboard; localStorage contains authToken (inspect with DevTools)"
```

---

### 5. Expected Result: Summary Outcome

After all steps execute, what is the end state?

**Rules**:

1. **One sentence or short paragraph** (the "so what?" of the test)
2. **References the expected outcome from the TC name**
3. **May reference the precondition** (e.g., "User is now authenticated")

**Examples**:

```
Expected Result: User authenticated and logged in. Session created. Dashboard accessible.
```

```
Expected Result: Login rejected. Error message displayed. User remains on login page.
```

```
Expected Result: Password reset email sent. Token valid for 24 hours. User can click link to reset form.
```

**Connection to TC name**:

- **TC name**: "should log in successfully with valid email + password given active account"
- **Expected Result**: "User authenticated, session created, dashboard displayed"
- **Connection**: Name says what SHOULD happen; Expected Result says what DID happen (the verification)

---

### 6. Classification: Candidate / Manual / Deferred

Every TC must be classified for automation planning:

| Classification | Meaning | Example | Test by | Feed to |
|---|---|---|---|---|
| **Candidate** | Automate this (deterministic, repeatable, data-driven) | Login with valid credentials | Code (Playwright, Postman) | test-automation skill |
| **Manual** | Human tester required (UX judgment, visual, accessibility) | Error message tone is clear | Human tester | Manual test execution |
| **Deferred** | No test (owned by another suite, or strategy doc only) | Performance under load | Performance test suite | Regression test plan (reference only) |

**Decision rules** (per test-documentation/test-design-doctrine.md):

1. **Candidate if**: 
   - Repeatable (same input → same output every time)
   - Deterministic (no randomness, no timing issues)
   - Data-driven (can parametrize inputs)
   - No human judgment needed

   Example: "should reject login with wrong password" → always fails with wrong password → Candidate

2. **Manual if**:
   - Requires human perception (visual design, tone, accessibility)
   - Exploratory (follow-up based on what user observes)
   - Non-deterministic (depends on user's interpretation)

   Example: "should show clear error message when login fails" → human reads the message and judges clarity → Manual

3. **Deferred if**:
   - Owned by another test suite (performance, security scanning, cross-browser)
   - Too expensive to test here (e.g., load testing, penetration testing)
   - Out of scope for this Test Plan

   Example: "should maintain >200 req/s throughput" → owned by performance suite → Deferred

**Rules**:

- **At least 1 Candidate per AC** (automation foundation)
- **Typical split**: 60-80% Candidate, 10-20% Manual, 5-15% Deferred
- **Document the reason** for Deferred (e.g., "owned by perf suite", "requires env setup beyond scope")

---

### 7. Data: Test Data

Concrete values used in the test (emails, passwords, URLs, IDs, dates, etc.).

**Format**: Key-value pairs

```yaml
data:
  email: "user@example.com"
  password: "SecurePass123"
  invalid_email: "not-an-email"
  token_ttl_hours: 24
```

**Rules**:

1. **Real-world examples** (not `user123`, `pwd123`)
2. **Include both valid and invalid examples** (for negative-case TCs)
3. **Dates/times**: Use ISO 8601 format (2026-09-01T14:30:00Z)
4. **Passwords**: Use a plausible example; real credentials never in Test Plan (use password manager)
5. **IDs/tokens**: Use realistic patterns (e.g., UUID, JWT structure)

**Examples**:

```yaml
# Positive case: valid login
data:
  email: "alice.smith@example.com"
  password: "SecurePass123!"
  expected_user_name: "Alice Smith"

# Negative case: invalid email
data:
  email: "not-an-email"
  expected_error: "Invalid email format"

# Boundary case: min password length
data:
  password: "Secret12"  # 8 chars (min valid)
  password_below_min: "Secret1"  # 7 chars (below min)
```

---

## Derivation Process: AC → Test Cases

### Step 1: Read the Acceptance Criterion

Example AC:

```
AC-1: User can log in with valid email and password
  Given: User account exists (email: user@example.com, password: correct)
  When: User enters valid email and password on login page
  Then: User is authenticated and redirected to dashboard
```

### Step 2: Apply test-design techniques (from test-planning/SKILL.md Section 4)

- **EP (Equivalence Partitioning)**: Partition inputs into equivalence classes
  - Email: valid format / invalid format / empty
  - Password: correct / wrong / empty

- **BVA (Boundary Value Analysis)**: Test boundaries
  - Password length: 7 (below min 8), 8 (min), 9, ... 128 (max), 129 (above max)
  - Email length: 0 (empty), 1, max, max+1

- **Error Guessing**: Common bugs
  - SQL injection in email (e.g., "' OR '1'='1")
  - XSS in email (e.g., "<script>alert('xss')</script>")
  - Token manipulation (manually editing JWT)

### Step 3: Derive individual test cases

```
AC-1 + EP → TC-001 (valid email + valid password)
AC-1 + EP → TC-002 (valid email + wrong password)
AC-1 + EP → TC-003 (invalid email + valid password)
AC-1 + EP → TC-004 (empty email + valid password)
AC-1 + BVA → TC-005 (password 7 chars, below min)
AC-1 + BVA → TC-006 (password 8 chars, min)
AC-1 + BVA → TC-007 (password 129 chars, above max)
AC-1 + ErrorGuessing → TC-008 (email with SQL injection payload)
```

### Step 4: Write each TC in full form

Example TC-001:

```yaml
- id: "TC-001"
  name: "should log in successfully with valid email + password given active account"
  precondition: "User account exists (email=user@example.com, password=SecurePass123); browser at login page"
  steps:
    - action: "User enters email: user@example.com"
      expected: "Email field accepts input; [Next] button enabled"
    - action: "User clicks [Next]"
      expected: "Password field shown and focused"
    - action: "User enters password: SecurePass123 (masked)"
      expected: "Password field accepts input; [Sign In] button enabled"
    - action: "User clicks [Sign In]"
      expected: "POST to /api/auth/login; redirect to /dashboard"
  expected_result: "User authenticated and logged in. Session active. Dashboard displayed."
  classification: "Candidate"  # repeatable, data-driven → automate
  data:
    email: "user@example.com"
    password: "SecurePass123"
```

Example TC-004 (manual, UX-focused):

```yaml
- id: "TC-004"
  name: "should show helpful error message when email is empty"
  precondition: "Browser at login page; email field focused but empty"
  steps:
    - action: "User leaves email field empty and moves to password field (Tab or click)"
      expected: "Email field shows red border; error text appears: 'Email is required'"
    - action: "User visually inspects the error message"
      expected: "Error message is reSystemble, positioned below field, color-contrasted (WCAG AA), no jargon"
  expected_result: "Validation error displayed clearly. User understands what went wrong and how to fix it."
  classification: "Manual"  # UX judgment required → human verification
  data:
    email: ""  # empty
    expected_error_text: "Email is required"
```

---

## Automation ROI Scoring (Optional, for test-documentation integration)

If this Test Plan will feed TCs to the `test-automation` skill, score each Candidate TC for automation ROI:

```yaml
automation_roi:
  frequency: "How often will this test run? (always / frequently / rarely)"
  maintenance: "Will this test break if code changes? (high / medium / low)"
  confidence: "How confident are we in automating this? (high / medium / low)"
  complexity: "Is this easy or hard to automate? (simple / moderate / complex)"
  
  roi_score: "(frequency + (3 - maintenance) + confidence - complexity) / 4"
  # Ranges: 0-1 (low ROI), 1-2 (medium ROI), 2-3 (high ROI)
```

Example:

```yaml
- tc_id: "TC-001"
  tc_name: "should log in successfully with valid email + password"
  automation_roi:
    frequency: "frequently"  # login is tested often
    maintenance: "low"  # login code is stable
    confidence: "high"  # easy to automate
    complexity: "simple"
    roi_score: 2.75  # HIGH ROI → automate first
```

---

## Integration with Test Plan Phases

**Phase 3 Manual TC Design** produces a `.session/test-planning/<scope>/test-cases.yaml` file with all manual TCs structured per this guide.

**Phase 3.5 Checkpoint** surfaces TC count and classification breakdown to the user for approval.

**Phase 4 TMS Artifact Creation** translates manual TCs to TMS-specific format (Jira, Azure DevOps, Notion).

**Downstream to test-automation** feeds Candidate TCs to the `/test-automation` skill for implementation planning.

---

## Common Pitfalls & How to Avoid Them

| Pitfall | Impact | Fix |
|---------|--------|-----|
| "should login" (no outcome) | Reader doesn't know what's being tested | Add expected outcome: "should login successfully" |
| Precondition: "user exists" (vague) | Test setup fails, can't reproduce | Specify: "user account exists (email: alice@ex.com, verified, active)" |
| Steps with multiple actions per step | Can't isolate which step failed | Split into atomic steps (1 action per step) |
| Steps with vague expected results | Can't verify automation later | Add observable signals: "field shows red border", "error message displays" |
| Classification: all Candidate | Automation burden too high | Apply decision rules: Manual for UX, Deferred for external suites |
| TC names all generic ("test form", "validate input") | Can't scan and understand quickly | Use "should" form with specific outcome |

---

## References

- **agentic-qa-core/test-design-doctrine.md** — EP, BVA, State-Transition techniques
- **test-planning/references/isqtb-10-section-template.yaml** — Full ISQTB template with manual TC examples
- **test-planning/SKILL.md** — Phase 3 Manual TC Design workflow
