---
name: game-testing
description: "Plan, design, and execute game testing strategies across mechanics, progression, multiplayer, AI, and security. Covers Web, Mobile, Console engines (Unity/Unreal/Godot). Use for: test planning across game systems, designing test cases for gameplay mechanics, testing progression/save systems, multiplayer networking validation, AI behavior verification, performance profiling, cheat detection and security hardening. Derives from ISTQB GA and OWASP Gaming Security. Do NOT use for: building game assets (use game-dev), running full regression suites (use regression-testing), or documenting test results in Jira (use test-documentation)."
license: MIT
compatibility: [claude-code, copilot, cursor, codex, opencode]
complementary_categories: [testing-game, testing-multiplayer, testing-security, testing-performance]
---

## Forbidden invocations

**NEVER invoke `/sdd-*` skills from this workflow.** SDD is an optional user-installed ceremony; this skill ships self-contained and does not chain SDD under any condition. If you need to refactor game-testing components, fixtures, or test frameworks, exit this skill first and invoke `/framework-development`.

This boundary is mechanical, not advisory: `scripts/lint-skills.ts` rejects any `/sdd-` mention outside this section. See `.agents/skills/agentic-qa-core/references/skill-composition-strategy.md` §4.

# Game Testing — Plan, Design, Execute, Report

Design and execute comprehensive game testing across mechanics, progression, multiplayer, AI, and security systems. Four phases, always in this order: **Plan → Design → Execute → Report**.

Game testing spans multiple domains — each with distinct risk profiles and test strategies. This skill unifies them under a single test-architecture doctrine derived from ISTQB GA (General Acceptance) and OWASP Gaming Security.

---

## Dependencies

Requires `agentic-qa-core`. Loads on demand:

- `agentic-qa-core/references/test-design-doctrine.md` — **MANDATORY before planning test cases.** Governs the 1:N derivation from acceptance criteria, formal-technique triggers (EP, BVA, State-Transition), and floor-not-ceiling coverage model.
- `agentic-qa-core/references/briefing-template.md`, `agentic-qa-core/references/dispatch-patterns.md`, `agentic-qa-core/references/stage-gates.md`, `agentic-qa-core/references/adr-doctrine.md` — cited inline by the sections that use them.
- **Game-testing-specific references** (companion to this skill):
  - `game-test-patterns.md` — edge cases, regression patterns per game system
  - `game-security-testing.md` — cheat detection, anti-tampering, save-data integrity

**Complementary skills** (do NOT invoke from this skill; user loads independently):
- `/test-automation` — when writing automated game tests (KATA-compliant)
- `/test-documentation` — when documenting test cases in Jira
- `/quality-metrics` — when aggregating game test results into dashboards

---

## Compact Rules

**Game-testing domain scope (binding — full canon: references/):**

- **Mechanics testing** covers input (keyboard/gamepad/touch), collision detection, physics, animation states, and edge cases (boundary conditions, rapid input, lag).
- **Progression testing** validates save/load state (persistence, data integrity), unlock systems, level transitions, economy (resources, pricing, balance), and soft-reset scenarios.
- **Multiplayer testing** probes network lag, synchronization (position, state, animation), cheating (speed hacks, teleporting, duplicate items), and latency tolerance.
- **AI testing** exercises behavior trees, difficulty tuning, fairness (win rate vs player skill), pattern detection, and difficulty-scaling edge cases.
- **Performance testing** measures FPS (frames-per-second consistency), memory profiling (heap growth, leaks), battery drain, and thermal throttling.
- **Security testing** detects save-data tampering, client-side validation bypass, input injection, and unauthorized progression.

**Coverage model** (extend ISTQB GA):

- All acceptance criteria covered (floor).
- System interactions: mechanics ↔ progression, progression ↔ multiplayer, multiplayer ↔ AI, AI ↔ performance.
- State transitions: idle → active → pause → resume → exit.
- Network scenarios: latency (0–500ms), packet loss (0–5%), disconnection + reconnect.
- Device variety: processor tiers, RAM tiers, GPU variants.

**Test data & fixture strategy:**

- Progression state (save files): create via game client → version-control → load as fixture.
- Multiplayer simulation: use game client + bot/mock server + network throttling.
- Performance profiling: frame-time histograms (p50/p95/p99), memory snapshots at T0/T-active/T-cleanup.

**Derived test cases** (1:N explosion on risk, not just 1:1 AC):

- Per game system (mechanics, progression, multiplayer, AI) apply 1:N expansion per `agentic-qa-core/references/test-design-doctrine.md`.
- Parametrize device + network scenarios (no separate TC per device; one TC parameterized by device-profile).
- BVA mandatory on numeric ranges (level caps, cooldown timers, damage values, spawn counts).

**Read full SKILL.md when**: designing game test architecture, choosing test frameworks per engine, or applying the Phase 3 review checklist.

---

## Subagent Dispatch Strategy

This skill follows `agentic-qa-core/references/orchestration-doctrine.md` (mandatory subagent dispatch) AND `agentic-qa-core/references/session-management.md` (Phase 0 resume check, plan-first persistence at `.session/game-testing/<scope>/`).

| Stage | Pattern | Subagent role |
|-------|---------|---------------|
| Plan | Single | one Plan subagent writes test plan + test-case matrix |
| Design | Sequential | one Design subagent per game system (mechanics/progression/multiplayer/AI/performance/security); returns designed TCs |
| Execute | Parallel | multiple Execute subagents run test cases in parallel (by system + device profile) |
| Report | Single | one Report subagent aggregates results, calculates metrics, produces dashboard |

- **On any Execute failure**: STOP, return the failing test report verbatim to the user, do NOT auto-fix. See `agentic-qa-core/references/orchestration-doctrine.md`.
- **MANDATORY context doc for Plan + Design briefings**: include game project structure (engine, game settings, fixture data) in the "Context docs" component.

---

## Inputs — read these first, in this order

**Canonical reading order for any AI starting cold on a game-testing workflow.**

1. **Game project structure** — engine type (Unity/Unreal/Godot), game settings (difficulty levels, network modes), fixture data (save files, test accounts).
2. **ISTQB GA § Game Testing** — formal test-design doctrine (in references/).
3. **Game engine testing toolkit** — Unity: TestFramework + Netcode; Unreal: Gauntlet + Replication Graph; Godot: GutTest + MultiplayerAPI.
4. **Acceptance criteria** (per system: mechanics, progression, multiplayer, AI, performance) — read from design spec or epic.
5. **Device/platform matrix** — target devices, memory/GPU tiers, network conditions.
6. **Performance baselines** — target FPS, memory budget, battery drain threshold.
7. `.env` — test-user credentials, API endpoints, multiplayer server addresses.

---

## Readiness Preflight Gate (MANDATORY — runs before Phase 0)

> Full doctrine: `agentic-qa-core/references/preflight-gate.md`. Runs FIRST, before the resume check. Surfaces gaps + REDs as ONE checklist; self-fix with approval.

| Capability | Need | Why here |
|---|---|---|
| Game project accessible | REQUIRED | Cannot test a game you cannot build/run. Probe engine setup signals (build succeeds, editor opens). |
| Test framework installed | REQUIRED | Unity: TestFramework + test runner. Unreal: Gauntlet + editor tests. Godot: GutTest. Probe in CI. |
| Device/emulator availability | SCOPE — mobile/console | Mobile: Android emulator or iOS Simulator reachable. Console: dev kit networked or emulated. |
| Network throttling tools | SCOPE — multiplayer | Linux/Mac: `tc` (traffic control). Windows: Clumsy / NetLimiter. Docker: container network. |
| Save-file fixtures | SCOPE — progression testing | Save files version-controlled (`.context/game-test-fixtures/`). Valid per engine (Unity: `.save`, Unreal: `.sav`, Godot: `.tres`). |
| Performance profiler | SCOPE — performance testing | Unity: Profiler + Frame Debugger. Unreal: Insights. Godot: Monitor + Output Dockers. |

After the gate clears, continue to Phase 0.

---

## Phase 0 — Resume check (MANDATORY, inline)

Before picking the planning scope, run the session resume contract from `agentic-qa-core/references/session-management.md` §4:

1. Determine the prospective `<scope>` from the invocation context (game system: mechanics/progression/multiplayer/AI/performance/security, or epic).
2. Check `.session/game-testing/<scope>/progress.md`.
3. If it does NOT exist → proceed to scope picker + Phase 1.
4. If it DOES exist:
   - Read `plan.md` (thin index) + the tail of `progress.md`.
   - Surface to the user: last completed phase (Plan / Design / Execute / Report) + next phase + open findings.
   - Offer **resume / restart / abort**. On `restart`, archive to `.session/.archive/`.

Phase 0 is inline (no subagent). It runs in <1 minute.

---

## Pick the planning scope first

Game testing is **per-system** or **per-epic**:

- **System scope** (mechanics, progression, multiplayer, AI, performance, security) — test one game system in depth.
- **Epic scope** (feature release, new level, story campaign) — test all systems affected by the epic.

Ask the user to specify scope if ambiguous.

---

## Phase 1 — Plan (MANDATORY, Single subagent)

**Deliverables**: `test-plan.md` + `test-case-matrix.md` (persisted at `.session/game-testing/<scope>/` and `.context/game-testing/<scope>/`).

**Subagent prompt structure** (briefing template):

1. **Goal**: Write a test plan for game system `<scope>` covering `<game-title>` (`<engine>`).
2. **Context docs**: game spec + acceptance criteria per system + device matrix + performance baselines.
3. **Standards**: ISTQB GA game-testing doctrine + `game-test-patterns.md` + `game-security-testing.md`.
4. **Skills to load**: agentic-qa-core (test-design-doctrine).
5. **Exact instructions**: (a) Derive 1:N test cases per AC using EP/BVA/State-Transition per doctrine; (b) parametrize by device/network scenario; (c) identify high-risk interactions (system ↔ system); (d) run Test-Design Checklist; (e) produce matrix (TC ID, title, AC mapped, risk, technique, device/network profile, expected duration).
6. **Report format**: `test-plan.md` (prose) + `test-case-matrix.md` (CSV or table).
7. **Rules**: Cite `agentic-qa-core/references/test-design-doctrine.md` before proposing any TC. Never invent risks outside the spec.

After Plan completion, record progress checkpoint: `Phase 1 ✓ — test-plan.md + test-case-matrix.md produced.`

---

## Phase 2 — Design (MANDATORY, Sequential subagent per system)

**Deliverables**: Test cases written per system (mechanics, progression, multiplayer, AI, performance, security). Each system gets one Design subagent. Produced artifacts: `tests/<system>/{feature}.test.ts` (or engine-native format).

**Dispatch**: one Sequential subagent per system. Systems without an AC scope (e.g., security testing when only mechanics TCs are in scope) are skipped.

**Subagent prompt** (briefing template):

1. **Goal**: Write `<N>` test cases for game system `<system>` (mechanics/progression/multiplayer/AI/performance/security) in `<engine>` format.
2. **Context docs**: test-case-matrix.md (filtered to this system) + engine-native test examples + `references/` (patterns + security guidance).
3. **Standards**: KATA or engine-native architecture + parametrization rules.
4. **Exact instructions**: (a) For each TC in the matrix: write precondition + action + assertions; (b) parametrize device/network profiles; (c) use engine-native assertions (frame timing, memory metrics, network simulation); (d) cite `game-security-testing.md` for any cheat-detection TC.
5. **Report format**: list of written TCs (TC ID + filename + 1-line summary per file).
6. **Rules**: Do NOT run tests yet (Phase 2 = design only). Do NOT modify test-case-matrix.md.

After Design completion per system, record: `Phase 2 ✓ — <system> TCs designed.`

---

## Phase 3 — Execute (MANDATORY, Parallel subagents per system)

**Deliverables**: Test-execution results (pass/fail, performance metrics, defect reports). Run test suites in parallel by system + device profile.

**Dispatch**: Parallel subagents, one per (system, device-profile) pair. Example: (mechanics, phone-low-end), (multiplayer, network-high-latency), (performance, console-base), etc.

**Subagent prompt** (briefing template):

1. **Goal**: Execute `<N>` TCs for game system `<system>` on device profile `<device>` (or network profile `<network>`).
2. **Context docs**: test suite code + game build + device/network fixtures + performance baselines.
3. **Exact instructions**: (a) Build game for target engine + device; (b) Run test suite with profiler enabled; (c) Capture frame times, memory snapshots, defect screenshots; (d) Log all failures + timings; (e) Produce a TSV: TC-ID, Result (PASS/FAIL), Duration (ms), Metrics (FPS, Memory, etc.), Defect-ID (if fail).
4. **Report format**: `test-execution-report.md` (prose) + `execution-metrics.tsv` (machine-readable).
5. **Rules**: Do NOT auto-fix failing tests. Return failing TC ID + actual output + expected output verbatim.

Aggregate all parallel subagent results and record: `Phase 3 ✓ — <N> TCs executed, <X> passed, <Y> failed.`

---

## Phase 4 — Report (MANDATORY, Single subagent)

**Deliverables**: Quality dashboard + recommendations.

**Subagent prompt** (briefing template):

1. **Goal**: Aggregate game-testing results and produce a quality report.
2. **Context docs**: all execution reports + test-case-matrix.md.
3. **Exact instructions**: (a) Calculate pass rate, defect density (by severity), device-coverage %; (b) Identify systemic failures (e.g., all multiplayer TCs fail on high-latency); (c) Recommend TC regression candidates; (d) Produce HTML dashboard (metrics + charts + drill-down links).
4. **Report format**: `game-quality-report.html` + `game-quality-report.md` (markdown summary).

After Report completion, record: `Phase 4 ✓ — quality dashboard produced.`

---

## Success Criteria

A game-testing workflow is **complete** when all four phases are done AND:

- ✓ Phase 1 (Plan) produced a test-case-matrix mapping each AC to 1+ TCs + risk/technique/device-profile.
- ✓ Phase 2 (Design) produced engine-native or KATA-compliant TC code.
- ✓ Phase 3 (Execute) ran all TCs on every target device + network profile.
- ✓ Phase 4 (Report) published a quality dashboard with pass rate, device coverage, and defect severity breakdown.
- ✓ All defects from Execute are filed + linked to failing TCs (if using external TMS).

---

## Common Pitfalls

- **Skipping Phase 1** (jumping straight to code). TCs not grounded in AC coverage → incomplete risk coverage.
- **Not parametrizing device/network profiles** (writing separate TCs per device). Test-case explosion → maintenance burden.
- **Ignoring system-to-system interactions** (testing mechanics in isolation). Progression + Multiplayer bugs missed.
- **Performance testing as afterthought** (measuring FPS in Phase 3, not Phase 1). Late discovery of frame-time SLA violations.
- **Security testing as manual checklist** (not automated). Regression on cheat-detection = shipped exploits.

See `references/` for detailed edge cases + patterns per game system.

---

## Engine-Specific Toolchain Setup

Each game engine has distinct testing frameworks and profiling tools. Configure before Phase 0:

### Unity (2022 LTS+)

**Install + configure**:
```bash
# Via Package Manager (Editor > Window > TextMesh Pro > Import TMP Examples)
# Manual: add com.unity.test-framework@1.1.x to manifest.json
# Run tests: Window > Test Framework > Run All in Player mode (IL2CPP)
```

**Profiling toolkit**: Profiler Window + Frame Debugger (CPU/GPU frame breakdown)

**Multiplayer**: Unity Netcode for GameObjects + Transport (Netcode.Samples.BasicNetworking)

**Metrics capture**: `Application.systemMemoryUsageRemaining`, `Time.deltaTime` histograms

### Unreal Engine 5+

**Install + configure**:
```bash
# Gauntlet (bundled with engine): Binaries/Win64/Gauntlet.Exe
# Automation Framework: Edit > Automation to discover / run tests
# Build for testing: UnrealBuildTool -Target=<ProjectName>Editor -Platform=Win64 -Configuration=Development
```

**Profiler toolkit**: Unreal Insights (Trace system), RenderDoc for GPU capture

**Multiplayer**: Replication Graph, FNetworkSimulationModel (network simulation)

**Metrics capture**: `FPlatformMemory::GetStats()`, `FDeltaTimeController`

### Godot 4.x

**Install + configure**:
```bash
# GutTest addon: install via AssetLib or git clone to addons/
# Enable: Project > Project Settings > Tests > GutTest > Enabled
# Run: ./godot --headless --script addons/gut/gut_cmdline.gd
```

**Profiler toolkit**: Monitor dock (Performance + Frame Time graphs), Profiler.gd

**Multiplayer**: MultiplayerAPI + SceneTreeReplicator (built-in node replication)

**Metrics capture**: `OS.get_static_memory_usage()`, `Engine.get_frame_information()`

---

## Defect Classification for Games (Extended ISTQB)

Beyond standard severity (Critical, Major, Minor, Trivial), game defects are classified by impact:

| Category | Examples | Severity mapping | Test phase |
|----------|----------|------------------|-----------|
| **Progression blocker** | Cannot advance past level N, save corrupted, unlock impossible | Critical | Phase 2–3 (Design → Execute) |
| **Multiplayer desync** | Position mismatch, duplicate items, player desync >500ms | Critical | Phase 3 (Execute on network profiles) |
| **Cheat vulnerability** | Speed hack not detected, save tampering accepted, invincible cheat | Critical | Phase 2–3 (Security testing) |
| **Performance regression** | FPS drops below target, memory leak (>10MB/min), battery drain >50% per hour | Major | Phase 3 (Performance Execute) |
| **Mechanic glitch** | Collision clipping, animation jitter, incorrect damage calc | Major | Phase 2–3 (Mechanics testing) |
| **UX friction** | Confusing control mapping, menu unresponsive, input latency >100ms | Minor | Phase 3 (optional Execute) |
| **Audio/visual flaw** | Missing sound effect, texture flickering, particle clipping | Minor | Phase 3 (optional Execute) |
| **Cosmetic** | Typo in achievement name, UI text misaligned | Trivial | Phase 4 (not critical for Report) |

**Escalation rule**: Any Critical defect blocks Release Gate (Phase 4 Report cannot recommend "READY").

---

## Coverage Checkpoints per Phase

### Phase 1 (Plan) Gate

Before advancing to Phase 2, verify:

- [ ] Test-case-matrix has 1:N coverage (minimum 2 TCs per AC; exception requires justification)
- [ ] Device matrix covers: mobile (low-end + high-end), console (base + pro), PC (if applicable)
- [ ] Network profiles include: 0ms, 100ms, 300ms latency; 0%, 1%, 5% packet loss; disconnect scenarios
- [ ] High-risk interactions identified (mechanics ↔ progression, multiplayer ↔ security)
- [ ] Performance baseline set for target device (target FPS, memory budget, battery threshold)
- [ ] Security TCs planned (at minimum: save tampering, cheat detection, input validation)

**Pass criteria**: test-case-matrix complete + peer-reviewed by a second tester

### Phase 2 (Design) Gate

Before advancing to Phase 3, verify per system:

- [ ] All TCs in matrix have code implementations (TC files exist + match matrix IDs)
- [ ] Parametrization applied: device/network profiles → test parameters (no TC duplication per device)
- [ ] Engine-specific fixtures configured (save-file fixtures, mock servers, network throttling)
- [ ] Assertions use engine-native APIs (not generic sleep-waits; frame-time profiling active)
- [ ] Security TCs include server-side validation checks (not client-only assertions)

**Pass criteria**: 0 compile errors + all TC parameters resolve to valid fixture data

### Phase 3 (Execute) Gate

Before aggregating into Phase 4, verify:

- [ ] All target device profiles executed (no skipped profiles without documented reason)
- [ ] All network profiles executed (no skipped profiles without documented reason)
- [ ] Execution log includes: TC ID, Result (PASS/FAIL), Duration, performance metrics (FPS, memory, network latency)
- [ ] Critical defects filed + linked to failing TC (if TMS in use)
- [ ] No "flaky" tests (same TC pass + fail on consecutive runs without code change)

**Pass criteria**: Pass rate ≥90% OR all failures have documented root-cause analysis

### Phase 4 (Report) Gate

Before marking workflow complete, verify:

- [ ] Dashboard includes: pass rate breakdown per system, defect density, device-coverage heatmap
- [ ] Regression risk assessment: list of TCs recommended for continuous regression-testing
- [ ] Performance summary: p50/p95 frame times, memory profiles, battery drain (if applicable)
- [ ] Release gate decision (GO/NO-GO) based on: pass rate >85% AND no unresolved Critical defects

**Pass criteria**: Dashboard published + Release gate status decided

---

## Integration with Test Documentation & TMS

Game testing artifacts integrate with `/test-documentation` via TMS (Jira, Xray, etc.):

**Artifact handoff**:
1. Phase 1 (Plan) → test-case-matrix.md → publish to Jira as Epic's Test Cases
2. Phase 2 (Design) → `.test.ts` files → sync via `/test-documentation` with status "Candidate" (not yet automated)
3. Phase 3 (Execute) → execution-metrics.tsv → import test results into TMS (Xray run results, pass/fail counts)
4. Phase 4 (Report) → game-quality-report.md → publish to Jira as Epic summary comment

**Optional**: If using `/test-automation` for automated TC coding after Phase 2, load that skill with the test-case-matrix as input.

---

## Device Profile Matrix (Reference)

Use this table to parametrize TCs across device tiers (no separate TC per device; parametrize one TC):

| Device category | Example | RAM | GPU | CPU | Constraints |
|-----------------|---------|-----|-----|-----|-------------|
| **Mobile Low-end** | Moto G9, iPhone SE | 3GB | Mali-G70, A12 | ARM8 2× 1.8GHz | Battery drain critical |
| **Mobile High-end** | Pixel 7 Pro, iPhone 15 | 12GB | Adreno 8, A17 | ARM8 4× 3.2GHz | Thermal throttling possible |
| **Console Base** | PS5, Xbox Series S | 16GB | RDNA2 10TF, RDNA2 4TF | 8-core Zen2 | Fixed performance target |
| **Console Pro** | PS5 Pro, Xbox Series X | 16GB | RDNA2 16TF, RDNA2 12TF | 8-core Zen2 | 4K 60FPS / 1440p 120FPS target |
| **PC (Low-end)** | GTX 1050, i5-8400 | 8GB | GTX 1050 (2GB) | 6-core 3GHz | Highly variable; test on min-spec |
| **PC (High-end)** | RTX 4090, i9-14900K | 32GB+ | RTX 4090 (24GB) | 24-core 6GHz | Test on recommended spec |

---

## Network Condition Profiles (Reference)

For multiplayer TCs, parametrize network conditions (one TC, multiple network-profile runs):

| Condition | Latency (ms) | Packet Loss | Bandwidth | Use case |
|-----------|--------------|-------------|-----------|----------|
| **LAN (baseline)** | 0–5 | 0% | >100 Mbps | Local co-op, dev testing |
| **Local Network** | 10–50 | <0.1% | >50 Mbps | Home WiFi, regional servers |
| **Continental** | 50–150 | <1% | >10 Mbps | Same-continent multiplayer |
| **Intercontinental** | 150–300 | 1–2% | 5–10 Mbps | Global multiplayer, permadeath games risky |
| **High-latency** | 300–500 | 2–5% | <5 Mbps | Satellite, remote regions (roguelike-style acceptable) |
| **Disconnect** | Varies | N/A | 0 | Reconnect handling, timeout validation |

---

## Related Skills

- **`/test-automation`** — write KATA-compliant tests once game-testing designs TCs. Load after Phase 2 Design is done.
- **`/test-documentation`** — document game TCs in Jira. Load after Phase 1 Plan or Phase 2 Design.
- **`/quality-metrics`** — aggregate all game-test results into executive dashboards. Load after Phase 4 Report.
- **`/regression-testing`** — run game TCs on every build. Load independently for continuous validation.

---

