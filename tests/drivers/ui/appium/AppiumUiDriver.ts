import { writeFile } from "node:fs/promises";
import type { Browser } from "webdriverio";
import type { Locator, NavigationResult, NetworkInterceptor, UiDriver } from "@drivers/ui/UiDriver";
import { UnsupportedFeatureError } from "@drivers/ui/UiDriver";
import { AppiumLocator } from "@drivers/ui/appium/AppiumLocator";
import { AppiumNetworkInterceptor } from "@drivers/ui/appium/AppiumNetworkInterceptor";

export interface AppiumUiDriverOptions {
  browser: Browser;
}

/**
 * Layer 3 (framework-specific). Reference `UiDriver` implementation backed by a
 * `webdriverio` client session pointed at an Appium server (iOS/Android, real device,
 * simulator/emulator, or Appium's "mobile web" mode). Speaks the same classic W3C
 * WebDriver protocol as `SeleniumUiDriver`, which this class deliberately mirrors in shape
 * — see that file's doc comment for the shared-protocol rationale.
 *
 * Business Components must depend only on the `UiDriver` interface — this class, and its
 * raw `WebdriverIO.Browser`, are only ever touched from the fixture wiring layer
 * (AppiumFixture.ts) or from a file explicitly marked `// framework-specific` reaching
 * through `driver.raw` (see AGENTS.md rule 14).
 *
 * ## "Browser mode" vs. "native app mode"
 *
 * Appium sessions come in two flavors depending on the capabilities used to start them:
 *  - **Native app mode** — capabilities set `appium:app` (or `appium:bundleId` /
 *    `appium:appPackage`) and no `browserName`. The session drives a native app UI; there
 *    is no URL, no DOM, no browser chrome. This is the common case for a mobile-app test
 *    suite.
 *  - **Browser mode** ("mobile web") — capabilities set `browserName` (e.g. `"Chrome"` on
 *    Android, `"Safari"` on iOS). The session drives a real embedded mobile browser, which
 *    genuinely does support URL navigation the same way Selenium's desktop browser does.
 *
 * This driver detects the mode once, from `browser.capabilities.browserName`, and branches
 * `goto`/`currentUrl` accordingly (see each method's doc comment for the exact behavior).
 * Detection intentionally stays this simple (a single capability check) rather than trying
 * to infer mode from runtime state — the mode is fixed for the lifetime of an Appium
 * session, decided entirely by the capabilities used to create it.
 */
export class AppiumUiDriver implements UiDriver {
  readonly name = "appium";
  readonly network: NetworkInterceptor;
  private readonly browser: Browser;
  private readonly isBrowserMode: boolean;

  constructor(options: AppiumUiDriverOptions) {
    this.browser = options.browser;
    this.network = new AppiumNetworkInterceptor();
    this.isBrowserMode = Boolean((this.browser.capabilities as { browserName?: string } | undefined)?.browserName);
  }

  /**
   * In browser mode this behaves exactly like `SeleniumUiDriver#goto` (delegates to
   * `browser.url()`, which the WebdriverIO client exposes even for a mobile-embedded
   * browser). In native app mode, "navigating to a path" has no equivalent — a native app
   * has no URL bar, and moving between screens happens by interacting with the UI (taps,
   * `driver.locator(...).click()`) or by launching a specific activity/deep link, neither
   * of which fits the `goto(path)` shape. Rather than silently no-op or misinterpret
   * `path` as a deep link, this throws `UnsupportedFeatureError` so a Business/Domain
   * Component that calls `goto` against a native-app session fails loudly at the call
   * site instead of hanging.
   */
  async goto(path: string, _opts?: { timeout?: number }): Promise<NavigationResult> {
    if (!this.isBrowserMode) {
      throw new UnsupportedFeatureError("goto (native app navigation)", "appium");
    }
    await this.browser.url(path);
    return {
      url: await this.browser.getUrl(),
      // Same rationale as SeleniumUiDriver: the classic WebDriver protocol does not
      // expose the HTTP status code of a navigation.
      status: null,
    };
  }

  locator(selector: string): Locator {
    return new AppiumLocator({ browser: this.browser, selector });
  }

  evaluate<T>(fn: (...args: unknown[]) => T, ...args: unknown[]): Promise<T> {
    // `browser.execute`'s return type transforms element results (e.g. `HTMLElement`) for
    // the WebdriverIO client's own convenience — a transform this generic `evaluate<T>`
    // signature (shared verbatim across all UiDriver adapters) has no way to encode. The
    // cast is safe for the common case (returning plain serializable data) that this
    // contract is meant for.
    return this.browser.execute(fn, ...args) as Promise<T>;
  }

  async screenshot(opts?: { path?: string }): Promise<Buffer | void> {
    const data = await this.browser.takeScreenshot();
    const buffer = Buffer.from(data, "base64");
    if (opts?.path) {
      await writeFile(opts.path, buffer);
      return;
    }
    return buffer;
  }

  /**
   * Only meaningful in browser mode, where it delegates to `browser.getUrl()`. In native
   * app mode there is no URL to report. Chosen to return `""` rather than throw: unlike
   * `goto` (an action a caller explicitly opts into and which should fail loudly if
   * impossible), `currentUrl()` is the kind of read used defensively in assertions/logging
   * — throwing here would force every native-app Business Component to wrap it in
   * try/catch just to avoid a crash. An empty string is an honest "no URL applies" signal
   * that a caller can check for, without the ceremony of exception handling.
   */
  currentUrl(): Promise<string> {
    if (!this.isBrowserMode) {
      return Promise.resolve("");
    }
    return this.browser.getUrl();
  }

  /** Escape hatch. Only use inside a file marked `// framework-specific`. See AGENTS.md rule 14. */
  get raw(): Browser {
    return this.browser;
  }
}
