import type { Browser } from "webdriverio";
import type { ApiClient } from "@drivers/api/ApiClient";
import { FetchApiClient } from "@drivers/api/FetchApiClient";
import type { TestContextOptions } from "@core/TestContext";
import { setActiveStepRunner } from "@core/StepRunner";
import { setActiveResultSink } from "@core/decorators";
import { NodeFileResultSink } from "@core/sinks/NodeFileResultSink";
import { AppiumUiDriver } from "@drivers/ui/appium/AppiumUiDriver";
import { AppiumStepRunner } from "@drivers/ui/appium/AppiumStepRunner";

export interface AppiumFixtureOptions {
  /** API base URL for the environment under test — passed straight through to FetchApiClient. */
  apiBaseUrl: string;
}

export interface AppiumContext {
  uiDriver: AppiumUiDriver;
  apiClient: ApiClient;
  /** Convenience for constructing a Business Component: `new SomePage(context.toTestContextOptions())`. */
  toTestContextOptions(environment?: string): TestContextOptions;
}

/**
 * Layer 3 (framework-specific) fixture wiring for Appium, mirroring `SeleniumFixture.ts`.
 *
 * Like Selenium, Appium/WebdriverIO has no native fixture-injection mechanism comparable
 * to Playwright's `test.extend()` — session construction and teardown is normally owned by
 * a generic test runner's lifecycle hooks (Mocha `before`/`beforeEach`/`after`, etc). This
 * factory does NOT start or stop the Appium session itself (device/emulator selection,
 * Appium server URL, and platform capabilities are the caller's concern, and vary per
 * platform/CI setup) — it only wires an already-built `WebdriverIO.Browser` into this
 * framework's Layer 1/2 contracts:
 *   1. Registers an `AppiumStepRunner` as the active `StepRunner` (required before any
 *      `@testCase`-decorated method runs — see `getActiveStepRunner()`).
 *   2. Builds the `AppiumUiDriver` wrapping the given session.
 *   3. Builds a `FetchApiClient` for HTTP calls (shared across all UI adapters — HTTP does
 *      not need a per-framework driver, see ApiClient.ts).
 *
 * Example usage inside a Mocha `beforeEach` (illustrative comment only, not executed here).
 * Initializing the WebdriverIO client against a running Appium server looks like:
 *
 *   // import { remote } from "webdriverio";
 *   //
 *   // let browser: WebdriverIO.Browser;
 *   // let ctx: AppiumContext;
 *   //
 *   // beforeEach(async function () {
 *   //   browser = await remote({
 *   //     hostname: "localhost",
 *   //     port: 4723,
 *   //     path: "/",
 *   //     capabilities: {
 *   //       platformName: "Android",
 *   //       "appium:automationName": "UiAutomator2",
 *   //       "appium:deviceName": "Pixel_7_API_34",
 *   //       "appium:app": "/path/to/app-debug.apk",
 *   //       // Omit "browserName" for native app mode; set it (e.g. "Chrome") for
 *   //       // mobile-web/browser mode instead of "appium:app".
 *   //     },
 *   //   });
 *   //   ctx = createAppiumContext(browser, { apiBaseUrl: process.env.API_URL! });
 *   // });
 *   //
 *   // afterEach(async function () {
 *   //   await browser.deleteSession();
 *   // });
 *   //
 *   // it("logs in", async function () {
 *   //   const loginPage = new LoginPage(ctx.toTestContextOptions());
 *   //   await loginPage.login("user", "pass");
 *   // });
 */
export function createAppiumContext(browser: Browser, options: AppiumFixtureOptions): AppiumContext {
  setActiveStepRunner(new AppiumStepRunner());
  setActiveResultSink(new NodeFileResultSink());

  const uiDriver = new AppiumUiDriver({ browser });
  const apiClient = new FetchApiClient({ baseUrl: options.apiBaseUrl });

  return {
    uiDriver,
    apiClient,
    toTestContextOptions(environment?: string): TestContextOptions {
      return { uiDriver, apiClient, environment };
    },
  };
}
