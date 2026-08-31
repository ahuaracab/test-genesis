import type { StepRunner } from "@core/StepRunner";

/**
 * Layer 3 (framework-specific). Selenium has no native visual step-grouping mechanism
 * (no equivalent of Playwright's `test.step()` reporter integration). This implementation
 * falls back to plain, timestamped `console.log` lines bracketing each step — good enough
 * to correlate output with a Mocha/Jest test run and to see step duration, without
 * depending on any specific test runner's reporter API. A future Appium adapter (same
 * WebDriver protocol, same lack of native step grouping) can reuse this as-is.
 */
export class SeleniumStepRunner implements StepRunner {
  async run<T>(title: string, fn: () => Promise<T>): Promise<T> {
    console.log(`[STEP START] ${title}`);
    const startedAt = Date.now();
    try {
      const result = await fn();
      const durationMs = Date.now() - startedAt;
      console.log(`[STEP END] ${title} (${durationMs}ms)`);
      return result;
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      console.log(`[STEP FAILED] ${title} (${durationMs}ms)`);
      throw error;
    }
  }
}
