# Web e2e Performance Testing Doctrine

> Playwright-based performance testing with native timing assertions. Measure real user metrics: FCP, LCP, CLS, page load, interaction latency. Independent from API performance tests.

**Last Updated**: 2026-08-31  
**ISTQB Alignment**: CTAL-TA Performance Testing, CTFL §6 Test Types

---

## Core Concepts

### Why Playwright for Performance?
- **Native APIs**: Built-in timing measurement (no external tool needed)
- **Real Browser**: Measures actual rendering, JavaScript execution, network
- **Synthetic Monitoring**: Scripted user flows with full timing visibility
- **Allure Integration**: Screenshots, network waterfall, performance artifacts
- **Independence**: Executes standalone; no dependency on load test frameworks

### Key Web Performance Metrics (Core Web Vitals + more)

| Metric | Definition | Good | Needs Work | Poor |
|--------|-----------|------|------------|------|
| **FCP** (First Contentful Paint) | Time until first pixel rendered | <1500ms | 1500–3000ms | >3000ms |
| **LCP** (Largest Contentful Paint) | Time until largest element visible | <2500ms | 2500–4000ms | >4000ms |
| **CLS** (Cumulative Layout Shift) | Visual instability score | <0.1 | 0.1–0.25 | >0.25 |
| **Page Load** (onload event) | Full page load time | <3000ms | 3000–5000ms | >5000ms |
| **Interaction Latency** | Time to respond to user action | <100ms | 100–300ms | >300ms |

### Timing Assertions (Playwright Native)

```typescript
// Example: Assert FCP < 1500ms
const navigationTiming = await page.evaluate(() => {
  const perfData = window.performance.getEntriesByType('navigation')[0];
  const paintEntries = window.performance.getEntriesByType('paint');
  const fcp = paintEntries.find(e => e.name === 'first-contentful-paint')?.startTime || 0;
  return { fcp, loadTime: perfData.loadEventEnd - perfData.fetchStart };
});

expect(navigationTiming.fcp).toBeLessThan(1500);
expect(navigationTiming.loadTime).toBeLessThan(3000);
```

---

## Performance Scenarios

### Scenario 1: Cold Load (No Cache)

**Purpose**: Measure initial page load performance (new user).

**Setup**:
- Clear browser cache before each run
- Disable bfcache (back-forward cache)
- First visit to the app

**Expected Metrics**:
- FCP: 1000–2000ms (depends on content)
- LCP: 2000–3500ms
- Page Load: 3000–5000ms

**Configuration**:
```yaml
scenarios:
  cold_load:
    clear_cache: true
    cachePolicy: "no-store"
    run_count: 3  # Run 3 times, report median
```

**Assertion Example**:
```typescript
@atc(`Load page with empty cache`, 'performance')
async test_cold_load() {
  const context = await browser.newContext();
  const page = await context.newPage();
  
  // Clear cache
  await context.clearCookies();
  
  // Measure load
  const startTime = Date.now();
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  const loadTime = Date.now() - startTime;
  
  expect(loadTime).toBeLessThan(5000);  // 5 seconds
  
  await context.close();
}
```

---

### Scenario 2: Warm Cache (Cached Resources)

**Purpose**: Measure page load with browser cache (returning user).

**Setup**:
- Run first visit to populate cache
- Run second visit; measure from cache hits
- bfcache enabled

**Expected Metrics**:
- FCP: 500–1000ms
- LCP: 1000–2000ms
- Page Load: 1500–3000ms

**Configuration**:
```yaml
scenarios:
  warm_cache:
    clear_cache: false
    bfcache: true
    run_count: 3
```

**Assertion Example**:
```typescript
@atc(`Load page with cached resources`, 'performance')
async test_warm_cache() {
  // First visit (primes cache)
  await page.goto(BASE_URL, { waitUntil: 'load' });
  
  // Second visit (uses cache)
  const startTime = Date.now();
  await page.goto(BASE_URL, { waitUntil: 'load' });
  const loadTime = Date.now() - startTime;
  
  expect(loadTime).toBeLessThan(3000);  // Cached should be faster
}
```

---

### Scenario 3: Slow Network (3G Simulation)

**Purpose**: Test user experience on slow connections (mobile, poor signal).

**Setup**:
- Simulate 3G latency (~100ms)
- Simulate 3G bandwidth (~1.6 Mbps down)
- Realistic packet loss (0–1%)

**Expected Metrics**:
- FCP: 2000–4000ms
- LCP: 4000–7000ms
- Page Load: 5000–10000ms

**Configuration**:
```yaml
scenarios:
  slow_network:
    network_profile: "3g"  # or "slow-4g", "4g", custom
    throttle:
      download_speed: 1600  # kbps
      upload_speed: 750
      latency: 100          # ms
```

**Assertion Example**:
```typescript
@atc(`Load page on 3G connection`, 'performance')
async test_slow_network() {
  const context = await browser.newContext();
  const page = await context.newPage();
  
  // Simulate 3G
  await page.route('**/*', async (route) => {
    await new Promise(resolve => setTimeout(resolve, 100));  // Latency
    await route.continue();
  });
  
  const startTime = Date.now();
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  const loadTime = Date.now() - startTime;
  
  expect(loadTime).toBeLessThan(10000);  // 10 seconds on slow network
  
  await context.close();
}
```

---

## Performance Assertions & Checks

### FCP (First Contentful Paint) Assertion

```typescript
async function assertFCP(page: Page, expectedMaxMs: number) {
  const fcp = await page.evaluate(() => {
    const paintEntries = window.performance.getEntriesByType('paint');
    return paintEntries.find(e => e.name === 'first-contentful-paint')?.startTime || 0;
  });
  
  expect(fcp).toBeLessThan(expectedMaxMs);
}

// Usage
await page.goto(BASE_URL);
await assertFCP(page, 1500);  // FCP < 1500ms
```

### LCP (Largest Contentful Paint) Assertion

```typescript
async function assertLCP(page: Page, expectedMaxMs: number) {
  const lcp = await page.evaluate(() => {
    return new Promise(resolve => {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const lastEntry = entries[entries.length - 1];
        resolve(lastEntry.renderTime || lastEntry.loadTime);
      });
      observer.observe({ entryTypes: ['largest-contentful-paint'] });
      
      // Stop after 3 seconds if no more entries
      setTimeout(() => resolve(0), 3000);
    });
  });
  
  expect(lcp).toBeLessThan(expectedMaxMs);
}

// Usage
await page.goto(BASE_URL, { waitUntil: 'load' });
await assertLCP(page, 2500);  // LCP < 2500ms
```

### CLS (Cumulative Layout Shift) Assertion

```typescript
async function assertCLS(page: Page, expectedMaxScore: number) {
  const cls = await page.evaluate(() => {
    let clsScore = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) {
          clsScore += entry.value;
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
    
    return clsScore;
  });
  
  expect(cls).toBeLessThan(expectedMaxScore);
}

// Usage
await page.goto(BASE_URL, { waitUntil: 'load' });
await assertCLS(page, 0.1);  // CLS < 0.1
```

### Interaction Latency Assertion

```typescript
async function assertInteractionLatency(page: Page, expectedMaxMs: number) {
  await page.goto(BASE_URL);
  
  // Simulate user interaction (e.g., button click)
  const startTime = Date.now();
  await page.click('button#submit');
  const responseTime = Date.now() - startTime;
  
  expect(responseTime).toBeLessThan(expectedMaxMs);
}

// Usage
await assertInteractionLatency(page, 100);  // Response < 100ms
```

---

## Complete Example: Login + Dashboard Performance

```typescript
import { test, expect, Page, Browser } from '@playwright/test';

const BASE_URL = 'https://app.example.com';

// Decorator equivalent to @atc
function atc(description: string, tags: string) {
  return (target: any, propertyKey: string, descriptor: PropertyDescriptor) => {
    descriptor.value._description = description;
    descriptor.value._tags = tags.split(',').map(t => t.trim());
    return descriptor;
  };
}

class PerformanceTests {
  @atc('Login page loads and responds within SLA', 'performance,critical')
  async testLoginPerformance(page: Page) {
    const navigationTiming = await page.evaluate(() => {
      const nav = window.performance.getEntriesByType('navigation')[0];
      return {
        loadTime: nav.loadEventEnd - nav.fetchStart,
        domContentLoaded: nav.domContentLoadedEventEnd - nav.fetchStart,
      };
    });
    
    expect(navigationTiming.loadTime).toBeLessThan(3000);
    expect(navigationTiming.domContentLoaded).toBeLessThan(2000);
  }
  
  @atc('Login interaction (button click to response) is responsive', 'performance,interaction')
  async testLoginInteractionLatency(page: Page) {
    await page.goto(BASE_URL);
    
    // Fill credentials
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="password"]', 'password123');
    
    // Measure response to click
    const startClick = Date.now();
    await page.click('button#login');
    const clickLatency = Date.now() - startClick;
    
    expect(clickLatency).toBeLessThan(100);  // Button responds within 100ms
  }
  
  @atc('Dashboard loads within performance budget after login', 'performance,critical')
  async testDashboardPerformance(page: Page) {
    // Login first
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="password"]', 'password123');
    await page.click('button#login');
    
    // Wait for dashboard, measure performance
    const dashboardTiming = await page.evaluate(() => {
      const nav = window.performance.getEntriesByType('navigation');
      const lastNav = nav[nav.length - 1];
      return {
        loadTime: lastNav.loadEventEnd - lastNav.fetchStart,
        fcp: performance
          .getEntriesByType('paint')
          .find(e => e.name === 'first-contentful-paint')?.startTime || 0,
      };
    });
    
    expect(dashboardTiming.fcp).toBeLessThan(1500);  // FCP < 1.5s
    expect(dashboardTiming.loadTime).toBeLessThan(4000);  // Load < 4s
  }
}

// Example: Run with Playwright test runner
test.describe('Web Performance', () => {
  let page: Page;
  let browser: Browser;
  
  test.beforeAll(async ({ browser: browserFixture }) => {
    browser = browserFixture;
    const context = await browser.newContext();
    page = await context.newPage();
  });
  
  test('cold-load: Login page loads quickly', async () => {
    const tests = new PerformanceTests();
    await tests.testLoginPerformance(page);
  });
  
  test('interaction: Button click is responsive', async () => {
    const tests = new PerformanceTests();
    await tests.testLoginInteractionLatency(page);
  });
  
  test('cold-load: Dashboard performance after login', async () => {
    const tests = new PerformanceTests();
    await tests.testDashboardPerformance(page);
  });
  
  test.afterAll(async () => {
    await page.close();
    await browser.close();
  });
});
```

---

## Allure Integration

### Timing Artifacts in Allure

Each performance test can attach timing data to Allure:

```typescript
import { allure } from 'allure-playwright';

@atc('Page load timing', 'performance')
async testLoadTiming(page: Page) {
  await page.goto(BASE_URL);
  
  const timing = await page.evaluate(() => ({
    fcp: performance.getEntriesByType('paint').find(e => e.name === 'first-contentful-paint')?.startTime || 0,
    lcp: performance.getEntriesByType('largest-contentful-paint')[0]?.startTime || 0,
    loadTime: performance.getEntriesByType('navigation')[0]?.loadEventEnd || 0,
  }));
  
  // Attach to Allure report
  await allure.attachment('timing-data', JSON.stringify(timing), { contentType: 'application/json' });
  
  expect(timing.fcp).toBeLessThan(1500);
}
```

### Screenshot at Key Moments

```typescript
@atc('Capture FCP moment', 'performance')
async testFCPScreenshot(page: Page) {
  await page.goto(BASE_URL);
  
  const fcp = await page.evaluate(() => {
    return performance.getEntriesByType('paint').find(e => e.name === 'first-contentful-paint')?.startTime || 0;
  });
  
  // Screenshot at FCP + 500ms
  await page.waitForTimeout(Math.max(0, fcp - Date.now() + 500));
  const screenshot = await page.screenshot();
  await allure.attachment('screenshot-at-fcp', screenshot, { contentType: 'image/png' });
}
```

---

## Independence: NOT Dependent on API Performance

### Key Point
Web e2e performance tests are **completely independent** from API performance tests:

✓ Can run without API load tests  
✓ Can run without Gatling, K6, or JMeter  
✓ No data dependency on API performance results  
✓ Uses only Playwright for measurements  

### Example: Run Web Tests Standalone
```bash
# No API performance needed
bun run perf:web --scenario cold-load --no-api

# Playwright measures from the browser; no API framework involved
```

---

## Best Practices

1. **Cold Load First**: Always establish baseline with cold cache before warm cache
2. **Run Multiple Times**: Report median of 3+ runs (avoid outliers from JIT warmup)
3. **Isolate Network**: Test cold-load in isolated network; verify repeatability
4. **Measure Real User Actions**: Focus on clicks, form submissions, navigation
5. **Headless vs Headed**: Headed browser may show different timing; prefer headless for benchmarks
6. **Slow Network Testing**: Validate on 3G/4G; affects real mobile users
7. **Monitor for Regressions**: Track FCP/LCP/CLS trends over time in Allure

---

## Troubleshooting

### Test Fails: "Timeout Exceeded"
- Increase `waitUntil` timeout in `page.goto()`
- Check network throttling is not too aggressive
- Verify app backend is responding quickly

### CLS Detection Fails
- Ensure lazy-loaded images have explicit dimensions (width/height)
- Check for dynamic content insertion without layout bounds
- Web Fonts should use `font-display: swap` to avoid FOUT/FOIT

### FCP Never Fires
- Verify page renders at least some pixels in <3 seconds
- Check CSS/JavaScript isn't blocking initial render
- Test in actual browser (headed mode) to debug

---

## References

- **Playwright Docs**: https://playwright.dev/
- **Web Vitals**: https://web.dev/vitals/
- **PerformanceObserver API**: https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver
- **ISTQB CTAL-TA**: Performance Testing module
- **CTFL §6**: Test Types (Performance Testing)

---

*Web e2e Performance Testing Doctrine — Playwright Native, Independent, ISTQB-Aligned*
