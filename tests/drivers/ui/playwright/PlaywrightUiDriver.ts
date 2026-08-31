import type { Page } from "@playwright/test";
import type { Locator, NavigationResult, NetworkInterceptor, UiDriver } from "@drivers/ui/UiDriver";
import { PlaywrightLocator } from "@drivers/ui/playwright/PlaywrightLocator";
import { PlaywrightNetworkInterceptor } from "@drivers/ui/playwright/PlaywrightNetworkInterceptor";

export interface PlaywrightUiDriverOptions {
  page: Page;
}

/**
 * Layer 3 (framework-specific). Reference `UiDriver` implementation backed by Playwright's
 * `Page`. Business Components must depend only on the `UiDriver` interface — this class, and
 * its raw `Page`, are only ever touched from the fixture wiring layer (PlaywrightFixture.ts)
 * or from a file explicitly marked `// framework-specific` reaching through `driver.raw`
 * (see AGENTS.md rule 14).
 */
export class PlaywrightUiDriver implements UiDriver {
  readonly name = "playwright";
  readonly network: NetworkInterceptor;
  private readonly page: Page;

  constructor(options: PlaywrightUiDriverOptions) {
    this.page = options.page;
    this.network = new PlaywrightNetworkInterceptor(this.page);
  }

  async goto(path: string, opts?: { timeout?: number }): Promise<NavigationResult> {
    const response = await this.page.goto(path, { timeout: opts?.timeout });
    return {
      url: this.page.url(),
      status: response?.status() ?? null,
    };
  }

  locator(selector: string): Locator {
    return new PlaywrightLocator(this.page.locator(selector));
  }

  evaluate<T>(fn: (...args: unknown[]) => T, ...args: unknown[]): Promise<T> {
    // Playwright's `page.evaluate(pageFunction, arg)` only serializes the *source* of
    // `pageFunction` across the CDP boundary and passes a single `arg` value — it has no
    // native support for a variadic `fn(...args)` signature. To honor the UiDriver contract
    // (arbitrary positional args), the function source is shipped as a string alongside a
    // JSON-cloneable `args` array, then reconstituted and spread-invoked inside the page.
    return this.page.evaluate(
      ({ fnSource, args: innerArgs }) => {
        // eslint-disable-next-line no-eval
        const reconstituted = (0, eval)(`(${fnSource})`) as (...a: unknown[]) => T;
        return reconstituted(...innerArgs);
      },
      { fnSource: fn.toString(), args }
    );
  }

  screenshot(opts?: { path?: string }): Promise<Buffer | void> {
    return this.page.screenshot(opts);
  }

  async currentUrl(): Promise<string> {
    return this.page.url();
  }

  /** Escape hatch. Only use inside a file marked `// framework-specific`. See AGENTS.md rule 14. */
  get raw(): Page {
    return this.page;
  }
}
