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

## Preflight Checklist (Before Starting Phase 1)

Before diving into modeling, confirm:

- [ ] **System is stateful**: Does behavior depend on prior events or system state?
  - YES → MBT is applicable
  - NO → Use EP, BVA, or Decision Table instead
  
- [ ] **Requirements are clear**: Do acceptance criteria describe state transitions or workflows?
  - YES → Proceed with Phase 1
  - NO → Escalate to product owner for clarification (incomplete AC)

- [ ] **Stakeholders are aligned**: Are all parties (dev, QA, product) in agreement on the workflow?
  - YES → Proceed
  - NO → Schedule alignment meeting before modeling

- [ ] **Tool/framework decision**: Will you model in ASCII (lightweight) or UML (if using tooling)?
  - ASCII: Good for simple models (< 20 states), easy to version-control
  - UML: Good for complex models, hierarchical, but requires tool access

- [ ] **Coverage expectations**: Are node/edge/path coverage targets set?
  - Set them now (usually: node 95%, edge 85%, path optional)

---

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

## Integration with Other Workflow Skills

### Upstream: Shift-Left Testing & Sprint Testing

`model-based-testing` is invoked by `shift-left-testing` or `sprint-testing` when:
- An acceptance criterion describes multi-step workflows or state-dependent behavior
- Stateful systems (orders, payments, authentication, workflows) are being tested
- Coverage beyond happy-path is required

These skills read `test-design-doctrine.md` and detect the State-Transition trigger; they dispatch to `model-based-testing` with the AC and context.

### Downstream: Test Automation & Test Documentation

`model-based-testing` outputs:
- **Model artifacts** (state diagrams, transition tables): stored in ATP/ATR
- **Test cases** (@testCase comments): imported into `test-automation` for coding
- **Coverage metrics** (node/edge/path %): rolled up into `test-documentation` coverage reports

`test-automation` consumes the derived test cases and implements them in the target framework (Playwright, REST API, etc.). `test-documentation` archives the models and metrics for regression and ROI.

### Parallel: Test Design Doctrine

Always load `agentic-qa-core/references/test-design-doctrine.md` before applying MBT. The doctrine governs:
- When to apply State-Transition (the trigger)
- The floor-not-ceiling coverage model (ACs are floor, not ceiling)
- 1:N explosion rule (one AC → multiple test cases)
- Interaction with other techniques (EP, BVA, Decision Table, Pairwise)

---

## Scaling to Complex Systems

### Hierarchical Models

For large systems, use hierarchical state machines:

1. **Top-level FSM**: super-states only (e.g., `Setup`, `Running`, `Cleanup`)
2. **Sub-FSMs**: nested transitions within each super-state
3. **Test strategy**: top-level edge coverage + sub-level edge coverage (not Cartesian product)

Example:
```
FSM-1: Order Processing
  ├─ New → Pending → [SubFSM: Payment] → Shipped → Delivered
  └─ [SubFSM: Payment]: Unpaid → Authorized → Captured → Completed

Coverage: FSM-1 edges + Payment sub-FSM edges = 8 transitions, not 3×3 = 9 combinations
```

### Orthogonal Dimensions

When multiple independent state dimensions exist, test them separately, not as Cartesian product:

1. **Identify orthogonal FSMs**: List independent state dimensions
2. **Test each FSM** for 100% edge coverage independently
3. **Test critical interactions** (e.g., Order=Shipped AND Payment=Pending is impossible)

Example: E-commerce Order
```
FSM-1: OrderStatus (New, Pending, Shipped, Delivered)
FSM-2: PaymentStatus (Unpaid, Authorized, Captured, Refunded)
FSM-3: NotificationStatus (Unsent, Sent, Acknowledged)

Coverage approach:
  - OrderStatus: 100% edge coverage (3 transitions)
  - PaymentStatus: 100% edge coverage (3 transitions)
  - NotificationStatus: 100% edge coverage (2 transitions)
  - Interactions: test critical pairs (Order=Shipped + Payment=Captured, Order=Delivered + Notification=Acknowledged, etc.)
  - Avoid: all 4×4×3 = 48 combinations
```

---

## Subagent Dispatch Strategy

**When to dispatch**: Only when the model is complex (> 20 states or > 30 transitions) or when coordinating across multiple teams.

**When to keep inline**: Most cases. MBT is lightweight design work, not expensive computation. Keep it in the conversation loop.

**Dispatch pattern** (if needed):
- Skill: `model-based-testing`
- Goal: "Design state machine model for [system], measure coverage, derive test cases"
- Input: Acceptance criteria, system requirements
- Output: State diagram, transition table, @testCase list, coverage metrics

---

## Anti-Patterns to Avoid

1. **State diagram after tests**: Build the model upfront, not after coding. Models are design tools.
2. **Ignoring guards**: Every transition has a guard (even if guard = "always true"). Test both guard-true and guard-false paths.
3. **Skipping error paths**: Error states are high-risk. Always test recovery transitions.
4. **Cartesian explosion**: Don't test all state combinations; use orthogonal dimensions and critical-pair selection.
5. **Model without actions**: Guards and states are not enough; verify that actions (side-effects) occur.

---

## References

- **ISTQB Advanced - Formal Techniques**: State-Transition Testing (glossary: guard condition, action, trigger)
- **ISO 29119-2**: Test Design Techniques (section on State Machines)
- **Harel Statecharts** & **UML State Machines**: graphical notations for complex state models
- **Graph Coverage**: node, edge, path coverage criteria (Ammann & Offutt, *Introduction to Software Testing*)
- **Mealy vs. Moore Machines**: output/action on transitions (Mealy) vs. on states (Moore)

---

## Quick Checklist: Before Finalizing the Model

- [ ] All states identified and described
- [ ] All transitions defined with source, target, trigger, guard, action
- [ ] Guards are explicit (can a guard fail? Always document negation)
- [ ] Actions are observable and testable
- [ ] No implicit states hiding in edge cases
- [ ] State explosion risk assessed (< 50 states is manageable)
- [ ] Simplification strategies applied (aggregation, separation, hierarchy)
- [ ] Model fits on one page (or hierarchically decomposed)
- [ ] Model validated against requirements
- [ ] Coverage target set (node/edge/path percentages)

---

---

## Session Management & Hand-Off Protocol

### Output Artifacts (Phase 4)

After `model-based-testing` completes, archive:

1. **State Diagram** (ASCII or image)
   - Location: `.context/pbi/{PBI_ID}/state-model.md` or `.context/pbi/{PBI_ID}/state-model.png`
   - Format: ASCII (preferred, version-controllable) or PNG/SVG

2. **Transition Table** (markdown table)
   - Columns: Source, Event, Guard, Action, Target
   - Location: included in model diagram file

3. **Test Case List** (@testCase comments)
   - Format: TypeScript/TSX file with @testCase JSDoc
   - Location: `.context/pbi/{PBI_ID}/model-based-test-cases.ts`
   - Can be imported directly into `test-automation` skill

4. **Coverage Metrics** (summary)
   ```
   Node Coverage: 95% (19/20 states)
   Edge Coverage: 88% (22/25 transitions)
   Path Coverage: 100% (all critical paths)
   ```
   - Location: `.context/pbi/{PBI_ID}/ATP.md` or ATR (per TMS integration)

### Hand-Off to Test Automation

When handing off to `test-automation`:

1. Include the @testCase-annotated file
2. Attach the state diagram image (for reference)
3. Note any assumptions or simplifications made (e.g., "orthogonal Payment FSM tested separately")
4. Flag high-risk transitions for priority automation

### Integration with TMS (Jira Xray)

If using Jira Xray:

1. Create **ATS (Acceptance Test Set)** with name pattern: `ATS: {US_ID}: {Model Name}`
   - Example: `ATS: CART-123: Order Workflow FSM`
   - Parent: QA Test Artifacts epic
   - Link: Story `is tested by` ATS

2. For each derived test case, create a **Test** issue
   - Summary: `TC-{N}: {Transition}` or `TC-{N}: {State Coverage}`
   - Description: Include model diagram snippet, guard conditions, expected state
   - Folder: Put all TCs in the ATS

3. Create or link **ATP (Acceptance Test Plan)**
   - Summarize model scope and coverage targets
   - Reference the ATS

4. Create **ATR (Acceptance Test Result)** Execution with environment
   - Derive TC list from ATS (never manually maintained)

---

## When to Escalate

Contact the framework maintainer if:
- The system has > 100 states (consider breaking into orthogonal FSMs)
- Guard conditions are not boolean-testable (e.g., probabilistic or time-dependent)
- Transitions are triggered by external events (non-deterministic ordering)
- History-dependent behavior is required (previous sequence affects future transitions)
- Timing is critical (race conditions, concurrency); MBT may not be sufficient on its own

---

## References & Further Reading

### ISTQB & ISO Standards

- **ISTQB Advanced - Formal Techniques**: State-Transition Testing chapter, 20 pages of detailed procedures
- **ISO 29119-2**: Test Design Techniques, section 5 (state machines, coverage)
- **EN 61508-3**: Functional Safety, requires formal methods including state machine verification

### Textbooks

- **Ammann & Offutt** (2008), *Introduction to Software Testing*, Chapter 2 (coverage criteria), Chapter 7 (state machines)
- **Beizer** (1990), *Software Testing Techniques*, Chapter 4 (state machine testing, dead states)
- **Craig & Jaskiel** (2002), *Systematic Software Testing*, FSM chapters

### Tools

- **PlantUML**: Free, open-source state diagram generation (ASCII → SVG)
- **Lucidchart**: Online diagramming with FSM templates (paid)
- **UML editors**: ArgoUML, Astah, Enterprise Architect (vary by license)
- **Test generators**: Model-based test generation tools (e.g., GraphWalker, Uppaal, TorX) — not required for manual MBT

