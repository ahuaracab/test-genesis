# Data Masking Strategy

Comprehensive guide to protecting sensitive data in tests through masking, tokenization, and synthetic data generation. Load when designing data factories, securing test logs, implementing GDPR compliance, or handling PII in test environments.

---

## 1. What is Data Masking?

Data masking replaces sensitive information with realistic but safe substitutes, making test data unreSystemble without the original value, while maintaining the data format and behavior for testing purposes.

### Purpose

- **Privacy:** Ensure no sensitive data leaks in logs, screenshots, or test databases.
- **Compliance:** Meet GDPR, PCI-DSS, HIPAA, and other regulatory requirements.
- **Safety:** Run tests on production-like data without actual exposure.
- **Audit:** Trace test activity while protecting user privacy.

### Masking vs. Encryption vs. Tokenization

| Technique | Use case | Reversible | Speed | Storage | Regex match |
|-----------|----------|-----------|-------|---------|------------|
| **Masking** (substitution) | Logs, screenshots, reports | No | Fast | Small | No |
| **Encryption** | At-rest storage, inter-service comms | Yes | Slow | Large | No |
| **Tokenization** | Payment/PII tokens in APIs | Yes | Medium | Medium | No |
| **Hashing** | Passwords, fixed comparisons | No | Medium | Small | No |

**KATA uses masking for logs/traces and tokenization for API-level PII.**

---

## 2. PII Types & Masking Techniques

### SSN (Social Security Number)

**What it is:** 9-digit identifier unique per person; heavily regulated under GDPR and PCI.

**Masking options:**

```typescript
// Option 1: Random substitute (faker)
const ssn = faker.string.numeric(9);  // → '123456789'

// Option 2: Hashed representation
import crypto from 'crypto';
const ssn = crypto.createHash('sha256').update('real-ssn').digest('hex').substring(0, 9);
// → '8d969eef6'

// Option 3: Placeholder
const ssn = 'XXX-XX-XXXX';

// Option 4: Masked string (show last 4 only)
const realSSN = '123-45-6789';
const masked = `XXX-XX-${realSSN.slice(-4)}`;  // → 'XXX-XX-6789'

// KATA choice: Always generate via faker, never use real SSN
static fakeSSN(): string {
  return faker.string.numeric(9);
}
```

**In factory:**

```typescript
static createUser(overrides?: Partial<TestUser>): TestUser {
  return {
    email: this.testEmail(),
    ssn: this.fakeSSN(),  // Always synthetic
    ...overrides,
  };
}
```

---

### Credit Card / Payment Card

**What it is:** 16-digit number + expiry + CVV; PCI-DSS Level 1 regulated.

**NEVER generate real card numbers.** Always use token representation.

**Masking options:**

```typescript
// Option 1: Token prefix (payment gateway style)
const cardToken = `tok_test_${faker.string.alphanumeric(32)}`;
// → 'tok_test_ab12cd34ef56gh78ij90kl12mn34op56'

// Option 2: Masked number (show last 4 digits)
const cardNumber = '4111111111111111';  // Real test card
const masked = `****-****-****-${cardNumber.slice(-4)}`;
// → '****-****-****-1111'

// Option 3: Random synthetic card (Luhn-valid, test environment only)
static generateFakeCardNumber(): string {
  const cardNumber = faker.string.numeric(15);
  const checkDigit = this.luhnCheckDigit(cardNumber);
  return cardNumber + checkDigit;
}

// Option 4: Tokenize with issuer hint
const cardToken = `tok_visa_${faker.string.alphanumeric(24)}`;
```

**KATA choice: Use token representation for APIs, masked number for logs.**

```typescript
export class DataFactory {
  static createPayment(overrides?: Partial<TestPayment>): TestPayment {
    return {
      amount: faker.number.float({ min: 10, max: 5000, fractionDigits: 2 }),
      cardToken: this.fakeCardToken(),  // Token, not real card
      expiryMonth: faker.number.int({ min: 1, max: 12 }),
      expiryYear: faker.number.int({ min: 2025, max: 2030 }),
      cvv: faker.string.numeric(3),
      ...overrides,
    };
  }

  private static fakeCardToken(): string {
    return `tok_test_${faker.string.alphanumeric(32)}`;
  }

  static maskCardNumber(token: string): string {
    // For logs/display: show only the token type hint
    const parts = token.split('_');
    return `[${parts[0]}:${token.slice(-4)}]`;  // → '[tok:op56]'
  }
}
```

---

### Email Address

**What it is:** Personally identifiable contact info; GDPR sensitive.

**Masking options:**

```typescript
// Option 1: Test domain (KATA approach)
const email = this.testEmail();  // → 'test.john.x7k2m9@example.com'

// Option 2: Hashed email
import crypto from 'crypto';
const emailHash = crypto.createHash('sha256').update('real@email.com').digest('hex');
// → '8d969eef6ecad3c29a3a873e8eb2b63d'

// Option 3: Placeholder
const email = 'user+test@example.com';

// Option 4: Masked representation
const realEmail = 'john.doe@company.com';
const masked = `j**n.d**@c**p***.com`;
```

**KATA choice: Always use @example.com domain.**

```typescript
export class DataFactory {
  private static testEmail(prefix = 'test'): string {
    const id = faker.string.alphanumeric(6).toLowerCase();
    const name = faker.person.firstName().toLowerCase();
    // Always @example.com (reserved for testing per RFC 2606)
    return `${prefix}.${name}.${id}@example.com`;
  }

  static maskEmail(email: string): string {
    // For logs: show only domain and first character
    const [local, domain] = email.split('@');
    return `${local[0]}***@${domain}`;
  }
}
```

---

### Phone Number

**What it is:** Personally identifiable contact; GDPR sensitive in some jurisdictions.

**Masking options:**

```typescript
// Option 1: Faker with test pattern (KATA approach)
const phone = faker.phone.number('+1 (###) ###-####');
// → '+1 (555) 123-4567'

// Option 2: Masked representation
const realPhone = '+1 (555) 123-4567';
const masked = `+1 (555) ###-${realPhone.slice(-4)}`;
// → '+1 (555) ###-4567'

// Option 3: Test number
const phone = '+1 (555) 555-0100';  // Reserved test range

// Option 4: Hashed
const phoneHash = crypto.createHash('sha256').update('+1-555-123-4567').digest('hex');
```

**KATA choice: Use faker with test pattern.**

```typescript
export class DataFactory {
  static fakePhone(): string {
    return faker.phone.number('+1 (###) ###-####');
  }

  static maskPhone(phone: string): string {
    // For logs: show only country code and last 4 digits
    const lastFour = phone.slice(-4);
    return `***-***-${lastFour}`;
  }
}
```

---

### Address

**What it is:** Potentially PII; GDPR-regulated in some contexts.

**Masking options:**

```typescript
// Option 1: Faker (realistic but synthetic, KATA approach)
const address = {
  street: faker.location.streetAddress(),
  city: faker.location.city(),
  state: faker.location.state({ abbreviated: true }),
  zip: faker.location.zipCode(),
};

// Option 2: Placeholder
const address = {
  street: '123 Test St',
  city: 'Test City',
  state: 'TS',
  zip: '12345',
};

// Option 3: Masked (show only city/state)
const masked = `***, *** City, ${state} *****`;
```

**KATA choice: Use faker; it's realistic and unlinked to real people.**

```typescript
export class DataFactory {
  static fakeAddress(): TestAddress {
    return {
      street: faker.location.streetAddress(),
      city: faker.location.city(),
      state: faker.location.state({ abbreviated: true }),
      zip: faker.location.zipCode(),
      country: 'US',
    };
  }

  static maskAddress(address: TestAddress): string {
    // For logs: show only city and country
    return `[${address.city}, ${address.country}]`;
  }
}
```

---

### Password

**What it is:** Highly sensitive authentication secret; must never appear in logs or traces.

**Handling:**

```typescript
// NEVER log passwords directly
console.log(password);  // WRONG

// Instead, KATA uses decorator-based masking:
@atc('LOGIN-001')
async login(email: string, password: string) {
  // password parameter is automatically masked in logs
  return await this.apiPOST('/login', { email, password });
}

// Decorator replaces parameter values in trace output:
// Before: login(email, password='TestAb3kL9mN!')
// After:  login(email, password='[MASKED]')

// Generate via DataFactory:
static createCredentials(): TestCredentials {
  return {
    email: this.testEmail(),
    password: this.securePassword(),
  };
}

private static securePassword(): string {
  return `Test${faker.string.alphanumeric(8)}!`;
}
```

---

### Name (First + Last)

**What it is:** Personally identifiable; GDPR-regulated.

**Masking options:**

```typescript
// Option 1: Faker (realistic but synthetic)
const firstName = faker.person.firstName();
const lastName = faker.person.lastName();
// → 'John', 'Doe'

// Option 2: Placeholder
const name = 'Test User';

// Option 3: Masked
const realName = 'John Doe';
const masked = `J*** D***`;
```

**KATA choice: Use faker.**

```typescript
export class DataFactory {
  static generateName(): string {
    return faker.person.fullName();
  }

  static maskName(name: string): string {
    // For logs: show only initials
    const parts = name.split(' ');
    return parts.map(p => `${p[0]}***`).join(' ');
  }
}
```

---

## 3. Masking Techniques

### Technique 1: Substitution (Faker)

Replace with realistic synthetic data. Fastest, most test-friendly.

```typescript
// Before
const user = { email: 'john.doe@gmail.com', password: 'MyPassword123' };

// After (via DataFactory)
const user = {
  email: 'test.john.x7k2m9@example.com',  // Synthetic @example.com
  password: 'TestAb3kL9mN!',              // Randomly generated
};
```

**Pros:** Type-safe, realistic, works in APIs/UI, supports overrides.
**Cons:** Non-reversible (not an issue for tests).

---

### Technique 2: Hashing

One-way transformation; same input always produces same hash.

```typescript
import crypto from 'crypto';

function hashEmail(email: string): string {
  return crypto.createHash('sha256').update(email).digest('hex');
}

const emailHash = hashEmail('john@example.com');
// → 'a7d4d11a2e84e4f26e1b6e2e5fb4d5e8d1c3b9f7e4d7c8b4a1e9f8d7c6b5a4'

// In factory:
static createUser(overrides?: Partial<TestUser>): TestUser {
  const email = this.testEmail();
  return {
    emailHash: hashEmail(email),  // For external systems expecting hashes
    email,
    ...overrides,
  };
}
```

**Pros:** Deterministic (same input = same output), compact, unreSystemble.
**Cons:** Cannot recover original, slower than faker.

**Use when:**
- Comparing hashed values across tests.
- External systems expect hash format.
- Need determinism per run.

---

### Technique 3: Tokenization

Replace with opaque reference; original value stored securely elsewhere.

```typescript
export class DataFactory {
  private static tokenStore = new Map<string, string>();

  static createPayment(overrides?: Partial<TestPayment>): TestPayment {
    // Generate token, store real card in secure map
    const realCard = '4111 1111 1111 1111';  // Test card
    const token = `tok_test_${faker.string.alphanumeric(32)}`;
    this.tokenStore.set(token, realCard);

    return {
      cardToken: token,  // Pass token to test
      ...overrides,
    };
  }

  // Retrieve original only when needed (e.g., verification)
  static getCardForToken(token: string): string | null {
    return this.tokenStore.get(token) || null;
  }
}

// Usage:
const payment = api.data.createPayment();
// payment.cardToken = 'tok_test_...'
// Real card stored safely, unavailable in logs
```

**Pros:** Type-safe API, separates token from value, audit-friendly.
**Cons:** Requires storage, complex for distributed tests.

**Use when:**
- API requires token format.
- Need to match against original value later.
- Compliance requires separation.

---

### Technique 4: Redaction (Truncation)

Show only safe parts of data.

```typescript
export class DataFactory {
  static maskCreditCard(token: string): string {
    // For display: show only last 4 digits
    if (token.length < 4) return '****';
    return '****-****-****-' + token.slice(-4);
  }

  static maskEmail(email: string): string {
    // Show only domain
    const [local, domain] = email.split('@');
    return `${local[0]}***@${domain}`;
  }

  static maskPhone(phone: string): string {
    // Show only country code and last 4
    const lastFour = phone.replace(/\D/g, '').slice(-4);
    return `+* (*) ***-${lastFour}`;
  }
}

// In tests/logs:
const payment = api.data.createPayment();
console.log(api.data.maskCreditCard(payment.cardToken));
// Output: '****-****-****-op56'
```

**Pros:** Preserves part of the value for debugging, reSystemble.
**Cons:** May still expose sensitive info if not careful.

**Use when:**
- Need identifiability for troubleshooting.
- Only non-sensitive portion is shown.

---

## 4. Test Data Safety Matrix

Guidance on what data to use and when.

| Scenario | Data type | Generator | Masking | Example |
|----------|-----------|-----------|---------|---------|
| **Login test** | Credentials | DataFactory.createCredentials() | @atc decorator | `test.john.x7k2m9@example.com` |
| **Registration** | User profile | DataFactory.createUser() | None (all masked in factory) | `test.jane.m5n9p2@example.com` |
| **Payment** | Card data | DataFactory.createPayment() | Token prefix | `tok_test_ab12cd34...` |
| **Billing** | Address | DataFactory.fakeAddress() | None (synthetic) | Faker-generated US address |
| **Audit log** | User actions | Hashed identifiers | Hash function | `sha256(email)` |
| **Error message** | PII context | Redaction | Truncation | `user ID: [EMAIL_MASKED]` |

---

## 5. GDPR Compliance in Tests

### Data Minimization

Only generate fields you actually test.

```typescript
// WRONG — creates all PII even if not needed
const user = {
  email: this.testEmail(),
  password: this.securePassword(),
  firstName: faker.person.firstName(),
  lastName: faker.person.lastName(),
  phone: faker.phone.number(),
  address: this.fakeAddress(),
  ssn: this.fakeSSN(),
  dateOfBirth: faker.date.birthdate(),
};

// RIGHT — only fields you test
const credentials = api.data.createCredentials();  // Just email + password
```

### Data Retention

Delete test data after tests complete.

```typescript
test.describe('User CRUD', () => {
  let userId: number;

  test.beforeEach(async ({ api }) => {
    const user = api.data.createUser();
    const response = await api.users.post(user);
    userId = response.id;
  });

  test.afterEach(async ({ api }) => {
    // GDPR: Delete test user after test
    await api.users.delete(userId);
  });

  test('TICKET-ID: should create user', async ({ api }) => {
    // test body
  });
});
```

### Right to Erasure

Test data created via factory should be erasable by pattern.

```typescript
// Create test users with identifiable prefix
const user = api.data.createUser();  // email: 'test.john.x7k2m9@example.com'

// Cleanup script:
async function cleanupAllTestData() {
  // Delete all test.* users
  await database.query("DELETE FROM users WHERE email LIKE 'test.%@example.com'");
  // Delete all test orders
  await database.query("DELETE FROM orders WHERE reference_number LIKE 'ORD-%'");
}

// Run after each full test suite
test.afterAll(async () => {
  await cleanupAllTestData();
});
```

### Audit Trail

Trace test activities via decorator masking.

```typescript
// Decorator automatically masks sensitive parameters
@atc('LOGIN-001')
async login(email: string, password: string) {
  // Trace output: login(email='test.john@example.com', password='[MASKED]')
  return await this.apiPOST('/login', { email, password });
}
```

---

## 6. Tool Recommendations

### faker-js

**Status:** Industry standard for test data generation.

```bash
npm install @faker-js/faker
```

```typescript
import { faker } from '@faker-js/faker';

faker.person.firstName();           // 'John'
faker.internet.email();             // 'john@example.com'
faker.phone.number('+1 (###) ###-####');  // '+1 (555) 123-4567'
faker.location.address();           // '123 Main St, Springfield, IL 62701'
faker.string.numeric(9);            // '123456789' (SSN-like)
faker.datatype.boolean();           // true/false
faker.number.int({ min: 1, max: 100 });  // random 1-100
faker.date.past();                  // Date in the past
faker.helpers.arrayElement(['a', 'b', 'c']);  // 'b'
```

**Usage in KATA:**

```typescript
export class DataFactory {
  static createOrder(overrides?: Partial<TestOrder>): TestOrder {
    return {
      referenceNumber: `ORD-${faker.string.alphanumeric(8)}`,
      productId: faker.number.int({ min: 1, max: 10000 }),
      quantity: faker.number.int({ min: 1, max: 100 }),
      totalAmount: faker.number.float({ min: 10, max: 5000, fractionDigits: 2 }),
      createdAt: faker.date.recent().toISOString(),
      status: faker.helpers.arrayElement(['pending', 'shipped', 'delivered']),
      ...overrides,
    };
  }
}
```

---

### chance.js

**Status:** Lightweight alternative; good for simple generators.

```bash
npm install chance
```

```typescript
const Chance = require('chance');
const chance = new Chance();

chance.email();           // 'meqmdo@example.com'
chance.phone();           // '(858) 664-8236'
chance.name();            // 'John Doe'
chance.integer();         // 42
chance.date();            // Date object
chance.ssn();             // '123-45-6789' (real format, not real!)
```

---

### Native crypto module

**Status:** Built-in; use for hashing.

```typescript
import crypto from 'crypto';

function hashEmail(email: string): string {
  return crypto.createHash('sha256').update(email).digest('hex');
}

const hash = hashEmail('john@example.com');
// → 'a7d4d11a2e84e4f26e1b6e2e5fb4d5e8d1c3b9f7e4d7c8b4a1e9f8d7c6b5a4'
```

---

## 7. DO / DON'T Summary

### DO

- Use `@example.com` for all generated emails.
- Generate SSNs, credit cards, phone numbers via faker.
- Mask sensitive parameters in decorator-traced functions.
- Clean up test data after each test via prefix-based deletion.
- Use simple substitution (faker) as the default masking technique.
- Separate token from real value when storing PII.
- Define cleanup procedures in `afterEach` / `afterAll`.

### DON'T

- Use real email addresses, phone numbers, or SSNs.
- Hardcode credit card numbers (even test cards after first use).
- Log passwords directly; rely on @atc/@step decorator masking.
- Accumulate test data without cleanup.
- Assume hashing is reversible; use only for comparisons.
- Skip masking in logs or screenshots.
- Create generators without masking sensitive fields.

---

## 8. Quick Reference

```typescript
// Email: Always @example.com
const email = this.data.testEmail();  // test.john.x7k2m9@example.com

// SSN: Faker substitute
const ssn = faker.string.numeric(9);  // 123456789

// Credit Card: Token representation
const token = `tok_test_${faker.string.alphanumeric(32)}`;

// Phone: Faker with pattern
const phone = faker.phone.number('+1 (###) ###-####');

// Address: Faker
const address = faker.location.address();

// Password: Decorator-masked
@atc('LOGIN')
async login(email: string, password: string) { }

// Cleanup by pattern
await api.users.deleteByEmailPattern('test.%@example.com');
```

---

## 9. Related References

- `test-data-factory-pattern.md` — Factory implementation patterns, builder pattern, faker integration.
- `test-data-management.md` — Discover / Modify / Generate strategy, placement rules, cleanup.
- `automation-standards.md` — Global rules on isolation, no shared state, configuration.
- `atc-tracing.md` — Decorator-based parameter masking, trace output format.

