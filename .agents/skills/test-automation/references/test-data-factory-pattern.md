# Test Data Factory Pattern

Comprehensive guide to implementing and extending the test-data-factory pattern in KATA. Load when designing new data generators, building reusable factory methods, or extending DataFactory with domain-specific logic.

---

## 1. What is the Factory Pattern?

The factory pattern centralizes object creation logic in a single, reusable class — eliminating scattered hardcoded values, duplicate logic, and fragile test data across the codebase.

### Before: Hardcoded test data (anti-pattern)

```typescript
test('should register user', async ({ ui }) => {
  // Scattered hardcoded values, no reuse, brittle
  await ui.page.locator('[data-testid="email"]').fill('john.doe@example.com');
  await ui.page.locator('[data-testid="password"]').fill('TestPassword123!');
  await ui.page.locator('[data-testid="name"]').fill('John Doe');
});

test('should login existing user', async ({ api }) => {
  // Same values repeated, impossible to update
  const creds = { email: 'john.doe@example.com', password: 'TestPassword123!' };
  const response = await api.post('/login', creds);
});
```

Problems:
- Email `john.doe@example.com` exists in production; conflicts with real data.
- Same password repeated across tests; changing it means hunting 50 files.
- Tests tied to specific values; renaming fails silently.
- No tracing; impossible to identify generated vs. real test data in logs.

### After: Factory pattern (best practice)

```typescript
test('should register user', async ({ ui }) => {
  const user = ui.data.createUser();
  await ui.registration.registerWithCredentials(user);
});

test('should login existing user', async ({ api }) => {
  const creds = api.data.createCredentials();
  const response = await api.auth.loginWithValidCredentials(creds);
});
```

Benefits:
- `createUser()` generates unique data every time: `test.john.x7k2m9@example.com`.
- One change to DataFactory updates all tests.
- Generated data is tagged (`test.` prefix) for identification in logs/DB.
- Reusable across components, tests, and fixtures.

---

## 2. Why Use Factory Pattern in KATA?

### Maintainability

Single source of truth: change data shape once in `DataFactory`, all tests Systempt automatically.

```typescript
// If you add a phone field:
interface TestUser {
  email: string;
  password: string;
  name: string;
  phone: string;  // NEW
}

// Update ONCE in DataFactory.ts
static createUser(overrides?: Partial<TestUser>): TestUser {
  return {
    email: this.testEmail(),
    password: this.securePassword(),
    name: this.generateName(),
    phone: this.generatePhone(),  // NEW
    ...overrides,
  };
}

// All 50 tests that use createUser() automatically get valid phone data
```

### Reusability

One generator serves API tests, UI tests, integration tests, and fixtures.

```typescript
// API test
const user = api.data.createUser();
await api.users.post(user);

// UI test
const user = ui.data.createUser();
await ui.registration.fillForm(user);

// Component test
const user = this.data.createUser();
this.processUser(user);

// Fixture initialization
const user = data.createUser();
```

### Isolation & Uniqueness

Every call generates a unique entity (via timestamp + random suffix), preventing collisions in parallel runs and reruns.

```typescript
DataFactory.createUser()  // { email: 'test.alex.x7k2m9@example.com', ... }
DataFactory.createUser()  // { email: 'test.jordan.m5n9p2@example.com', ... }
DataFactory.createUser()  // { email: 'test.taylor.q8w3x1@example.com', ... }
// All different, all traceable via test. prefix
```

### Testability

Factories generate realistic, valid data automatically. Tests focus on behavior, not data setup.

```typescript
// Without factory: tests must understand all required fields
const order = {
  id: 1,
  referenceNumber: 'ORD-12345',
  productId: 42,
  quantity: 2,
  totalAmount: 99.99,
  createdAt: '2025-08-31T10:30:00Z',
  status: 'pending',
  shippingAddress: { ... },
  billingAddress: { ... },
  // 20 more fields...
};

// With factory: DataFactory handles it, test just uses it
const order = api.data.createOrder({ quantity: 2 });
```

---

## 3. Implementation Patterns

KATA supports three factory patterns, each with different use cases. Pick based on reSystembility and customization needs.

### Pattern 1: Simple Factory (Default)

Static method returning a complete object. Used for 80% of cases.

```typescript
export class DataFactory {
  static createUser(overrides?: Partial<TestUser>): TestUser {
    return {
      email: this.testEmail(),
      password: this.securePassword(),
      name: this.generateName(),
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      ...overrides,
    };
  }

  static createOrder(overrides?: Partial<TestOrder>): TestOrder {
    return {
      referenceNumber: `ORD-${faker.string.alphanumeric(8).toUpperCase()}`,
      productId: faker.number.int({ min: 1, max: 10000 }),
      quantity: faker.number.int({ min: 1, max: 100 }),
      totalAmount: faker.number.float({ min: 10, max: 5000, fractionDigits: 2 }),
      createdAt: faker.date.recent().toISOString(),
      status: faker.helpers.arrayElement(['pending', 'processing', 'shipped']),
      ...overrides,
    };
  }
}
```

**Usage:**

```typescript
const user = this.data.createUser();
const admin = this.data.createUser({ email: 'admin@example.com' });
const order = api.data.createOrder({ quantity: 5, status: 'completed' });
```

**When to use:**
- Straightforward object generation.
- Few custom permutations needed.
- Overrides cover most cases.

---

### Pattern 2: Builder Pattern (Fluent API)

Chainable methods for complex object construction. Used when many permutations are needed.

```typescript
export class UserBuilder {
  private data: Partial<TestUser> = {};

  constructor() {
    this.data = {
      email: DataFactory.testEmail(),
      password: DataFactory.securePassword(),
      name: `${faker.person.firstName()} ${faker.person.lastName()}`,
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

  withRole(role: 'user' | 'admin' | 'moderator'): UserBuilder {
    this.data.role = role;
    return this;
  }

  withVerified(verified: boolean): UserBuilder {
    this.data.isVerified = verified;
    return this;
  }

  asAdmin(): UserBuilder {
    this.data.role = 'admin';
    this.data.isVerified = true;
    return this;
  }

  build(): TestUser {
    return this.data as TestUser;
  }
}

// Add to DataFactory:
static createUserBuilder(): UserBuilder {
  return new UserBuilder();
}
```

**Usage:**

```typescript
const admin = api.data
  .createUserBuilder()
  .asAdmin()
  .withEmail('admin@company.com')
  .build();

const unverified = ui.data
  .createUserBuilder()
  .withRole('user')
  .withVerified(false)
  .build();

const defaultUser = api.data
  .createUserBuilder()
  .build();
```

**When to use:**
- Complex objects with many optional permutations.
- Tests need varied configurations (admin, guest, moderator).
- ReSystembility is critical.

---

### Pattern 3: Faker Integration (Lightweight)

Direct `faker` usage wrapped in small factory helpers for specific needs.

```typescript
export class DataFactory {
  static fakeEmail(): string {
    return faker.internet.email({ provider: 'testmail.com' });
  }

  static fakePhone(): string {
    return faker.phone.number('+1 (###) ###-####');
  }

  static fakeSSN(): string {
    return faker.string.numeric(9); // No real SSNs, always masked
  }

  static fakeAddress(): TestAddress {
    return {
      street: faker.location.streetAddress(),
      city: faker.location.city(),
      state: faker.location.state({ abbreviated: true }),
      zip: faker.location.zipCode(),
      country: 'US',
    };
  }

  static createUserWithAddress(overrides?: Partial<TestUserWithAddress>): TestUserWithAddress {
    return {
      email: this.fakeEmail(),
      password: this.securePassword(),
      name: faker.person.fullName(),
      address: this.fakeAddress(),
      ...overrides,
    };
  }
}
```

**Usage:**

```typescript
const email = this.data.fakeEmail();  // 'user@testmail.com'
const phone = api.data.fakePhone();   // '+1 (555) 123-4567'
const user = ui.data.createUserWithAddress();
```

**When to use:**
- Need specific data types beyond basic fields.
- Testing locale-specific data (addresses, phone numbers).
- Lightweight custom generators for specialized domains.

---

## 4. DataFactory Examples

Complete working examples for common domain objects.

### User Factory

```typescript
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
```

### Order Factory

```typescript
interface TestOrder {
  referenceNumber: string;
  customerId: number;
  productIds: number[];
  quantities: number[];
  totalAmount: number;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  createdAt: string;
  updatedAt: string;
  notes?: string;
}

static createOrder(overrides?: Partial<TestOrder>): TestOrder {
  const productIds = Array.from({ length: faker.number.int({ min: 1, max: 5 }) }, () =>
    faker.number.int({ min: 1, max: 1000 })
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
```

### Payment Factory

```typescript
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

static createPayment(overrides?: Partial<TestPayment>): TestPayment {
  const currentYear = new Date().getFullYear();

  return {
    amount: faker.number.float({ min: 10, max: 5000, fractionDigits: 2 }),
    currency: 'USD',
    cardToken: this.fakeCreditCard(),
    expiryMonth: faker.number.int({ min: 1, max: 12 }),
    expiryYear: faker.number.int({ min: currentYear + 1, max: currentYear + 5 }),
    cvv: faker.string.numeric(3),
    billingName: faker.person.fullName(),
    billingEmail: this.testEmail(),
    billingAddress: this.fakeAddress(),
    ...overrides,
  };
}

private static fakeCreditCard(): string {
  // Generate token-like string, never a real card number
  return `tok_${faker.string.alphanumeric(32)}`;
}
```

---

## 5. Data Masking Integration

Factories must never generate real sensitive data. Always use masked or synthetic values.

### Sensitive Data Types

| Type | What to do | Example |
|------|-----------|---------|
| SSN | Generate random 9-digit string | `faker.string.numeric(9)` → `'123456789'` |
| Credit Card | Use token prefix, never real card numbers | `'tok_' + random_string` → `'tok_ab12cd34ef56'` |
| Email | Use `@testmail.com` or `@example.com` domain | `'test.john@example.com'` |
| Phone | Use faker with masked format | `faker.phone.number('+1 (###) ###-####')` |
| Address | Real faker data OK, but never real user addresses | `faker.location.address()` |
| Password | Always hashed/masked in logs via decorators | Handled by `@atc`, `@step` automatically |

### Implementation

```typescript
export class DataFactory {
  private static testEmail(prefix = 'test'): string {
    const id = faker.string.alphanumeric(6).toLowerCase();
    const name = faker.person.firstName().toLowerCase();
    // Always use @example.com or @testmail.com, never real domains
    return `${prefix}.${name}.${id}@example.com`;
  }

  private static fakeSSN(): string {
    // Random 9-digit string, never real SSN
    return faker.string.numeric(9);
  }

  private static fakeCreditCard(): string {
    // Token representation, never real card number
    return `tok_test_${faker.string.alphanumeric(32)}`;
  }

  static createPaymentInfo(overrides?: Partial<TestPayment>): TestPayment {
    return {
      amount: faker.number.float({ min: 10, max: 5000, fractionDigits: 2 }),
      cardToken: this.fakeCreditCard(),  // NOT a real card
      cvv: faker.string.numeric(3),
      ssn: this.fakeSSN(),               // NOT a real SSN
      ...overrides,
    };
  }
}
```

---

## 6. Data Reset & Cleanup

Factories generate data; cleanup strategies remove it to keep the environment stable.

### Strategy: Cleanup by Prefix

Generated data is always tagged with an identifiable prefix. Use this to clean up en masse.

```typescript
// In DataFactory, all generated data gets a prefix:
static createUser(overrides?: Partial<TestUser>): TestUser {
  return {
    email: this.testEmail('test'),  // → test.john.x7k2m9@example.com
    // ...
  };
}

static createOrder(overrides?: Partial<TestOrder>): TestOrder {
  return {
    referenceNumber: `ORD-${faker.string.alphanumeric(8)}`,  // → ORD-ABC12345
    // ...
  };
}

// Cleanup in afterEach or afterAll:
test.afterEach(async ({ api }) => {
  // Delete all test users created this session
  await api.users.deleteByEmailPattern('test.%@example.com');
});

test.afterAll(async ({ api }) => {
  // Delete all test orders created this session
  await api.orders.deleteByReferencePattern('ORD-%');
});
```

### Strategy: API Cleanup

If full-DB access is unavailable, use APIs to delete data.

```typescript
test.describe('Order workflow', () => {
  const createdOrderIds: number[] = [];

  test.beforeEach(async ({ api }) => {
    const order = api.data.createOrder();
    const [response, body] = await api.orders.post(order);
    createdOrderIds.push(body.id);
  });

  test.afterEach(async ({ api }) => {
    // Delete each created order
    for (const orderId of createdOrderIds) {
      await api.orders.delete(orderId);
    }
    createdOrderIds.length = 0;
  });

  test('TICKET-ID: should create order', async ({ api }) => {
    // test body
  });
});
```

### Strategy: Database Truncate (Test Env Only)

For disposable test environments, truncate tables after full test runs.

```typescript
// In a setup/teardown script, run ONLY in test environments:
import { pool } from '@testdb';

export async function cleanupTestData() {
  const client = await pool.connect();
  try {
    // Delete all test data (rows where email LIKE 'test.%@example.com')
    await client.query("DELETE FROM users WHERE email LIKE 'test.%@example.com'");
    await client.query("DELETE FROM orders WHERE reference_number LIKE 'ORD-%'");
  } finally {
    client.release();
  }
}
```

---

## 7. Anti-Patterns to Avoid

### ❌ Hardcoded Values

```typescript
// WRONG
const user = {
  email: 'john.doe@example.com',  // Real user's email!
  password: 'MyPassword123',       // Same password across tests
  name: 'John Doe',
};
```

**Fix:** Use `DataFactory.createUser()`.

---

### ❌ Shared Data Between Tests

```typescript
// WRONG
let sharedUser: TestUser;

test.beforeAll(async ({ api }) => {
  sharedUser = api.data.createUser();
  await api.users.post(sharedUser);
});

test('Test A: should update user', async ({ api }) => {
  await api.users.patch(sharedUser.id, { name: 'Updated' });
});

test('Test B: should delete user', async ({ api }) => {
  await api.users.delete(sharedUser.id);  // Test A fails if Test B runs first
});
```

**Fix:** Use `beforeEach` to create fresh data per test.

```typescript
test.beforeEach(async ({ api }) => {
  user = api.data.createUser();
  await api.users.post(user);
});

test('Test A: should update user', async ({ api }) => {
  await api.users.patch(user.id, { name: 'Updated' });
});

test('Test B: should delete user', async ({ api }) => {
  await api.users.delete(user.id);  // Independent
});
```

---

### ❌ Direct faker Imports

```typescript
// WRONG
import { faker } from '@faker-js/faker';

test('should do something', async ({ ui }) => {
  const email = faker.internet.email();  // Bypasses DataFactory contracts
  const name = faker.person.fullName();
  // No type safety, no masking, no tracking
});
```

**Fix:** Always use DataFactory.

```typescript
// RIGHT
test('should do something', async ({ ui }) => {
  const user = ui.data.createUser();  // Type-safe, masked, tracked
  const email = ui.data.fakeEmail();
});
```

---

### ❌ Generator Methods Without Types

```typescript
// WRONG
static createSomething() {
  return {
    id: Math.random(),
    name: faker.person.firstName(),
    // What is the shape? TypeScript is lost.
  };
}
```

**Fix:** Define interfaces first, then generators.

```typescript
// RIGHT
interface TestSomething {
  id: number;
  name: string;
}

static createSomething(overrides?: Partial<TestSomething>): TestSomething {
  return {
    id: faker.number.int({ min: 1, max: 10000 }),
    name: faker.person.firstName(),
    ...overrides,
  };
}
```

---

## 8. DO / DON'T Summary

### DO

- Use `this.data.createX()` in components, `ui.data.createX()` / `api.data.createX()` in tests.
- Define complete TypeScript interfaces for every factory method.
- Accept `overrides?: Partial<T>` to let callers customize as needed.
- Tag generated data with prefixes (`test.`, `ORD-`, `CONF-`) for identification.
- Mask sensitive data (SSN, credit cards, passwords) in generators.
- Clean up modified or generated data in `afterAll` / `afterEach`.
- Use simple factory for 80% of cases, builder for complex objects.

### DON'T

- Hardcode values; use faker or `@example.com` domains.
- Import `faker` directly in tests; go through DataFactory.
- Create generators without TypeScript interfaces.
- Share generated data between tests without cleanup.
- Put `expect()` inside `beforeAll`.
- Generate real SSNs, real credit cards, or real phone numbers.
- Accumulate test data pollution; clean up after each test.

---

## 9. Quick Reference

```typescript
// Simple factory (most common)
static createOrder(overrides?: Partial<TestOrder>): TestOrder {
  return { referenceNumber: ..., ...overrides };
}

// Builder for complex objects
static createUserBuilder(): UserBuilder { return new UserBuilder(); }

// Faker integration
static fakeEmail(): string { return faker.internet.email(); }

// Sensitive data masking
static fakeSSN(): string { return faker.string.numeric(9); }
static fakeCreditCard(): string { return `tok_${faker.string.alphanumeric(32)}`; }

// Cleanup by pattern
await api.users.deleteByEmailPattern('test.%@example.com');
```

---

## 10. Related References

- `test-data-management.md` — Discover / Modify / Generate strategy, `beforeAll` vs `beforeEach`, placement rules.
- `data-masking-strategy.md` — Detailed masking techniques, GDPR compliance, testing with synthetic data.
- `automation-standards.md` — Global rules: no shared state, credentials from `.env`, isolation.
- `kata-architecture.md` — Four layers, component structure, fixture wiring.

