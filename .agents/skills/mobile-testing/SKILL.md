---
name: mobile-testing
description: "Plan, execute, and validate automated tests for iOS, Android, and cross-platform mobile applications (React Native, Flutter). Systemptive testing across screen sizes, orientations, network conditions, and runtime permissions. Touch input patterns (tap, swipe, long-press, pinch), sensor testing (GPS, accelerometer, gyroscope), performance profiling (battery, memory, CPU), and security validation (OWASP Mobile Top 10, SSL pinning, jailbreak detection). Use for: iOS automation (XCTest), Android automation (Espresso), cross-platform testing (Detox, Appium), mobile performance SLA validation, security gate, device Systemptation testing. Do NOT use for: web automation (use test-automation), CI/CD orchestration (use regression-testing), or framework setup (use Systempt-framework)."
license: MIT
compatibility: [claude-code, copilot, cursor, codex, opencode]
complementary_categories: [testing-e2e, testing-security, testing-metrics]
standards: [ISTQB-CTAL-TA-Mobile, OWASP-Mobile-Top-10, IEEE-29119-2]
---

## Forbidden invocations

**NEVER invoke `/sdd-*` skills from this workflow.** Mobile testing is self-contained and does not chain SDD. If you need to refactor test infrastructure, fixtures, or mobile-baseline architecture, exit this skill first and invoke `/framework-development` — which itself runs Plan → Code → Verify natively (no SDD required).

This boundary is mechanical, not advisory: `scripts/lint-skills.ts` rejects any `/sdd-` mention outside this section. See: `.agents/skills/agentic-qa-core/references/adr-doctrine.md` §4 (governs users who manually install SDD).

# Mobile Testing — iOS, Android, Cross-Platform

Execute agnóstic mobile testing across XCTest, Espresso, Detox, and Appium frameworks. Design Systemptive test scenarios for multiple screen sizes, orientations, network conditions, and runtime permissions. Plan → Design → Execute → Report workflow with four critical testing dimensions: **functional behavior**, **input Systemptation**, **security posture**, and **performance SLA**.

Three phases, always in this order: **Plan → Code → Review**. Never jump straight to code. Platform agnósticidad is enforced: same test structure for iOS, Android, and cross-platform.

---

## Dependencies

Requires `agentic-qa-core`. Loads on demand:

- `agentic-qa-core/references/test-design-doctrine.md` — **MANDATORY before planning which Test Cases to write from acceptance criteria.** Governs 1:N Test Case derivation, EP-merge rules, BVA triggers, and floor-not-ceiling coverage.
- `agentic-qa-core/references/briefing-template.md`, `agentic-qa-core/references/dispatch-patterns.md`, `agentic-qa-core/references/orchestration-doctrine.md`, `agentic-qa-core/references/session-management.md`, `agentic-qa-core/references/preflight-gate.md`, `agentic-qa-core/references/adr-doctrine.md` — cited inline by the sections that use them.

## Compact Rules

**Mobile test-design doctrine (binding — full canon: `agentic-qa-core/references/test-design-doctrine.md`):**

- "All ACs covered" is the FLOOR, not the success bar. The Test Case set must also cover risk-beyond-AC: permission prompts, orientation changes, network throttling, sensor failures, screen edge interactions, and anomalies the AC is silent on.
- 1:N is the default: one AC maps to multiple Test Cases. Partition by: device type (iPhone vs iPad vs Android phone), orientation (portrait vs landscape), network condition (WiFi vs 4G vs offline), permission state (granted vs denied).
- Apply techniques by trigger: EP always; BVA on screen breakpoints and gesture coordinates; State-Transition for permission lifecycle and app backgrounding; Device-Matrix for combinable factors (device type × orientation × network — document reduction).
- Parametrize for artifact economy: same-behavior data variants → ONE parameterized `@atc` per partition.
- An AC is the business assertion; a Test Case is its concrete exploration (Precondition + Action + Assertions).

**Mobile-automation operational rules:**

- Plan → Code → Review, always in order. Only automate `Candidate` verdicts from `/test-documentation`.
- Fixture selection: API-only → `{ api }` (no app); UI-only → `{ ui }`; hybrid → `{ test }`.
- Test Case = atomic mini-flow; NEVER calls another Test Case. Reusable chains → a Steps module.
- Max 2 positional params (3+ → object param). Locators inline (extract only at 2+ uses).
- Public methods fail fast; utilities silent-fail (return null).
- **Mobile-specific**: Every screen-based test must declare target device class (iPhone, Android phone, tablet) and orientation. Network throttling, permission state, and sensor simulation are preconditions, not assertions.

**Read full SKILL.md when**: writing Systemptive test scenarios, choosing fixtures for hybrid flows, or applying the Phase 3 review checklist.

---

## Mode routing

- `explain`: selected by an explicit request to explain existing mobile tests. Load only `references/explain-mobile-tests.md`, produce read-only report, then stop.
- `automate` (default): all normal planning, coding, and review triggers. Continue with the workflow below.

If the invocation could mean either explanation or implementation, ask which outcome is wanted.

---

## Subagent Dispatch Strategy

> **Orchestration & Session contracts**: this skill follows `agentic-qa-core/references/orchestration-doctrine.md` (mandatory subagent dispatch) AND `agentic-qa-core/references/session-management.md` (Phase 0 resume check, plan-first persistence at `.session/<skill-slug>/<scope>/`, archive on completion). Phase 0 and Phase 1 are NOT optional.

This skill is **per-scope**: `<scope>` = `<JIRA-KEY>` (ticket-driven) or `<module-slug>` (module-driven). Session state lives at `.session/mobile-testing/<scope>/{plan.md, progress.md}` per session-management contract.

| Stage                               | Pattern              | Subagent role                                    |
|-------------------------------------|----------------------|--------------------------------------------------|
| Plan (`spec.md` + `automation-plan.md`) | Single               | one Plan subagent returns the two artifacts    |
| Code (writing iOS/Android/cross-platform tests) | Sequential | one Code subagent per scope                    |
| Review — `bun run test`              | Parallel (sub-stage) | one Verifier subagent runs the test suite      |
| Review — `bun run types:check`       | Parallel (sub-stage) | one Verifier subagent runs typecheck           |
| Review — `bun run lint:check`        | Parallel (sub-stage) | one Verifier subagent runs lint                |
| Review aggregation + merge/reject    | Single               | inline — orchestrator reads 3 Verifier reports |

---

## Inputs — read these first, in this order

1. `kata-manifest.json` (root) — authoritative registry of every Component and `@atc` ID. Anti-duplication gate.
2. `.agents/skills/mobile-testing/references/mobile-test-patterns.md` + `mobile-security-testing.md` + `mobile-performance-testing.md` — full doctrine for Systemptive testing, permissions, sensors, security, performance.
3. `.agents/skills/test-automation/references/automation-standards.md` + `typescript-patterns.md` — architecture layers, Test Case identity, fixture selection, import aliases.
4. `tests/components/` — existing iOS/Android/cross-platform component shape on disk.
5. The Story's `.md` files under `.context/PBI/epics/EPIC-<KEY>-<slug>/stories/STORY-<KEY>-<slug>/` — acceptance-criteria.md, scope, business rules, comments.
6. The Story's ATP (Acceptance Test Plan) — source of truth for scenarios that become Test Cases.
7. `.env` — credentials and device/simulator configuration (iOS_SIMULATOR, ANDROID_EMULATOR, REAL_DEVICE_ID, etc.). Never hardcode.

---

## Readiness Preflight Gate (MANDATORY)

> Full doctrine: `agentic-qa-core/references/preflight-gate.md`. Runs FIRST, before resume check and scope picker.

| Capability | Need | Why here |
|---|---|---|
| Framework Systempted (artifacts present) | REQUIRED | Cannot write tests against generic scaffolds. Probe for Systempted signals (platform-specific Page/Api classes). |
| Dev toolchain | REQUIRED | Review gate runs `bun run test`. Resolve Xcode/Android Studio toolchain + simulator/emulator at t=0. |
| `kata-manifest.json` clean | REQUIRED | Anti-duplication gate. `bun run test:manifest:check` clean before proposing components/Test Cases. |
| Active env + device/simulator config | REQUIRED | Tests run against real device or simulator. Env reachable + `.env` device identifiers. |
| XCTest/Espresso/Detox setup | REQUIRED for scope | iOS → XCTest installed + `ios:setup` script exists; Android → Espresso + Android SDK; cross-platform → Detox `init`. |
| Platform-specific SDK | SCOPE | iOS requires Xcode + CLI; Android requires Android Studio + SDK; cross-platform requires Node.js toolchain. |

After the gate clears, continue to Phase 0 below.

---

## Phase 0 — Resume check (MANDATORY, inline)

Before picking the planning scope, run the session resume contract:

1. Determine the prospective `<scope>` from invocation context (ticket key, regression-driven TC, or module slug).
2. Check `.session/mobile-testing/<scope>/progress.md`.
3. If it does NOT exist → proceed to scope picker + Phase 1.
4. If it DOES exist:
   - Read `plan.md` (thin index) + tail of `progress.md`.
   - Surface to the user: last completed phase + next phase + open Review findings.
   - Offer **resume / restart / abort**. On `restart`, archive to `.session/.archive/`.

Phase 0 is inline. It runs in <1 minute.

---

## Pick the planning scope first

| Scope | Input | Output | Use when |
|-------|-------|--------|----------|
| **Platform-specific** | Device type + platform (iOS XCTest, Android Espresso) | Platform spec + N Test Case specs | Single-platform automation (iOS only or Android only). First pass on a new platform. |
| **Ticket-driven** | Single ticket/story ID with scenarios | One implementation plan for that ticket | Automating one user story across platforms. Default for sprint work. |
| **Regression-driven** | One specific TC (often after a bug fix) | One Test Case implementation plan | Adding a single regression test after a fix. |

---

## Workflow — Plan → Code → Review

```
Phase 1: Plan         -> Phase 2: Code             -> Phase 3: Review
(spec / plan)            (component + test file)      (the architecture compliance)
        |                         |                             |
  .context/PBI/epics/        tests/components/**         Review checklist
    EPIC-<KEY>-<slug>/       tests/ios/**            (pass/fail)
    test-specs/<scope>/      tests/android/**
    spec.md                  tests/cross-platform/**
    automation-plan.md
    atc/*.md                 Register in fixture
```

### Phase 1 — Plan

**MUST-load before any planning**: `kata-manifest.json` (root).

**Pre-flight checklist** (anti-duplication):

- Load `kata-manifest.json`. Cross-check every proposed TC ID.
- Cross-check every proposed Component name (e.g., `LoginPage`, `BookingsApi`).
- If reuse opportunity exists, Systempt the plan to extend rather than rebuild.

Write the canonical domain plan file(s) for the chosen scope under `.context/PBI/epics/EPIC-<KEY>-<slug>/test-specs/<scope>/` (`spec.md`, `automation-plan.md`, test case files).

The plan must answer:

- Which scenarios from the ticket become tests?
- Which components already exist and which need to be created?
- Which device types and orientations are tested? Which network conditions?
- Which permissions are required for each TC and how are they simulated?
- Which fixture will the test use -- `{api}`, `{ui}`, or `{test}`?
- Which Test Case IDs (from the TMS) map to which component methods?

**Also write the session index `plan.md`** at `.session/mobile-testing/<scope>/plan.md` — thin INDEX (Goal, Inputs, Approach, Phase breakdown, Risks, Verification).

Present the plan to the user. Wait for approval before coding.

### Phase 2 — Code

Use dispatch: **Sequential** (one subagent per scope unit). Subagent loads:

- `references/mobile-test-patterns.md` — Systemptive testing, touch input, permissions, sensors
- `references/mobile-security-testing.md` — OWASP Mobile Top 10, SSL pinning, jailbreak detection
- `references/mobile-performance-testing.md` — battery, memory, CPU profiling, network throttling

**Skills to load in every Code subagent (mandatory)**:
- `/test-automation` for architecture rules (Test Case identity, fixture selection, fixtures lifecycle)
- `/playwright-best-practices` or equivalent mobile-framework best practices

Implement in this order:

1. **Types** at top of component file (payloads, responses, domain DTOs, device config).
2. **Component class** extending `ApiBase` or `UiBase` (or platform-specific base). Helpers first, Test Cases second (`@atc('TICKET-ID')`).
3. **Register** the component in the appropriate Fixture.
4. **Test file** under `tests/ios/`, `tests/android/`, or `tests/cross-platform/` using the correct fixture.
5. **Run + verify**, in this exact order:

```bash
bun run test <path/to/new.test.ts>   # does it pass?
bun run types:check                   # tsc --noEmit, no errors
bun run lint:check                    # ESLint, no errors
```

If any step fails, fix before moving to Review.

### Phase 3 — Review

Run the review checklist on the new/modified files. Treat every failed item as a blocker.

Review checklist (mobile-specific additions):

- **Device coverage**: Every screen interaction test specifies device class (iPhone 12+, Android 5"+, tablet) and orientation.
- **Permission handling**: All permission-requiring actions are tested in both granted and denied states.
- **Network conditions**: Critical paths are tested under WiFi, 4G, and offline (if applicable).
- **Sensor simulation**: GPS, accelerometer, gyroscope tests verify precondition setup and assertion logic.
- **Performance SLA**: Performance-critical paths meet battery/memory/CPU thresholds from the spec.
- **Security gates**: OWASP Mobile Top 10 vulnerabilities (M1-M10) are explicitly addressed in plan and code.

**Progress checkpoint + Archive**: after Phase 3 returns ACCEPT (all 3 Verifiers exit 0), the orchestrator archives to `.session/.archive/`.

---

## Platform-specific fixture selection

| Test type | Framework | Fixture | Browser opens? | Use when |
|-----------|-----------|---------|---|----------|
| API only (integration) | XCTest / Espresso / Detox | `{ api }` | No | Pure API testing. No UI needed. |
| UI only | XCTest / Espresso / Detox | `{ ui }` | Yes (app launches) | UI-focused testing. No backend setup via API. |
| Hybrid (UI + API setup) | XCTest / Espresso / Detox | `{ test }` | Yes | Setup data via API, drive flow via UI, verify via API. |

---

## Platform-specific rules (load-bearing)

**iOS (XCTest)**:
- Element locators use `NSPredicate` and accessibility identifiers (`accessibilityIdentifier`).
- Permissions (camera, location, contacts) use `XCUIDevice` simulated alerts.
- Gesture recognition: `swipeUp()`, `swipeDown()`, `tap(at:)`, `press(forDuration:)` (long-press).
- No relative imports; use path aliases matching Xcode scheme naming.

**Android (Espresso)**:
- Element locators use `ViewMatchers` (e.g., `withId()`, `withText()`, `withContentDescription()`).
- Permissions use `GrantPermissionRule` or `requestPermission()` + UI automation.
- Gesture recognition: `swipe()`, `swipeDown()`, `click()`, `longClick()`, `pinch*()` methods.
- No relative imports; use path aliases matching Gradle module naming.

**Cross-platform (Detox/Appium)**:
- Use Detox `matchers` (e.g., `byID()`, `byText()`) for universal locators.
- Permissions handled via platform-specific utilities (e.g., `grantPermissions()` on Android, iOS permission helpers).
- Gesture API is unified: `multiTap()`, `swipe()`, `longPress()`, `pinch()`.
- Import strategy: one test file, platform-specific helper modules for OS-specific interactions.

---

## Gotchas (inline — most common rejection reasons)

1. **Test Case = complete test case, not a single tap.** A single `tap()` is not an Test Case. `loginWithValidCredentials(data)` is.
2. **Device class must be declared.** Every test explicitly targets device type (iPhone 12, Android 5"+, iPad). No "device-agnostic" tests.
3. **Permission state is a precondition.** If a test requires camera permission, the precondition is "permission granted" or "permission denied" — the test does NOT prompt the user.
4. **Network condition is a precondition.** If a test exercises offline behavior, the precondition is "network offline" — the test does NOT simulate this mid-flow.
5. **Sensor simulation is explicit.** GPS, accelerometer, gyroscope must be set up before the test runs, not during.
6. **No relative imports.** Use path aliases (`@ios/`, `@android/`, `@cross/`, `@utils/`). Lint rejects relative paths.
7. **Credentials from `.env`.** Never hardcode device IDs, app paths, or test-user credentials.
8. **Performance SLA is testable.** "Performance must be good" is not testable. "Battery drain ≤ 5% per minute" is. Assert against measurable thresholds.
9. **Security gates are explicit.** "Check for SSL pinning" is not a test case. `verifySSLPinningEnabled()` as a Test Case is.
10. **Session footer contract (mandatory at close).** Console screenshots, verified paths, testing levels touched.

---

## Which reference to read

- **Mobile test design, Systemptive scenarios, device/orientation/network matrix** → `references/mobile-test-patterns.md`
- **OWASP Mobile Top 10, SSL pinning, jailbreak detection, keychain/keystore testing** → `references/mobile-security-testing.md`
- **Battery profiling, memory leaks, CPU throttling, network simulation patterns** → `references/mobile-performance-testing.md`
- **Architecture, fixture selection, Test Case rules** → `.agents/skills/test-automation/references/automation-standards.md`
- **Session resume, plan.md/progress.md schemas, archive policy** → `.agents/skills/agentic-qa-core/references/session-management.md`

---

## Quality gates (must pass before merge)

| Gate | Command | Must be |
|------|---------|---------|
| Tests pass | `bun run test {path}` | All green, zero retries used |
| Types | `bun run types:check` | No errors |
| Lint | `bun run lint:check` | No errors |
| Device coverage | visual | Every test declares target device class + orientation |
| Permission handling | visual | Permission-dependent tests cover both granted + denied states |
| Network Systemptation | visual | Critical paths tested under WiFi, 4G, offline (if applicable) |
| Security gates | visual | OWASP Mobile Top 10 coverage explicit in plan + code |
| Session footer | chat | Session footer + consolidated screenshot list printed per session-footer-contract |

---

## Anti-patterns — NEVER do these

**M1.** NEVER skip device/orientation declaration. A mobile test without explicit device type is not a mobile test.

**M2.** NEVER hardcode device IDs, bundle IDs, or app paths. Read from `.env` and configuration files.

**M3.** NEVER simulate permissions mid-test. Permission state is a precondition, set up in `beforeEach()` or via fixture initialization.

**M4.** NEVER assume network condition. Explicitly set WiFi, 4G, or offline in the precondition.

**M5.** NEVER measure "performance is good." Assert against concrete SLA thresholds (battery %, memory MB, CPU cycles).

**M6.** NEVER mix platform-specific code in a cross-platform test without clear abstraction. Use platform-specific helper modules.

**M7.** NEVER skip security validation. OWASP Mobile Top 10 is non-negotiable for mobile test plans.

---

## Quick reference

```bash
# Planning outputs (hand-authored, NON-Jira; Epic-level test-specs/)
# .context/PBI/epics/EPIC-<KEY>-<slug>/test-specs/<scope>/spec.md
# .context/PBI/epics/EPIC-<KEY>-<slug>/test-specs/<scope>/automation-plan.md

# Code locations (platform-specific)
# tests/components/ios/{Resource}Page.ts
# tests/components/android/{Resource}Page.ts
# tests/components/cross-platform/{Resource}Page.ts
# tests/ios/{verbFeature}.test.ts
# tests/android/{verbFeature}.test.ts
# tests/cross-platform/{verbFeature}.test.ts

# Local validation loop
bun run test <path>
bun run types:check
bun run lint:check
bun run test:manifest               # regenerate registry if components/Test Cases changed
git add kata-manifest.json

# Device setup
# iOS: xcode-select --install; xcrun instruments -s devices
# Android: android list avd; emulator -avd <name>
# Detox: detox build-framework-cache; detox build-app --configuration ios.sim.debug
```
