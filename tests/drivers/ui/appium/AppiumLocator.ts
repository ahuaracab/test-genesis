import type { Browser, ChainablePromiseElement } from "webdriverio";
import type { ActionOptions, Locator } from "@drivers/ui/UiDriver";

export interface AppiumLocatorOptions {
  browser: Browser;
  selector: string;
}

const DEFAULT_TIMEOUT = 5000;

/**
 * Layer 3 (framework-specific). Mirrors `SeleniumLocator`'s resolve-on-demand shape
 * (see that file's doc comment — this class is the "future Appium-backed Locator" it
 * anticipates), adapted to the `webdriverio` client API instead of raw `selenium-webdriver`.
 *
 * `browser.$(selector)` returns a `WebdriverIO.Element` "element proxy" immediately
 * (it does not itself wait for the element to exist); every method below re-resolves it
 * via `$()` rather than caching a handle, for the same stale-reference-avoidance reason as
 * the Selenium adapter — mobile UIs re-render at least as often as web DOMs (list
 * virtualization, native transitions).
 *
 * Selector strings are passed straight through to WebdriverIO's selector engine, so this
 * supports whatever WebdriverIO/Appium natively understands: accessibility id (`~name`),
 * `-ios predicate string:...`, `-ios class chain:...`, `-android uiautomator:...`, plain
 * CSS in mobile-web/browser mode, and XPath (`//...`). No adapter-side parsing/validation
 * is done — an invalid selector surfaces as a WebdriverIO/Appium error at call time.
 */
export class AppiumLocator implements Locator {
  private readonly browser: Browser;
  private readonly selector: string;

  constructor(options: AppiumLocatorOptions) {
    this.browser = options.browser;
    this.selector = options.selector;
  }

  private resolve(): ChainablePromiseElement {
    return this.browser.$(this.selector);
  }

  async click(opts?: ActionOptions): Promise<void> {
    const timeout = opts?.timeout ?? DEFAULT_TIMEOUT;
    const element = await this.resolve();
    await element.waitForDisplayed({ timeout });
    await element.click();
  }

  async fill(value: string, opts?: ActionOptions): Promise<void> {
    const timeout = opts?.timeout ?? DEFAULT_TIMEOUT;
    const element = await this.resolve();
    await element.waitForDisplayed({ timeout });
    await element.clearValue();
    await element.setValue(value);
  }

  async isVisible(): Promise<boolean> {
    try {
      const element = await this.resolve();
      return await element.isDisplayed();
    } catch {
      return false;
    }
  }

  async textContent(): Promise<string | null> {
    try {
      const element = await this.resolve();
      return await element.getText();
    } catch {
      return null;
    }
  }

  async waitFor(opts?: { state?: "visible" | "hidden" | "attached" | "detached"; timeout?: number }): Promise<void> {
    const timeout = opts?.timeout ?? DEFAULT_TIMEOUT;
    const state = opts?.state ?? "visible";
    const element = await this.resolve();

    switch (state) {
      case "attached":
        await element.waitForExist({ timeout });
        return;
      case "detached":
        await element.waitForExist({ timeout, reverse: true });
        return;
      case "hidden":
        await element.waitForDisplayed({ timeout, reverse: true });
        return;
      case "visible":
      default:
        await element.waitForDisplayed({ timeout });
        return;
    }
  }
}
