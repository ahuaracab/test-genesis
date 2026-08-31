import { test as base, expect } from "@playwright/test";
import { setActiveStepRunner } from "@core/StepRunner";
import { setActiveResultSink } from "@core/decorators";
import { NodeFileResultSink } from "@core/sinks/NodeFileResultSink";
import { TestContext } from "@core/TestContext";
import { FetchApiClient } from "@drivers/api/FetchApiClient";
import { PlaywrightStepRunner } from "@drivers/ui/playwright/PlaywrightStepRunner";
import { PlaywrightUiDriver } from "@drivers/ui/playwright/PlaywrightUiDriver";

/**
 * Layer 4 (framework-specific wiring): Playwright's `test.extend()` fixture-injection
 * mechanism, wired to the agnostic core so Business Components never see Playwright types.
 *
 * Fixture names:
 *  - `ui`          — UI-only TestContext (UiDriver, no ApiClient). Depends on Playwright's
 *                    built-in `page` fixture, so it opens a browser.
 *  - `api`         — API-only TestContext (ApiClient, no UiDriver). Does NOT depend on
 *                    `page`, so no browser is launched for API-only test cases.
 *  - `testContext` — both combined (UiDriver + ApiClient). Named `testContext` rather than
 *                    the shorter `context`: Playwright's base `test` object already defines
 *                    a built-in fixture literally named `context` (the `BrowserContext` that
 *                    `page` itself is derived from). Overriding that name here would shadow
 *                    the built-in and break `page` for every fixture (`ui` included) that
 *                    depends on it transitively. `testContext` keeps the combined-fixture
 *                    pattern without that collision.
 *
 * Every fixture calls `setActiveStepRunner()` before yielding its TestContext, so any
 * `@testCase`/`@step`-decorated method invoked during the test is traced via Playwright's
 * `test.step()` (see PlaywrightStepRunner.ts / core/decorators.ts).
 */
export interface DriverFixtures {
  ui: TestContext;
  api: TestContext;
  testContext: TestContext;
}

function apiClientForCurrentEnv(): FetchApiClient {
  // NOTE: FetchApiClient itself is implemented in a parallel workstream
  // (@drivers/api/FetchApiClient). Constructor shape assumed here: a single options object
  // with a `baseUrl`. Adjust this call site if the real constructor differs once that file
  // lands.
  return new FetchApiClient({ baseUrl: process.env.API_URL ?? "" });
}

export const test = base.extend<DriverFixtures>({
  ui: async ({ page }, use) => {
    setActiveStepRunner(new PlaywrightStepRunner());
    setActiveResultSink(new NodeFileResultSink());
    const uiDriver = new PlaywrightUiDriver({ page });
    await use(new TestContext({ uiDriver, environment: process.env.TEST_ENV }));
  },

  api: async ({}, use) => {
    setActiveStepRunner(new PlaywrightStepRunner());
    setActiveResultSink(new NodeFileResultSink());
    const apiClient = apiClientForCurrentEnv();
    await use(new TestContext({ apiClient, environment: process.env.TEST_ENV }));
  },

  testContext: async ({ page }, use) => {
    setActiveStepRunner(new PlaywrightStepRunner());
    setActiveResultSink(new NodeFileResultSink());
    const uiDriver = new PlaywrightUiDriver({ page });
    const apiClient = apiClientForCurrentEnv();
    await use(new TestContext({ uiDriver, apiClient, environment: process.env.TEST_ENV }));
  },
});

export { expect };
