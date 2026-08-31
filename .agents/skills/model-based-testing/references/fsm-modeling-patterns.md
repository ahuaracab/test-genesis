# FSM Modeling Patterns & Simplification Strategies

## Common FSM Patterns

### Linear Workflow (Happy Path)

**Pattern**: States form a strict linear sequence; backward transitions are rare.

```
S1 → S2 → S3 → S4 (Final)
```

**Characteristics**:
- No loops back to earlier states
- Few branches (guards)
- Simple, high coverage easily achieved

**Example**: Order shipment
```
New Order → Paid → Picked → Shipped → Delivered
```

**Test strategy**:
- One happy-path test (S1→S2→...→S4)
- One guard-fail test per branch
- Minimal path explosion

---

### Workflow with Error Recovery

**Pattern**: Main flow → error state → recovery back to main flow.

```
    S1 → S2 → S3 → Final
    ↑        ↑
    └─ Error ─┘ (recovery path)
```

**Characteristics**:
- Error states are transient
- Recovery mechanisms return to main flow
- Critical path: happy path + recovery

**Example**: Payment processing
```
Processing → Completed (happy)
    ↓
  Failed (insufficient funds) → Retrying → Processing
```

**Test strategy**:
- Happy path: Processing → Completed
- Error path: Processing → Failed → Retrying → Processing → Completed
- Blocked path: Failed → Completed (should not bypass retry)

---

### State-Dependent Behavior (Guards)

**Pattern**: Same transition, different outcomes based on state or data.

```
State A:
  Event X --[guard=true]--> State B
  Event X --[guard=false]--> State A (blocked)

State C:
  Event X --[guard=true]--> State D
```

**Characteristics**:
- Event triggers, guard determines target
- Same transition name, different semantics per source state
- Guards are explicit predicates

**Example**: "Confirm purchase" button
```
State: Cart         → [Click] → Checkout       (enabled, guard: items > 0)
State: Cart (empty) → [Click] → (no transition) (disabled, guard: items == 0)
State: Checkout     → [Click] → OrderPlaced    (enabled, no guard)
```

**Test strategy**:
- Test each guard condition (true and false)
- Test same event from different source states

---

### Concurrent/Orthogonal States

**Pattern**: System has multiple independent state machines running in parallel.

```
FSM 1: Order Status
  New → Pending → Processing → Delivered

FSM 2: Payment Status
  Unpaid → Authorized → Captured → Refunded

FSM 3: Notification Status
  NotSent → Sent → Acknowledged
```

**Characteristics**:
- States are orthogonal (independent)
- One is not a prerequisite for the other
- Combined state = Cartesian product (exponential growth)

**Approach**:
- Model each dimension separately
- Test interactions only at critical boundaries
- Avoid Cartesian explosion: test (Pending + Authorized), (Pending + Captured), (Delivered + Refunded), etc. — not all 3×4×3 = 36 combinations

**Example**:
```
✓ TC-1: Order=Pending, Payment=Authorized
✓ TC-2: Order=Processing, Payment=Captured
✓ TC-3: Order=Delivered, Payment=Refunded (refund after delivery)
✗ SKIP: Order=New, Payment=Refunded (impossible: nothing to refund)
```

---

### Hierarchical State Machines (Substates)

**Pattern**: Complex states contain nested submachines.

```
Super-state: Processing
  ├─ Validating → Charging → Confirming
  └─ (each sub-state has its own transitions)
```

**Characteristics**:
- Reduces visual complexity
- Maintains modularity
- Sub-transitions are isolated

**Approach**:
- Test super-state transitions (entry/exit behaviors)
- Test sub-state transitions independently
- Test transitions between super-states (do sub-states reset?)

---

## State Explosion Mitigation

### Strategy 1: Aggregate States

**Problem**: Too many similar states

**Solution**: Combine states, use guards to distinguish paths.

**Before**:
```
WaitingForValidation
WaitingForApproval
WaitingForPayment
(3 states, unclear distinction)
```

**After**:
```
Waiting [type: validation | approval | payment]
  Transition: next_step
  Guard: type_complete && approved
```

**Benefit**: Reduced states (3→1), clearer control flow.

---

### Strategy 2: Eliminate Transient States

**Problem**: Intermediate states that exist only microseconds.

**Solution**: Absorb into actions/guards.

**Before**:
```
Processing → Transmitting → Completed
(Transmitting is a 50ms intermediate state)
```

**After**:
```
Processing --(action: transmit_data)--> Completed
(Transmit is now an action, not a state)
```

**Benefit**: Cleaner model, no flaky tests on timing-sensitive transitions.

---

### Strategy 3: Separate Orthogonal Dimensions

**Problem**: Cartesian explosion of combined state attributes.

**Solution**: Use multiple FSMs, test interactions minimally.

**Example: E-Commerce Order**

Before (monolithic):
```
States: PendingValidation + PaymentAuthorized + InventoryReserved
        PendingValidation + PaymentAuthorized + InventoryNotReserved
        PendingValidation + PaymentFailed + ...
        ... (6 × 4 × 3 = 72 states)
```

After (orthogonal dimensions):
```
FSM-Order: Pending → Processing → Shipped
FSM-Payment: Unpaid → Authorized → Captured
FSM-Inventory: Unreserved → Reserved → Deducted
```

Coverage approach:
- Order FSM: 100% edge coverage (3 states, 3 transitions)
- Payment FSM: 100% edge coverage (3 states, 3 transitions)
- Inventory FSM: 100% edge coverage (3 states, 3 transitions)
- Interactions: test critical combinations (e.g., Order=Processing + Payment=Captured)

**Benefit**: Reduced complexity, focused tests, clear separation of concerns.

---

### Strategy 4: Hierarchical Decomposition

**Problem**: One super-complex state machine.

**Solution**: Nest submachines for complex regions.

**Pattern**:
```
Super-state: "Checkout"
  ├─ Sub: CartSelection
  │    ├─ ItemAdded
  │    ├─ ItemRemoved
  │    └─ CartReviewed
  └─ Sub: PaymentProcessing
       ├─ EnteringDetails
       ├─ Authorizing
       └─ Confirmed
```

**Testing**:
1. Test super-state transitions (entry into Checkout, exit to Completed)
2. Test sub-state transitions (ItemAdded → ItemRemoved → CartReviewed)
3. Test sub-entry/exit (when entering Checkout, which sub-state is initial?)

**Benefit**: Scalable to large systems, clear layering.

---

### Strategy 5: Risk-Driven State Subset

**Problem**: Full coverage is infeasible; prioritize.

**Solution**: Test only high-risk state combinations.

**Approach**:
1. Identify critical paths (happy path, error recovery)
2. Identify risky states (where bugs are likely: error states, edge cases)
3. Prioritize transitions touching those states

**Example: Payment System**

All states: New, Pending, Processing, Completed, Failed, Refunding, Disputed (7 states)

Risk ranking:
- **High**: Failed (where errors manifest), Refunding (financial impact)
- **Medium**: Processing (main flow)
- **Low**: New (just initialization)

Test plan:
- All transitions involving High/Medium states: 100% edge coverage
- Low-risk transitions: sample only (node coverage sufficient)

**Benefit**: Faster testing, focus on what matters.

---

## UML State Machines vs. Other Formalisms

### UML State Machines

**Use when**:
- Hierarchical states are needed
- Orthogonal regions (concurrent states)
- Complex entry/exit actions
- Guard conditions are complex boolean expressions

**Notation**:
```
state StateA {
  on entry / action1()
  on exit / action2()
  on EventX [guard] / action3() → StateB
}
```

**Pros**: Industry standard, expressive

**Cons**: Verbose, tools required for visualization

---

### Simple State Transition Diagrams

**Use when**:
- Flat (no hierarchy needed)
- Few states (< 20)
- Simple guards (boolean predicates)
- ASCII is sufficient

**Notation**:
```
S1 --[event, guard]→ S2
```

**Pros**: Easy to draw, understand, and code

**Cons**: Scales poorly to complex systems

---

### Finite State Automata (FSA)

**Use when**:
- No actions (or actions are implicit)
- Accepting/rejecting states matter (e.g., regex matching)
- Input alphabet is well-defined

**Notation**:
```
States: {S0, S1, S2 (accepting)}
Alphabet: {a, b}
Transitions: S0 --(a)--> S1, S0 --(b)--> S2
```

**Pros**: Mathematically precise, simulation and minimization possible

**Cons**: No actions, limited to pattern matching

---

## Modeling Anti-Patterns

### Anti-Pattern 1: Implicit States

**Problem**: Behavior hides state.

```
"After 3 failed logins, the user is locked out"
→ Implicit "LockedOut" state, not modeled
```

**Fix**: Make it explicit.

```
State: FailedLogins [count: 0]
Transition: InvalidPassword
  Action: count++
  Guard: count < 3 → LoginFailed
  Guard: count >= 3 → LockedOut (new explicit state)
```

---

### Anti-Pattern 2: Action Side-Effects

**Problem**: Critical actions are not tested.

```
Transition: ProcessPayment
  (Payment is processed, email is sent, but email is not tested)
```

**Fix**: Include actions in test verification.

```
TC: Transition to Completed
  Verify:
    1. State = Completed
    2. Email sent (check log or outbox)
    3. Invoice generated (check filesystem)
    4. Timestamp recorded (check DB)
```

---

### Anti-Pattern 3: Silent Failures (Missing Guards)

**Problem**: Transition should have a guard, but doesn't.

```
State: Pending
  Transition: Approve (always allowed, even if not authorized)
  → Should have guard: [user_is_admin]
```

**Fix**: Make guards explicit.

```
State: Pending
  Transition: Approve [user_is_admin=true] → Approved
  Blocked: Approve [user_is_admin=false] → Pending (error message)
```

---

## Modeling Checklist

- [ ] States are mutually exclusive (no overlapping definitions)
- [ ] All states are reachable (no dead states)
- [ ] Implicit states are made explicit (e.g., "locked out", "timeout")
- [ ] Guards are explicit and testable
- [ ] Actions are observable (side-effects are verifiable)
- [ ] Terminal states are justified (truly final?)
- [ ] No Cartesian explosion (orthogonal dimensions separated)
- [ ] Model fits on one page or is hierarchically decomposed
- [ ] Model is validated against requirements
- [ ] Coverage strategy is documented (node/edge/path targets)

