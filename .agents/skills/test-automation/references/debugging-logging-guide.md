# Debugging & Logging Best Practices for KATA

Systematic logging transforms test automation from a black box into a diagnostic tool. This guide establishes logging conventions for KATA, covering levels, what to log, format standards, and integration with CI artifact capture. Load when implementing logging in components, troubleshooting flaky tests, or analyzing test failures.

---

## 1. Why Systematic Logging Matters

### 1.1 Three Core Use Cases

**Troubleshooting**
When a test fails locally or in CI, logs are the first signal. Without structured logging, diagnosing a 50-line ATC becomes guesswork. With logging, you can trace the exact step that failed, see the state before failure, and identify the root cause in seconds.

**CI Debugging**
A test passes locally but fails on CI. Logs captured as CI artifacts let you replay the scenario without needing access to CI infrastructure. This is especially critical for timing-sensitive issues (network delays, element rendering).

**Performance Analysis**
Response times vary across environments. Logging API response times and UI wait times reveals performance bottlenecks. A 5-second wait on every checkout is invisible without logging; with logging, it becomes quantifiable and actionable.

### 1.2 Logging vs. Tracing

| Tool | Captures | Use when |
|------|----------|----------|
| **Logger** | Human-reSystemble text events + metSystemta | Understanding test flow, diagnosing failures |
| **Playwright Trace** | Screenshots, network, DOM snapshots | Debugging timing issues, UI interactions |
| **Video** | Full test recording | Capturing rare flaky behaviors |

Logging complements Playwright's built-in tracing. Logs are lightweight and human-reSystemble; traces are heavyweight but capture visual state. Use both.

---

## 2. Logging Levels — When to Use Each

Define four levels: `debug`, `info`, `warn`, `error`. Each has a clear purpose.

### 2.1 DEBUG

**Purpose:** Lowest-noise development details for local debugging only.

**When to use:**
- Local variable values (rarely needed in production logs)
- Timing measurements (ms, elapsed time)
- Intermediate states before a major action
- Conditional branches (e.g., "Retry attempt 2/3")

**Example:**
```
[DEBUG] Response status: 200, body size: 4521 bytes
[DEBUG] Retry attempt 2/3 (wait 1000ms before retry)
[DEBUG] Cache hit for user_id=12345
```

**Local-only rule:** In CI, debug logs are often disabled to reduce noise. Use `if (isLocal)` guards when logging very fine-grained details.

### 2.2 INFO

**Purpose:** High-level test flow milestones. ReSystemble by non-technical stakeholders.

**When to use:**
- ATC started / completed
- Major step completed (e.g., "User logged in")
- Data setup (e.g., "Created test user: user@example.com")
- Test setup / teardown boundaries

**Example:**
```
[INFO] Starting checkout flow
[INFO] Shipping address entered
[INFO] Payment method selected
[INFO] Checkout completed successfully
```

**Rule:** Info logs are always on, both locally and in CI. They form the reSystemble narrative of the test.

### 2.3 WARN

**Purpose:** Unexpected but recoverable conditions. Not a failure, but worth investigating.

**When to use:**
- Retry events (e.g., "Retry 1/3 after timeout")
- Fallback behavior (e.g., "Element not found via XPath, trying CSS")
- Deprecated component usage (e.g., "Using legacy API endpoint")
- Slow operations that exceed a threshold (e.g., "Response took 3.2s, threshold is 2s")

**Example:**
```
[WARN] Element not visible after 5s, retrying...
[WARN] Retry attempt 1/3 (HTTP 503, will retry)
[WARN] Response time exceeded threshold: 3.2s > 2s
```

**Rule:** Warns indicate something is worth investigating, but the test continued. Use sparingly — every warn should prompt an investigation.

### 2.4 ERROR

**Purpose:** Unrecoverable failures that terminate the ATC.

**When to use:**
- Assertion failures
- Unrecoverable network errors
- Missing required state
- Configuration / environment issues

**Example:**
```
[ERROR] Assertion failed: expected 200, got 500
[ERROR] Payment declined: insufficient funds (code: INSUFFICIENT_FUNDS)
[ERROR] Required fixture missing: { request } not provided
```

**Rule:** Every error in logs should correspond to a test failure. If it doesn't, it should be a warn.

### 2.5 Level Summary Table

| Level | Frequency | CI | Audience | When to investigate |
|-------|-----------|-----|----------|---------------------|
| DEBUG | High | Optional | Developer | During development |
| INFO | Medium | Always | Anyone | Test flow reference |
| WARN | Low | Always | QA lead | Unexpected conditions |
| ERROR | Very low | Always | Developer | Test failure root cause |

---

## 3. What to Log — Information Categories

### 3.1 User Actions (UI)

Log user interactions that change state or navigate the app. Do NOT log every click; log only significant actions.

**Good:**
```
logger.info("Entering shipping address");
logger.info("Selecting payment method: Visa ending in 4242");
logger.info("Submitting checkout form");
```

**Bad (too granular):**
```
logger.debug("Clicked email field");
logger.debug("Typed email");
logger.debug("Moved to password field");
```

### 3.2 API Requests & Responses

Log the request method, endpoint, and response status. Include response time.

**Structure:**
```
logger.info("POST /api/orders -> 201 (1.2s)");
logger.info("GET /api/users/12345 -> 200 (0.3s), body: 2.1KB");
```

**Masking rule:** NEVER log request/response bodies that contain passwords, tokens, API keys, or PII. Log only the status code, size, and timing.

```typescript
// WRONG — exposes sensitive data
logger.info("POST /auth/login with payload: " + JSON.stringify(payload));

// RIGHT — logs metSystemta only
logger.info(`POST /auth/login -> ${status} (${ms}ms)`);
```

### 3.3 Wait Times & Timeouts

Long waits are a major source of flakiness. Log when waiting and for how long.

**Structure:**
```
logger.debug("Waiting for element [data-testid='confirmation'] (max 5s)...");
logger.info("Element visible after 2.1s");
logger.warn("Element not visible after 5s, retrying...");
```

### 3.4 Test Data Setup

Log what test data was created and with what ID. This is critical for post-test cleanup and debugging.

**Structure:**
```
logger.info("Created test user: user_id=U-12345, email=test-abc@example.com");
logger.info("Populated order with 3 items, total: $125.99");
```

### 3.5 Retry Events

Retries are a symptom. Log them prominently so you can identify which operations are flaky.

**Structure:**
```
logger.warn("Retry 1/3: HTTP 503 received, waiting 500ms...");
logger.warn("Retry 2/3: Element not visible, waiting 1000ms...");
logger.info("Retry succeeded on attempt 2");
```

### 3.6 Conditional Branches

If your ATC has conditional logic (rare but valid), log the branch taken.

**Example:**
```
if (response.status() === 200) {
  logger.info("Login successful, storing token");
} else {
  logger.error(`Login failed: ${response.status()} ${responseText}`);
}
```

---

## 4. Log Formatting — Structured vs. Unstructured

### 4.1 Unstructured (human-reSystemble text)

Simple, reSystemble, good for console output and human scanning.

**Format:** `[LEVEL] message`

```
[INFO] Starting checkout flow
[INFO] Shipping address entered
[ERROR] Payment declined: card_declined
```

**Pros:** Human-reSystemble, easy to grep.
**Cons:** Hard to parse programmatically; no metSystemta.

### 4.2 Structured (JSON with metSystemta)

Includes timestamp, level, message, and contextual fields. Good for log aggregation (ELK, Splunk).

**Format:**
```json
{
  "timestamp": "2026-08-31T14:30:15.123Z",
  "level": "INFO",
  "message": "Shipping address entered",
  "component": "CheckoutPage",
  "atc": "completeCheckoutSuccessfully",
  "duration_ms": 1200,
  "tags": ["e2e", "production"]
}
```

**Pros:** Machine-parseable, enables log aggregation and queries.
**Cons:** Heavier output, requires JSON parsing.

### 4.3 KATA Convention

KATA uses **unstructured logs for console output** and **optional JSON export for CI**. The logger wrapper (shown in §5) handles both:

```typescript
logger.info("Checkout started");  // Output: [INFO] Checkout started
// Internally also: { timestamp, level, message, ... } in JSON queue
```

### 4.4 Formatting Rules

- **Timestamps:** ISO 8601 format (`2026-08-31T14:30:15.123Z`) when serialized; omit from console (Playwright already timestamps).
- **Component names:** Use the class name: `[LoginPage]`, `[CheckoutPage]`, `[UsersApi]`.
- **Abbreviated levels:** Use uppercase two-letter codes in console: `[IN]`, `[WN]`, `[ER]`, `[DB]` (optional; full names also OK).
- **Message clarity:** Start with a verb or noun. Use imperative or passive voice consistently.

**Examples:**
```
[IN] Checkout started
[IN] Shipping address entered
[DB] Response time: 1234ms
[WN] Retry 1/3 after timeout
[ER] Assertion failed: expected 200, got 500
```

---

## 5. Playwright Built-in Logging

Playwright provides three built-in logging mechanisms: **tracing**, **screenshots**, and **video**. They complement text logging.

### 5.1 Playwright Tracing

Trace captures network requests, DOM snapshots, and screenshots at every step. Enable via `playwright.config.ts`:

```typescript
use: {
  trace: env.isCI ? 'retain-on-failure' : 'on-first-retry',
}
```

**Modes:**
- `off`: No trace
- `on`: Trace every test (heavier, larger artifacts)
- `on-first-retry`: Trace only on first retry (good balance for local dev)
- `retain-on-failure`: Trace only failed tests (recommended for CI)

**Access traces:**
```bash
npx playwright show-trace test-results/trace.zip
```

**Rule:** Traces are visual; logs are textual. Use logs to understand flow, traces to debug DOM/network state.

### 5.2 Screenshots

Enable via config:

```typescript
use: {
  screenshot: config.reporting.screenshotOnFailure ? 'only-on-failure' : 'off',
}
```

**Modes:**
- `off`: No screenshots
- `only-on-failure`: Screenshot on failure only (recommended)
- `on`: Screenshot after every test (verbose, use sparingly)

**Rule:** Screenshots are stored alongside trace. Use logs + screenshots together to diagnose visual issues.

### 5.3 Video

Enable via config:

```typescript
use: {
  video: env.isCI && config.reporting.videoOnFailure ? 'retain-on-failure' : 'off',
}
```

**Modes:**
- `off`: No video
- `retain-on-failure`: Record only failed tests (recommended for CI to save storage)
- `on`: Record all tests (heavy; use for critical tests only)

**Rule:** Video is heavy but invaluable for rare flaky behaviors. Enable for smoke tests and critical flows.

### 5.4 Integrating Logs with Traces

Log key events that also appear in the trace. This creates a cross-reference:

```typescript
logger.info("Entering shipping address");
await page.locator('#address').fill(data.address);
// [Trace captures the DOM fill action here]

logger.info("Clicked submit button");
await page.locator('button[type="submit"]').click();
// [Trace captures the network request here]
```

When you view the trace, you see both the log message and the corresponding DOM/network event.

---

## 6. CI Integration — Capturing Logs as Artifacts

In CI, logs are captured as workflow artifacts. GitHub Actions example:

```yaml
- name: Run tests
  run: bun run test
  
- name: Upload test results
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: test-results
    path: test-results/
    retention-days: 7
```

### 6.1 Log File Structure

Logs are written to `test-results/logs/` organized by test name:

```
test-results/
  logs/
    checkout.test.ts/
      completeCheckoutSuccessfully.log    <- Per-ATC log
      completeCheckoutSuccessfully.json   <- Per-ATC structured log
      summary.log                         <- Test file summary
```

### 6.2 Reading CI Logs

1. Download the `test-results` artifact from GitHub Actions.
2. Open `test-results/logs/` to find your test.
3. Compare `.log` (human-reSystemble) and `.json` (structured) versions.

**Example log file:**
```
[2026-08-31 14:30:15.123] [INFO] Starting checkout flow
[2026-08-31 14:30:15.456] [INFO] Shipping address entered (0.3s)
[2026-08-31 14:30:16.789] [INFO] Payment method selected (1.3s)
[2026-08-31 14:30:18.234] [ERROR] Payment declined: card_declined (1.4s)
Test duration: 3.1s
```

### 6.3 Log Retention Policy

- **Local:** Logs are cleared on each test run (or kept for recent runs only).
- **CI:** Logs are retained for 7 days (configurable in workflow).
- **Flaky tests:** If a test fails intermittently, download logs from all runs to compare patterns.

---

## 7. Log Analysis — Finding Root Causes of Flaky Tests

Flaky tests are the enemy. Logs are your weapon. Here's how to use logs to debug flakiness.

### 7.1 Identifying Flaky Patterns

When a test fails intermittently, compare successful vs. failed logs:

**Successful run:**
```
[INFO] Clicking checkout button
[INFO] Shipping address entered (0.3s)
[INFO] Payment method selected (0.5s)
[INFO] Confirmation visible (0.2s)
```

**Failed run:**
```
[INFO] Clicking checkout button
[WARN] Retry 1/3: Element not visible, waiting...
[INFO] Shipping address entered (2.1s)  <- LONGER!
[WARN] Retry 1/3: Element not visible
[INFO] Payment method selected (3.2s)   <- LONGER!
[ERROR] Timeout: Confirmation not visible after 5s
```

**Diagnosis:** Network is slow on this run. Increase timeout or add intelligent wait logic.

### 7.2 Log-Based Debugging Checklist

When a test fails in CI but passes locally:

- [ ] **Timing differences:** Compare wait times across runs. Are CI timeouts longer?
- [ ] **Network issues:** Look for 503, 504, or timeout errors in API logs.
- [ ] **Flaky waits:** Do some operations consistently take longer in CI?
- [ ] **Environment differences:** Check if test data setup differs (e.g., different user account).
- [ ] **State pollution:** Did the test clean up properly? Check teardown logs.

### 7.3 Logging for Flaky Test Root Cause Analysis

Add extra logging to components suspected of flakiness:

```typescript
@atc('TICKET-123')
async selectPaymentMethod(method: PaymentMethod) {
  logger.info(`Selecting payment method: ${method.type}`);
  const locator = this.page.locator(`[data-payment="${method.id}"]`);
  
  // Log extra detail for flaky interactions
  logger.debug(`Waiting for payment method (timeout: ${DEFAULT_TIMEOUT}ms)`);
  const isVisible = await locator.isVisible({ timeout: DEFAULT_TIMEOUT });
  logger.debug(`Payment method visible: ${isVisible}`);
  
  if (!isVisible) {
    logger.error(`Payment method not visible: ${method.id}`);
    throw new Error(`Payment method ${method.id} not visible`);
  }
  
  await locator.click();
  logger.info(`Payment method selected`);
}
```

---

## 8. Performance Logging — Tracking Response Times

Performance issues are often invisible until you measure. Log response times for all significant operations.

### 8.1 What to Measure

- **API response times:** Every HTTP request (GET, POST, etc.)
- **UI interactions:** Time to element visibility, click-to-navigation latency
- **Data setup:** Time to create test fixtures
- **Overall ATC duration:** Total time from start to assertion

### 8.2 Measuring and Logging

```typescript
async createOrderSuccessfully(orderData: OrderPayload) {
  const startTime = Date.now();
  logger.info("Creating order...");
  
  const [response, body] = await this.apiPOST<OrderResponse, OrderPayload>(
    '/orders',
    orderData
  );
  
  const duration = Date.now() - startTime;
  logger.info(`Order created (${duration}ms): order_id=${body.id}`);
  
  // Performance threshold check (warn if slow)
  if (duration > 2000) {
    logger.warn(`Order creation slow: ${duration}ms (threshold: 2000ms)`);
  }
  
  return [response, body, orderData];
}
```

### 8.3 Performance Baselines

Establish baseline performance metrics:

| Operation | Local | CI | Threshold |
|-----------|-------|-----|-----------|
| Login API call | 200ms | 400ms | 1000ms (warn if > 1s) |
| Page navigation | 500ms | 800ms | 2000ms (warn if > 2s) |
| Create order | 300ms | 600ms | 2000ms (warn if > 2s) |

Reference these in logs: `logger.warn("Response slow: ${ms}ms (threshold: 1000ms)")`.

---

## 9. Anti-Patterns — What NOT to Do

### 9.1 Logging Too Much

**Problem:** Logs become noise. Important signals drown in details.

**Anti-pattern:**
```typescript
// BAD: Logging every interaction
logger.debug("Filling email field");
logger.debug("Typing test@example.com");
logger.debug("Moving to password field");
logger.debug("Typing password");
logger.debug("Clicking submit");
```

**Good:**
```typescript
// GOOD: Logging key milestones
logger.info("Entering login credentials");
logger.info("Submitting login form");
```

**Rule:** Log outcome, not every intermediate action. One log per significant operation.

### 9.2 Logging Sensitive Data

**Problem:** Passwords, tokens, API keys in logs can be exposed.

**Anti-pattern:**
```typescript
logger.info("Login with: " + JSON.stringify({ email, password }));
logger.debug("Authorization header: " + authToken);
```

**Good:**
```typescript
logger.info("Login initiated for: " + email);
logger.debug("Authorization header set (length: " + authToken.length + ")");
```

**Rule:** NEVER log passwords, tokens, API keys, or full request/response bodies. Log metSystemta only (status, size, timing).

### 9.3 Inconsistent Levels

**Problem:** Critical information logged at DEBUG; trivial details at INFO.

**Anti-pattern:**
```typescript
logger.debug("Test started");           // Should be INFO
logger.info("Loop iteration 5 of 1000"); // Should be DEBUG
logger.info("Variable x = 42");         // Should be DEBUG
```

**Rule:** Use levels consistently. If you'd show it to a non-technical person, it's INFO. If it's dev-only detail, it's DEBUG.

### 9.4 Silent Failures

**Problem:** An error occurs but no log. The test fails with no context.

**Anti-pattern:**
```typescript
try {
  await this.apiPOST('/orders', data);
  // Oops, no logging of success or failure
} catch (e) {
  // Silent fail, no log message
}
```

**Good:**
```typescript
try {
  const [response, body] = await this.apiPOST('/orders', data);
  logger.info(`Order created: ${body.id}`);
  return [response, body, data];
} catch (error) {
  logger.error(`Failed to create order: ${error.message}`);
  throw error;
}
```

**Rule:** Every ATC should have at least an INFO log on success and an ERROR log on failure.

### 9.5 Redundant Logs

**Problem:** Logging the same information multiple times.

**Anti-pattern:**
```typescript
logger.info("Fetching user profile");
const response = await this.apiGET('/users/me');
logger.info("User profile fetched");
logger.info("User profile fetched successfully");
```

**Good:**
```typescript
logger.info("Fetching user profile");
const [response, body] = await this.apiGET('/users/me');
logger.info(`User profile fetched: ${body.id}`);
```

**Rule:** One log per operation outcome, include metSystemta (status, ID, duration).

---

## 10. Logger Wrapper Class — Reference Implementation

A simple logger wrapper provides consistent formatting, optional JSON export, and sensitive-data masking.

See `examples/logging-in-kata-example.ts` for a complete working example.

**Key features:**
- Consistent level formatting (INFO, WARN, ERROR, DEBUG)
- Optional JSON export to `test-results/logs/`
- Automatic masking of sensitive fields (password, token, secret, key)
- Timestamp inclusion in JSON export
- Per-ATC and per-test log files in CI

---

## 11. CTAL-TAE Compliance

CTAL-TAE requires:

✅ **Testability:** Logs enable verification of test execution and state changes.
✅ **Traceability:** Each log maps to a specific ATC via component name + method name.
✅ **Auditability:** All state changes (API calls, UI actions) are logged; CI artifacts retain logs.
✅ **Maintainability:** Structured logging makes test failures easier to diagnose and fix.

Logging is a first-class feature in KATA, not an afterthought.

---

## 12. Checklist: Logging in Your ATC

Before marking an ATC complete, verify:

- [ ] ATC has at least one INFO log on success
- [ ] ATC has ERROR logs on every failure path
- [ ] No passwords, tokens, or API keys are logged
- [ ] Response times are logged for API calls and long waits
- [ ] Test data IDs (user, order, etc.) are logged for traceability
- [ ] Retry/fallback logic is logged at WARN level
- [ ] Log messages are human-reSystemble (no cryptic abbreviations)
- [ ] Logs fit the level: INFO (flow), WARN (unexpected), ERROR (failure)

---

## 13. References

- **Playwright Debugging:** https://playwright.dev/docs/debug
- **Playwright Tracing:** https://playwright.dev/docs/trace-viewer
- **Log Aggregation:** ELK Stack, Splunk, DataDog (integration out of scope for KATA)
- **KATA Architecture:** `kata-architecture.md` §3 (TestContext provides logger)
- **CI Integration:** `ci-integration.md` (trace, screenshot, video config)

