import type { Locator as PwLocator } from "@playwright/test";
import type { ActionOptions, Locator } from "@drivers/ui/UiDriver";

/**
 * Layer 3 (framework-specific). Thin 1:1 wrapper around a Playwright `Locator` — every
 * method delegates directly to the native Playwright method of the same name/semantics.
 * See AGENTS.md rule 14: Business Components never see `PwLocator` directly, only `Locator`.
 */
export class PlaywrightLocator implements Locator {
  constructor(private readonly pwLocator: PwLocator) {}

  click(opts?: ActionOptions): Promise<void> {
    return this.pwLocator.click(opts);
  }

  fill(value: string, opts?: ActionOptions): Promise<void> {
    return this.pwLocator.fill(value, opts);
  }

  isVisible(): Promise<boolean> {
    return this.pwLocator.isVisible();
  }

  textContent(): Promise<string | null> {
    return this.pwLocator.textContent();
  }

  waitFor(opts?: { state?: "visible" | "hidden" | "attached" | "detached"; timeout?: number }): Promise<void> {
    return this.pwLocator.waitFor(opts);
  }
}
