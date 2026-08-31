import type { WebDriver } from "selenium-webdriver";
import type { ApiClient } from "@drivers/api/ApiClient";
import { FetchApiClient } from "@drivers/api/FetchApiClient";
import type { TestContextOptions } from "@core/TestContext";
import { setActiveStepRunner } from "@core/StepRunner";
import { setActiveResultSink } from "@core/decorators";
import { NodeFileResultSink } from "@core/sinks/NodeFileResultSink";
import { SeleniumUiDriver } from "@drivers/ui/selenium/SeleniumUiDriver";
import { SeleniumStepRunner } from "@drivers/ui/selenium/SeleniumStepRunner";

export interface SeleniumFixtureOptions {
  /** API base URL for the environment under test — passed straight through to FetchApiClient. */
  apiBaseUrl: string;
}

export interface SeleniumContext {
  uiDriver: SeleniumUiDriver;
  apiClient: ApiClient;
  /** Convenience for constructing a Business Component: `new SomePage(context.toTestContextOptions())`. */
  toTestContextOptions(environment?: string): TestContextOptions;
}

/**
 * Layer 3 (framework-specific) fixture wiring for Selenium.
 *
 * Unlike Playwright (`test.extend()`) or Cypress (global `cy`), Selenium has no native
 * fixture-injection mechanism — it is normally orchestrated by a generic test runner
 * (Mocha, Jest) with manual `before`/`beforeEach`/`after` lifecycle hooks that own the
 * `WebDriver` session's construction and teardown. This factory does NOT create or quit
 * the `WebDriver` itself (session/browser-capability setup is the caller's concern, and
 * differs for local vs. remote/Selenium-Grid vs. a future Appium session) — it only wires
 * an already-built `WebDriver` into this framework's Layer 1/2 contracts:
 *   1. Registers a `SeleniumStepRunner` as the active `StepRunner` (required before any
 *      `@testCase`-decorated method runs — see `getActiveStepRunner()`).
 *   2. Builds the `SeleniumUiDriver` wrapping the given session.
 *   3. Builds a `FetchApiClient` for HTTP calls (shared across all UI adapters — HTTP does
 *      not need a per-framework driver, see ApiClient.ts).
 *
 * Example usage inside a Mocha `beforeEach` (illustrative comment only, not executed here):
 *
 *   // let driver: WebDriver;
 *   // let ctx: SeleniumContext;
 *   //
 *   // beforeEach(async function () {
 *   //   driver = await new Builder().forBrowser("chrome").build();
 *   //   ctx = createSeleniumContext(driver, { apiBaseUrl: process.env.API_URL });
 *   // });
 *   //
 *   // afterEach(async function () {
 *   //   await driver.quit();
 *   // });
 *   //
 *   // it("logs in", async function () {
 *   //   const loginPage = new LoginPage(ctx.toTestContextOptions());
 *   //   await loginPage.login("user", "pass");
 *   // });
 */
export function createSeleniumContext(driver: WebDriver, options: SeleniumFixtureOptions): SeleniumContext {
  setActiveStepRunner(new SeleniumStepRunner());
  setActiveResultSink(new NodeFileResultSink());

  const uiDriver = new SeleniumUiDriver({ driver });
  const apiClient = new FetchApiClient({ baseUrl: options.apiBaseUrl });

  return {
    uiDriver,
    apiClient,
    toTestContextOptions(environment?: string): TestContextOptions {
      return { uiDriver, apiClient, environment };
    },
  };
}
