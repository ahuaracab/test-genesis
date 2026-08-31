# Skill Map — all eleven, one line each

Cited by: `SKILL.md` Phase 1 and Phase 2.

test-genesis ships eight skills in this repo today, plus three more that complete the same tier: `git-flow-master`, `pr-review-lead`, and `bug-screenshot-annotation`. Eleven total. None of them run tests, review code, or touch a tracker on their own initiative — each is loaded when the task at hand matches its trigger, per `AGENTS.md` Rule 9 ("all workflow logic lives in `.claude/skills/`").

---

## The lifecycle skills (in roughly the order a ticket moves through them)

| Skill | What it does, in one sentence | Reach for it when |
|---|---|---|
| `shift-left-testing` | Reviews backlog stories for testable, unambiguous acceptance criteria *before* anyone starts building. | Grooming the backlog, pre-sprint refinement. |
| `sprint-testing` | Plans, executes, and reports manual QA for one in-sprint ticket, start to finish. | "Test this story", "QA this ticket", "verify this bug fix". |
| `test-documentation` | Writes up manually-executed Test Cases in the tracker and scores existing code for automation priority with a reproducible formula. | "Document these tests", "which of our manual tests should we automate". |
| `test-automation` | Plans, writes, and reviews automated test code against this repo's own architecture (`TestContext`/`UiBase`/`ApiBase`/Business Components/Fixtures). | Writing E2E or API tests, building a Business Component, reviewing test code for architecture compliance. |
| `regression-testing` | Runs an *existing* suite through CI/CD, classifies every failure, and computes a GREEN/AMBER/RED release verdict. | "Run the suite", "is it safe to ship", "why did the PR fail". |
| `project-discovery` | Reads a *target* repository's source code and produces the PRD/SRS/glossary/feature-catalog every other skill needs to reason about that project. | Onboarding a brownfield project into the framework for the first time. |

## The foundation and meta skills

| Skill | What it does, in one sentence | Reach for it when |
|---|---|---|
| `agentic-qa-core` | The shared reference library every workflow skill above cites — test-design doctrine, defect-management doctrine, ADR doctrine, dispatch patterns, briefing template. | Never invoked directly for a task; loaded automatically by the skill that needs one of its references. |
| `judgment-day` | A blind, adversarial dual-review pass — two independent judges, synthesis, re-judge after fixes. | Someone explicitly asks for "judgment day", a dual/adversarial review, or `juzgar`. |
| `framework-orientation` | This skill — explains the framework itself to a new human or a fresh AI session. | "Onboard me", "explain this repo", "I'm lost". |

## The three newer skills (git, review, evidence)

| Skill | What it does, in one sentence | Reach for it when |
|---|---|---|
| `git-flow-master` | The tool-agnostic Git/PR operator — branch naming, commit grouping, push/conflict diagnosis, opening PRs, stacking. | Starting work on a ticket, committing, pushing, opening a PR, resolving a conflict. |
| `pr-review-lead` | A QA-Lead-style PR review, every finding cited to a concrete doctrine section or code location, with a strictness preflight before it starts. | "Review this PR", reviewing an external repo's PR against its own conventions. |
| `bug-screenshot-annotation` | Turns a raw bug screenshot (web or mobile) into an annotated evidence image — circles, arrows, callouts, a BUG badge, axis tick-marks for date bugs. | A visual/positional bug that a screenshot alone can't explain without a paragraph of prose. |

---

## Decision table — "I need to..."

| The task, in plain words | Skill |
|---|---|
| Check if a backlog story's acceptance criteria are actually testable | `shift-left-testing` |
| Manually test a story or bug that's in this sprint | `sprint-testing` |
| Write up test cases in the tracker / decide what's worth automating | `test-documentation` |
| Write or review automated test code | `test-automation` |
| Run the existing suite and get a ship/no-ship call | `regression-testing` |
| Bring a brand-new project's context into the framework | `project-discovery` |
| Get a second, adversarial opinion on a risky change | `judgment-day` |
| Understand the framework itself, or find which skill fits | `framework-orientation` (this one) |
| Branch, commit, push, open a PR, resolve a conflict | `git-flow-master` |
| Get a doctrine-grounded lead review on an open PR | `pr-review-lead` |
| Turn a bug screenshot into evidence a ticket reader can understand at a glance | `bug-screenshot-annotation` |

## Skills that sound alike but aren't

- `sprint-testing` vs. `test-documentation` — sprint-testing *derives and runs* Test Cases during a sprint; test-documentation *writes them up in the tracker afterward* and decides which existing ones deserve automation. Sequential, not interchangeable.
- `test-automation` vs. `regression-testing` — test-automation *writes* the test code; regression-testing *runs* a suite that already exists. Neither writes new Test Cases the other's job covers.
- `pr-review-lead` vs. `judgment-day` — pr-review-lead is one doctrine-grounded lead reviewer; judgment-day is two blind judges plus a synthesis/re-judge loop. `judgment-day` can be an optional second pass pr-review-lead cites, never the reverse.
- `framework-orientation` vs. `project-discovery` — see this skill's own "Do NOT use for" section; the short version is "onboard a person to the framework" vs. "onboard the framework to a project", opposite directions of the same verb.
