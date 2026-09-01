---
name: performance-testing
description: "Agnóstic performance testing with 3 independent sub-modules: API Performance (K6/Gatling/JMeter), Web e2e Performance (Playwright), and Mobile Performance (reference). Use for load testing, stress testing, performance baselines, and latency verification. Do NOT use for functional testing (/sprint-testing), automation (/test-automation), or regression suites (/regression-testing)."
license: MIT
compatibility: [claude-code, copilot, cursor, codex, opencode]
complementary_categories: [testing-e2e, testing-api, performance]
compact_rules: |
  - 3 independent sub-modules: API Performance (K6/Gatling/JMeter), Web e2e Performance (Playwright), Mobile Performance (reference). Choose which to run; no inter-dependencies.
  - API Performance: providers K6, Gatling, JMeter; scenarios load/stress/spike/endurance/smoke; metrics response-time/throughput/error-rate; thresholds per provider.
  - Web e2e Performance: Playwright framework; scenarios cold-load/warm-cache/slow-network; metrics FCP/LCP/CLS/page-load/interaction-latency; @testCase-decorated timing assertions.
  - Mobile Performance: reference guide (no execution module); links to mobile-testing skill.
  - Maturity: EXPERIMENTAL (CTAL-TA + CTFL §6).
---

# performance-testing Skill

> Agnóstic performance testing with 3 **completely independent** sub-modules: API Performance (K6/Gatling/JMeter), Web e2e Performance (Playwright), and Mobile Performance (reference).

**Language**: English (repo artifacts)  
**Last Updated**: 2026-08-31

---

## Scope

This skill provides **3 independent sub-modules** for performance testing at different layers. Each module is **completely decoupled**—you can run API performance tests without Web tests, run Web e2e performance without touching API performance, etc.

### Sub-Module 1: API Performance Testing
- **Providers**: K6, Gatling, JMeter (user chooses via `--provider` flag or config)
- **Scenarios**: Load, stress, spike, endurance, smoke
- **Metrics**: Response time (p50/p95/p99), throughput, error rate, success rate
- **Thresholds**: Pass/fail criteria per provider
- **Independence**: Executes standalone; no dependency on Web or Mobile tests

### Sub-Module 2: Web e2e Performance Testing
- **Framework**: Playwright (native, no external dependencies)
- **Scenarios**: Cold load, warm cache, slow network simulation
- **Metrics**: First Contentful Paint (FCP), Largest Contentful Paint (LCP), Cumulative Layout Shift (CLS), page load time, interaction latency
- **Assertions**: @atc decorated tests with timing expectations
- **Independence**: Executes standalone; no dependency on API or Mobile tests

### Sub-Module 3: Mobile Performance (Reference)
- **Link**: → `.agents/skills/mobile-testing/references/mobile-performance-testing.md`
- **Scope**: This skill does NOT duplicate mobile performance content; it references the existing mobile-testing skill
- **Independence**: Mobile performance is agnóstic and complete in mobile-testing skill

---

## Phase 1: API Performance Testing (Independent)

### Inputs
- `--provider`: K6 | Gatling | JMeter (default: K6)
- `--scenario`: smoke | load | stress | spike | endurance (default: load)
- `--config`: Path to YAML config (optional, uses defaults if omitted)
- `--vus`: Virtual users (e.g., 50, 100; overrides config)
- `--duration`: Test duration in seconds (e.g., 300; overrides config)

### Outputs
- **Console**: Real-time metrics (VU count, response times, throughput, errors)
- **Allure**: HTML report with timing artifacts, errors, threshold results
- **Exit Code**: 0 (pass) | 1 (fail) if thresholds exceeded

### Execution Examples

#### K6 (TypeScript)
```bash
bun run perf:api --provider k6 --scenario load
bun run perf:api --provider k6 --scenario stress --vus 500
```

#### Gatling (Scala-style)
```bash
bun run perf:api --provider gatling --scenario load
bun run perf:api --provider gatling --scenario spike --duration 600
```

#### JMeter (XML)
```bash
bun run perf:api --provider jmeter --scenario load
bun run perf:api --provider jmeter --scenario endurance
```

### Dependencies
- K6 installed (if `--provider k6`)
- Gatling + Java (if `--provider gatling`)
- JMeter + Java (if `--provider jmeter`)
- Target API accessible (base URL in config)

### Key Doctrine
See `references/api-performance-doctrine.md` for:
- Load test patterns (ramp-up, plateau, ramp-down)
- Stress/spike/endurance behaviors
- Threshold gates by provider
- Multi-provider agnósticidad

### Example Tests
- `examples/api-performance-k6.ts` — K6 login flow scenario
- `examples/api-performance-gatling.ts` — Gatling equivalent
- `examples/api-performance-jmeter.jmx` — JMeter XML

---

## Phase 2: Web e2e Performance Testing (Independent)

### Inputs
- `--browser`: chromium | firefox | webkit (default: chromium)
- `--scenario`: cold-load | warm-cache | slow-network (default: cold-load)
- `--headless`: true | false (default: true)
- `--no-api`: Skip API performance dependency (default: false; can be true for isolation)

### Outputs
- **Console**: Test results, timing metrics, pass/fail
- **Allure**: HTML report with timing screenshots, network waterfall, interaction timings
- **Exit Code**: 0 (pass) | 1 (fail)

### Execution Examples

```bash
bun run perf:web --scenario cold-load
bun run perf:web --scenario warm-cache --browser firefox
bun run perf:web --no-api  # Explicit isolation from API tests
```

### Dependencies
- Playwright installed
- Browsers installed (chromium/firefox/webkit)
- Target app accessible (URL in config)

### Key Metrics
- First Contentful Paint (FCP) < 1500ms
- Largest Contentful Paint (LCP) < 2500ms
- Cumulative Layout Shift (CLS) < 0.1
- Page load time (onload) < 3000ms
- Interaction latency < 100ms (on button clicks, form submissions)

### Key Doctrine
See `references/web-e2e-performance-doctrine.md` for:
- Playwright timing assertions (native, no plugin)
- Scenarios and network conditions
- Allure integration for timing artifacts
- @atc decorator usage for performance tests

### Example Tests
- `examples/web-e2e-performance.ts` — Playwright login + dashboard performance

---

## Phase 3: Mobile Performance (Reference Only)

Mobile performance testing is handled by the **mobile-testing skill**, which is completely agnóstic and independent.

**Link**: `D:\Projects\test-genesis\.agents\skills\mobile-testing\references\mobile-performance-testing.md`

**Key points**:
- Mobile performance is a first-class concern in mobile-testing skill
- No duplication here; use that skill directly for mobile-specific metrics
- Mobile tests do NOT depend on API or Web performance tests
- Mobile tests operate independently with their own provider selection

---

## Independence & Agnósticidad

### Independence Guarantees
✓ **API Performance** can run without Web or Mobile tests  
✓ **Web e2e Performance** can run without API or Mobile tests  
✓ **Mobile Performance** can run without API or Web tests  
✓ Each phase has its own configuration, examples, and execution path  
✓ No cross-module dependencies in code or data  

### Multi-Provider Support (API Only)
✓ **K6**: TypeScript, JSON output to Allure  
✓ **Gatling**: Scala simulation, JUnit XML output  
✓ **JMeter**: XML test plans, CSV results  
✓ User selects provider at CLI: `--provider k6|gatling|jmeter`  
✓ Each provider is **fully independent**—you can use one without the others

### Configuration
All sub-modules read from a centralized config YAML:
- `performance-config.yaml` (or path passed via `--config`)
- Sections: `api`, `web`, `mobile` (each independent)
- User can override any setting via CLI flags

---

## Verification Checklist

Before marking a change as complete:

- [ ] API Performance examples (K6, Gatling, JMeter) all execute standalone
- [ ] Web e2e Performance examples execute without API tests (`--no-api` flag works)
- [ ] Mobile Performance documentation references mobile-testing skill correctly
- [ ] All examples use `@atc` decorators (not `@testCase`)
- [ ] No cross-module code imports or dependencies
- [ ] ISTQB alignment: CTAL-TA + CTFL §6 (Performance Testing) coverage confirmed
- [ ] Allure integration includes timing artifacts
- [ ] Exit codes correct (0 = pass, 1 = fail on threshold breach)

---

## ISTQB Alignment (CTAL-TA + CTFL §6)

### Performance Testing Foundations
- **Load Testing**: Verify behavior under expected load (examples/api-performance-k6.ts)
- **Stress Testing**: Determine system limits (api-performance-doctrine, stress scenario)
- **Spike Testing**: Test response to sudden load increase (api-performance-doctrine, spike scenario)
- **Endurance Testing**: Ensure stability over extended periods (api-performance-doctrine, endurance scenario)
- **Soak Testing**: Detect memory leaks, resource exhaustion (via endurance patterns)

### Web Performance Testing
- **RUM (Real User Monitoring)**: Playwright timing assertions (web-e2e-performance.ts)
- **Synthetic Monitoring**: Scripted e2e flows with timing (examples/web-e2e-performance.ts)
- **Key Metrics**: FCP, LCP, CLS, page load, interaction latency (web-e2e-performance-doctrine.md)

### Threshold & Acceptance Criteria
- **Pass/Fail Gates**: By metric and provider (api-performance-doctrine.md)
- **SLA Alignment**: Configure thresholds in performance-config.yaml
- **Report Integration**: Allure artifacts for trends and regression detection

---

## Files & Structure

```
performance-testing/
├── SKILL.md                                    (this file)
├── references/
│   ├── api-performance-doctrine.md            (K6/Gatling/JMeter agnósticidad)
│   ├── web-e2e-performance-doctrine.md        (Playwright + timing assertions)
│   └── mobile-performance-reference.md        (link to mobile-testing skill)
├── examples/
│   ├── api-performance-k6.ts                  (K6 login scenario)
│   ├── api-performance-gatling.ts             (Gatling equivalent)
│   ├── api-performance-jmeter.jmx             (JMeter XML)
│   ├── web-e2e-performance.ts                 (Playwright login + dashboard)
│   └── performance-config.yaml                (shared config template)
└── README.md                                  (if needed; optional)
```

---

## Quick Start

### API Performance
1. Choose provider: K6, Gatling, or JMeter
2. Copy relevant example from `examples/`
3. Update config with your API base URL
4. Run: `bun run perf:api --provider k6` (or gatling/jmeter)
5. View report in Allure: `bun run allure:serve`

### Web e2e Performance
1. Copy `examples/web-e2e-performance.ts` to your test suite
2. Update config with target app URL
3. Run: `bun run perf:web --scenario cold-load`
4. View report in Allure: `bun run allure:serve`

### Mobile Performance
1. See `mobile-testing` skill for mobile-specific setup
2. Mobile tests run independently via mobile-testing skill
3. No dependency on API or Web performance tests

---

## Troubleshooting

### K6 Not Found
- Install: `npm install -g k6` or `brew install k6`

### Gatling Build Fails
- Ensure Java 11+ installed: `java -version`
- Gatling auto-downloads dependencies on first run

### JMeter Timeout
- Increase heap: `export JVM_ARGS="-Xmx4g"`
- Check firewall/VPN access to target API

### Web Test Timing Variance
- Run multiple times and check median
- Use `--scenario warm-cache` to reduce cold-start variance
- Ensure no background processes consuming resources

---

## References & Further Reading

- **api-performance-doctrine.md** — Load patterns, metrics, multi-provider guide
- **web-e2e-performance-doctrine.md** — Playwright timing, assertions, scenarios
- **mobile-performance-reference.md** → mobile-testing skill
- **ISTQB CTAL-TA** — Performance Testing module
- **CTFL §6** — Test Types (includes performance testing)

---

*Etapa 5.3: Performance Testing — 3 Sub-Módulos Agnósticos Independientes*
