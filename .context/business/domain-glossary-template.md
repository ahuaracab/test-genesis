# Domain Glossary Template — How to Build Yours

**Purpose**: Create a canonical vocabulary for your project so all test artifacts (ACs, TCs, bugs, skill outputs) use consistent terminology.

**When to use**: After running `project-discovery` for the first time. Edit this template, fill it out with YOUR domain terms, then save as `.context/business/domain-glossary.md` (without "-template").

**Who fills this**: Product Owner + Tech Lead + QA Lead (30-60 min session)

---

## How to Fill This Out

### Step 1: Identify your entities

List every noun in your domain that appears in acceptance criteria, user stories, or technical docs:

**Example (e-commerce)**:
- Customer, Order, Payment, Inventory, Shipment, Discount, Tax, Fulfillment

**Your entities** (edit this list):
- [Entity 1]
- [Entity 2]
- [Entity 3]

### Step 2: Define each entity (business + technical)

For each entity, define:
- **Business definition**: What is it in plain English?
- **Technical representation**: How is it stored/represented in code?
- **Lifecycle**: What states can it have? (e.g., Order: pending → confirmed → shipped → delivered)
- **Related entities**: What other entities does it interact with?

**Example**:
```markdown
### Order
- **Business Definition**: A transaction initiated by a customer to purchase one or more items.
- **Technical**: Jira Story type; database table `orders` with columns (id, customer_id, status, total, created_at)
- **Lifecycle**: New → Confirmed → Processing → Shipped → Delivered → Archived
- **Related to**: Customer, Payment, Inventory, Shipment
```

### Step 3: Define your status/state machine

Map every state your entities can be in. This is CRITICAL for test design.

**Example** (Order lifecycle):
| State | Triggered by | Valid next states | Who can transition | Notes |
|-------|-------------|-------------------|-------------------|-------|
| New | Customer creates order | Confirmed | Customer | Payment not yet authorized |
| Confirmed | Payment succeeds | Processing | System | Inventory reserved |
| Processing | Warehouse picks items | Shipped | Warehouse | Items packed, label generated |
| Shipped | Carrier picks up | Delivered | Carrier | Tracking available |
| Delivered | Delivery confirmed | Archived | System | 30 days after delivery |

**Your status machine** (copy & edit):
| State | Triggered by | Valid next states | Who can transition | Notes |
|-------|-------------|-------------------|-------------------|-------|
| | | | | |

### Step 4: Define enums & allowed values

List any hardcoded values (severity levels, priorities, user roles, etc.):

**Example** (Severity):
- **Critical**: System down, data loss, security breach
- **High**: Feature broken, workaround exists
- **Medium**: Feature partially broken, user can proceed
- **Low**: Cosmetic, documentation, minor edge case

**Your enums** (add as needed):
```markdown
### [Enum Name]
- **[Value 1]**: [Definition]
- **[Value 2]**: [Definition]
```

### Step 5: Define terminology anti-patterns

What SHOULD NOT be called by certain names? (Helps test authors avoid confusion)

**Example**:
- ❌ Never call an Order a "Transaction" (that's a Payment term)
- ❌ Never call "Shipped" as "Sent" (ambiguous)
- ❌ Never use "User" when you mean "Customer" (different domains)

**Your anti-patterns**:
```markdown
- ❌ Never call [X] as [Y] ([reason])
```

### Step 6: Define cross-system mappings (if multi-system)

If your project spans frontend + backend + third-party APIs, map terminology across them:

**Example**:
```markdown
### Payment Status Mapping
| Business Term | Frontend API | Backend DB | Stripe API |
|---------------|-------------|-----------|-----------|
| Authorized | `status: 'authorized'` | `payment_status: 1` | `status: 'succeeded'` |
| Declined | `status: 'failed'` | `payment_status: -1` | `status: 'failed'` |
| Pending | `status: 'processing'` | `payment_status: 0` | `status: 'processing'` |
```

---

## Template Structure (Copy This)

```markdown
# Domain Glossary — [Your Project Name]

## Core Entities

### [Entity Name]
- **Business Definition**: 
- **Technical**: 
- **Lifecycle**: 
- **Related to**: 

## Status Machine

| State | Triggered by | Valid next states | Who can transition | Notes |
|-------|-------------|-------------------|-------------------|-------|

## Enums & Allowed Values

### [Enum Name]
- **[Value]**: 

## Anti-Patterns

- ❌ Never call [X] as [Y] ([reason])

## Cross-System Mappings (if applicable)

| Business Term | System A | System B | Notes |
|---------------|----------|----------|-------|
```

---

## How QA Uses This Glossary

**In test-design** (shift-left-testing, sprint-testing):
- Read glossary before writing ACs
- Use canonical entity names in TC preconditions
- Follow state machine when designing state-transition tests

**In test-documentation**:
- Name Test Cases using glossary terms
- Link tests to lifecycle states
- Cross-reference entities in test descriptions

**In automation** (test-automation):
- Use glossary entity names in Page/Api component method names
- Use glossary state values in test data factories
- Validate that selectors/endpoints match glossary definitions

---

## Tips for Success

1. **Keep it small**: 10-20 key entities, not 100. Domain experts can explain it in 30 min.
2. **Version it**: Add dates to significant updates. Example: "v1.0 (2026-09-15)"
3. **Revisit quarterly**: As product evolves, glossary drifts. Schedule a 15-min sync each sprint.
4. **Automate validation**: If possible, validate AC terminology against glossary in PR checks.
5. **Link it widely**: Cite glossary in ATP, TCs, Jira descriptions, ADRs. Make it the reference.

---

## When You're Done

Save this file as `.context/business/domain-glossary.md` (remove "-template" from filename). Then:

1. Link it in `.context/business/README.md` as "Canonical domain vocabulary"
2. Reference it in all shift-left-testing, sprint-testing, test-documentation outputs
3. Update it whenever new entities or states are discovered

**You now have a glossary!** 🎉
