# Example: Order Workflow FSM

## Acceptance Criteria

```
Given a customer submits an order
When the order is processed
And payment is authorized
Then the order is shipped
And a confirmation is sent to the customer
```

## State Machine Model

### States

| State | Description | Entry Condition |
|-------|-------------|-----------------|
| **New** | Order received, not yet validated | Order created with items |
| **Pending** | Order validated, payment authorized | All items in stock |
| **Processing** | Order is being prepared for shipment | Payment captured |
| **Shipped** | Order is in transit | Items packed and handed to carrier |
| **Delivered** | Order reached customer | Carrier delivery confirmed |
| **Cancelled** | Order was cancelled (can happen from New or Pending) | Customer request |
| **Failed** | Order processing failed (payment, inventory, system error) | Recoverable error occurred |

### State Diagram

```
                    ┌─────────────────────────────────────┐
                    │            NEW ORDER                 │
                    └──┬───────────────────────────────┬──┘
                       │                               │
                  [validate]                    [cancel]
                    (happy)                      (cancel)
                       │                               │
    ┌──────────────────▼───────────────────┐          │
    │                                      │          │
    │            PENDING                   │          │
    │  (stock reserved, payment auth)      │    ┌─────▼──────────┐
    │                                      │    │   CANCELLED    │
    └──┬──────────────────────┬───────────┬┘    └────────────────┘
       │                      │           
  [charge] payment ──(ok)──▶ │  ┌──[payment_failed, guard: retries_exceeded]────┐
       │                 │   │  │                                             │
       │                 │   │  │                                             │
       │ ┌──[charge]──(fail)──┘  │                                             │
       │ │               │        │                                             │
       ▼ │ ┌─────────────▼────────┴───────────┐                                 │
    PROCESSING                         FAILED ◄─────────────────────────────────┤
    (preparing)                     (recoverable)                               │
       │                               │                                        │
       │                         [retry]                                        │
       │                               │                                        │
       │ ┌─────────────────────────────┘                                        │
       │ │                             [abort]                                  │
       │ │                               │                                      │
       │ │                               ▼                                      │
       │ │                           (error ──────────────────────────────────┐
       │ │                            logged)                                 │
       │ │ [pack & handoff]                                                  │
       ├─┤ (to carrier)                                                      │
       │ │                                                                   │
       ▼ ▼                                                                   │
    SHIPPED                                                              ┌───┴────┐
    (in transit)                                                         │ FAILED  │
       │                                                                 │ (final) │
       │  [delivery_confirmed]                                           └────────┘
       │  (from carrier)
       │
       ▼
    DELIVERED (final)
```

## Transition Table

| Source | Event | Guard | Action | Target | Note |
|--------|-------|-------|--------|--------|------|
| New | validate | stock_available && items_valid | reserve_inventory | Pending | Happy path |
| New | cancel | — | cancel_order, notify_customer | Cancelled | Always allowed from New |
| Pending | charge | payment_method_valid | charge_card | Processing | Pre-condition: balance sufficient |
| Pending | cancel | — | release_inventory, notify_customer | Cancelled | Early cancellation |
| Processing | pack | items_ready | log_shipment | Shipped | Packing complete |
| Processing | fail | system_error && retries_exceeded | log_error, notify_customer | Failed | Unrecoverable error |
| Processing | retry | retries_available && payment_failed | retry_charge | Processing | Retry (remain in state) |
| Shipped | deliver | carrier_confirmed | update_delivery_date, email_customer | Delivered | Terminal state |
| Failed | abort | — | release_inventory, issue_refund | Cancelled | Cleanup after failure |

## Test Cases Derived (Coverage Strategy: Edge + Node Coverage)

### Node Coverage (Visit Each State)

#### TC-001: Visit "New"
- Setup: —
- Action: Create order with items
- Verify: Order state = `New`, inventory check pending
- Evidence: Order ID created, items listed

#### TC-002: Visit "Pending"
- Setup: Order in `New` state with valid items and stock
- Action: Validate order
- Verify: Order state = `Pending`, inventory reserved
- Evidence: Reservation timestamp, item quantities decremented from available stock

#### TC-003: Visit "Processing"
- Setup: Order in `Pending` state, payment method on file
- Action: Charge card
- Verify: Order state = `Processing`, payment captured
- Evidence: Transaction ID logged, balance deducted from account

#### TC-004: Visit "Shipped"
- Setup: Order in `Processing` state, items packed
- Action: Hand off to carrier (generate shipping label)
- Verify: Order state = `Shipped`, carrier tracking available
- Evidence: Tracking number assigned, carrier notified

#### TC-005: Visit "Delivered"
- Setup: Order in `Shipped` state
- Action: Carrier reports delivery confirmation
- Verify: Order state = `Delivered`, delivery timestamp recorded
- Evidence: Customer receives delivery notification email

#### TC-006: Visit "Cancelled"
- Setup: Order in `New` state
- Action: Customer requests cancellation
- Verify: Order state = `Cancelled`, inventory released
- Evidence: Cancellation email sent, no refund (not paid yet)

#### TC-007: Visit "Failed"
- Setup: Order in `Processing` state after 3 failed payment retries
- Action: System gives up on retry
- Verify: Order state = `Failed`, error logged
- Evidence: Error code logged, customer notified, inventory still reserved

### Edge Coverage (Execute Each Transition)

#### TC-008: Happy Path (New → Pending → Processing → Shipped → Delivered)
- Setup: —
- Actions:
  1. Create order with items (New)
  2. Validate (Pending)
  3. Charge card (Processing)
  4. Pack and hand off to carrier (Shipped)
  5. Carrier confirms delivery (Delivered)
- Verify: Order state transitions as above, all side-effects occur
- Evidence: Order timestamps, payment transaction, shipping label, delivery confirmation

#### TC-009: Guard-False: Charge with Insufficient Balance
- Setup: Order in `Pending` state, customer account has insufficient funds
- Action: Attempt to charge card (guard: `payment_method_valid` is false)
- Verify: Transition to `Processing` does NOT occur, order remains in `Pending`
- Expected: Payment error message, retry prompt
- Evidence: Transaction attempt logged but rejected, inventory still reserved

#### TC-010: Retry Payment (Processing → Processing)
- Setup: Order in `Processing` state after failed charge
- Action: Retry charge (same source and target state)
- Verify: State remains `Processing`, payment retried
- Evidence: Previous transaction rejected, new attempt logged, retry counter incremented

#### TC-011: Failed → Cancelled (Cleanup)
- Setup: Order in `Failed` state (after max retries exceeded)
- Action: Abort and cleanup (New → Failed → Cancelled path)
- Verify: Inventory released, refund issued (if partial payment succeeded)
- Evidence: Refund transaction logged, inventory restored, final notification sent

#### TC-012: Early Cancellation (Pending → Cancelled)
- Setup: Order in `Pending` state, inventory reserved
- Action: Customer cancels before payment is charged
- Verify: Transition to `Cancelled`, inventory released
- Evidence: Cancellation timestamp, inventory quantities restored, no refund needed

#### TC-013: Block Transition (Invalid Charge from Pending)
- Setup: Order in `Pending` state, payment method invalid/expired
- Action: Attempt charge with expired payment method (guard: `payment_method_valid` is false)
- Verify: Transition blocked, error message
- Expected: "Update payment method" prompt
- Evidence: Transaction attempt logged, state unchanged

### Coverage Metrics

- **Node Coverage**: 7 states visited / 7 total = **100%**
- **Edge Coverage**: 11 transitions executed / 13 total = **85%**
- **Missing Edges** (acceptable risk-driven exclusions):
  - Pending → Failed (would require system failure during validation)
  - Shipped → Failed (carrier lost package; out of scope, handled via claims system)

### Conclusion

This FSM generates **13 explicit test cases** from a single acceptance criterion, covering:
- All states (node coverage)
- All transitions except 2 (high-risk, edge cases)
- Guard conditions (happy path + blocked paths)
- Side-effects (inventory, payments, notifications)

The model is **auditable, measurable, and traceable** to requirements.

