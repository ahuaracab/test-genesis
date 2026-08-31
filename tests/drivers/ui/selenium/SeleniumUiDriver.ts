import { writeFile } from "node:fs/promises";
import type { WebDriver } from "selenium-webdriver";
import type { Locator, NavigationResult, NetworkInterceptor, UiDriver } from "@drivers/ui/UiDriver";
import { SeleniumLocator } from "@drivers/ui/selenium/SeleniumLocator";
import { SeleniumNetworkInterceptor } from "@drivers/ui/selenium/SeleniumNetworkInterceptor";

export interface SeleniumUiDriverOptions {
  driver: WebDriver;
}

/**
 * Layer 3 (framework-specific). Reference `UiDriver` implementation backed by
 * `selenium-webdriver`'s `WebDriver` session, speaking the classic W3C WebDriver
 * protocol. Business Components must depend only on the `UiDriver` interface — this class,
 * and its raw `WebDriver`, are only ever touched from the fixture wiring layer
 * (SeleniumFixture.ts) or from a file explicitly marked `// framework-specific` reaching
 * through `driver.raw` (see AGENTS.md rule 14).
 *
 * Deliberately not for day-to-day E2E use (the project's primary UI adapter is
 * Playwright) — this class exists because Appium (Phase 4, mobile) speaks the same
 * WebDriver protocol as Selenium. Nothing here assumes a desktop browser (no CDP, no
 * browser-only capabilities) so an `AppiumUiDriver` can extend/mirror this class with
 * minimal changes.
 */
export class SeleniumUiDriver implements UiDriver {
  readonly name = "selenium";
  readonly network: NetworkInterceptor;
  private readonly driver: WebDriver;

  constructor(options: SeleniumUiDriverOptions) {
    this.driver = options.driver;
    this.network = new SeleniumNetworkInterceptor();
  }

  async goto(path: string, _opts?: { timeout?: number }): Promise<NavigationResult> {
    await this.driver.get(path);
    return {
      url: await this.driver.getCurrentUrl(),
      // The classic WebDriver protocol does not expose the HTTP status code of a
      // navigation — unlike Playwright's Response object, there is no native primitive
      // to read it from. `null` is the correct, honest value here (not an invented 200).
      status: null,
    };
  }

  locator(selector: string): Locator {
    return new SeleniumLocator({ driver: this.driver, selector });
  }

  evaluate<T>(fn: (...args: unknown[]) => T, ...args: unknown[]): Promise<T> {
    return this.driver.executeScript(fn as unknown as string, ...args);
  }

  async screenshot(opts?: { path?: string }): Promise<Buffer | void> {
    const data = await this.driver.takeScreenshot();
    const buffer = Buffer.from(data, "base64");
    if (opts?.path) {
      await writeFile(opts.path, buffer);
      return;
    }
    return buffer;
  }

  currentUrl(): Promise<string> {
    return this.driver.getCurrentUrl();
  }

  /** Escape hatch. Only use inside a file marked `// framework-specific`. See AGENTS.md rule 14. */
  get raw(): WebDriver {
    return this.driver;
  }
}
