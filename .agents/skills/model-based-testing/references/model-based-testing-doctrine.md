# Model-Based Testing Doctrine

## Foundational Principles

**Model-based testing (MBT)** is a formal technique that derives test cases from a formal model of system behavior. Unlike exploratory testing or ad-hoc coverage, MBT is deterministic, auditable, and measurable. It maps directly to ISTQB Advanced and ISO 29119-2.

### Core Definition

A **state machine model** describes:

1. **States** — distinct configurations of the system (e.g., `LoggedOut`, `OTP Sent`, `Authenticated`)
2. **Transitions** — named movements from one state to another (triggered by events or user actions)
3. **Guards** — boolean conditions that enable or block a transition
4. **Actions** — side-effects that occur when a transition fires (logging, notifications, data updates)

Example:
```
State: "Authenticated"
Transition: logout
  Guard: user is logged in
  Action: clear session cookie, log "Session ended"
  Target: "LoggedOut"
```

---

## State-Machine Modeling vs. Other Techniques

### Why State Machines?

State machines capture **stateful behavior** that EP or BVA alone cannot express. Use State-Transition testing when:

- System behavior depends on prior events (history-sensitive)
- Multi-step workflows or processes (order processing, payment flows, authentication)
- State-dependent validation (a button that is active only in certain states)

### How It Differs

| Technique | Best For | Gap |
|-----------|----------|-----|
| **Equivalence Partitioning** | Input classification | Ignores state history |
| **Boundary Value Analysis** | Range/limit testing | Static inputs only |
| **State-Transition** | Workflow, multi-step processes | Requires model upfront |
| **Decision Table** | Condition interactions (2-4 factors) | Not for sequences |
| **State-Transition + EP** | Combined: state + input partitions | Explosion risk if not careful |

---

## Graph Coverage Criteria

### Node Coverage (State Coverage)

**Criterion**: Every state in the model is visited by at least one test case.

**Minimum acceptable**: 95%

**Exception**: Design-time unreachable states (e.g., error states that require manual admin intervention; must be documented).

**Metric**: `(States Visited / Total States) × 100`

**Example**:
```
Payment FSM: 6 states (New, Pending, Processing, Completed, Failed, Refunding)
Test suite visits: New, Pending, Processing, Completed, Failed
Visited: 5/6
Coverage: 83% ← GAP: Refunding state untested
```

### Edge Coverage (Transition Coverage)

**Criterion**: Every transition in the model is executed by at least one test case.

**Includes**:
- Guard-true path (transition fires)
- Guard-false path (transition is blocked)

**Minimum acceptable**: 85%

**Metric**: `(Transitions Executed / Total Transitions) × 100`

**Example**:
```
Payment FSM: 8 transitions
Happy-path tests: New→Pending→Processing→Completed (4 tests)
Guard-false tests: Pending (invalid amount) → Failed (1 test)
Error recovery: Failed → Refunding (1 test)
Executed: 6/8
Coverage: 75% ← GAP: Recovery from Processing timeout, retry after Refunding
```

### Path Coverage (Sequence Coverage)

**Criterion**: Selected critical sequences through the model are exercised (not all possible paths, which is exponential).

**Minimum acceptable**: Risk-driven; all happy paths + error recovery always included.

**Metric**: `(Critical Paths Covered / Defined Critical Paths) × 100`

**Example**:
```
Order FSM: 5 states, 7 transitions
Critical paths:
  1. New → Pending → Processing → Shipped → Delivered (happy path)
  2. New → Pending → Cancelled (early cancellation)
  3. New → Pending → Processing → Failed → Refunding → Completed (error recovery)

All critical paths covered: 3/3 = 100%
```

---

## Transition Specification

Every transition must document:

| Element | Example | Test Focus |
|---------|---------|-----------|
| **Source State** | `Pending` | Verify transition is available here |
| **Target State** | `Processing` | Verify state is entered correctly |
| **Trigger/Event** | `user clicks "Confirm"` or `timeout` | How does the transition fire? |
| **Guard** | `amount_verified == true` | Test guard-true AND guard-false |
| **Action** | `log "Order confirmed"`, `send email` | Verify side-effects occur |

### Guard Conditions

Guards are **explicit boolean predicates** on state. Test them as part of edge coverage.

**Happy-path test case**:
```
Setup: State = Pending, amount_verified = true
Action: User confirms order
Expect: Transition to Processing fires, email sent
```

**Blocked-path test case**:
```
Setup: State = Pending, amount_verified = false
Action: User attempts to confirm
Expect: Transition does NOT fire, system stays in Pending, error message shown
```

### Actions

Actions are **observable side-effects** (logs, notifications, state updates). Include them in test verification.

**Test case for action**:
```
Setup: Transition from Processing to Completed
Verify:
  - State changed to Completed
  - Notification sent to user
  - Invoice generated
  - Timestamp recorded
```

---

## State Explosion Problem

When modeling complex systems, the number of states can explode combinatorially.

**Example**: E-commerce order with status × payment_status × inventory_status
- 5 order statuses × 4 payment statuses × 3 inventory statuses = **60 states**
- Too large to test exhaustively

### Mitigation Strategies

1. **Aggregate states**: Combine similar states
   - Before: `PendingValidation`, `PendingFraudCheck`, `PendingApproval` (3 states)
   - After: `Pending` (1 state, guard conditions distinguish paths)

2. **Eliminate transient states**: Remove brief intermediate states
   - If a state exists only microseconds (e.g., `Transmitting`), absorb it into guards/actions

3. **Separate orthogonal dimensions**: Use multiple, independent FSMs
   - FSM 1: Order status (New → Pending → Shipped → Delivered)
   - FSM 2: Payment status (Unpaid → Authorized → Captured → Refunded)
   - Test as separate models, integrate at higher level

4. **Use hierarchical state machines**: Nest submachines
   - Super-state: `Processing` contains sub-states (Validating, Charging, Shipping)
   - Test super-state transitions + sub-state transitions separately

5. **Risk-driven scope**: Test only critical states
   - Identify high-risk state combinations (e.g., `Pending` + `PaymentFailed`)
   - Accept lower coverage for rare, low-impact combinations

---

## Test Case Derivation

### From AC to Test Cases (1:N Explosion)

**Rule**: Never collapse a multi-step AC into a single test case.

**Example AC**:
```
Given a user is logged in
When the user initiates a payment
And the amount is valid
Then the payment is processed
And a confirmation email is sent
```

**Single-case approach (WRONG)**: 1 test, all happy path, 0% error coverage

**1:N approach (CORRECT)**:
```
TC-1: Happy path (state: Authenticated, guard: amount_valid=true)
TC-2: Invalid amount (state: Authenticated, guard: amount_valid=false)
TC-3: Session expired (state: AuthExpired, error path)
TC-4: Concurrent payments (race condition, overlap test)
TC-5: Email failure (verify error recovery)
```

Result: 5 test cases from 1 AC = 1:5 explosion (justified, not arbitrary).

### Coverage Beyond AC

ACs are the **floor**, not the ceiling. Always add risk-driven cases:

- **Error states** not mentioned in AC: what if payment fails? timeout?
- **Boundary transitions**: rapid repeated clicks, concurrent requests
- **Invalid combinations**: state you cannot reach normally but could via bug
- **Recovery paths**: can the system recover from error states?

---

## Validation Checklist (Before Finalizing Model)

- [ ] All states are reachable (no dead code)
- [ ] Terminal states (if any) are justified — are they truly final?
- [ ] All transitions have guards (even if guard is just "always true")
- [ ] All guards and their negations are explicit (can guard fail?)
- [ ] All actions are observable and testable
- [ ] State diagram is legible and accurately reflects requirements
- [ ] No implicit states hiding in edge cases (e.g., "locked out after 3 failed logins")
- [ ] Model fits on one page (if not, separate orthogonal dimensions)

---

## Relationship to ISTQB Advanced & ISO 29119-2

- **ISTQB Advanced - Formal Techniques**: State-Transition Testing is one of five formal techniques (Decision Tables, Boundary Value Analysis, Equivalence Partitioning)
- **ISO 29119-2 Software Testing — Part 2 (Test Design)**: Formal techniques include state machines; coverage criteria are node, edge, path
- **EN 61508-3** (functional safety): State machine verification is required for critical systems

---

## Anti-Patterns to Avoid

1. **Model-after, not model-before**: Building the model after tests are written defeats the purpose (models are design tools, not documentation)
2. **Over-simplification**: Ignoring error states or edge cases to keep the model small
3. **Manual list maintenance**: Tracking test-case lists separately from the model (they drift silently)
4. **Guard ignoring**: Testing transitions without testing the guards (half-coverage)
5. **Path explosion without justification**: Testing all 2^N possible paths instead of risk-driven critical paths

