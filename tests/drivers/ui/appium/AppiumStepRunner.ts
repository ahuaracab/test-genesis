import type { StepRunner } from "@core/StepRunner";

/**
 * Layer 3 (framework-specific). Same rationale and shape as `SeleniumStepRunner`: Appium,
 * like Selenium, has no native visual step-grouping mechanism (no reporter integration
 * equivalent to Playwright's `test.step()`). This implementation falls back to plain,
 * timestamped `console.log` lines bracketing each step — enough to correlate output with a
 * Mocha/Jest test run and see step duration, without depending on a specific test runner's
 * reporter API.
 */
export class AppiumStepRunner implements StepRunner {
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
