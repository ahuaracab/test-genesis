import { By, WebDriver, WebElement, until } from "selenium-webdriver";
import type { ActionOptions, Locator } from "@drivers/ui/UiDriver";

export interface SeleniumLocatorOptions {
  driver: WebDriver;
  selector: string;
}

const DEFAULT_TIMEOUT = 5000;

/**
 * Layer 3 (framework-specific). Selenium has no lazy "Locator" object equivalent to
 * Playwright's — every method here re-resolves the `WebElement` from `By.css(selector)`
 * on each call instead of caching it, which avoids stale-element-reference errors when
 * the DOM re-renders between actions. v1 supports CSS selectors only (via `By.css`);
 * XPath/other `By` strategies are out of scope until a real need surfaces.
 *
 * Kept framework-agnostic in its internal shape (driver + selector, resolve-on-demand)
 * so it can be reused almost as-is by a future Appium-backed Locator (Appium speaks the
 * same WebDriver protocol) — see AGENTS.md rule 14 / the Selenium adapter's role as the
 * Phase 4 mobile base.
 */
export class SeleniumLocator implements Locator {
  private readonly driver: WebDriver;
  private readonly by: By;

  constructor(options: SeleniumLocatorOptions) {
    this.driver = options.driver;
    this.by = By.css(options.selector);
  }

  private findElement(): Promise<WebElement> {
    return this.driver.findElement(this.by);
  }

  async click(opts?: ActionOptions): Promise<void> {
    const element = await this.driver.wait(until.elementLocated(this.by), opts?.timeout ?? DEFAULT_TIMEOUT);
    await element.click();
  }

  async fill(value: string, opts?: ActionOptions): Promise<void> {
    const element = await this.driver.wait(until.elementLocated(this.by), opts?.timeout ?? DEFAULT_TIMEOUT);
    await element.clear();
    await element.sendKeys(value);
  }

  async isVisible(): Promise<boolean> {
    try {
      const element = await this.findElement();
      return await element.isDisplayed();
    } catch {
      return false;
    }
  }

  async textContent(): Promise<string | null> {
    try {
      const element = await this.findElement();
      return await element.getText();
    } catch {
      return null;
    }
  }

  async waitFor(opts?: { state?: "visible" | "hidden" | "attached" | "detached"; timeout?: number }): Promise<void> {
    const timeout = opts?.timeout ?? DEFAULT_TIMEOUT;
    const state = opts?.state ?? "visible";

    switch (state) {
      case "attached": {
        await this.driver.wait(until.elementLocated(this.by), timeout);
        return;
      }
      case "detached": {
        await this.driver.wait(async () => {
          const elements = await this.driver.findElements(this.by);
          return elements.length === 0;
        }, timeout);
        return;
      }
      case "hidden": {
        const elements = await this.driver.findElements(this.by);
        if (elements.length === 0) return; // absent counts as hidden
        const element = await this.driver.wait(until.elementLocated(this.by), timeout);
        await this.driver.wait(until.elementIsNotVisible(element), timeout);
        return;
      }
      case "visible":
      default: {
        const element = await this.driver.wait(until.elementLocated(this.by), timeout);
        await this.driver.wait(until.elementIsVisible(element), timeout);
        return;
      }
    }
  }
}
