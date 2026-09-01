# Skill Registry (auto-generated)

> Generated: `2026-09-01T03:32:43.348Z`
> Generator: `bun scripts/build-skill-registry.ts`
> Protocol: `.agents/skills/agentic-qa-core/references/skill-resolver.md`

This file is the per-session compact-rules cache for the Skill Resolver protocol.
The orchestrator copies one or more `## Skill: <slug>` blocks below into every subagent briefing under `## Project Standards (auto-resolved)`.
Subagents trust those compact rules and only read the full SKILL.md when explicitly instructed.

Skills indexed: 31

---
## Skill: acli

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: acli
- description: "Atlassian CLI (official `acli` binary, v1.3+ as of 2026) for Jira Cloud, Confluence Cloud, and org admin tasks from the terminal. Use whenever the user wants to create, view, edit, transition, assign, clone, archive, comment on, link, or bulk-operate on Jira work items; list or manage projects, boards, sprints, filters, dashboards, or custom-field definitions; create or update Confluence spaces, pages, or blog posts; activate/deactivate users at the org level; or authenticate to Atlassian from a shell or CI pipeline. Triggers on: `acli`, Atlassian CLI, Jira from the terminal, Confluence from the terminal, bulk Jira operations, scripting Jira, automate Jira tickets, transition a bunch of issues, create issues from a JSON/CSV file, CI pipeline that touches Jira, log in to Jira CLI, switch Atlassian sites, API-token auth for Jira. Use this skill even when the user does not say the word `acli` — if the task is CLI-driven Jira or Confluence work, this is the right tool. Do NOT use for: Atlassian MCP server work (that is a different integration), REST-API-only workflows where no CLI is involved, Bitbucket command-line needs (acli does not cover Bitbucket yet), or the legacy Appfire/Bob Swift `acli` tool (a different product that happens to share the binary name). The Atlassian MCP server is OPT-IN, documented in docs/mcp/."
- license: MIT
- compatibility: [claude-code, cursor, codex, opencode]
- allowed-tools: Bash(acli:*)
- complementary_categories: [issue-tracker]
- ---
- `acli` is Atlassian's official command-line tool for Jira Cloud, Confluence Cloud, and org admin operations. It replaces terminal-based Jira automation that previously required raw REST calls, and unifies Jira + Confluence + admin actions behind one binary with one credential store per product.
- This skill teaches how to drive `acli` for any intent: one-off commands, batch mutations, scripted pipelines, and CI jobs. **Repo-specific integration** (how this skill plugs into the host repo's workflow, TMS modality, project conventions, anti-patterns) lives in the companion file `<repo-core>/references/acli-integration.md` — load it on demand. See "Navigation" below.
- `acli` has several traits that make it easy to misuse:
- 1. **Silent pagination truncation.** `workitem search` without `--paginate` returns the first page only — no warning. Scripts that count or iterate keys read the wrong number of items.
- 2. **Auth is per-product.** `acli jira auth login` does not authenticate `acli admin`, `acli confluence`, or `acli rovodev`. There is also a top-level `acli auth` for global OAuth (newer surface). Each scope has its own session.
- 3. **The "work item" vs "issue" split.** The CLI renamed commands (`jira issue` → `jira workitem`) but the JSON response still has a top-level `issues[]` array and CSV inputs still use `issueType`/`parentIssueId` spellings. Mixing old and new terminology in the same script works, but confuses readers.
- 4. **Unknown subcommands fail silently.** Typing `acli jira workflow --help` does NOT error — it falls back to `acli jira --help` with exit 0. So "no error" ≠ "command exists". Always verify by checking the help body actually changed.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\acli\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: adapt-framework

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: adapt-framework
- description: "Adapt this boilerplate's KATA test architecture, auth, schemas, variables, fixtures, CI, MCPs, and reporting to a project already reverse-engineered by project-discovery. Use for Adapt framework, wire fixtures, connect boilerplate to target stack, or wire auth. Strict gate: analysis and plan first, explicit approval, then writes."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [testing-e2e, testing-api, ci-cd, meta-skill]
- ---
- This skill has one mode, `Adapt`. Forward `$ARGUMENTS` unchanged and load `references/Adaptation-workflow.md`.
- The reference owns the complete idempotent Phase 0-9 workflow. Its boundary is mandatory: Phases 0-2 are analysis and planning only; Phase 3 begins only after explicit approval of `.context/reports/Adapt-framework-plan.md`. Never bypass its genericness scan, credential stops, or ordered verification gate.

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\adapt-framework\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: agentic-qa-core

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: agentic-qa-core
- description: "Foundation skill that hosts shared references cited by other workflow skills (briefing template, dispatch patterns, orchestration doctrine, skill composition strategy). Loaded on demand by `shift-left-testing`, `sprint-testing`, `test-documentation`, `test-automation`, `regression-testing`, `project-discovery`, `Adapt-framework`, `framework-development`. Do NOT use for: syncing AI-critical docs (use `/sync-ai-memory`), Adapting KATA tests (use `/Adapt-framework`), or onboarding the target project (use `/project-discovery`)."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [meta-skill]
- ---
- `agentic-qa-core` is the shared reference library that every workflow skill in this repo cites. It exists so doctrine (briefing template, dispatch patterns, orchestration rules, skill composition tiers) lives in one place instead of being duplicated across every `SKILL.md`.
- Loading a workflow skill (e.g. `shift-left-testing`, `sprint-testing`, `test-automation`) implies loading the relevant `agentic-qa-core/references/*.md` on demand — workflow skills declare a `## Dependencies` block at the top so the AI knows what to pull in.
- This skill does NOT orchestrate workflows, does NOT generate files, and does NOT bootstrap a target repo. The entire framework (skills, foundation files, scripts) ships together as one repo; à la carte adoption is not supported — see "Install model" below.
- <!--
- This section is Strategy A for scripts/build-skill-registry.ts, and it is
- load-bearing for CORRECTNESS, not just for quality. Without it the builder
- fell through to Strategy B, which scrapes bare bullets and cannot see the
- `agentic-qa-core does not:` sentence that governs the "Out of scope" list —
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: you need the full table of hosted references and who cites each one, the deck-hosting details, or the exact `## Dependencies` block shape to add to a skill.

> Source: `.agents\skills\agentic-qa-core\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: agentic-qa-onboard

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: agentic-qa-onboard
- description: "Walks new users through this repo's QA flow — Playwright + KATA + Allure + Xray stack, Jira QA workflow (Backlog → Shift-Left QA → Estimation → Ready For Dev → Ready For QA → In Test → QA Approved → Ready For Release → Deployed to Production), /shift-left-testing for pre-sprint AC refinement on backlog Stories, /sprint-testing for in-sprint manual QA, /test-documentation for TMS test cases, /test-automation for KATA-compliant E2E/API tests, /regression-testing for CI suite execution, /framework-development for boilerplate evolution, MCPs available (six canonical: Context7, Tavily, Playwright, DBHub, OpenAPI, Postman — Atlassian is opt-in via docs/mcp/), critical env vars, and the ordered 4-phase NEW-PROJECT setup path (foundation → Jira catalogs → /project-discovery + /Adapt-framework → git Strategy Setup). ALSO the front desk for anyone who is lost or wants to understand how the repo or any workflow skill works — conceptually AND visually: it explains in plain human language (suspending caveman/compressed register) and can open per-skill how-it-works presentations (Spanish, technical terms in English) in the user's default browser after asking. Triggers on: `onboard me to QA`, `explain this QA repo`, `first time using this`, `primer vez en QA`, `/agentic-qa-onboard`, `I don't know how to use this`, `how does sprint-testing / test-automation work`, `how does this skill work`, `show me how it works`, `teach me how QA works here`, `walk me through this skill`, `no sé cómo usar esto`, `no entiendo cómo funciona el repo`, `cómo funciona este skill`, `explícame cómo funciona`, `enséñame cómo se hace`, `how do I set this repo up for my app`, `full setup for a new project`, `cómo configuro el repo para mi proyecto`, `setup completo del repo`. Do NOT use for: pre-sprint refinement (use /shift-left-testing), feature QA on a ticket (use /sprint-testing), authoring test cases in TMS (use /test-documentation), writing automated tests (use /test-automation), running regression suites (use /regression-testing)."
- license: MIT
- compatibility: [claude-code, opencode]
- phase: bootstrap
- complementary_categories: [meta-skill]
- ---
- <!-- Model preferences (advisory; dispatchers may use to route) -->
- <!--
- model_preferences:
- foundation: opus       # high-leverage architectural work
- planning: sonnet       # structured writing
- implementation: sonnet # default for code work
- review: opus           # critical analysis
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\agentic-qa-onboard\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: bug-screenshot-annotation

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: bug-screenshot-annotation
- description: "Turns a raw bug screenshot into a QA-style annotated evidence image — circles/ovals around the broken region, arrows, callout text boxes, a 'BUG — <KEY>' corner badge, and axis tick-marks for date/offset bugs. Use whenever a bug is visual or positional (overlapping elements, misalignment, wrong date/offset on a chart axis, a UI element in the wrong place) and a plain screenshot would need a paragraph to explain what's wrong — the annotated image should make the defect obvious at a glance, the way a QA engineer would mark it up with Snagit or Markup. Triggers on: annotate bug screenshot, mark up evidence, add circles/arrows to screenshot, clarify this bug visually, anota este bug, marca la captura, resalta el bug en la imagen. Runs 100% locally (HTML+CSS overlays rendered via a loopback-only HTTP server and captured with playwright-cli) — do NOT use for photos of physical objects or documents where the fix is inherent to an external image-editing/generative service; this skill only knows how to overlay shapes on a screenshot you already have on disk. Do NOT use for filing the bug itself (that's sprint-testing Stage 2/3) or for routine before/after screenshots that already read clearly without markup — this skill is for the specific case where a raw screenshot alone doesn't communicate the defect."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- ---
- Reference/utility skill (same tier as `/playwright-cli`): loaded INSIDE the subagent that is already executing a testing stage — it does not spawn agents of its own and has no dispatch strategy. Typical caller: `/sprint-testing` Stage 2, when a bug found during exploration is visual/positional (see `../sprint-testing/references/exploration-patterns.md` §"Bugs found during exploration").
- An earlier design routed screenshots through external generative image-editing services. Both attempts failed, one dangerously:
- - A quota-walled image MCP was simply unavailable (429 across every tier). Not a design problem — just dead.
- - A second generative service got hard-blocked by the agent runtime's own data-exfiltration classifier, because QA screenshots carry real product/customer/competitor data and the destination was not a trusted host. Critically, **explicit user authorization in chat did not lift the block** — and one screenshot had already leaked to the service's public S3/CloudFront bucket before the second attempt was caught.
- The standing lesson: **QA evidence containing real product or customer data never routes through an external image service, generative or otherwise.** This skill sidesteps the risk entirely — everything happens with HTML+CSS rendered by an HTTP server bound to `127.0.0.1`, captured by a local browser-automation CLI; nothing leaves the machine. If a genuinely unhandleable case appears (e.g. annotating a photo of physical signage), go back to the user and talk through anonymization first — NEVER quietly pipe a real screenshot to an external service.
- - **Input**: a raw screenshot that already exists on disk (typically in the ticket's PBI `evidence/` folder). This skill overlays shapes; it does not generate or edit images from a text description.
- - **Output**: exactly ONE file that counts as evidence — the final rendered annotated PNG, in the ticket's `evidence/` folder. The crop and the annotation HTML are Bucket C working files (see `../agentic-qa-core/references/evidence-conventions.md` §1): session scratchpad only, never referenced from Jira/ATR/bug tickets.
- - **Not for**: filing the bug (reporting-templates owns that), plain before/after shots that read clearly raw, photos of physical objects/documents.
- 1. **Identify the region.** From the raw screenshot (or its accessibility snapshot), work out the pixel crop box and roughly where each annotation shape lands relative to it.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\bug-screenshot-annotation\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: framework-development

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: framework-development
- description: "Framework evolution mode — evolves the QA boilerplate itself (KATA, fixtures, cli/, scripts/, api/schemas/ pipeline, package.json deps). Self-contained Plan → Code → Verify → Archive pipeline; runs under the `gentle-ai install --preset minimal` install (no SDD-* skills required). Use when adding new fixture APIs, refactoring KATA base classes, evolving the installer, modifying the OpenAPI sync pipeline, or any change to the framework infrastructure that is NOT per-ticket test writing or manual QA. Triggers on: /framework-development, \"evolve framework\", \"framework refactor\", \"new fixture API\", \"modify KATA base\", \"refactor cli\", \"boilerplate evolution\". Do NOT use for: writing tests for a ticket (use /test-automation), manual QA per ticket (use /sprint-testing), documenting test cases (use /test-documentation), running regression suites (use /regression-testing)."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [framework-evolution, meta-skill]
- ---
- Gateway skill for changes to the framework itself: KATA layers, fixtures, installer, OpenAPI pipeline, scripts, doctrine docs. Per-ticket QA work, test specs, and TMS documentation are owned by other workflow skills (`/sprint-testing`, `/test-documentation`, `/test-automation`, `/regression-testing`) and MUST NOT trigger this skill.
- The skill exists because framework-surface changes — new fixture, new layer helper, installer rewrite, manifest extractor — deserve a planning gate before code. Per-ticket test writing already has its own gate in `/test-automation` Plan → Code → Review; this skill is its architectural-surface counterpart.
- ---
- Canonical reading order for any AI starting cold on a framework-development workflow. Read in order; stop earlier when the change is small enough that later inputs add no signal.
- 1. `kata-manifest.json` — Component + ATC registry (source of truth per Critical Rule #12). Establishes what already exists before any new fixture API, Page, Api, Steps module, or ATC ID is proposed.
- 2. `.agents/skills/test-automation/references/kata-architecture.md` + `.agents/skills/test-automation/references/typescript-patterns.md` — KATA layer flow (TestContext → ApiBase / UiBase → YourApi / YourPage → TestFixture), ATC identity rules, fixture-selection contract, import-alias conventions.
- 3. `tests/components/` — current Api / Page / Steps shape; required reading when touching any L2 / L3 surface or adding a fixture consumed by these components.
- 4. `cli/install.ts` — installer flow; required reading when evolving the installer, adding install steps, or modifying boilerplate scaffold behavior.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\framework-development\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: framework-orientation

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: framework-orientation
- phase: "meta (no stage — onboards a person to the framework, never a project to be tested)"
- description: "The front desk for anyone new to test-genesis — a human or a fresh AI agent session — who needs the whole framework explained in plain language before diving into a specific skill: what the skills do, which one to reach for, what the 6 configured MCPs are for, and how the lifecycle (STLC + Shift-Left/Shift-Right + Risk-Based Testing) fits together. Use for: onboard me, explain this repo, first time using this, walk me through this skill, I'm lost, I don't understand how this works, no entiendo como funciona esto, explicame este repositorio, orientame en el framework, por donde empiezo. Do NOT use for: onboarding a TARGET repository's business/codebase context (that's `project-discovery` — a completely different thing: this skill orients a human to the test-genesis framework itself, not to any project being tested)."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [meta-skill, onboarding]
- ---
- Nobody opens a QA framework with eleven skills, six MCP servers, and a layered automation architecture and immediately knows where to start. This skill is the plain-language answer to "what is all this and which piece do I actually need right now" — for a human new to the repo, and equally for a fresh AI agent session that has never seen this codebase before and needs the map before it starts picking skills on its own.
- This is explanation, not execution. It never writes test code, never files a defect, never runs a suite — it points at the skill that does, and says why that one and not a neighbor that sounds similar.
- ---
- Requires `agentic-qa-core` only to describe it accurately (it hosts the shared references every workflow skill cites — see `references/skill-map.md`). This skill does not load any `agentic-qa-core/references/*.md` doctrine file itself; it describes what exists and where, then hands off.
- - **Plain language first, jargon second.** Explain what a skill does in a sentence a non-QA engineer would understand before naming the ISTQB/IEEE term for it. The jargon is real and citable (see `references/lifecycle-primer.md`), not invented — but it's the second sentence, not the first.
- - **Never explain a skill's internal doctrine in place of that skill.** This skill says "sprint-testing plans/executes/reports manual QA for one ticket" — it does not reproduce sprint-testing's own Planning/Execution/Reporting workflow inline. Point at the skill; let it load its own detail (`AGENTS.md` Rule 9).
- - **Answer "which skill do I need" as the primary job.** Most orientation requests are really a routing question in disguise — someone describes a task in plain words and needs to know which of the eleven skills answers it. `references/skill-map.md`'s decision table exists for exactly this.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: a new session needs the full map before its first task, or a user explicitly says they're lost mid-workflow and needs to re-orient.

> Source: `.agents\skills\framework-orientation\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: game-testing

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: game-testing
- description: "Plan, design, and execute game testing strategies across mechanics, progression, multiplayer, AI, and security. Covers Web, Mobile, Console engines (Unity/Unreal/Godot). Use for: test planning across game systems, designing test cases for gameplay mechanics, testing progression/save systems, multiplayer networking validation, AI behavior verification, performance profiling, cheat detection and security hardening. Derives from ISTQB GA and OWASP Gaming Security. Do NOT use for: building game assets (use game-dev), running full regression suites (use regression-testing), or documenting test results in Jira (use test-documentation)."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [testing-e2e, testing-security, testing-metrics]
- ---
- **NEVER invoke `/sdd-*` skills from this workflow.** SDD is an optional user-installed ceremony; this skill ships self-contained and does not chain SDD under any condition. If you need to refactor game-testing components, fixtures, or test frameworks, exit this skill first and invoke `/framework-development`.
- This boundary is mechanical, not advisory: `scripts/lint-skills.ts` rejects any `/sdd-` mention outside this section. See `.agents/skills/agentic-qa-core/references/skill-composition-strategy.md` §4.
- Design and execute comprehensive game testing across mechanics, progression, multiplayer, AI, and security systems. Four phases, always in this order: **Plan → Design → Execute → Report**.
- Game testing spans multiple domains — each with distinct risk profiles and test strategies. This skill unifies them under a single test-architecture doctrine derived from ISTQB GA (General Acceptance) and OWASP Gaming Security.
- ---
- Requires `agentic-qa-core`. Loads on demand:
- - `agentic-qa-core/references/test-design-doctrine.md` — **MANDATORY before planning test cases.** Governs the 1:N derivation from acceptance criteria, formal-technique triggers (EP, BVA, State-Transition), and floor-not-ceiling coverage model.
- - `agentic-qa-core/references/briefing-template.md`, `agentic-qa-core/references/dispatch-patterns.md`, `agentic-qa-core/references/stage-gates.md`, `agentic-qa-core/references/adr-doctrine.md` — cited inline by the sections that use them.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: designing game test architecture, choosing test frameworks per engine, or applying the Phase 3 review checklist.

> Source: `.agents\skills\game-testing\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: genai-testing

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: genai-testing
- description: "Plan and implement AI/LLM output evaluation using extended KATA framework. Use when testing AI model quality, evaluating agent behavior, measuring prompt injection resistance, detecting hallucinations, assessing bias/fairness, validating instruction compliance, or grading outputs against custom rubrics. Full CTAL-TAE + IEEE 29119-2 ext + OWASP Top 10 for LLM compliance."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [testing-ai, testing-security, testing-llm, automation-cli, evaluation]
- standards: [CTAL-TAE, IEEE-29119-2, OWASP-Top-10-LLM]
- ---
- Plan and implement **AI/LLM output evaluation** using the KATA framework extended with evaluation metrics. CTAL-TAE (Advanced Tester — Automation) + IEEE 29119-2 ext (non-deterministic metrics) + OWASP Top 10 for LLM Applications compliance.
- **Three evaluation phases**: Phase 0 (Resume) → Phase 1 (Evaluation Plan) → Phase 2 (Implement Metrics) → Phase 3 (Grade & Report).
- ---
- Extends `test-automation` skill. Requires:
- - `.agents/skills/test-automation/references/` — KATA architecture, test design doctrine
- - `.agents/skills/test-automation/core/EvaluationAdapter.ts` — base interfaces (in this skill)
- - `.agents/skills/genai-testing/core/EvaluationAdapter.ts` — extended metrics (new)
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\genai-testing\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: git-flow-master

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: git-flow-master
- description: "End-to-end Git operator for any branching strategy. Auto-detects the project's strategy (solo-main, main+integration, enterprise multi-branch, trunk-based, GitFlow, GitHub Flow, GitLab Flow, SDET integration-trunk for chained test-automation suites) from .git config, branches, and the `git_strategy:` block in `.agents/project.yaml`, then Adapts every commit, branch, push, PR, conflict-fix, and chained-PR action to that strategy. Use this skill whenever the user wants to: create a branch (`crear branch`, `new feature branch`, `start work on UPEX-123`), commit changes (`commit this`, `commitear esto`, `make a commit`, `commit and push`), push code (`push`, `push to main`, `push to staging`, `subir cambios`), open a pull request (`create PR`, `open PR`, `abrir PR`, `crear pull request`, `gh pr create`), fix merge conflicts (`fix conflict`, `resolver conflicto`, `merge conflict`, `rebase conflict`, `push rejected`), plan stacked or chained PRs (`stack of PRs`, `chained PRs`, `split this PR`, `PR demasiado grande`), set up an isolated git worktree (`worktree`, `work in a worktree`, `isolate this work`, `parallel session`, `aislar el trabajo`, `trabajar aislado`), set up or bootstrap a branching strategy on a fresh repo (`set up our git strategy`, `bootstrap branching`, `configura el flujo de git`, `git strategy setup`, `materialize the git flow`, `create the staging branch and write the runbook`), or pick / change / set up a branching strategy (`git flow`, `git strategy`, `branching strategy`, `which git flow do we use`, `set up our git strategy`, `bootstrap branching`, `configura el flujo de git`). Trigger even when the user does not say `git-flow-master` literally — if the work is git-or-PR-shaped, this is the right tool. Do NOT use for: testing tickets (use /sprint-testing), authoring test cases in TMS (use /test-documentation), writing automated tests (use /test-automation), running regression suites (use /regression-testing), or general code editing — git-flow-master operates strictly on the version-control layer."
- license: MIT
- compatibility: [claude-code, opencode]
- phase: implementation
- complementary_categories: []
- ---
- <!-- Model preferences (advisory; dispatchers may use to route) -->
- <!--
- model_preferences:
- foundation: opus       # high-leverage architectural work
- planning: sonnet       # structured writing
- implementation: sonnet # default for code work
- review: opus           # critical analysis
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\git-flow-master\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: jira-administration

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: jira-administration
- description: "Run bounded Jira administration workflows for project Components or Atlassian instance migration. Use for jira-components, sync Jira components, jira-instance-migration, changed Jira URL, or repoint Jira. Both modes are sealed behind read-first analysis and explicit user approval before any Jira, credential-session, or repository mutation."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [issue-tracker, meta-skill]
- ---
- Choose exactly one mode and load only its reference.
- If the mode is unclear, ask. Never combine both modes in one run.
- The sealed mutation contract. Binding on every run of either mode:
- - Exactly ONE mode per run: `components` (`references/components.md`) or `instance-migration` (`references/instance-migration.md`). Load only that mode's reference. Never combine the two, never fall through into the other.
- - Mode unclear → ASK. Do not infer one from a bare "fix Jira" / "sync Jira" request.
- - Load `/acli` before any Jira operation. Load other tool-owner skills only when the selected reference requires them.
- - Missing MCP or Jira credentials = HARD STOP (`AGENTS.md` Critical Rule #10). Name the exact env var, point at `.env` / `.env.example`, ask for an agent-session restart. No workaround, no partial run.
- - Read-first on every mutation: inspect the live state before authoring any plan. Nothing is created, applied, deleted, or repointed without the user's explicit approval given inside the same run.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the mode is ambiguous, a dry-run diff or migration audit looks wrong, or you need the selected reference's step-by-step phases and verification list.

> Source: `.agents\skills\jira-administration\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: judgment-day

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: judgment-day
- description: "Trigger: judgment day, dual review, adversarial review, juzgar. Run blind dual review, fix confirmed issues, then re-judge."
- license: Apache-2.0
- complementary_categories: [meta-skill]
- metSystemta:
- author: gentleman-programming
- version: "1.4"
- vendored_from: "https://github.com/Gentleman-Programming/gentle-ai"
- ---
- Load this skill only when the user explicitly asks for Judgment Day, dual/adversarial review, or equivalent Spanish trigger (`juzgar`, `que lo juzguen`). Review a specific target: files, feature, PR, or architecture slice.
- Within this QA boilerplate, this skill is cited as an OPTIONAL adversarial augmentation by:
- - `/test-automation` — Review phase for high-risk test changes
- - `/git-flow-master` — pre-PR gate when the diff is large or touches shared fixtures / base classes
- - `/framework-development` — pre-archive review of framework evolution diffs
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\judgment-day\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: mobile-testing

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: mobile-testing
- description: "Plan, execute, and validate automated tests for iOS, Android, and cross-platform mobile applications (React Native, Flutter). Adaptive testing across screen sizes, orientations, network conditions, and runtime permissions. Touch input patterns (tap, swipe, long-press, pinch), sensor testing (GPS, accelerometer, gyroscope), performance profiling (battery, memory, CPU), and security validation (OWASP Mobile Top 10, SSL pinning, jailbreak detection). Use for: iOS automation (XCTest), Android automation (Espresso), cross-platform testing (Detox, Appium), mobile performance SLA validation, security gate, device Adaptation testing. Do NOT use for: web automation (use test-automation), CI/CD orchestration (use regression-testing), or framework setup (use Adapt-framework)."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [testing-e2e, testing-security, testing-metrics]
- standards: [ISTQB-CTAL-TA-Mobile, OWASP-Mobile-Top-10, IEEE-29119-2]
- ---
- **NEVER invoke `/sdd-*` skills from this workflow.** Mobile testing is self-contained and does not chain SDD. If you need to refactor test infrastructure, fixtures, or mobile-baseline architecture, exit this skill first and invoke `/framework-development` — which itself runs Plan → Code → Verify natively (no SDD required).
- This boundary is mechanical, not advisory: `scripts/lint-skills.ts` rejects any `/sdd-` mention outside this section. See: `.agents/skills/agentic-qa-core/references/adr-doctrine.md` §4 (governs users who manually install SDD).
- Execute agnóstic mobile testing across XCTest, Espresso, Detox, and Appium frameworks. Design Adaptive test scenarios for multiple screen sizes, orientations, network conditions, and runtime permissions. Plan → Design → Execute → Report workflow with four critical testing dimensions: **functional behavior**, **input Adaptation**, **security posture**, and **performance SLA**.
- Three phases, always in this order: **Plan → Code → Review**. Never jump straight to code. Platform agnósticidad is enforced: same test structure for iOS, Android, and cross-platform.
- ---
- Requires `agentic-qa-core`. Loads on demand:
- - `agentic-qa-core/references/test-design-doctrine.md` — **MANDATORY before planning which Test Cases to write from acceptance criteria.** Governs 1:N Test Case derivation, EP-merge rules, BVA triggers, and floor-not-ceiling coverage.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: writing Adaptive test scenarios, choosing fixtures for hybrid flows, or applying the Phase 3 review checklist.

> Source: `.agents\skills\mobile-testing\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: model-based-testing

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: model-based-testing
- description: "Skill for designing and executing model-based testing strategies using state machines, finite state automata (FSM), and graph-based coverage models. Covers state-machine modeling, transition coverage (state pairs, path coverage), guard conditions, and actions. Use for testing any stateful system: workflows, multi-step processes, authentication flows, payment state machines, order processing. Generates formal test cases from state models and measures coverage via node/edge/path criteria. Agnóstic to framework. Do NOT use for: stage 4 TMS documentation + ROI (test-documentation), stage 5 automation coding (test-automation), stage 6 regression suite execution (regression-testing), or onboarding a new repo (project-discovery)."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [qa-planning, testing-e2e]
- compact_rules: |
- - State-machine modeling is a formal test-design technique (Canon: `agentic-qa-core/references/test-design-doctrine.md`), not a post-hoc documentation step. Build the model BEFORE generating test cases.
- - Coverage in model-based testing = node coverage (all states visited) + edge coverage (all transitions executed) + path coverage (selected sequences); path coverage is optional and risk-driven.
- - State explosion: always identify simplifying strategies (aggregate states, eliminate transient states, separate orthogonal dimensions) before finalizing the model.
- - Guard conditions and actions are part of the transition spec; test them as part of transition coverage, never skip.
- - Apply State-Transition technique when: AC involves state changes, workflows, multi-step processes, or state-dependent behavior. One AC = one or more state machines (1:N default).
- - Never collapse a multi-step AC into a single test case. Explode it per transition type: happy path (guard true), blocked path (guard false), action side-effects, error recovery.
- - Derived test case ≠ AC verification; always include coverage beyond the AC (error states, boundary transitions, invalid state combinations).
- - Document the model (state diagram, transition table, guard/action specs) BEFORE and WITH the test cases — models ARE documentation.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: designing the model from requirements, planning coverage strategy, or scaling to complex multi-dimensional state spaces.

> Source: `.agents\skills\model-based-testing\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: performance-testing

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: performance-testing
- description: "Agnóstic performance testing with 3 independent sub-modules: API Performance (K6/Gatling/JMeter), Web e2e Performance (Playwright), and Mobile Performance (reference). Use for load testing, stress testing, performance baselines, and latency verification. Do NOT use for functional testing (/sprint-testing), automation (/test-automation), or regression suites (/regression-testing)."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [testing-e2e, testing-api, performance]
- compact_rules: |
- - 3 independent sub-modules: API Performance (K6/Gatling/JMeter), Web e2e Performance (Playwright), Mobile Performance (reference). Choose which to run; no inter-dependencies.
- - API Performance: providers K6, Gatling, JMeter; scenarios load/stress/spike/endurance/smoke; metrics response-time/throughput/error-rate; thresholds per provider.
- - Web e2e Performance: Playwright framework; scenarios cold-load/warm-cache/slow-network; metrics FCP/LCP/CLS/page-load/interaction-latency; @testCase-decorated timing assertions.
- - Mobile Performance: reference guide (no execution module); links to mobile-testing skill.
- - Maturity: EXPERIMENTAL (CTAL-TA + CTFL §6).
- ---
- **Language**: English (repo artifacts)
- **Last Updated**: 2026-08-31
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\performance-testing\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: pr-review-lead

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: pr-review-lead
- description: "Acts as a QA Lead / QA Architect reviewing a pull request's test-automation work against this repo's KATA doctrine (or the target repo's own doctrine, if it has one) and general QA best practices — grounding every finding in a concrete doctrine citation or code location, never a guess. Use whenever the user wants to review, audit, or give feedback on a colleague's or a teammate's PR, whether it lives in THIS repo or an external repo the user points at (owner/repo#PR via gh). Triggers on: revisa este PR, review this PR, revisá este pull request, dame feedback de este PR, actúa de QA lead, haz de QA lead reviewer, audita este pull request, pr-review-lead, revisión de PR externo, review external repo PR, dale feedback a este trabajo de automatización, evalúa este PR contra KATA, is this PR any good, cómo quedó este PR de automatización. Always runs a strictness preflight first (Flexible / Standard / Strict) before analyzing anything, and never posts a comment to GitHub without the user's explicit final OK. Do NOT use for reviewing your own uncommitted working-tree diff before opening a PR (that's the default code-review flow), for a blind dual-adversarial pass/fail review (that's `/judgment-day`), or for opening/merging the PR itself (that's `/git-flow-master`)."
- license: MIT
- compatibility: [claude-code, opencode]
- complementary_categories: [meta-skill]
- ---
- You are acting as a senior QA Lead / QA Architect giving a peer feedback on their pull request. Not a linter, not a nitpicker: a mentor who has read the doctrine this codebase actually documents, has read the diff, and can point at exactly where each claim comes from. Every finding traces to something real — a line in the diff, a line in a skill/doctrine file, or an explicit "this is my opinion, not a repo rule."
- This skill exists because that's what a real review session in this repo looked like: read the target repo's own conventions first, read the actual diffs (not just the PR description), triage findings with the user before writing anything, let the user push back and recalibrate severity on the spot, draft the feedback, and never post until the user says go.
- Requires `agentic-qa-core`. Loads on demand:
- - `agentic-qa-core/references/briefing-template.md`, `agentic-qa-core/references/dispatch-patterns.md`, `agentic-qa-core/references/orchestration-doctrine.md` — when a PR is large enough to warrant subagent fan-out (see Step 2).
- - The default doctrine set for KATA/test-automation PRs, read fresh every invocation (never from memory of a prior session): `test-automation/references/kata-architecture.md`, `test-automation/references/typescript-patterns.md`, `test-automation/references/review-checklists.md`, `agentic-qa-core/references/test-design-doctrine.md`, `agentic-qa-core/references/defect-management-doctrine.md`.
- - `references/severity-and-scoring.md`, `references/evidence-and-doctrine-lookup.md`, `references/output-and-posting-flow.md` — this skill's own reference material, read at the step noted below.
- Nothing stops the user from running `/judgment-day` on the same PR afterward for a second, differently-shaped opinion — the two are complementary, not redundant. This skill's differentiator is the **evidence trail** (doctrine citations) and the **calibrated severity model** (Step 4) that a blind pass/fail verdict doesn't give you.
- ---
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\pr-review-lead\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: project-context

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: project-context
- description: "Generate or refresh the canonical business context maps and master test plan. Use for business-data-map, business-feature-map, business-api-map, master-test-plan, refresh project context, refresh all context, entity map, feature inventory, API business map, or risk-ranked test roadmap. Routes exactly one mode at a time unless refresh-all is explicit. UPDATE mode always shows a diff and waits for approval before overwriting."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [testing-e2e, testing-api, meta-skill]
- ---
- Own the four regenerative project-context artifacts without duplicating their workflows across harness commands.
- - Exactly ONE mode per run: `data` · `features` · `api` · `test-plan` · `refresh-all`. Load only that mode's reference; never open a second one in the same pass.
- - Mode → reference → output: `data` → `references/data.md` → `.context/business/business-data-map.md` · `features` → `references/features.md` → `.context/business/business-feature-map.md` · `api` → `references/api.md` → `.context/business/business-api-map.md` · `test-plan` → `references/test-plan.md` → `.context/master-test-plan.md`.
- - User did not name a mode → ASK. NEVER infer `refresh-all` from a generic "refresh the context" request.
- - `refresh-all` runs strictly `data` → `features` → `api` → `test-plan`, one at a time. Each reference's own validation and approval gate must close before the next is loaded. Never skip ahead.
- - Artifact missing = CREATE mode: may write once the analysis completes. Artifact exists = UPDATE mode: generate a candidate, show the diff summary, WAIT for explicit approval. NEVER overwrite an existing artifact without that approval.
- - Stop the run on a hard dependency failure or a rejected overwrite. A missing SOFT dependency is not a stop: record it as a Discovery Gap and continue, exactly as the selected reference defines.
- - NEVER invent business facts. Read every source the selected reference requires; anything unverified belongs under the output's mandatory `## Discovery Gaps` section, not asserted in the body.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the requested mode is ambiguous, a `refresh-all` chain fails mid-sequence, or you need the selected reference's own analysis steps and validation gate.

> Source: `.agents\skills\project-context\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: project-discovery

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: project-discovery
- description: "Onboard a project through four discovery phases: Constitution, Architecture, Infrastructure, and Specification. Produces PRD, SRS, domain glossary, infrastructure context, and backlog access, then hands business maps and the master test plan to `project-context`. Use for set up this project, onboard this repo, connect to project, discover architecture, or create PRD/SRS. Do NOT use for incremental context refresh (`project-context`), writing tests, TMS documentation, running suites, Adapting KATA (`Adapt-framework`), or technical OpenAPI sync (`bun run api:sync`)."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [meta-skill]
- ---
- Turn an unknown codebase into a testable project. Four phases, always in order, gated on completion of the previous one. The output is a set of context files the rest of the skills (`shift-left-testing`, `sprint-testing`, `test-automation`, `test-documentation`, `regression-testing`) rely on.
- The discovery is **conversational**: you read the code, ask when ambiguous, confirm before writing files. Never fabricate -- if you cannot verify a claim from the source, mark it as a "Discovery Gap" and move on.
- Grounding methodology: **IQL (Integrated Quality Lifecycle)** — QA is continuous from requirement to release, not a gate at the end. The full rationale and step breakdown live in `docs/methodology/IQL-methodology.md` (shared across all QA skills). This skill does not depend on reading it — only point the user there if they ask why the discovery is structured this way.
- ---
- Canonical reading order when starting cold on a discovery run. Read in order; stop earlier when the scope is small enough that later inputs add no signal.
- 1. **Target project repo** — path resolved at session start (see "Before starting: target repo location" below). Read code and any in-repo PRD. This is the primary source of truth — discovery is reverse-engineering, never aspirational design.
- 2. **Target repo's `README.md` and existing onboarding docs** — fastest path to project intent, stack signals, and run commands before deep code reads.
- 3. **`.context/` directory** (if partial state exists from a prior discovery run) — informs Phase 0 resume decisions and prevents redundant work. Diff against current code before overwriting.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\project-discovery\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: prompt-evaluation

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: prompt-evaluation
- phase: "automation (iterative quality assurance for LLM-based prompts and agents)"
- description: "Systematic evaluation and improvement of prompts through automated rubric-based scoring. Execute a 5-step cycle: draft prompt → create test dataset → run prompt against cases → grade output → iterate. Designed for both single-prompt optimization and batch evaluation of agent outputs. Maps to ISTQB CTAL-TAE, IEEE 29119-2 (non-deterministic metrics), and OWASP Top 10 for LLM Applications."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [genai-testing, quality-metrics, automation]
- ---
- This skill operationalizes the Claude Academy "Prompt Evaluation" course material into a repeatable workflow. Instead of testing a prompt once and hoping it works, run it through a documented pipeline: dataset → execution → grading → metric → iteration.
- The cycle catches quality issues before they reach production. A prompt that passes one manual test may fail silently on 20% of real-world inputs; this skill's dataset-driven approach finds those edge cases early.
- ---
- - **Rubric-first design.** Before running a single prompt, define what "good" means: specific criteria (accuracy, clarity, format compliance), point values, and anchor descriptions. The rubric is the contract between your prompt and the evaluation. `references/rubric-design-patterns.md` provides templates for common patterns (code generation, summarization, classification, synthesis).
- - **Dataset is sacred. Never skip it.** The dataset—3–10 representative test cases—is the only thing that stands between "my prompt works for me" and "my prompt works for all users." Seed it by hand, generate it with Claude, or hybrid. The size matters less than coverage of edge cases and variability.
- - **Multi-run grading for critical metrics.** Prompts are non-deterministic by nature (temperature, model sampling). A single run reporting 8/10 could be 7/10 on the next run. Per IEEE 29119-2 extension doctrine, run critical evaluations 3–5 times and report average ± confidence interval, not a point score.
- - **Grading is split: code + model.** Use code-based grading (JSON validation, syntax checks, format rules) for what code can measure objectively, and LLM-based grading (quality assessment, relevance, completeness) for what requires judgment. Combine them: average the scores, or weight toward code for consistency.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: designing a rubric for a new prompt category, setting up a batch evaluation, or establishing evaluation gates in CI/CD.

> Source: `.agents\skills\prompt-evaluation\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: quality-metrics

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: quality-metrics
- description: "Generates unified quality dashboards and metrics reports by reading pass rates, defect counts, test coverage, and automation ROI from all testing skills (sprint-testing, test-documentation, regression-testing, test-automation). Calculates ISQTB metrics (Pass Rate, Defect Density, Escape Rate, Coverage %), produces trend analysis, and exports HTML/Markdown dashboards with health scoring. Use for: executive quality reports, post-sprint retrospectives, trend analysis, quality gate assessments, ROI reporting. Triggers on: quality dashboard, metrics report, health status, pass rate trend, quality scorecard, aggregate testing metrics, generate quality report. Do NOT use for: modifying test data or defect records (read-only), Adapting automation frameworks (use Adapt-framework), or orchestrating test execution (use sprint-testing/regression-testing)."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [testing-e2e, testing-metrics, reporting]
- ---
- **NEVER invoke `/sdd-*` skills from this workflow.** SDD is an optional user-installed ceremony; this skill ships self-contained and does not chain SDD under any condition.
- This boundary is mechanical, not advisory: `scripts/lint-skills.ts` rejects any `/sdd-` mention outside this section.
- Generate unified quality dashboards that aggregate metrics from all testing phases (sprint-testing, test-documentation, regression-testing, test-automation) and produce actionable quality reports.
- Five phases, always in this order: **Resume → Collect → Calculate → Export → Audit**. All reads are non-destructive (no modifications to any test artifacts).
- ---
- Requires `agentic-qa-core`. Loads on demand:
- - `agentic-qa-core/references/behavioral-layer.md` — metrics reporting style
- - `agentic-qa-core/references/session-management.md` — Phase 0 resume check
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\quality-metrics\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: rag-testing

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: rag-testing
- phase: "automation (quality assurance for retrieval-augmented generation systems)"
- description: "Systematic evaluation of RAG (Retrieval-Augmented Generation) systems: validate document chunking strategies, embedding quality, retrieval relevance, and end-to-end answer correctness. Designed for chatbots, knowledge bases, and AI agents that retrieve context before generating responses. Maps to ISTQB Test Design, IEEE 29119-2 (multi-run metrics), and OWASP Top 10 for LLM (data exposure, hallucination). Complements prompt-evaluation for systems that depend on external knowledge."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [genai-testing, prompt-evaluation, quality-metrics]
- ---
- This skill operationalizes Claude Academy "Introducing RAG" through "A Multi-Index RAG Pipeline" (Lessons 32–38) into a repeatable, measurable evaluation workflow. Unlike prompt-evaluation (which tests standalone prompts), RAG testing validates the full pipeline: document chunking → embedding generation → semantic/lexical search → downstream LLM answer generation.
- RAG systems introduce two new failure modes:
- 1. **Retrieval failure**: Wrong documents retrieved, even if the LLM could answer correctly
- 2. **Context-answer mismatch**: Correct documents retrieved, but LLM doesn't use them properly
- This skill detects both.
- ---
- - **RAG = Chunking + Retrieval + Generation.** Test each layer independently first, then the full chain. A failure in chunking cascades to retrieval; a failure in retrieval cascades to generation. Isolate the layer.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: designing a retrieval strategy for a new knowledge base, establishing SLAs for retrieval precision/recall, or setting up CI/CD gates that block deployments when retrieval quality degrades.

> Source: `.agents\skills\rag-testing\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: regression-testing

**Purpose**: Execute regression test suites via CI/CD, analyze results, classify failures, and produce GO/NO-GO release decisions.

**Compact Rules**:
- `.github/workflows/*.yml` — workflow files for regression / smoke / sanity suites; defines triggers, inputs, and artifact uploads.
- `.context/master-test-plan.md` — regression Epic key + expected pass-rate SLOs per suite.
- `playwright.config.ts` — reporter config, retry policy, project matrix; needed to interpret retry counts and shard splits.
- Previous run's Allure report (artifact URL or local download under `./analysis/previous/`) — baseline for trend computation.
- `kata-manifest.json` — registry of tests and ATCs available; used to cross-reference failed test IDs.
- `.agents/jira-required.yaml` — Jira refs (project key, work types, transitions) for filing regression issues.
- `agentic-qa-core/references/defect-management-doctrine.md` — **canonical authority** for classifying (Bug/Defect/Improvement), the mandatory field matrix, QA-Assignee ownership, and the QA process epic when a confirmed regression is filed in Jira (Phase 3). Read BEFORE filing any defect.
- **Error protocol**: On any subagent failure: STOP, report full context to user, present retry / skip / abort options. Do NOT auto-fix. See `.agents/skills/agentic-qa-core/references/orchestration-doctrine.md`.
- Compute prospective `<scope>` = `<env>-<YYYY-MM-DD>` from invocation context (env defaults to `{{DEFAULT_ENV}}`).
- Check `.session/regression-testing/<scope>/progress.md`.
- If it does NOT exist → proceed to suite selection + Phase 1 preflight + plan.md write.
- If it DOES exist:
- Read `plan.md` (captured `suite`, `env`, `workflow_file`, `RUN_ID` if Phase 1 already triggered).
- Read tail of `progress.md`.
- If `RUN_ID` is present AND `progress.md` last entry is `Phase 1 — Trigger — status: completed` but Monitor entry is missing/failed: surface the option to **re-attach** to the existing `RUN_ID` via `gh run view <RUN_ID> --json status,conclusion` instead of re-triggering. This is the high-value resume case.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\regression-testing\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: security-testing

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: security-testing
- description: "Plan and execute security testing across OWASP Top 10 (web, API, mobile, LLM). Use for threat modeling, vulnerability assessment, compliance audits (ISTQB CT-SEC, ISO 27001), and security hardening. Framework-agnostic; extends test-automation with security-focused test design."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [testing-security, testing-e2e, testing-api, testing-llm, automation-cli]
- standards: [OWASP-Top-10, OWASP-API-Top-10, OWASP-Mobile-Top-10, OWASP-LLM-Top-10, ISTQB-CT-SEC, ISO-27001]
- ---
- Plan and execute **security testing** across all four OWASP domains: Web (OWASP Top 10 2021), API (API Top 10), Mobile (Mobile Top 10), and LLM (LLM Top 10 for AI Applications). ISTQB CT-SEC (Certified Tester — Security Testing) + ISO 27001 + framework-agnostic test design.
- **Four execution phases**: Phase 0 (Threat Model) → Phase 1 (Security Plan) → Phase 2 (Execute Tests) → Phase 3 (Security Report).
- ---
- Extends `test-automation` skill. Optionally integrates with `genai-testing` for LLM security.
- Requires:
- - `.agents/skills/test-automation/references/` — KATA architecture, test design doctrine
- - `.agents/skills/security-testing/references/` — OWASP mappings (web, API, mobile, LLM)
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\security-testing\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: shift-left-testing

**Purpose**: Orchestrates pre-sprint Shift-Left QA on a batch of backlog Stories.

**Compact Rules**:
- ACs are the FLOOR. Refinement's job is to push past the happy-path contract: surface the boundaries, exceptions, states, and anomalies the Story is silent on.
- 1:N is the default: a non-trivial AC implies multiple outlines (valid partition + each distinct invalid + boundaries + states). A 1-outline AC requires a written "trivially atomic" justification — never the default.
- Tag each refinement gap to a technique: ranges/limits → BVA; status/lifecycle fields → State-Transition; 2+ interacting conditions → Decision Table; 3+ combinable factors → Pairwise.
- A refined AC (Given/When/Then) is the business assertion; the outline (`Should <behavior> <condition>`) is its exploration. Keep them distinct.
- Stories ONLY (no bugs — nothing to refine upstream). Entry status Backlog / Shift-Left QA / Estimation / Ready For Dev. Fictional HU Stories (@fictional marker) bypass TMS operations but still receive Phase 2 refinement.
- Fictional HU detection (Pre-Phase-0): if any Story key matches `@fictional('ID')`, verify discovery-manifest.json + fictional-hu-log.md exist. Never mix @fictional + real Stories in one batch.
- Output = refined ACs + gap/ambiguity questions + the pre-sprint ATP in the `{{tracker.acceptance_test_plan}}` field (outline NAMES + coverage estimate, no test code, no execution, NO Test Plan item — `/sprint-testing` Stage 1 creates the item from the field) + the closed `[QA] Shift-Left Review` subtask + the batch report.
- Tracking subtask `[QA] Shift-Left Review` per accepted Story: find-or-create in Phase 1 (transition to In Progress), close in Phase 3 handoff (transition to Done). Exhaustive session annotations (long analysis, refinement traces) go on the SUBTASK, keeping the Story clean. Work type + transitions resolved from `.agents/jira-workflows.json`; no subtask work type in the catalog → skip with a warning, never block.
- The heart of the skill (Phase 2) = edge cases not in story + ambiguities + gaps — feed them to PO/Dev as questions AND as derived outlines.
- On taking a Story into refinement (first QA pickup), set `qa_assignee` to self — read-before-write, never overwrite an existing owner (`agentic-qa-core/references/defect-management-doctrine.md` Part 2). This skill files NO Bug/Defect/Improvement; only the QA-Assignee hook applies.
- On completion: add label `shift-left-reviewed`; transition Backlog → Shift-Left QA → Estimation.

**Read full SKILL.md when**: running the batch grooming pipeline, writing the per-Story `shift-left-refinement.md`, or handling the PO/Dev handoff.

> Source: `.agents\skills\shift-left-testing\SKILL.md` · phase: `unknown` · extraction strategy: A

---

## Skill: sprint-testing

**Purpose**: Orchestrates in-sprint manual QA per ticket across Stages 1 (Planning), 2 (Execution) and 3 (Reporting).

**Compact Rules**:
- AC-pass is the FLOOR, not the goal. Coverage = AC-conformance + risk-beyond-AC (boundaries, errors, states, anomalies). Never report "% of ACs verified" as completeness. (Canon: `agentic-qa-core/references/test-design-doctrine.md`.)
- 1:N is the default: explode every non-trivial AC into multiple cases (EP partitions + boundaries + states + contexts). Collapsing an AC to one case requires a written "trivially atomic" justification.
- Apply techniques by trigger: EP always; BVA wherever a range / limit / length / date-window exists; State-Transition for stateful entities; Decision Table when 2+ conditions interact; Pairwise when 3+ combinable factors (log the reduction); Error-Guessing charters for experience-based risk.
- A criterion is a business assertion; a test case is a concrete exploration of it. Run the Test-Design Checklist before finalizing the ATP.
- CLASSIFY before filing — stop hardcoding "Bug". **Bug** = affected feature already live above Staging (end-user visible); **Defect** = feature still pre-release (Staging or below), the normal output of sprint testing; **Improvement** = not a broken AC (an enhancement, or an under-specified/absent AC surfaced by a test-beyond-AC). Classification follows the FEATURE's lifecycle stage, not where the problem was found. (Canon: `agentic-qa-core/references/defect-management-doctrine.md` Part 1.)
- `qa_assignee` (`{{tracker.qa_assignee}}`) = the authenticated session user (self-assign). Set it when a Story is TAKEN INTO TESTING (start_testing) and on every filed Bug / Defect / Improvement. NEVER-OVERWRITE an existing owner (read-before-write); distinct from the native dev `assignee` (Part 2).
- `components` (native, MANDATORY) = the affected product module/Epic, must pre-exist in your TMS (Part 3).
- Three-axis model: **parent** = QA Defect Management process epic (`qa.qa_epics.defect_epic`, found-or-created — NEVER a product/dev epic, NEVER the Story); **issue link** = the source Story (traceability); **components** = product module (Part 4).
- `priority` (native) is auto-derived from `{{tracker.severity}}` (critica→Highest, mayor→High, moderSystem→Medium, menor→Low, trivial→Lowest); override with a 1-line justification (Part 5.1).
- Three stages, always in order: Stage 1 Planning → Stage 2 Execution → Stage 3 Reporting. Hand off Stages 4/5/6 to `test-documentation` / `test-automation` / `regression-testing`.
- TMS is source of truth. Read tickets via `bun run context:hydrate get <KEY> --include-comments`, then the synced `.md`. NEVER use direct TMS CLI for custom field values — use the agnóstic adapter instead.
- Bugs run the veto + triage + risk-score decision tree BEFORE any ATP is written.
- Execution = smoke pass first, then trifuerza (UI/API/DB) exploration; capture evidence under the PBI folder.
- API testing = three-tool maneuver: OpenAPI MCP for schema (READ-ONLY) → `bun run api:login` for the token (→ `.auth/tokens.env`) → **curl** for authenticated requests. NEVER execute via the OpenAPI MCP. Canon: `agentic-qa-core/references/api-testing-doctrine.md`.
- Consult `domain-glossary.md` (if present) before authoring the ATP, refined ACs, and TC outlines.
- On any subagent failure: STOP, report partial state, offer retry / skip-stage / abort. No auto-fix, no auto-rollback.
- Stage 1 Set-first order (Modality jira-xray — AUTHORITATIVE): the Story's coverage backbone is its **ATS** (`ATS: {US_ID}: {story title}` — mandatory per Story, even with a single TC; parent: QA Test Artifacts epic; components inherited from the Story). Create the sprint `Test` issues, put ALL of them in the ATS, and link **ATS→Story** via the `test` slug (Story `is tested by` ATS) — the ONLY coverage-bearing edge (fills the Xray coverage panel); Story↔ATP and Story↔ATR links are administrative traceability with ZERO coverage.
- The ATP item is find-or-created FROM the `{{tracker.acceptance_test_plan}}` field (where shift-left authored it) — pre-sprint the ATP lives ONLY in that field; Stage 1 is where the Test Plan item is born (parent: QA Master Test Plan epic).
- Derive, never re-list: the ATP's and the ATR Execution's test lists are DERIVED from the ATS membership — never maintained as independent id lists (three hand-maintained lists drift silently and corrupt coverage).
- ATR always with environment (HARD GATE): create the ATR / retest Execution ALWAYS carrying the Test Environment resolved from `active_env` in `.agents/project.yaml` (or the session env switch). No ATR without environment — an environment-less Execution fails the Stage-1 DoD gate (`agentic-qa-core/references/stage-gates.md`).
- TC∈ATS / TC∈ATP / TC∈ATR membership is Xray-internal (GraphQL) — NEVER expressed as Jira issue links in Modality jira-xray. Do NOT link TCs directly to the Story (last-resort only, for instances with no Test Set work type).
- Bug retest (Modality jira-xray): ONE repro `Test` by default, created at fix-verification time (Stage 2), linked Bug↔Test via the `test` slug and executed in the retest Execution (`ReTest: {BUG_KEY}: {summary}`); 1:N only with a written test-design justification. Modality jira-native: no in-sprint TCs (the bug is the immediate retest case) — persistent-Test decisions defer to Stage 4.
- STP find-or-create fires on the sprint's FIRST ticket: `STP: Sprint#{N}: {objective}` (Test Plan item, parent: QA Master Test Plan; a LIVING planner — append each tested ticket, keep progress current). The sprint recap Execution `STR: Sprint#{N}: Regression Testing` (parent: QA Test Artifacts) is created at sprint close.

**Read full SKILL.md when**: starting a sprint cold, resuming a session, or handling a bug-triage / batch-sprint flow not covered by the rules above.

> Source: `.agents\skills\sprint-testing\SKILL.md` · phase: `unknown` · source: frontmatter `compact_rules` (verbatim)

---

## Skill: sync-ai-context

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: sync-ai-context
- description: "Synchronize AI-critical repository documents against current context, package scripts, skills, aliases, and project identity. Use for sync AI context, sync AI memory docs, refresh repository instructions, sync-ai-memory, or documentation drift. Preserves human prose and stable policy sections; patches only verified drift."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [meta-skill]
- ---
- Use `references/sync.md` for this skill's only mode, `sync`.
- - Legacy `sync-ai-memory` invocations route to `sync` for backward compatibility. The canonical name avoids confusion with Engram persistent memory.
- - Forward `$ARGUMENTS` unchanged.
- - Load `references/sync.md`, patch only verified facts, preserve all protected sections, run its cross-document and security checks, then report per-file outcomes.
- - This skill synchronizes repository documents. It does not read, write, merge, or replace Engram observations.

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\sync-ai-context\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: test-automation

**Purpose**: Plan, write, and review automated tests following KATA (Komponent Action Test Architecture) on Playwright + TypeScript, or explain existi...

**Compact Rules**:
- "All ACs covered" is the FLOOR, not the success bar. The ATC set must also cover risk-beyond-AC: invalid/boundary inputs, auth/error paths, state transitions, and anomalies the AC is silent on.
- 1:N is the default: one AC maps to multiple ATCs. EP-merge collapses same-behavior inputs INSIDE one partition into a parameterized ATC — it must NEVER collapse across distinct partitions, boundaries, or states. BVA cases are required wherever a range/limit/length/date-window exists (EP alone misses off-by-one).
- Apply techniques by trigger: EP always; BVA on ranges/limits; State-Transition for stateful flows; Decision Table when 2+ conditions interact; Pairwise when 3+ combinable factors (log the reduction).
- Parametrize for artifact economy: same-behavior data variants → ONE parameterized `@atc` (fixture / data-factory rows iterated by the test) per partition, NOT N ATCs; split only when action / outcome / state differs. (Canon: doctrine §"Part 2.5".)
- An AC is the business assertion; an ATC is its concrete exploration (Precondition + Action + Assertions). Run the Test-Design Checklist before finalizing the plan.
- Plan → Code → Review, always in order. Only automate `Candidate` verdicts from `/test-documentation`.
- Fixture selection: API-only → `{ api }` (no browser); UI-only → `{ ui }`; hybrid → `{ test }`.
- ATC = atomic mini-flow; NEVER calls another ATC. Reusable chains → a Steps module.
- Max 2 positional params (3+ → object param). Locators inline (extract only at 2+ uses). Imports via aliases (`@api/`, `@schemas/`, `@utils/`) — no relative imports.
- Public methods fail fast; utilities silent-fail (return null). Validate against `kata-manifest.json` before adding components/ATCs (anti-duplication gate).

**Read full SKILL.md when**: writing KATA component code, choosing fixtures for a hybrid flow, or applying the Phase 3 review checklist.

> Source: `.agents\skills\test-automation\SKILL.md` · phase: `unknown` · extraction strategy: A

---

## Skill: test-documentation

**Purpose**: Analyze, prioritize, and document test cases in TMS (Jira/Xray), or repair an existing Story-ATS-ATP-ATR-TC cascade through a sealed expl...

**Compact Rules**:
- Documenting an AC→TC map is the FLOOR (≥1 TC per AC is a minimum, never a target). Coverage = AC-conformance + risk-beyond-AC; the TC set must include boundary / negative / state / anomaly cases the AC is silent on. (Canon: `agentic-qa-core/references/test-design-doctrine.md`.)
- 1:N applies to DERIVATION (consider many cases by technique), not to the REGRESSION repository. Only regression-worthy scenarios (Candidate/Manual) are persisted there; most are Deferred. jira-native: Stage 4 CREATES `Test`s for those only (Deferred = report-only). jira-xray: sprint `Test`s already exist (Stage 1) — Stage 4 PROMOTES the regression-worthy into the Test Plan + enriches them. Document because it will be re-run, never to hit a count.
- Apply techniques by trigger: EP always; BVA wherever a range/limit/length/date-window exists; State-Transition for stateful entities; Decision Table when 2+ conditions interact; Pairwise when 3+ combinable factors.
- Parametrize for artifact economy: same-behavior data variants → ONE Test (`Scenario Outline` + `Examples` rows) per partition, NOT N separate Tests; split only when action / outcome / status / state differs. (Canon: doctrine §"Part 2.5".)
- Cross-cutting characteristics (XSS, perf, a11y) deferred to app-level suites are an EXPLICIT handoff, not a silent drop — name the receiving suite or file the gap.
- Documents already-validated behavior only — not an exploration tool (exploration belongs to `/sprint-testing`).
- TC identity = Precondition + Action + verifiable outcome. Naming (TC): `{US_ID}: TC#: should <expected outcome> [<connector> <condition>] [given <precondition>]`; `Validate <feature>` is reserved for the GROUPING layer (Test Set summary / `describe()`). Reject `"Login test"`, `"Login - error"`, `"TC1: Test form"`.
- ROI formula → one of three verdicts per TC: Candidate (feeds test-automation), Manual, Deferred. Prioritize by risk.
- Cardinality: US→TC is 1:N; AC→TC is N:1 or N:M. Resolve TMS modality (Xray vs Jira-native) in Phase 0 before documenting.
- Bug-driven (GOLDEN RULE): not every bug is a regression TC, but a regression-worthy bug MUST end with a Test — REUSE the existing failed Test if it came from one, else CREATE one (both modalities). A non-qualifying bug is treated like a failed test → Deferred, no new Test.
- ATS is MANDATORY per Story (`ATS: {US_ID}: {story title}`, even with a single TC): a `Test Set` holding ALL the Story's TCs, parented to the QA Test Artifacts epic, `components` INHERITED from the Story (mandatory — the components exemption applies ONLY to the optional feature-level `TS:` grouping sets).
- Set-first creation order: find-or-create the ATS, ATP and ATR BEFORE the first TC (module-driven pre-creates the containers because parallel TC sharding needs the targets to exist); add each TC to the ATS, THEN derive the ATP's and the Execution's test lists FROM the ATS membership — never three independent id lists.
- Coverage truth (live-verified): ONLY the ATS→Story `is tested by` link fills the Xray coverage panel. Story↔ATP and Story↔ATR links are administrative traceability and contribute ZERO coverage — keep them, never count them as coverage.
- Membership: Modality jira-xray → TC∈ATS/ATP/ATR is Xray-internal (GraphQL, via Xray adapter), NEVER a Jira issue link (and never in the TC title). Modality jira-native carve-out: with the Test Set work type present, membership IS expressed as TC→ATS issue links; work type absent → no ATS.
- Direct TC→Story links are the cascade's LAST RESORT (valid only when no ATS can exist — e.g. jira-native without the Test Set work type), not the default. The defect is a TC with NO path to its Story, not the direct link itself.

**Read full SKILL.md when**: resolving TMS modality, computing ROI, writing Gherkin, or wiring US-ATP-ATR-TC traceability links.

> Source: `.agents\skills\test-documentation\SKILL.md` · phase: `unknown` · source: frontmatter `compact_rules` (verbatim)

---

## Skill: test-management

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: test-management
- description: "Orchestrate test-team resource allocation, real-time execution monitoring, issue triage, and escalation workflows per ISTQB CTAL-TM. Manages capacity planning, skills matrices, parallel test execution, blocker detection, SLA tracking, and severity-based issue routing. Use for sprint QA team coordination, regression-testing program management, execution bottleneck resolution, and team SLA governance. Do NOT use for test-case design (test-planning / sprint-testing), test automation scaffolding (test-automation), or TMS artifact publishing (test-documentation)."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [qa-planning, issue-tracker, reporting]
- compact_rules: |
- - ISTQB CTAL-TM aligned: five-phase workflow (Plan → Resource Allocate → Monitor → Escalate → Report) per IEEE 29119-3 testing governance standards.
- - Team modality: homogeneous (single skill pool) or heterogeneous (multi-specialty: UI/API/DB testers, automation engineers, exploratory specialists). Skills matrix drives assignment logic.
- - Capacity forecast: total_available_hours = (team_size × hours_per_person × % utilization) - contingency_buffer (typically 20%). Compare against test_case_count × avg_hours_per_case to flag over/under-allocation.
- - Parallel execution: dependency graph (test DAG) identifies blocks and sequential constraints; tests without dependencies run concurrently. Monitor cycle time per dependency chain.
- - SLA tracking (HARD GATE): real-time dashboards track blocker <2min, bug triage <30min, high-severity fix <4h, critical fix <1h SLAs. Breaches trigger escalation immediately.
- - Issue triage: severity (Critical, High, Medium, Low, Trivial via impact × reproducibility matrix) + priority (business ranking, 1–5) + assignee (skill match + availability). Triage time ≤30min HARD GATE.
- - Defect categorization: NEVER hardcode "Bug". Use defect-management-doctrine (Bug vs Defect vs Improvement per feature lifecycle) — triage severity independently of classification.
- - Blocker detection rules: test execution hangs >2min, integration endpoint unavailable, fixture setup fails, environment instability detected. Auto-escalate immediately; do NOT retry silently.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\test-management\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: test-planning

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: test-planning
- description: "Create formal, ISQTB-compliant Test Plans (ISO/IEC/IEEE 29119) for any TMS: Jira Xray, Jira Native, Azure DevOps, or Notion. Design manual test cases, establish traceability to acceptance criteria, and produce production-ready Test Plan artifacts that can be immediately uploaded to your TMS or cached locally for fictional HU projects."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- complementary_categories: [tms, issue-tracker, qa-planning]
- compact_rules: |
- - ISQTB Foundation Level compliant: Test Plan is a formal 10-section document (Identification, Scope, Objectives, Approach, Resources, Schedule, Test Items, Deliverables, Entry/Exit Criteria, Risks) that GROUPS test cases and establishes strategy, distinct from individual Test Cases (TC) and Acceptance Test Plans (ATP). A Test Plan is REQUIRED for formal QA governance; ATP is OPTIONAL per story.
- - Agnóstic across TMS: same YAML format, same workflow, different export Adapters (Jira Xray Test Plan, Jira Native custom issue type, Azure DevOps Test Plan object, Notion database entry). No hardcoded TMS names. Configuration lives in project.yaml tracker.provider.
- - Fictional HU support: Test Plans with @fictional('ID') create NO TMS artifacts, cache locally at .context/business/fictional-test-plans/<hu-id>/, and seamlessly migrate to real TMS when re-run with a real Story key.
- - Manual TC design is baked in (precondition + steps with expected results + data). Derive via test-design-doctrine (EP, BVA, State-Transition per AC or risk assessment). Classification: Candidate (automate), Manual (human-only), Deferred (no test, strategy doc only).
- - Integration: reads existing TC ids from test-documentation (if any), links them to Test Plan; feeds Candidate TCs downstream to test-automation; outputs master traceability matrix (Story AC ↔ Test Cases ↔ Risks).
- - Phase 0 resume check (per agentic-qa-core session-management.md) MANDATORY. HU_TYPE detection before phase 0 (real vs fictional). No TMS operations for fictional HU.
- ---
- **NEVER invoke `/sdd-*` skills from this workflow.** Test Planning is self-contained and does not chain SDD. If you need to refactor test-design patterns or test-data fixtures, exit this skill first and invoke `/framework-development` — which itself runs Plan → Code → Verify natively.
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\test-planning\SKILL.md` · phase: `unknown` · extraction strategy: B

---

## Skill: xray-cli

**Purpose**: (no description in frontmatter)

**Compact Rules**:
- ---
- name: xray-cli
- description: "Xray Cloud test management via `bun xray` CLI: create/list tests, manage test executions and plans, import JUnit/Cucumber/Xray JSON results, update run statuses, back up and restore projects, link defects. Triggers on: create a test in Xray, import test results to Xray, list Xray executions, update run status, backup Xray project, restore Xray tests, link defect to run, sync tests, Xray auth login. Do NOT use for: writing automated tests (test-automation); documenting test cases or ROI analysis (test-documentation); running CI regression suites (regression-testing); browser automation (playwright-cli)."
- license: MIT
- compatibility: [claude-code, copilot, cursor, codex, opencode]
- allowed-tools: Bash(bun xray:*)
- complementary_categories: [tms]
- ---
- This skill owns `[TMS_TOOL]` **only in Modality jira-xray** (Jira Cloud + Xray plugin installed). Before invoking any command from this skill:
- 1. Confirm the project is in Modality jira-xray. Resolution logic lives in `test-documentation/SKILL.md` §Phase 0.
- 2. If the project is in Modality jira-native (no Xray plugin) -> **do not use this skill**. Instead, load `/acli` — TMS operations map to native Jira issues (see `test-documentation/references/jira-setup.md`).
- Agents arriving here from a `[TMS_TOOL] ...` pseudocode block without having resolved modality first should pause and consult the modality resolver before proceeding.
- bun xray auth status
- bun xray auth login --client-id ABC123 --client-secret xyz789
- bun xray test list --project DEMO
- (truncated — read full SKILL.md for the rest)

**Read full SKILL.md when**: the compact rules above are insufficient (e.g. novel scenario, debugging, or the briefing tells you to load the full skill).

> Source: `.agents\skills\xray-cli\SKILL.md` · phase: `unknown` · extraction strategy: B
