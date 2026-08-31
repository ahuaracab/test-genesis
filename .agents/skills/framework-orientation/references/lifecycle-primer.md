# Lifecycle Primer — STLC, Shift-Left/Shift-Right, Risk-Based Testing, in plain language

Cited by: `SKILL.md` Phase 1 and Phase 3.

This is the same methodology README.md and `agentic-qa-core/SKILL.md` already point to — nothing here is a different or competing framework. The point of this reference is to say the same real, ISTQB-recognized ideas in plainer words than a standards document uses, so someone new to QA vocabulary (or a fresh AI session that needs the concepts, not just the acronyms) gets the shape of it in one read.

---

## STLC — Software Testing Life Cycle (ISTQB)

The plain version: testing isn't one step at the end, it's a sequence of stages that mirrors development itself — requirements get analyzed for testability, a test strategy gets planned, test cases get designed, an environment gets set up, tests get executed, and the cycle closes with reporting. test-genesis's skills map onto these stages directly rather than inventing a parallel process:

- **Test analysis & planning** → `shift-left-testing` (checking requirements are testable before work starts) and the Plan phase inside `test-automation` / `sprint-testing`.
- **Test design** → the Test Case derivation doctrine in `agentic-qa-core/references/test-design-doctrine.md`, applied by `sprint-testing`, `test-automation`, and `test-documentation`.
- **Test execution** → `sprint-testing`'s Execution stage (manual) and `regression-testing`'s Execute phase (automated, via CI).
- **Test closure / reporting** → `sprint-testing`'s Reporting stage and `regression-testing`'s Test Summary Report.

## Shift-Left Testing

The plain version: find problems as early as possible, ideally while a requirement is still a sentence on a backlog board, because a vague acceptance criterion caught before a single line of code is written is orders of magnitude cheaper to fix than the same ambiguity discovered as a bug after release. `shift-left-testing` is this idea made concrete — it reviews stories for clarity, testability, and completeness before development starts, and `AGENTS.md` Rule 4 makes it a standing governance rule, not just an optional skill: "evaluate acceptance criteria for clarity, testability, completeness BEFORE building on top of them."

## Shift-Right Testing

The plain version: some things can only really be verified once real users and real production traffic exist — performance under real load, behavior across real device/network diversity, edge cases nobody thought to write a test for. Shift-Right complements Shift-Left rather than replacing it: catch what you can before release (Shift-Left), and deliberately keep verifying after release too (Shift-Right) instead of treating "shipped" as "done testing". `regression-testing`'s scheduled/merge-triggered full regression runs and its optional performance-smoke tier are where this shows up operationally — verification doesn't stop at the PR gate.

## Risk-Based Testing

The plain version: you can't test everything with equal depth, so spend the deepest testing effort where the cost of being wrong is highest — a payment flow gets more scrutiny than a cosmetic tooltip, not because the tooltip doesn't matter but because a payment bug costs more when it ships. This shows up in `regression-testing`'s verdict logic directly: a single critical or security-classified failure forces a RED verdict regardless of how high the overall pass rate is — one high-risk failure is never averaged away by a large number of low-risk passes.

---

## How the four ideas fit together across one ticket's life

```
Backlog                Sprint                          Release                    Post-release
  |                       |                                |                           |
shift-left-testing --> sprint-testing --> test-automation/test-documentation --> regression-testing --> (Shift-Right: scheduled full
(AC testable before      (plan/execute/     (write it up, decide what to           (run existing suite,   regression + perf runs,
 building)                report manual QA   automate, write the automated          classify failures,     ongoing production
                          for this ticket)   test code)                             GREEN/AMBER/RED)        verification)
```

Risk-Based Testing isn't a separate stage in that timeline — it's the lens applied *within* each stage: which stories get the deepest AC scrutiny in shift-left-testing, which Test Cases get written first in test-automation, which failures force a RED verdict in regression-testing. It's a prioritization principle running underneath the whole lifecycle, not one more box in the chain.

## Where the exact citations live

This primer is deliberately light on citation mechanics — it's meant to be read once for orientation, not treated as the doctrine itself. For the actual binding rules (formal test-design techniques and their triggers, the RAG verdict thresholds, the defect classification rules), go to the workflow skill that owns them: `agentic-qa-core/references/test-design-doctrine.md`, `agentic-qa-core/references/test-design-doctrine.md` (verdict criteria), and `agentic-qa-core/references/defect-management-doctrine.md`, respectively.
