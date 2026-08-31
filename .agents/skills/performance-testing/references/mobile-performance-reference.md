# Mobile Performance Testing — Reference

> Mobile performance testing is a **complete, independent sub-module** in the `mobile-testing` skill. This file is a reference pointer; no content is duplicated here.

**Last Updated**: 2026-08-31  
**ISTQB Alignment**: CTAL-TA Performance Testing, Mobile Testing (CTFL §6)

---

## Overview

Mobile performance testing covers:
- **Device Performance**: Real device metrics (CPU, memory, battery impact)
- **Network Performance**: Mobile network conditions (LTE, 3G, offline)
- **Application Performance**: App responsiveness, frame rates, thermal throttling
- **User Experience**: Touch latency, gesture recognition, scroll smoothness

---

## Where Mobile Performance Lives

**Primary Reference**: `D:\Projects\test-genesis-final\.agents\skills\mobile-testing\references\mobile-performance-testing.md`

The mobile-testing skill is **completely independent** and self-contained:
- Full coverage of mobile-specific metrics
- Device provider selection (iOS, Android, WebDriver, Appium)
- Network simulation (cellular, WiFi, offline scenarios)
- Battery/thermal impact measurement
- Frame rate and jank detection

---

## Independence from API & Web Performance

Mobile performance tests:
✓ Do NOT depend on API performance tests (K6/Gatling/JMeter)  
✓ Do NOT depend on Web e2e performance tests (Playwright)  
✓ Operate independently with their own provider selection  
✓ Measure metrics specific to mobile devices  
✓ Can run in isolation on physical devices or emulators  

**Example**: Run mobile performance tests without touching API or Web performance:
```bash
# Pure mobile, no API or Web framework involved
bun run perf:mobile --provider appium --device "iPhone 14"
```

---

## When to Use Each Skill

| Scenario | Skill | Framework |
|----------|-------|-----------|
| **Load test REST API** | performance-testing → API Performance | K6/Gatling/JMeter |
| **Measure web page load** | performance-testing → Web e2e | Playwright |
| **Mobile app performance** | mobile-testing → Mobile Performance | Appium/XCTest/Espresso |
| **Cross-device testing** | mobile-testing → Cross-Platform | Device farms (BrowserStack, Sauce Labs) |

---

## Key Mobile Metrics

From `mobile-testing/references/mobile-performance-testing.md`:

| Metric | Definition | Good | Needs Work |
|--------|-----------|------|------------|
| **Frame Rate** | Frames per second (FPS) | 60 FPS | <60 FPS (jank) |
| **Touch Latency** | Time from touch to app response | <100ms | >100ms (sluggish) |
| **Memory Usage** | App RAM consumption | <200MB | >500MB (crashes) |
| **Battery Drain** | % battery per hour | <5% | >15% (short battery) |
| **CPU Usage** | Processor utilization | <30% | >70% (throttling) |

---

## Quick Links

**Mobile Performance Full Doctrine**:
→ `.agents/skills/mobile-testing/references/mobile-performance-testing.md`

**Mobile Testing Skill (primary)**:
→ `.agents/skills/mobile-testing/SKILL.md`

---

## File Structure Reference

```
mobile-testing/
├── SKILL.md
├── references/
│   ├── mobile-performance-testing.md     (← See here for details)
│   ├── mobile-testing-doctrine.md
│   └── ...
├── examples/
│   ├── appium-performance-test.ts
│   ├── xctest-performance.swift
│   ├── espresso-performance.kt
│   └── ...
└── ...

performance-testing/  (this skill)
├── SKILL.md
├── references/
│   ├── api-performance-doctrine.md       (Independent: K6/Gatling/JMeter)
│   ├── web-e2e-performance-doctrine.md   (Independent: Playwright)
│   └── mobile-performance-reference.md   (This file → points to mobile-testing)
└── examples/
    ├── api-performance-k6.ts
    ├── web-e2e-performance.ts
    └── ...
```

---

## Why Separate Skills?

**Separation of Concerns**:
- **performance-testing**: API + Web performance (server-side & browser layer)
- **mobile-testing**: Mobile-specific performance (device layer, app layer)

**Independence**:
- Each skill can be adopted independently
- Different teams may use only API, or only Mobile, or both
- No forced coupling or redundant dependencies

**Providers**:
- API: K6, Gatling, JMeter
- Web: Playwright
- Mobile: Appium, XCTest, Espresso, device farms

---

## Cross-Skill Testing Workflow (Example)

If you want to test a mobile app backed by an API:

1. **Run API Performance Tests** (this skill):
   ```bash
   bun run perf:api --provider k6 --scenario load
   ```
   → Measure backend capacity

2. **Run Mobile App Performance Tests** (mobile-testing skill):
   ```bash
   bun run perf:mobile --provider appium --scenario normal-network
   ```
   → Measure app responsiveness on device

3. **Combine Results**:
   - API test shows: 100 VUs, p95 response time 200ms
   - Mobile test shows: App frame rate 58 FPS (acceptable), touch latency 90ms (acceptable)
   - **Conclusion**: Backend handles load; app responds smoothly under that load

---

## No Duplicate Content

This file does NOT:
- ✗ Duplicate mobile performance metrics
- ✗ Copy device simulation code
- ✗ Repeat provider setup instructions
- ✗ Include mobile-specific examples

This file DOES:
- ✓ Point to the complete mobile-testing skill
- ✓ Clarify independence from API/Web performance
- ✓ Show workflow integration
- ✓ Explain skill separation rationale

---

## References

**For Mobile Performance Details**, see:
→ `.agents/skills/mobile-testing/references/mobile-performance-testing.md`

**For Mobile Testing Skill**, see:
→ `.agents/skills/mobile-testing/SKILL.md`

---

*Mobile Performance Reference — Independent, Complete in mobile-testing Skill*
