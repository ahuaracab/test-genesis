---
name: model-based-testing
description: "Skill for designing and executing model-based testing strategies using state machines, finite state automata (FSM), and graph-based coverage models. Covers state-machine modeling, transition coverage (state pairs, path coverage), guard conditions, and actions. Use for testing any stateful system: workflows, multi-step processes, authentication flows, payment state machines, order processing. Generates formal test cases from state models and measures coverage via node/edge/path criteria. Agnóstic to framework. Do NOT use for: stage 4 TMS documentation + ROI (test-documentation), stage 5 automation coding (test-automation), stage 6 regression suite execution (regression-testing), or onboarding a new repo (project-discovery)."
license: MIT
compatibility: [claude-code, copilot, cursor, codex, opencode]
complementary_categories: [testing-strategy, test-design]
compact_rules: |
  - State-machine modeling is a formal test-design technique (Canon: `agentic-qa-core/references/test-design-doctrine.md`), not a post-hoc documentation step. Build the model BEFORE generating test cases.
  - Coverage in model-based testing = node coverage (all states visited) + edge coverage (all transitions executed) + path coverage (selected sequences); path coverage is optional and risk-driven.
  - State explosion: always identify simplifying strategies (aggregate states, eliminate transient states, separate orthogonal dimensions) before finalizing the model.
  - Guard conditions and actions are part of the transition spec; test them as part of transition coverage, never skip.
  - Apply State-Transition technique when: AC involves state changes, workflows, multi-step processes, or state-dependent behavior. One AC = one or more state machines (1:N default).
  - Never collapse a multi-step AC into a single test case. Explode it per transition type: happy path (guard true), blocked path (guard false), action side-effects, error recovery.
  - Derived test case ≠ AC verification; always include coverage beyond the AC (error states, boundary transitions, invalid state combinations).
  - Document the model (state diagram, transition table, guard/action specs) BEFORE and WITH the test cases — models ARE documentation.
---

# Model-Based Testing — State Machines, FSM, Graph Coverage

Test any stateful system using formal state-machine models. Build the model from requirements, derive test cases from the graph structure, and measure coverage via node (states), edge (transitions), and path criteria.

---

## Dependencies

Requires `agentic-qa-core`. Loads on demand:

- `agentic-qa-core/references/test-design-doctrine.md` — **MANDATORY before designing any MBT strategy from acceptance criteria.** Governs the 5 principles, the floor-not-ceiling coverage model, the 1:N explode-default rule, and the formal-technique triggers (State-Transition is the trigger for stateful systems).
- `agentic-qa-core/references/briefing-template.md`, `agentic-qa-core/references/dispatch-patterns.md` — cited inline by the sections that use them.

## Compact Rules

**Model-based testing doctrine (binding — full canon: `model-based-testing/references/model-based-testing-doctrine.md`):**

- State-machine modeling is a formal test-design technique, not a post-hoc documentation step. Build the model BEFORE generating test cases.
- Coverage in model-based testing = node coverage (all states visited) + edge coverage (all transitions executed) + path coverage (selected sequences); path coverage is optional and risk-driven.
- State explosion: always identify simplifying strategies (aggregate states, eliminate transient states, separate orthogonal dimensions) before finalizing the model.
- Guard conditions and actions are part of the transition spec; test them as part of transition coverage, never skip.
- Apply State-Transition technique when: AC involves state changes, workflows, multi-step processes, or state-dependent behavior. One AC = one or more state machines (1:N default).

**Coverage and test generation (binding — full canon: `model-based-testing/references/fsm-modeling-patterns.md`):**

- Never collapse a multi-step AC into a single test case. Explode it per transition type: happy path (guard true), blocked path (guard false), action side-effects, error recovery.
- Derived test case ≠ AC verification; always include coverage beyond the AC (error states, boundary transitions, invalid state combinations).
- Document the model (state diagram, transition table, guard/action specs) BEFORE and WITH the test cases — models ARE documentation.

**Read full SKILL.md when**: designing the model from requirements, planning coverage strategy, or scaling to complex multi-dimensional state spaces.

---

## Workflow: Plan → Design → Execute → Report

### Phase 1: Plan (Model Scope & Strategy)

**Input**: Acceptance criteria or system requirements describing stateful behavior.

**Checklist**:

1. Identify the system boundary — what states are in-scope?
   - Example: Payment system: `New` → `Pending` → `Processing` → `Completed` or `Failed`
   - Example: Auth flow: `LoggedOut` → `LoginStarted` → `OTP Sent` → `Authenticated` | `LoginFailed`

2. Detect state-explosion risk — will the model become unmanageable?
   - Count states: < 10 (simple), 10-50 (moderate), > 50 (complex, requires simplification)
   - If complex, plan dimension reduction (see `references/fsm-modeling-patterns.md`)

3. Choose coverage target: node-only (all states) or edge-only (all transitions)?
   - Default: edge coverage (includes node coverage automatically)
   - Path coverage: only if risk-driven (e.g., specific error sequences, race conditions)

4. Identify guard conditions and actions per transition.
   - Guard = condition that enables/blocks a transition
   - Action = side-effect (log, notify, persist) when transition fires

5. Document the decision: create a simple ASCII state diagram or transition table (see examples).

**Output**: Model scope document + coverage strategy.

---

### Phase 2: Design (Build the Model)

**Input**: Plan from Phase 1.

**Checklist**:

1. **Draw the state diagram** (ASCII or formal UML):
   ```
   ┌─────────┐
   │  State1 │ --[guard1, action]→ State2
   └─────────┘
   ```

2. **Enumerate all states**: list each state name, description, entry/exit behavior.

3. **Define all transitions**: source state → target state, trigger, guard condition, action.

4. **Identify error/exceptional states**: states reachable on error, timeout, or invalid input.

5. **Check for completeness**:
   - Every state has at least one outgoing transition (except terminal states)
   - All trigger events are named consistently
   - All guards are explicit (and their negation too, if possible)

6. **Validate the model**:
   - No unreachable states (dead ends that should not be terminal)?
   - No infinite loops unintentionally?
   - Can every error state recover (or must it terminate)?

**Output**: Formal state diagram + transition table (`.md` with ASCII diagram + guard/action specs).

---

### Phase 3: Execute (Generate & Run Test Cases)

**Input**: Model from Phase 2.

**Checklist**:

1. **Generate node-coverage test cases** (visit every state):
   - For each state, write a test case that reaches it
   - Verify entry condition, state-specific invariants

2. **Generate edge-coverage test cases** (execute every transition):
   - For each transition `S1 --(guard, action)--> S2`:
     - Happy-path case: guard is true, transition fires, verify S2 is entered
     - Blocked-path case (if guard can fail): guard is false, transition does NOT fire, verify S1 is still active
     - Action verification: check that action side-effects occur (logging, notifications, data changes)

3. **Generate path-coverage test cases** (optional, risk-driven):
   - Identify critical paths: happy-path end-to-end, error-recovery sequences
   - Write scenario tests that traverse these sequences

4. **Include boundary cases**:
   - Rapid transitions (are there race conditions?)
   - Invalid input (does the system reject or error-state?)
   - Timeout/expiry (does a timed state transition fire correctly?)

5. **Execute the test suite**:
   - Log which states and transitions were reached
   - Measure coverage: `(Visited states / Total states) × 100`, `(Executed transitions / Total transitions) × 100`

6. **Document evidence**: state-sequence traces, guard evaluations, action side-effects.

**Output**: Test case list + execution traces + coverage metrics.

---

### Phase 4: Report (Coverage Analysis & Sign-Off)

**Input**: Execution traces from Phase 3.

**Checklist**:

1. **Node coverage**: All states visited? ✓ or ✗
   - Unreached states = gap, list them
   - Consider: are they reachable or design-time dead?

2. **Edge coverage**: All transitions executed? ✓ or ✗
   - Untested transitions = gap, list them
   - Separate: never-tried, blocked-by-guard, error-path-only

3. **Path coverage** (if used): all critical paths exercised? ✓ or ✗

4. **Model quality**:
   - Does the model accurately reflect requirements? (re-read ACs)
   - Are there implicit states not captured in the model?
   - Any simplifications that hid important behavior?

5. **Sign-off gates**:
   - Node coverage ≥ 95% ✓
   - Edge coverage ≥ 85% ✓
   - No critical-path gaps ✓
   - Model validated against requirements ✓

6. **Archive**:
   - Store the model diagram (images or ASCII)
   - Store the transition table
   - Store the full test case suite (with @testCase tags)
   - Document coverage metrics in ATP/ATR

**Output**: Coverage report + ATP with @testCase examples + archived model.

---

## Formal Techniques & Triggers

### State-Transition Testing

**When to apply**: Any AC involving multi-step processes, workflow transitions, or state-dependent behavior.

**Approach**:
1. Build a model of all states and transitions
2. Ensure 100% edge coverage (all transitions tested at least once)
3. Include guards and error paths in transition specs

**Example**: Payment workflow
- States: `New`, `Pending`, `Processing`, `Completed`, `Failed`, `Refunding`
- Transition: `Pending --(amount_verified=true, mark_as_confirmed)--> Processing`
- Blocked: `Pending --(amount_verified=false, log_error)--> Failed`

### Coverage Criteria

**Node Coverage** (all states visited):
- Criterion: each state reached by at least one test case
- Minimum: 95% (accept only design-time unreachable states as exceptions)

**Edge Coverage** (all transitions executed):
- Criterion: each transition traversed by at least one test case
- Includes both guard-true and guard-false paths
- Minimum: 85% (missing error paths acceptable only with documented risk)

**Path Coverage** (critical sequences):
- Criterion: all critical user-facing sequences (happy path, error recovery, timeout)
- Optional; use when risk-driven (e.g., distributed systems with timing concerns)

---

## Model Simplification Strategies

See `references/fsm-modeling-patterns.md` for:
- Aggregating similar states
- Eliminating transient states
- Separating orthogonal state dimensions (e.g., payment status ⊥ notification status)
- Using hierarchical state machines for complex domains

---

## Examples & Templates

1. **Order Workflow FSM** (`examples/order-workflow-fsm.md`):
   - States: New → Pending → Processing → Shipped → Delivered
   - ASCII diagram + transition table

2. **Payment State Machine** (`examples/payment-state-machine.ts`):
   - @testCase examples for payment FSM
   - Guard conditions, action verification

3. **Authentication FSM** (`examples/authentication-fsm.ts`):
   - @testCase examples for login/session state machine
   - Error paths, timeout handling

---

## References

- **ISTQB Advanced - Formal Techniques**: State-Transition Testing (glossary: guard condition, action, trigger)
- **ISO 29119-2**: Test Design Techniques (section on State Machines)
- **Harel Statecharts** & **UML State Machines**: graphical notations for complex state models
- **Graph Coverage**: node, edge, path coverage criteria (Ammann & Offutt, *Introduction to Software Testing*)

