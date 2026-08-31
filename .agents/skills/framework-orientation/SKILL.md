---
name: framework-orientation
phase: "meta (no stage — onboards a person to the framework, never a project to be tested)"
description: "The front desk for anyone new to test-genesis — a human or a fresh AI agent session — who needs the whole framework explained in plain language before diving into a specific skill: what the skills do, which one to reach for, what the 6 configured MCPs are for, and how the lifecycle (STLC + Shift-Left/Shift-Right + Risk-Based Testing) fits together. Use for: onboard me, explain this repo, first time using this, walk me through this skill, I'm lost, I don't understand how this works, no entiendo como funciona esto, explicame este repositorio, orientame en el framework, por donde empiezo. Do NOT use for: onboarding a TARGET repository's business/codebase context (that's `project-discovery` — a completely different thing: this skill orients a human to the test-genesis framework itself, not to any project being tested)."
license: MIT
compatibility: [claude-code, copilot, cursor, codex, opencode]
complementary_categories: [meta-skill, onboarding]
---

# Framework Orientation — the front desk

Nobody opens a QA framework with eleven skills, six MCP servers, and a layered automation architecture and immediately knows where to start. This skill is the plain-language answer to "what is all this and which piece do I actually need right now" — for a human new to the repo, and equally for a fresh AI agent session that has never seen this codebase before and needs the map before it starts picking skills on its own.

This is explanation, not execution. It never writes test code, never files a defect, never runs a suite — it points at the skill that does, and says why that one and not a neighbor that sounds similar.

---

## Dependencies

Requires `agentic-qa-core` only to describe it accurately (it hosts the shared references every workflow skill cites — see `references/skill-map.md`). This skill does not load any `agentic-qa-core/references/*.md` doctrine file itself; it describes what exists and where, then hands off.

## Compact Rules

- **Plain language first, jargon second.** Explain what a skill does in a sentence a non-QA engineer would understand before naming the ISTQB/IEEE term for it. The jargon is real and citable (see `references/lifecycle-primer.md`), not invented — but it's the second sentence, not the first.
- **Never explain a skill's internal doctrine in place of that skill.** This skill says "sprint-testing plans/executes/reports manual QA for one ticket" — it does not reproduce sprint-testing's own Planning/Execution/Reporting workflow inline. Point at the skill; let it load its own detail (`AGENTS.md` Rule 9).
- **Answer "which skill do I need" as the primary job.** Most orientation requests are really a routing question in disguise — someone describes a task in plain words and needs to know which of the eleven skills answers it. `references/skill-map.md`'s decision table exists for exactly this.
- **Distinguish itself from `project-discovery` explicitly, every time the two could be confused.** This skill onboards a *person* to the *framework*. `project-discovery` onboards the *framework* to a *target repository's business/codebase context*. Same verb ("onboard"), opposite direction — get this backwards and the user ends up in the wrong skill.
- **The lifecycle explanation matches this repo's own stated methodology, never a different or invented one.** README.md and `agentic-qa-core/SKILL.md` are the source of truth for what STLC / Shift-Left / Shift-Right / Risk-Based Testing mean *in this repo* — `references/lifecycle-primer.md` explains those same real, ISTQB-recognized concepts in plain language, it does not substitute a different framework.

**Read full SKILL.md when**: a new session needs the full map before its first task, or a user explicitly says they're lost mid-workflow and needs to re-orient.

---

## Workflow — Listen → Map → Route → Hand Off

```
Phase 1: Listen              Phase 2: Map                    Phase 3: Route            Phase 4: Hand Off
(what does the person         (place their situation on       (name the one or two      (say "load <skill>"
 actually need — a task,      the skill map / lifecycle        skills that answer it,    and stop — let that
 a concept, or just "explain  stage)                           and why not a neighbor)   skill take over)
 everything")
```

### Phase 1 — Listen

Figure out which of three shapes the request actually is:

1. **"Explain the whole thing"** — a genuine cold-open ("onboard me", "explain this repo"). Give the full tour: `references/skill-map.md` (what exists), `references/mcp-roster.md` (what's wired up), `references/lifecycle-primer.md` (how the process hangs together) — in that order, but keep each section short; this is an orientation, not a lecture.
2. **"I have a task, which skill handles it"** — a routing question in plain words ("I need to test a story that just got picked up this sprint", "we need to run the suite before we ship"). Skip straight to Phase 2's mapping and answer with the skill, not a repeat of the full tour.
3. **"I'm lost mid-workflow"** — someone already inside a skill who's confused about what it's asking for. Reorient them to where they are on the lifecycle (`references/lifecycle-primer.md`) and what that skill needs next, without re-explaining the whole framework from zero.

### Phase 2 — Map

Place the request against `references/skill-map.md`'s table: the eleven skills (the 8 that ship in this repo today — `agentic-qa-core`, `test-automation`, `shift-left-testing`, `sprint-testing`, `test-documentation`, `regression-testing`, `project-discovery`, `judgment-day` — plus `git-flow-master`, `pr-review-lead`, and `bug-screenshot-annotation`), each with a one-line "what it does" and the trigger phrases that summon it. For a "which skill" question, this phase and Phase 3 are effectively the same step.

### Phase 3 — Route

Name the skill (or, rarely, two skills in sequence — e.g. `shift-left-testing` before a sprint even starts, then `sprint-testing` once it does) that answers the request, and one sentence on why it's that skill and not a plausible-sounding neighbor (sprint-testing vs. test-documentation vs. test-automation genuinely do overlap in a new user's mental model until someone draws the line once).

### Phase 4 — Hand Off

Tell the person (or, for an AI session, state directly) to load the routed skill, and stop. This skill's job ends at the handoff — it does not shadow the routed skill's own workflow or pre-empt questions that skill will ask on its own.

---

## Do NOT use for

- **Onboarding a target repository into the QA framework.** That's `project-discovery` — it reads a *project's* source code and produces the PRD/SRS/glossary/feature-catalog every other workflow skill depends on. This skill never reads a target project's code; it only explains test-genesis's own skills, MCPs, and lifecycle. The two are easy to confuse because both use the word "onboard" — this skill onboards a *person* to the *framework*; `project-discovery` onboards the *framework* to a *project*.
- **Answering a deep doctrine question a specific skill already owns** (e.g. "how exactly does Equivalence Partitioning merge work" — that's `agentic-qa-core/references/test-design-doctrine.md`, loaded via whichever workflow skill cites it). This skill routes to the doctrine; it doesn't restate it.
- **Making the actual QA decision** (which strictness to review at, which verdict a regression run gets, which Test Cases a story needs). Those all belong to the routed skill once handoff happens.

---

## Which reference to read

- **All eleven skills, one line each, with the decision table for "which skill do I need"** → `references/skill-map.md`
- **The 6 MCPs configured in `.mcp.json` (context7, tavily, playwright, dbhub, openapi, postman) and what each is for** → `references/mcp-roster.md`
- **STLC, Shift-Left/Shift-Right, and Risk-Based Testing explained in plain language, matching this repo's own stated methodology** → `references/lifecycle-primer.md`
