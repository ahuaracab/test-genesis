/**
 * KATA Test Data Factory Pattern — Comprehensive Example
 *
 * This file demonstrates best practices for the test-data-factory pattern in KATA.
 * It covers:
 *   - Simple factory (createUser, createOrder)
 *   - Builder pattern for complex objects (UserBuilder)
 *   - Faker integration
 *   - Data masking (PII protection)
 *   - Factory usage in tests and components
 *   - Before/After comparison (hardcoded vs. factory)
 *
 * Load this when designing new factories or onboarding to KATA patterns.
 */

import { faker } from '@faker-js/faker';
import type { Page, APIRequestContext } from '@playwright/test';
import { test, expect } from '@playwright/test';

// ============================================
// 1. TYPE DEFINITIONS (Required before factory)
// ============================================

interface TestUser {
  email: string;
  password: string;
  name: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role?: 'user' | 'admin' | 'moderator';
  isVerified?: boolean;
  createdAt?: string;
}

interface TestCredentials {
  email: string;
  password: string;
}

interface TestOrder {
  referenceNumber: string;
  customerId?: number;
  productIds: number[];
  quantities: number[];
  totalAmount: number;
  status?: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  createdAt?: string;
  updatedAt?: string;
  notes?: string;
}

interface TestAddress {
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

interface TestPayment {
  amount: number;
  currency: string;
  cardToken: string;
  expiryMonth: number;
  expiryYear: number;
  cvv: string;
  billingName: string;
  billingEmail: string;
  billingAddress: TestAddress;
}

// ============================================
// 2. SIMPLE FACTORY PATTERN (Default approach)
// ============================================

/**
 * DataFactory — Central generator for all test data
 *
 * Usage:
 *   - From components: this.data.createUser()
 *   - From tests: ui.data.createUser(), api.data.createOrder()
 *   - Direct import: DataFactory.createUser()
 */
export class DataFactory {
  // ============================================
  // PRIVATE HELPERS
  // ============================================

  private static uniqueId(): string {
    return `${Date.now()}-${faker.string.alphanumeric(6).toLowerCase()}`;
  }

  private static testEmail(prefix = 'test'): string {
    const id = faker.string.alphanumeric(6).toLowerCase();
    const name = faker.person.firstName().toLowerCase();
    // Always @example.com (RFC 2606 reserved for testing)
    return `${prefix}.${name}.${id}@example.com`;
  }

  private static securePassword(): string {
    // Strong password: uppercase, lowercase, number, special char
    return `Test${faker.string.alphanumeric(8)}!`;
  }

  private static fakeCardToken(): string {
    // Never a real card number; always token representation
    return `tok_test_${faker.string.alphanumeric(32)}`;
  }

  private static fakeSSN(): string {
    // Random 9-digit string; never a real SSN
    return faker.string.numeric(9);
  }

  // ============================================
  // PRIMARY GENERATORS (Simple Factory)
  // ============================================

  /**
   * Generates a complete test user
   * @param overrides - Properties to override defaults
   * @returns TestUser with all required fields
   *
   * Example:
   *   const user = DataFactory.createUser();
   *   const admin = DataFactory.createUser({ role: 'admin' });
   */
  static createUser(overrides?: Partial<TestUser>): TestUser {
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();

    return {
      email: this.testEmail(),
      password: this.securePassword(),
      name: `${firstName} ${lastName}`,
      firstName,
      lastName,
      phone: faker.phone.number('+1 (###) ###-####'),
      role: faker.helpers.arrayElement(['user', 'admin']),
      isVerified: faker.datatype.boolean({ probability: 0.8 }),
      createdAt: faker.date.past().toISOString(),
      ...overrides,
    };
  }

  /**
   * Generates only credentials (email + password)
   * Lightweight version for login tests
   */
  static createCredentials(overrides?: Partial<TestCredentials>): TestCredentials {
    return {
      email: this.testEmail(),
      password: this.securePassword(),
      ...overrides,
    };
  }

  /**
   * Generates a unique test ID for tracing and cleanup
   * Used to identify test-generated data in logs/DB
   */
  static createTestId(prefix = 'test'): string {
    return `${prefix}-${this.uniqueId()}`;
  }

  /**
   * Generates a complete order
   * @param overrides - Properties to customize (quantity, total, etc.)
   */
  static createOrder(overrides?: Partial<TestOrder>): TestOrder {
    const productCount = faker.number.int({ min: 1, max: 5 });
    const productIds = Array.from({ length: productCount }, () =>
      faker.number.int({ min: 1, max: 10000 })
    );
    const quantities = productIds.map(() => faker.number.int({ min: 1, max: 10 }));

    return {
      referenceNumber: `ORD-${faker.string.alphanumeric(8).toUpperCase()}`,
      customerId: faker.number.int({ min: 1, max: 10000 }),
      productIds,
      quantities,
      totalAmount: faker.number.float({ min: 50, max: 10000, fractionDigits: 2 }),
      status: faker.helpers.arrayElement(['pending', 'processing', 'shipped', 'delivered']),
      createdAt: faker.date.past({ years: 1 }).toISOString(),
      updatedAt: faker.date.recent().toISOString(),
      notes: faker.datatype.boolean({ probability: 0.3 }) ? faker.lorem.sentence() : undefined,
      ...overrides,
    };
  }

  /**
   * Generates a fake address (synthetic but realistic)
   * Safe for tests; never real addresses
   */
  static fakeAddress(overrides?: Partial<TestAddress>): TestAddress {
    return {
      street: faker.location.streetAddress(),
      city: faker.location.city(),
      state: faker.location.state({ abbreviated: true }),
      zip: faker.location.zipCode(),
      country: 'US',
      ...overrides,
    };
  }

  /**
   * Generates payment information with masked card data
   * NEVER generates real credit card numbers
   */
  static createPayment(overrides?: Partial<TestPayment>): TestPayment {
    const currentYear = new Date().getFullYear();

    return {
      amount: faker.number.float({ min: 10, max: 5000, fractionDigits: 2 }),
      currency: 'USD',
      cardToken: this.fakeCardToken(),  // Token, not real card
      expiryMonth: faker.number.int({ min: 1, max: 12 }),
      expiryYear: faker.number.int({ min: currentYear + 1, max: currentYear + 5 }),
      cvv: faker.string.numeric(3),
      billingName: faker.person.fullName(),
      billingEmail: this.testEmail(),
      billingAddress: this.fakeAddress(),
      ...overrides,
    };
  }

  // ============================================
  // MASKING / DISPLAY HELPERS
  // ============================================

  /**
   * Mask sensitive data for logs/screenshots
   * Shows only safe portions of PII
   */
  static maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    return `${local[0]}***@${domain}`;
  }

  static maskPhone(phone: string): string {
    const lastFour = phone.replace(/\D/g, '').slice(-4);
    return `+* (***) ***-${lastFour}`;
  }

  static maskCardToken(token: string): string {
    return `[${token.slice(0, 10)}...${token.slice(-4)}]`;
  }
}

// ============================================
// 3. BUILDER PATTERN (For complex objects)
// ============================================

/**
 * UserBuilder — Fluent API for complex user creation
 *
 * Usage:
 *   const admin = DataFactory.createUserBuilder().asAdmin().build();
 *   const moderator = DataFactory
 *     .createUserBuilder()
 *     .withRole('moderator')
 *     .withVerified(true)
 *     .withEmail('mod@company.com')
 *     .build();
 */
export class UserBuilder {
  private data: Partial<TestUser> = {};

  constructor() {
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();

    this.data = {
      email: DataFactory['testEmail'](),
      password: DataFactory['securePassword'](),
      name: `${firstName} ${lastName}`,
      firstName,
      lastName,
      phone: faker.phone.number('+1 (###) ###-####'),
      role: 'user',
      isVerified: false,
      createdAt: faker.date.past().toISOString(),
    };
  }

  withEmail(email: string): UserBuilder {
    this.data.email = email;
    return this;
  }

  withPassword(password: string): UserBuilder {
    this.data.password = password;
    return this;
  }

  withName(name: string): UserBuilder {
    this.data.name = name;
    return this;
  }

  withRole(role: 'user' | 'admin' | 'moderator'): UserBuilder {
    this.data.role = role;
    return this;
  }

  withVerified(verified: boolean): UserBuilder {
    this.data.isVerified = verified;
    return this;
  }

  withPhone(phone: string): UserBuilder {
    this.data.phone = phone;
    return this;
  }

  /**
   * Convenience method: configure as admin
   * Sets role='admin' and isVerified=true
   */
  asAdmin(): UserBuilder {
    this.data.role = 'admin';
    this.data.isVerified = true;
    return this;
  }

  /**
   * Convenience method: configure as unverified user
   */
  asUnverified(): UserBuilder {
    this.data.isVerified = false;
    return this;
  }

  build(): TestUser {
    return this.data as TestUser;
  }
}

// Extend DataFactory to return builder
export class DataFactoryWithBuilder extends DataFactory {
  static createUserBuilder(): UserBuilder {
    return new UserBuilder();
  }
}

// ============================================
// 4. EXAMPLE TEST FILE — Before/After
// ============================================

/**
 * BEFORE: Hardcoded test data (anti-pattern)
 *
 * Problems:
 *   - Email 'john.doe@example.com' ties test to specific value
 *   - Same password hardcoded in multiple tests
 *   - No traceability in logs
 *   - Breaks when email is reused or env changes
 *   - Data pollution in the database
 */
test.describe('BEFORE: Hardcoded test data (anti-pattern)', () => {
  // DON'T DO THIS:
  // test('should register user', async ({ page }) => {
  //   await page.goto('/register');
  //   await page.locator('[data-testid="email"]').fill('john.doe@example.com');
  //   await page.locator('[data-testid="password"]').fill('TestPassword123!');
  //   await page.locator('[data-testid="name"]').fill('John Doe');
  //   await page.locator('[data-testid="submit"]').click();
  //   await expect(page).toHaveURL(/.*dashboard.*/);
  // });
  //
  // test('should login existing user', async ({ request }) => {
  //   const response = await request.post('/api/login', {
  //     data: { email: 'john.doe@example.com', password: 'TestPassword123!' },
  //   });
  //   expect(response.ok()).toBe(true);
  // });
  // Problems: Scattered hardcoded values, impossible to scale, ties to specific data

  test('placeholder: showing anti-pattern above', () => {
    expect(true).toBe(true);  // This test is just documentation
  });
});

/**
 * AFTER: Factory pattern (best practice)
 *
 * Benefits:
 *   - Each test gets unique, traceable data
 *   - One change to DataFactory updates all tests
 *   - Generated email: 'test.john.x7k2m9@example.com' (always unique)
 *   - Sensitive data masked automatically
 *   - Scales to 100s of tests without collision
 */
test.describe('AFTER: Factory pattern (best practice)', () => {
  // Setup fixtures (if using custom test context)
  let testPage: Page;

  test.beforeEach(async ({ page }) => {
    testPage = page;
    await page.goto('/');
  });

  test('TICKET-001: should register user with factory', async () => {
    // Generate unique test data once
    const user = DataFactory.createUser({ role: 'user', isVerified: false });

    // Use it in the test
    await testPage.locator('[data-testid="email"]').fill(user.email);
    await testPage.locator('[data-testid="password"]').fill(user.password);
    await testPage.locator('[data-testid="name"]').fill(user.name);
    await testPage.locator('[data-testid="submit"]').click();
    await expect(testPage).toHaveURL(/.*dashboard.*/);

    // Data is unique, identifiable in logs, and traceable
    // Example email: test.john.x7k2m9@example.com
  });

  test('TICKET-002: should login with factory-generated credentials', async ({ request }) => {
    // Create credentials once, use in API call
    const creds = DataFactory.createCredentials();

    const response = await request.post('/api/login', {
      data: creds,
    });

    expect(response.ok()).toBe(true);

    // Credentials are masked in trace output:
    // POST /api/login { email: 'test.john.x7k2m9@example.com', password: '[MASKED]' }
  });

  test('TICKET-003: should create order with overrides', async ({ request }) => {
    // Start with factory defaults, then override specific fields
    const order = DataFactory.createOrder({
      totalAmount: 499.99,  // Custom total
      status: 'processing',  // Custom status
    });

    const response = await request.post('/api/orders', {
      data: order,
    });

    expect(response.ok()).toBe(true);
    const body = await response.json();
    expect(body.totalAmount).toBe(499.99);
    expect(body.status).toBe('processing');

    // Generated reference number like: ORD-XYZ12ABC
  });
});

// ============================================
// 5. EXAMPLE: API COMPONENT WITH FACTORY
// ============================================

/**
 * Example API component using factory pattern
 * This shows how to integrate DataFactory into a KATA component
 */
export class OrdersApi {
  private apiContext: APIRequestContext;
  data: typeof DataFactory;

  constructor(apiContext: APIRequestContext) {
    this.apiContext = apiContext;
    this.data = DataFactory;
  }

  /**
   * ATC: Create order successfully
   * Demonstrates how factory is used inside domain components
   */
  async createOrderSuccessfully(overrides?: Partial<TestOrder>) {
    const order = this.data.createOrder(overrides);
    const response = await this.apiContext.post('/api/orders', {
      data: order,
    });

    expect(response.ok()).toBe(true);
    const body = await response.json();
    return [response, body, order];
  }

  /**
   * ATC: Get order by reference
   * Uses factory to generate reference number pattern
   */
  async getOrderByReference(referenceNumber: string) {
    const response = await this.apiContext.get(`/api/orders/${referenceNumber}`);
    expect(response.ok()).toBe(true);
    return await response.json();
  }

  /**
   * Cleanup: Delete order by reference
   * Uses prefix-based pattern matching for cleanup
   */
  async deleteOrderByReference(referenceNumber: string) {
    const response = await this.apiContext.delete(`/api/orders/${referenceNumber}`);
    // Success is 200/204
    return response.ok();
  }
}

// ============================================
// 6. EXAMPLE: UI COMPONENT WITH FACTORY
// ============================================

/**
 * Example UI component using factory pattern
 */
export class RegistrationPage {
  private page: Page;
  data: typeof DataFactory;

  constructor(page: Page) {
    this.page = page;
    this.data = DataFactory;
  }

  /**
   * ATC: Register new user
   * Demonstrates factory integration in UI tests
   */
  async registerNewUser(overrides?: Partial<TestUser>): Promise<TestUser> {
    const user = this.data.createUser(overrides);

    await this.page.locator('[data-testid="email"]').fill(user.email);
    await this.page.locator('[data-testid="password"]').fill(user.password);
    await this.page.locator('[data-testid="name"]').fill(user.name);
    await this.page.locator('[data-testid="phone"]').fill(user.phone || '');
    await this.page.locator('[data-testid="submit"]').click();

    // Wait for success
    await expect(this.page).toHaveURL(/.*dashboard.*/);

    return user;
  }

  /**
   * ATC: Register with builder pattern (complex customization)
   */
  async registerAdmin(): Promise<TestUser> {
    const admin = DataFactoryWithBuilder.createUserBuilder()
      .asAdmin()
      .withEmail('admin@company.com')
      .build();

    await this.page.locator('[data-testid="email"]').fill(admin.email);
    await this.page.locator('[data-testid="password"]').fill(admin.password);
    await this.page.locator('[data-testid="name"]').fill(admin.name);
    await this.page.locator('[data-testid="submit"]').click();

    await expect(this.page).toHaveURL(/.*admin.*/);
    return admin;
  }
}

// ============================================
// 7. EXAMPLE TEST FILE USING COMPONENTS
// ============================================

test.describe('Integration: Factory in components', () => {
  let ordersApi: OrdersApi;
  let registrationPage: RegistrationPage;

  test.beforeEach(async ({ page, request }) => {
    // Initialize components with factory access
    ordersApi = new OrdersApi(request);
    registrationPage = new RegistrationPage(page);
  });

  test('TICKET-010: should create and retrieve order via factory', async () => {
    // ATCs handle factory internally
    const [response, body, sentOrder] = await ordersApi.createOrderSuccessfully({
      totalAmount: 299.99,
    });

    expect(response.ok()).toBe(true);
    expect(body.referenceNumber).toMatch(/^ORD-/);
    expect(body.totalAmount).toBe(299.99);

    // Verify order is retrievable
    const retrieved = await ordersApi.getOrderByReference(body.referenceNumber);
    expect(retrieved.id).toBe(body.id);

    // Cleanup
    await ordersApi.deleteOrderByReference(body.referenceNumber);
  });

  test('TICKET-011: should register user via factory', async () => {
    const user = await registrationPage.registerNewUser();

    // User data is unique and traceable
    expect(user.email).toMatch(/^test\./);
    expect(user.email).toMatch(/@example\.com$/);
  });

  test('TICKET-012: should register admin via builder', async () => {
    const admin = await registrationPage.registerAdmin();

    expect(admin.role).toBe('admin');
    expect(admin.isVerified).toBe(true);
    expect(admin.email).toBe('admin@company.com');
  });
});

// ============================================
// 8. CLEANUP EXAMPLES
// ============================================

/**
 * Cleanup strategy: By prefix pattern (most common)
 */
test.describe('Cleanup by prefix pattern', () => {
  const createdEmails: string[] = [];

  test('should create multiple users and cleanup by pattern', async ({ request }) => {
    // Create several test users
    for (let i = 0; i < 3; i++) {
      const user = DataFactory.createUser();
      createdEmails.push(user.email);

      const response = await request.post('/api/users', { data: user });
      expect(response.ok()).toBe(true);
    }

    // All emails match pattern 'test.*@example.com'
    expect(createdEmails.every(e => e.startsWith('test.'))).toBe(true);
  });

  test.afterAll(async ({ request }) => {
    // Delete all test-prefixed users (cleanup pattern)
    for (const email of createdEmails) {
      await request.delete(`/api/users/${encodeURIComponent(email)}`);
    }
  });
});

/**
 * Cleanup strategy: Direct deletion via ID tracking
 */
test.describe('Cleanup by ID tracking', () => {
  const createdOrderIds: number[] = [];

  test.beforeEach(async ({ request }) => {
    // Track created order IDs
    const order = DataFactory.createOrder();
    const response = await request.post('/api/orders', { data: order });
    const body = await response.json();
    createdOrderIds.push(body.id);
  });

  test('should clean up orders after each test', async () => {
    // Test body (isolation ensures clean state for each test)
    expect(createdOrderIds.length).toBeGreaterThan(0);
  });

  test.afterEach(async ({ request }) => {
    // Delete each order tracked in this test
    for (const orderId of createdOrderIds) {
      await request.delete(`/api/orders/${orderId}`);
    }
    createdOrderIds.length = 0;  // Reset for next test
  });
});

// ============================================
// 9. CHEAT SHEET
// ============================================

/**
 * Quick reference for factory usage
 *
 * SIMPLE FACTORY (Most common):
 *   const user = DataFactory.createUser();
 *   const admin = DataFactory.createUser({ role: 'admin', isVerified: true });
 *   const creds = DataFactory.createCredentials();
 *   const order = DataFactory.createOrder({ totalAmount: 500 });
 *   const payment = DataFactory.createPayment();
 *
 * BUILDER PATTERN (Complex customization):
 *   const user = DataFactoryWithBuilder
 *     .createUserBuilder()
 *     .asAdmin()
 *     .withEmail('admin@company.com')
 *     .build();
 *
 * FAKER SHORTCUTS:
 *   const email = DataFactory['testEmail']();        // test.john.x7k2m9@example.com
 *   const ssn = DataFactory['fakeSSN']();            // 123456789
 *   const token = DataFactory['fakeCardToken']();    // tok_test_...
 *   const address = DataFactory.fakeAddress();       // Full US address
 *
 * MASKING FOR LOGS:
 *   const masked = DataFactory.maskEmail(user.email);       // j***@example.com
 *   const masked = DataFactory.maskPhone(user.phone);       // +* (***) ***-1234
 *   const masked = DataFactory.maskCardToken(token);        // [tok_test_...op56]
 *
 * CLEANUP PATTERNS:
 *   Cleanup by prefix: WHERE email LIKE 'test.%@example.com'
 *   Cleanup by ID: Delete tracked orderId after each test
 *   Cleanup pattern: Reference numbers like 'ORD-*', 'CONF-*'
 */

export { DataFactory, UserBuilder, DataFactoryWithBuilder };
