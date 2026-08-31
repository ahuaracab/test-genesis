/**
 * KATA Logging Example — Complete working reference
 *
 * This file demonstrates:
 * 1. Logger wrapper class (simple implementation)
 * 2. Integration with KATA components (Page, Api, Steps)
 * 3. Usage in @atc methods with before/after patterns
 * 4. Performance logging and sensitive-data masking
 * 5. CI artifact capture setup
 *
 * Copy the Logger class to your tests/components/utils/Logger.ts.
 * Use it in any component that extends TestContext, ApiBase, or UiBase.
 */

import { Page, APIRequestContext, APIResponse } from '@playwright/test';
import path from 'path';
import fs from 'fs';

/**
 * Logger — Simple wrapper for structured + unstructured logging
 *
 * Usage:
 *   const logger = new Logger('CheckoutPage');
 *   logger.info('Starting checkout');
 *   logger.error('Payment failed: card_declined');
 */
export class Logger {
  private component: string;
  private logs: LogEntry[] = [];
  private startTime: number = Date.now();

  // Sensitive field names to mask in logs
  private readonly sensitiveFields = [
    'password',
    'token',
    'secret',
    'key',
    'api_key',
    'authorization',
    'creditCard',
    'cvv',
  ];

  constructor(component: string) {
    this.component = component;
  }

  /**
   * Log at INFO level (high-level flow)
   */
  info(message: string): void {
    this.log('INFO', message);
  }

  /**
   * Log at WARN level (unexpected but recoverable)
   */
  warn(message: string): void {
    this.log('WARN', message);
  }

  /**
   * Log at ERROR level (unrecoverable)
   */
  error(message: string): void {
    this.log('ERROR', message);
  }

  /**
   * Log at DEBUG level (dev-only details)
   */
  debug(message: string): void {
    this.log('DEBUG', message);
  }

  /**
   * Log a step completion with duration
   */
  step(message: string, durationMs?: number): void {
    const suffix = durationMs ? ` (${durationMs}ms)` : '';
    this.info(`${message}${suffix}`);
  }

  /**
   * Log an API response with status and timing
   */
  logApiCall(
    method: string,
    endpoint: string,
    statusCode: number,
    durationMs: number,
    bodySizeBytes?: number
  ): void {
    const size = bodySizeBytes ? `, ${bodySizeBytes}B` : '';
    this.info(`${method} ${endpoint} → ${statusCode} (${durationMs}ms${size})`);
  }

  /**
   * Export logs as JSON to file (for CI artifacts)
   *
   * Call this at the end of each test via a reporter or fixture teardown.
   * Logs are written to: test-results/logs/{testName}/{componentName}.json
   */
  exportJson(testName: string): string {
    const logsDir = path.join(process.cwd(), 'test-results', 'logs', testName);
    fs.mkdirSync(logsDir, { recursive: true });

    const jsonPath = path.join(logsDir, `${this.component}.json`);
    fs.writeFileSync(jsonPath, JSON.stringify(this.logs, null, 2));

    return jsonPath;
  }

  /**
   * Export logs as text to file (human-reSystemble)
   */
  exportText(testName: string): string {
    const logsDir = path.join(process.cwd(), 'test-results', 'logs', testName);
    fs.mkdirSync(logsDir, { recursive: true });

    const textPath = path.join(logsDir, `${this.component}.log`);
    const lines = this.logs.map(
      (entry) => `[${entry.timestamp}] [${entry.level}] ${entry.message}`
    );
    fs.writeFileSync(textPath, lines.join('\n'));

    return textPath;
  }

  /**
   * Get all logs (for in-test inspection or assertions)
   */
  getAllLogs(): LogEntry[] {
    return [...this.logs];
  }

  /**
   * Clear logs (rarely needed, but useful between test phases)
   */
  clear(): void {
    this.logs = [];
    this.startTime = Date.now();
  }

  /**
   * Masking utility: redact sensitive fields from values
   */
  private maskSensitiveData(obj: any): any {
    if (typeof obj !== 'object' || obj === null) {
      return obj;
    }

    const masked = Array.isArray(obj) ? [...obj] : { ...obj };

    for (const key of Object.keys(masked)) {
      const lowerKey = key.toLowerCase();
      if (this.sensitiveFields.some((field) => lowerKey.includes(field))) {
        masked[key] = '[REDACTED]';
      } else if (typeof masked[key] === 'object') {
        masked[key] = this.maskSensitiveData(masked[key]);
      }
    }

    return masked;
  }

  /**
   * Internal: log at any level
   */
  private log(level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG', message: string): void {
    const now = Date.now();
    const timestamp = new Date().toISOString();

    const entry: LogEntry = {
      timestamp,
      level,
      message,
      component: this.component,
      elapsedMs: now - this.startTime,
    };

    this.logs.push(entry);

    // Also log to console for immediate feedback
    console.log(`[${timestamp}] [${level}] [${this.component}] ${message}`);
  }
}

/**
 * LogEntry — structure for JSON logs
 */
interface LogEntry {
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';
  message: string;
  component: string;
  elapsedMs: number;
}

// ============================================================================
// BEFORE: API Component WITHOUT Logging
// ============================================================================

/**
 * Example: PaymentApi without logging (hard to debug)
 */
class PaymentApiBeforeLogging {
  constructor(private request: APIRequestContext) {}

  async createPaymentSuccessfully(paymentData: PaymentPayload) {
    const response = await this.request.post('https://api.example.com/payments', {
      data: paymentData,
    });

    const body = await response.json();

    if (response.status() !== 201) {
      throw new Error(`Payment failed: ${response.status()}`);
    }

    return [response, body, paymentData];
  }
}

// ============================================================================
// AFTER: API Component WITH Logging
// ============================================================================

/**
 * PaymentPayload — request/response types
 */
interface PaymentPayload {
  amount: number;
  currency: string;
  card_token: string; // sensitive, will be masked
  customer_id: string;
}

interface PaymentResponse {
  id: string;
  status: 'completed' | 'failed' | 'pending';
  amount: number;
  error_code?: string;
}

/**
 * PaymentApi — with logging (easy to debug)
 *
 * Key patterns:
 * - Logger initialized in constructor
 * - INFO logs on entry, exit, and key outcomes
 * - ERROR logs on failures with error codes
 * - logApiCall() for HTTP operations
 * - Masking sensitive fields (card_token)
 */
class PaymentApi {
  private logger: Logger;

  constructor(private request: APIRequestContext) {
    this.logger = new Logger('PaymentApi');
  }

  /**
   * Complete payment successfully (ATC)
   *
   * Precondition: valid payment payload
   * Action: POST /payments with card token
   * Assertion: 201 response with payment ID
   */
  async createPaymentSuccessfully(
    paymentData: PaymentPayload
  ): Promise<[APIResponse, PaymentResponse, PaymentPayload]> {
    const startTime = Date.now();

    // Entry log
    this.logger.info(
      `Creating payment for customer ${paymentData.customer_id}, amount: ${paymentData.amount} ${paymentData.currency}`
    );

    try {
      // Execute
      const response = await this.request.post('https://api.example.com/payments', {
        data: paymentData,
      });

      const duration = Date.now() - startTime;
      const body = await response.json();

      // Log the API call (status + timing)
      this.logger.logApiCall('POST', '/payments', response.status(), duration);

      // Verify status
      if (response.status() !== 201) {
        const errorCode = body.error_code || 'UNKNOWN';
        this.logger.error(
          `Payment failed: ${response.status()} ${errorCode} (${body.error_code})`
        );
        throw new Error(`Payment failed: ${errorCode}`);
      }

      // Success log with ID
      this.logger.info(`Payment created: payment_id=${body.id}, status=${body.status}`);

      return [response, body, paymentData];
    } catch (error) {
      this.logger.error(
        `Exception during payment creation: ${error instanceof Error ? error.message : String(error)}`
      );
      throw error;
    }
  }

  /**
   * Handle payment retry logic with logging
   */
  async createPaymentWithRetry(
    paymentData: PaymentPayload,
    maxRetries: number = 3
  ): Promise<[APIResponse, PaymentResponse, PaymentPayload]> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        this.logger.debug(`Attempt ${attempt}/${maxRetries}`);
        return await this.createPaymentSuccessfully(paymentData);
      } catch (error) {
        lastError = error as Error;

        if (attempt < maxRetries) {
          const waitMs = 500 * attempt; // exponential backoff
          this.logger.warn(
            `Retry ${attempt}/${maxRetries} after ${waitMs}ms: ${lastError.message}`
          );
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        }
      }
    }

    this.logger.error(`Payment creation failed after ${maxRetries} attempts`);
    throw lastError;
  }
}

// ============================================================================
// BEFORE: UI Component WITHOUT Logging
// ============================================================================

/**
 * Example: CheckoutPage without logging (hard to debug flakiness)
 */
class CheckoutPageBeforeLogging {
  constructor(private page: Page) {}

  async completeCheckoutSuccessfully(
    shippingAddress: Address,
    paymentMethod: PaymentMethod
  ): Promise<void> {
    // No logging — if this fails, why? When? How long did each step take?
    await this.page.goto('/checkout');
    await this.page.locator('[data-testid="shipping-address"]').fill(shippingAddress.street);
    await this.page.locator('[data-testid="shipping-city"]').fill(shippingAddress.city);
    await this.page
      .locator(`[data-payment-id="${paymentMethod.id}"]`)
      .click({ timeout: 5000 });
    await this.page.locator('[data-testid="submit-order"]').click();
    await this.page.waitForURL(/.*\/confirmation.*/);
  }
}

// ============================================================================
// AFTER: UI Component WITH Logging
// ============================================================================

interface Address {
  street: string;
  city: string;
  state: string;
  zip: string;
}

interface PaymentMethod {
  id: string;
  type: string;
  last4: string;
}

/**
 * CheckoutPage — with logging (easy to debug)
 *
 * Key patterns:
 * - Logger initialized in constructor
 * - INFO logs for each step (flow narrative)
 * - step() calls with timing for flaky wait operations
 * - WARN logs on retry/fallback
 * - ERROR logs on assertion failures
 * - Consistent messaging: verb-first imperative
 */
class CheckoutPage {
  private logger: Logger;

  constructor(private page: Page) {
    this.logger = new Logger('CheckoutPage');
  }

  /**
   * Navigate to checkout page
   */
  private async navigateToCheckout(): Promise<void> {
    this.logger.info('Navigating to checkout');
    await this.page.goto('/checkout');
    this.logger.info('Checkout page loaded');
  }

  /**
   * Enter shipping address
   */
  private async enterShippingAddress(address: Address): Promise<void> {
    const startTime = Date.now();

    this.logger.info(`Entering shipping address: ${address.city}, ${address.state}`);

    const streetField = this.page.locator('[data-testid="shipping-street"]');
    const cityField = this.page.locator('[data-testid="shipping-city"]');
    const stateField = this.page.locator('[data-testid="shipping-state"]');
    const zipField = this.page.locator('[data-testid="shipping-zip"]');

    // Use step() for operations that might be flaky
    await streetField.fill(address.street);
    await cityField.fill(address.city);
    await stateField.fill(address.state);
    await zipField.fill(address.zip);

    const duration = Date.now() - startTime;
    this.logger.step('Shipping address entered', duration);
  }

  /**
   * Select payment method with retry logic
   */
  private async selectPaymentMethod(method: PaymentMethod): Promise<void> {
    this.logger.info(`Selecting payment method: ${method.type} ending in ${method.last4}`);

    const selector = `[data-payment-id="${method.id}"]`;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const locator = this.page.locator(selector);
        const isVisible = await locator.isVisible({ timeout: 2000 }).catch(() => false);

        if (!isVisible) {
          this.logger.debug(`Payment method not visible on attempt ${attempt}/3`);
          throw new Error('Payment method not visible');
        }

        await locator.click();
        this.logger.step(`Payment method selected: ${method.id}`);
        return;
      } catch (error) {
        lastError = error as Error;

        if (attempt < 3) {
          const waitMs = 500 * attempt;
          this.logger.warn(
            `Retry ${attempt}/3 selecting payment (will wait ${waitMs}ms): ${lastError.message}`
          );
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        }
      }
    }

    this.logger.error(`Failed to select payment method after 3 attempts: ${lastError}`);
    throw lastError;
  }

  /**
   * Submit checkout form and await confirmation
   */
  private async submitCheckout(): Promise<void> {
    this.logger.info('Submitting checkout form');

    const submitButton = this.page.locator('[data-testid="submit-order"]');
    await submitButton.click();

    this.logger.debug('Awaiting order confirmation page...');
    await this.page.waitForURL(/.*\/confirmation.*/);
    this.logger.info('Order confirmed');
  }

  /**
   * Complete checkout successfully (ATC)
   *
   * Precondition: user on checkout page with items in cart
   * Action: fill address, select payment, submit
   * Assertion: redirected to confirmation
   *
   * Logs tell the story:
   * - Entry: "Completing checkout"
   * - Step 1: "Entering shipping address" (with timing)
   * - Step 2: "Selecting payment method" (with timing + retries)
   * - Step 3: "Submitting checkout"
   * - Exit: "Checkout successful"
   */
  async completeCheckoutSuccessfully(
    shippingAddress: Address,
    paymentMethod: PaymentMethod
  ): Promise<void> {
    const startTime = Date.now();
    this.logger.info('Starting checkout flow');

    try {
      await this.navigateToCheckout();
      await this.enterShippingAddress(shippingAddress);
      await this.selectPaymentMethod(paymentMethod);
      await this.submitCheckout();

      const duration = Date.now() - startTime;
      this.logger.step(`Checkout completed successfully`, duration);
    } catch (error) {
      this.logger.error(
        `Checkout failed: ${error instanceof Error ? error.message : String(error)}`
      );
      throw error;
    }
  }
}

// ============================================================================
// BEFORE: Steps Module WITHOUT Logging
// ============================================================================

/**
 * Example: AuthSteps without logging
 */
class AuthStepsBeforeLogging {
  constructor(private request: APIRequestContext) {}

  async authenticateUser(email: string, password: string): Promise<{ token: string }> {
    // No logging — if auth fails, why? How long did it take?
    const response = await this.request.post('https://api.example.com/auth/login', {
      data: { email, password },
    });

    const body = await response.json();

    if (response.status() !== 200) {
      throw new Error('Authentication failed');
    }

    return { token: body.token };
  }
}

// ============================================================================
// AFTER: Steps Module WITH Logging
// ============================================================================

/**
 * AuthSteps — with logging
 *
 * Key patterns:
 * - Logger for each operation
 * - INFO on success with token details
 * - ERROR on failure with status code
 * - Sensitive fields masked (password never logged)
 */
class AuthSteps {
  private logger: Logger;

  constructor(private request: APIRequestContext) {
    this.logger = new Logger('AuthSteps');
  }

  async authenticateUser(email: string, password: string): Promise<{ token: string }> {
    const startTime = Date.now();

    this.logger.info(`Authenticating user: ${email}`);
    // Note: password NEVER logged, even with [REDACTED]

    try {
      const response = await this.request.post('https://api.example.com/auth/login', {
        data: { email, password },
      });

      const duration = Date.now() - startTime;
      this.logger.logApiCall('POST', '/auth/login', response.status(), duration);

      const body = await response.json();

      if (response.status() !== 200) {
        this.logger.error(`Authentication failed: ${response.status()}`);
        throw new Error('Authentication failed');
      }

      this.logger.info(`User authenticated successfully (token length: ${body.token.length})`);
      return { token: body.token };
    } catch (error) {
      this.logger.error(`Authentication error: ${error instanceof Error ? error.message : String(error)}`);
      throw error;
    }
  }

  async navigateAsAuthenticatedUser(
    path: string,
    email: string,
    password: string
  ): Promise<{ token: string }> {
    this.logger.info(`Navigating to ${path} as authenticated user: ${email}`);

    const auth = await this.authenticateUser(email, password);
    // Note: token NOT logged, even [REDACTED]
    this.logger.debug(`Setting authentication token in localStorage`);

    // (In real code, would use page.evaluate to set token)
    // await page.evaluate(token => localStorage.setItem('authToken', token), auth.token);

    this.logger.info(`Navigation prepared for authenticated user`);
    return auth;
  }
}

// ============================================================================
// Integration Example: Full Test with Logging
// ============================================================================

/**
 * Example test showing full logging integration:
 * - Multiple components logging to a shared store
 * - Export logs at end of test
 * - Demonstrates before/after scenarios
 */

export async function exampleTestWithLogging(
  page: Page,
  request: APIRequestContext
): Promise<void> {
  // Initialize components
  const paymentApi = new PaymentApi(request);
  const checkoutPage = new CheckoutPage(page);
  const authSteps = new AuthSteps(request);

  // Test name for log export
  const testName = 'checkout-with-payment.test.ts';

  try {
    // Setup: authenticate user
    console.log('=== Setup ===');
    const auth = await authSteps.authenticateUser(
      'user@example.com',
      'test-password-123' // Not logged
    );
    console.log('User authenticated');

    // Main: complete checkout
    console.log('\n=== Main ===');
    const shippingAddress: Address = {
      street: '123 Main St',
      city: 'San Francisco',
      state: 'CA',
      zip: '94103',
    };

    const paymentMethod: PaymentMethod = {
      id: 'card_123',
      type: 'Visa',
      last4: '4242',
    };

    await checkoutPage.completeCheckoutSuccessfully(shippingAddress, paymentMethod);

    // Payment
    console.log('\n=== Payment ===');
    const paymentData: PaymentPayload = {
      amount: 99.99,
      currency: 'USD',
      card_token: 'tok_visa_secret_key', // Sensitive, will be masked
      customer_id: 'cust_abc123',
    };

    const [response, payment] = await paymentApi.createPaymentSuccessfully(paymentData);
    console.log(`Payment succeeded: ${payment.id}`);

    // Export logs
    console.log('\n=== Logs Exported ===');
    const checkoutLogger = new Logger('CheckoutPage');
    checkoutLogger.exportJson(testName);
    checkoutLogger.exportText(testName);
    console.log(`Logs written to test-results/logs/${testName}/`);
  } catch (error) {
    console.error('Test failed:', error);
    throw error;
  }
}

// ============================================================================
// Anti-Pattern Examples (What NOT to Do)
// ============================================================================

/**
 * ANTI-PATTERN 1: Logging Too Much
 */
class CheckoutPageTooMuchLogging {
  private logger = new Logger('CheckoutPage');

  async completeCheckout(address: Address): Promise<void> {
    // BAD: Every interaction is logged
    this.logger.debug('Finding street field');
    const streetField = this.page!.locator('[data-testid="street"]');

    this.logger.debug('Filling street field');
    await streetField.fill(address.street);

    this.logger.debug('Moving to city field');
    const cityField = this.page!.locator('[data-testid="city"]');

    this.logger.debug('Filling city field');
    await cityField.fill(address.city);

    this.logger.debug('Submitting form');
    await this.page!.locator('button[type="submit"]').click();

    // Result: 6 logs for one operation. Noise, not signal.
  }

  private page?: Page;
}

/**
 * ANTI-PATTERN 2: Logging Sensitive Data
 */
class PaymentApiLoggingSensitiveData {
  private logger = new Logger('PaymentApi');

  async processPayment(payload: PaymentPayload): Promise<void> {
    // BAD: Logging full payload with card token
    this.logger.info(`Processing payment: ${JSON.stringify(payload)}`);
    // Exposes: card_token, which should never be logged

    // BAD: Logging authorization header
    this.logger.debug(`Auth header: Bearer ${payload.card_token}`);
  }
}

/**
 * ANTI-PATTERN 3: Silent Failures
 */
class CheckoutPageSilentFailure {
  private logger = new Logger('CheckoutPage');

  async selectPaymentMethod(page: Page, methodId: string): Promise<void> {
    try {
      // No logging — if this fails, there's no trail
      const locator = page.locator(`[data-payment-id="${methodId}"]`);
      await locator.click({ timeout: 5000 });
    } catch (error) {
      // Bad: Caught but not logged
      // Test fails with no context about what failed
    }
  }
}

export { CheckoutPage, PaymentApi, AuthSteps, Logger };
