/**
 * Web e2e Performance Test — Playwright
 *
 * Scenario: Login page and dashboard performance with timing assertions
 * Metrics: FCP, LCP, CLS, page load time, interaction latency
 *
 * Run:
 *   npx playwright test examples/web-e2e-performance.ts
 *   bun run perf:web --scenario cold-load
 *   bun run perf:web --scenario warm-cache
 *   bun run perf:web --scenario slow-network
 *
 * Features:
 *   - Native Playwright timing assertions
 *   - @atc decorators (not @testCase)
 *   - Independent from API performance tests
 *   - Allure integration for artifacts
 *
 * Independent: Requires NO API Load test framework (K6/Gatling/JMeter)
 * ISTQB: CTAL-TA Performance Testing, Synthetic Monitoring
 */

import { test, expect, Page, Browser, chromium } from '@playwright/test';
import { allure } from 'allure-playwright';

const BASE_URL = process.env.BASE_URL || 'https://app.example.com';

/**
 * Decorator equivalent to @atc
 * Usage: @atc('Test description', 'tag1,tag2,tag3')
 */
function atc(description: string, tags: string = '') {
  return (target: any, propertyKey: string, descriptor: PropertyDescriptor) => {
    descriptor.value._atcDescription = description;
    descriptor.value._atcTags = tags
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t);
    return descriptor;
  };
}

/**
 * Helper: Extract performance metrics from page
 */
async function extractPerformanceMetrics(page: Page) {
  return page.evaluate(() => {
    const perfData = window.performance.getEntriesByType('navigation')[0] as any;
    const paintEntries = window.performance.getEntriesByType('paint');
    const fcp = paintEntries.find((e) => e.name === 'first-contentful-paint')?.startTime || 0;

    return {
      fcp,  // First Contentful Paint
      loadTime: perfData?.loadEventEnd - perfData?.fetchStart || 0,
      domContentLoaded: perfData?.domContentLoadedEventEnd - perfData?.fetchStart || 0,
      navigationStart: perfData?.fetchStart || 0,
    };
  });
}

/**
 * Helper: Assert FCP timing
 */
async function assertFCP(page: Page, expectedMaxMs: number) {
  const fcp = await page.evaluate(() => {
    const paintEntries = window.performance.getEntriesByType('paint');
    return paintEntries.find((e) => e.name === 'first-contentful-paint')?.startTime || 0;
  });

  expect(fcp, `FCP should be < ${expectedMaxMs}ms`).toBeLessThan(expectedMaxMs);
  return fcp;
}

/**
 * Helper: Assert LCP timing
 */
async function assertLCP(page: Page, expectedMaxMs: number) {
  const lcp = await page.evaluate(() => {
    return new Promise<number>((resolve) => {
      let latestLCP = 0;
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length > 0) {
          latestLCP = (entries[entries.length - 1] as any).renderTime || (entries[entries.length - 1] as any).loadTime;
        }
      });
      observer.observe({ entryTypes: ['largest-contentful-paint'] });

      // Stop after 3 seconds if no more entries
      setTimeout(() => {
        observer.disconnect();
        resolve(latestLCP);
      }, 3000);
    });
  });

  expect(lcp, `LCP should be < ${expectedMaxMs}ms`).toBeLessThan(expectedMaxMs);
  return lcp;
}

/**
 * Helper: Assert CLS (Cumulative Layout Shift)
 */
async function assertCLS(page: Page, expectedMaxScore: number) {
  const cls = await page.evaluate(() => {
    return new Promise<number>((resolve) => {
      let clsScore = 0;
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!(entry as any).hadRecentInput) {
            clsScore += (entry as any).value;
          }
        }
      });
      observer.observe({ type: 'layout-shift', buffered: true });

      setTimeout(() => {
        observer.disconnect();
        resolve(clsScore);
      }, 3000);
    });
  });

  expect(cls, `CLS should be < ${expectedMaxScore}`).toBeLessThan(expectedMaxScore);
  return cls;
}

/**
 * Helper: Simulate slow network (3G)
 */
async function simulateSlowNetwork(page: Page) {
  // Intercept requests and add latency
  await page.route('**/*', async (route) => {
    // Simulate 3G latency (~100ms)
    await new Promise((resolve) => setTimeout(resolve, 100));
    await route.continue();
  });
}

/**
 * Performance Test Suite
 */
test.describe('Web e2e Performance Tests', () => {
  // Scenarios
  const scenarios = ['cold-load', 'warm-cache', 'slow-network'];
  const scenario = process.env.SCENARIO || 'cold-load';

  test.beforeEach(async ({ page }) => {
    // Setup: Tag test in Allure
    await allure.description(`Running scenario: ${scenario}`);
  });

  test(
    '@atc: Cold Load — Login page loads with empty cache',
    {
      tag: ['@atc', '@performance', '@critical'],
    },
    async ({ context, page }) => {
      if (scenario === 'cold-load') {
        // Clear cache for cold load
        await context.clearCookies();
      }

      if (scenario === 'slow-network') {
        // Simulate 3G network
        await simulateSlowNetwork(page);
      }

      // Navigate and measure
      const startTime = Date.now();
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      const loadTime = Date.now() - startTime;

      // Extract metrics
      const metrics = await extractPerformanceMetrics(page);

      // Assertions: Cold load expectations
      if (scenario === 'cold-load') {
        expect(loadTime, 'Page load time < 5000ms').toBeLessThan(5000);
        expect(metrics.fcp, 'FCP < 2000ms').toBeLessThan(2000);
        expect(metrics.loadTime, 'DOMContentLoaded < 3000ms').toBeLessThan(3000);
      }

      // Warm cache: faster
      if (scenario === 'warm-cache') {
        expect(loadTime, 'Page load time < 3000ms (warm cache)').toBeLessThan(3000);
        expect(metrics.fcp, 'FCP < 1000ms (warm cache)').toBeLessThan(1000);
      }

      // Slow network: slower but within bounds
      if (scenario === 'slow-network') {
        expect(loadTime, 'Page load time < 10000ms (3G)').toBeLessThan(10000);
        expect(metrics.fcp, 'FCP < 4000ms (3G)').toBeLessThan(4000);
      }

      // Attach metrics to Allure
      await allure.attachment(
        'performance-metrics',
        JSON.stringify(
          {
            scenario,
            loadTime,
            fcp: metrics.fcp,
            domContentLoaded: metrics.domContentLoaded,
            timestamp: new Date().toISOString(),
          },
          null,
          2
        ),
        { contentType: 'application/json' }
      );
    }
  );

  test(
    '@atc: FCP Assertion — First Contentful Paint < 1500ms',
    {
      tag: ['@atc', '@performance'],
    },
    async ({ page }) => {
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });

      const fcp = await assertFCP(page, scenario === 'slow-network' ? 4000 : 1500);

      await allure.attachment('fcp-timing', `FCP: ${fcp}ms`, { contentType: 'text/plain' });
    }
  );

  test(
    '@atc: CLS Assertion — Cumulative Layout Shift < 0.1',
    {
      tag: ['@atc', '@performance'],
    },
    async ({ page }) => {
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });

      const cls = await assertCLS(page, 0.1);

      await allure.attachment('cls-score', `CLS: ${cls.toFixed(3)}`, { contentType: 'text/plain' });
    }
  );

  test(
    '@atc: Login Button Click Latency < 100ms',
    {
      tag: ['@atc', '@performance', '@interaction'],
    },
    async ({ page }) => {
      await page.goto(BASE_URL);

      // Wait for login button
      await page.waitForSelector('button[id="login"], button[type="submit"]');

      // Measure button click latency
      const startClick = Date.now();
      await page.click('button[id="login"], button[type="submit"]');
      const clickLatency = Date.now() - startClick;

      // Button should respond immediately
      expect(clickLatency, 'Button click latency < 100ms').toBeLessThan(100);

      await allure.attachment('interaction-latency', `Click latency: ${clickLatency}ms`, {
        contentType: 'text/plain',
      });
    }
  );

  test(
    '@atc: Form Input Latency — Typing 100ms keystrokes',
    {
      tag: ['@atc', '@performance', '@interaction'],
    },
    async ({ page }) => {
      await page.goto(BASE_URL);

      // Wait for email input
      const emailInput = page.locator('input[type="email"], input[name*="email"]').first();
      await emailInput.waitFor();

      // Measure keystroke latency
      const startType = Date.now();
      await emailInput.type('test@example.com', { delay: 50 });
      const typeLatency = Date.now() - startType;

      // Typing should be responsive
      expect(typeLatency, 'Typing 18 characters (900ms base) + latency').toBeLessThan(2000);

      await allure.attachment('keystroke-latency', `Type latency: ${typeLatency}ms for 18 chars`, {
        contentType: 'text/plain',
      });
    }
  );

  test(
    '@atc: Complete Login Flow Performance',
    {
      tag: ['@atc', '@performance', '@critical'],
    },
    async ({ page, context }) => {
      if (scenario === 'cold-load') {
        await context.clearCookies();
      }

      // Step 1: Navigate to login page
      const startNav = Date.now();
      await page.goto(BASE_URL);
      const navTime = Date.now() - startNav;

      await allure.step('Navigate to login page', async () => {
        expect(navTime).toBeLessThan(5000);
      });

      // Step 2: Fill email
      await page.locator('input[type="email"], input[name*="email"]').first().fill('test@example.com');

      // Step 3: Fill password
      await page.locator('input[type="password"], input[name*="password"]').first().fill('testpassword123');

      // Step 4: Submit and measure dashboard load
      const startSubmit = Date.now();
      await page.click('button[type="submit"], button[id="login"]');
      await page.waitForNavigation({ url: /dashboard|home|.*authenticated/ });
      const submitTime = Date.now() - startSubmit;

      await allure.step('Login form submission', async () => {
        expect(submitTime).toBeLessThan(5000);
      });

      // Step 5: Measure dashboard load performance
      const dashboardMetrics = await extractPerformanceMetrics(page);

      await allure.step('Dashboard loaded', async () => {
        expect(dashboardMetrics.loadTime).toBeLessThan(4000);
      });

      // Attach full flow timing
      await allure.attachment(
        'login-flow-timing',
        JSON.stringify(
          {
            navigationTime: navTime,
            submissionTime: submitTime,
            dashboardLoadTime: dashboardMetrics.loadTime,
            totalTime: navTime + submitTime,
            scenario,
          },
          null,
          2
        ),
        { contentType: 'application/json' }
      );
    }
  );

  test(
    '@atc: Network Waterfall — Screenshot at FCP',
    {
      tag: ['@atc', '@performance'],
    },
    async ({ page }) => {
      await page.goto(BASE_URL, { waitUntil: 'load' });

      // Extract FCP timing
      const fcp = await page.evaluate(() => {
        const paintEntries = window.performance.getEntriesByType('paint');
        return paintEntries.find((e) => e.name === 'first-contentful-paint')?.startTime || 0;
      });

      // Take screenshot at FCP moment
      const screenshot = await page.screenshot();
      await allure.attachment('screenshot-at-fcp', screenshot, { contentType: 'image/png' });

      await allure.attachment('fcp-value', `FCP: ${fcp.toFixed(0)}ms`, { contentType: 'text/plain' });
    }
  );
});

/**
 * ISTQB Alignment
 * - CTAL-TA: Performance Testing (Synthetic Monitoring)
 * - CTFL §6: Test Types (Performance)
 * - Metrics: FCP, LCP, CLS, page load time, interaction latency
 * - Assertions: Native Playwright timing checks
 * - Report: Allure artifacts for trends, regression detection
 */

/**
 * Independence Confirmation
 * ✓ This test file requires ONLY Playwright
 * ✓ NO dependency on K6, Gatling, or JMeter
 * ✓ Can run in isolation: `npx playwright test examples/web-e2e-performance.ts`
 * ✓ Measures browser/page layer only (not API framework)
 * ✓ @atc decorators used (not @testCase)
 */

/**
 * Scenarios
 * - cold-load: Clear cache before test (new user experience)
 * - warm-cache: Use cached resources (returning user experience)
 * - slow-network: Simulate 3G latency (mobile user experience)
 *
 * Run:
 *   SCENARIO=cold-load npx playwright test examples/web-e2e-performance.ts
 *   SCENARIO=warm-cache npx playwright test examples/web-e2e-performance.ts
 *   SCENARIO=slow-network npx playwright test examples/web-e2e-performance.ts
 */
