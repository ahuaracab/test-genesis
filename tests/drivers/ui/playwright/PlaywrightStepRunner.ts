import { test } from "@playwright/test";
import type { StepRunner } from "@core/StepRunner";

/**
 * Layer 3 (framework-specific). Delegates step tracing to Playwright's own `test.step()`,
 * which gives step boundaries in the HTML report / trace viewer for free. Registered as the
 * active StepRunner by PlaywrightFixture.ts before any `@testCase`/`@step`-decorated method
 * runs (see StepRunner.ts / decorators.ts).
 */
export class PlaywrightStepRunner implements StepRunner {
  run<T>(title: string, fn: () => Promise<T>): Promise<T> {
    return test.step(title, fn);
  }
}
