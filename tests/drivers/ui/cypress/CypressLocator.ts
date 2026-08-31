/// <reference types="cypress" />

import type { ActionOptions, Locator } from "@drivers/ui/UiDriver";
import { cypressChainToPromise } from "@drivers/ui/cypress/cypressPromise";

const DEFAULT_TIMEOUT = 4000; // Cypress's own default `cy.get()`/assertion timeout.

/**
 * Layer 3 (framework-specific). Holds only a selector string and re-issues `cy.get(selector)`
 * on every method — the same "resolve on demand, never cache the element" shape as
 * `SeleniumLocator`, and for the same reason: caching a resolved element defeats retry-ability
 * and risks acting on a stale/detached node once the DOM re-renders between calls.
 *
 * Re-issuing `cy.get()` here is not a compromise, though — it is how Cypress locators are
 * meant to work: `cy.get(selector)` itself already retries internally against its timeout
 * until the element exists (and, chained with `.should()`, until it satisfies an assertion),
 * so each method below gets Cypress's native retry behavior for free within its own single
 * chain. What is intentionally NOT attempted is retrying *across* separate `Locator` calls as
 * one Cypress command queue the way idiomatic `cy.get(x).click()` chains do inside a single
 * test body — each method here is its own independent chain, bridged to a `Promise` via
 * `cypressChainToPromise()` (see that file, and the top of `CypressUiDriver.ts`, for why).
 */
export class CypressLocator implements Locator {
  constructor(private readonly selector: string) {}

  async click(opts?: ActionOptions): Promise<void> {
    // Note the `async`/`await` here rather than `.then(() => undefined)`: Cypress's `.then()`
    // typings treat a callback that returns `undefined` as "pass the original subject through
    // unchanged" (mirroring real runtime behavior), so appending `.then(() => undefined)` does
    // NOT actually narrow the resolved type to `void` — it stays `JQuery<HTMLElement>`. Simply
    // `await`-ing the chain inside an `async` method and returning nothing sidesteps that
    // typing quirk entirely; the resolved value is still discarded, just without fighting the
    // type checker to do it.
    await cypressChainToPromise(() =>
      cy
        .get(this.selector, { timeout: opts?.timeout ?? DEFAULT_TIMEOUT, log: false })
        .click({ force: opts?.force, timeout: opts?.timeout ?? DEFAULT_TIMEOUT, log: false })
    );
  }

  async fill(value: string, opts?: ActionOptions): Promise<void> {
    await cypressChainToPromise(() =>
      cy
        .get(this.selector, { timeout: opts?.timeout ?? DEFAULT_TIMEOUT, log: false })
        // `.clear()` first so `fill()` means "set the value", matching the Playwright/Selenium
        // adapters' semantics, rather than Cypress's own `.type()` default of appending.
        .clear({ force: opts?.force, timeout: opts?.timeout ?? DEFAULT_TIMEOUT, log: false })
        .type(value, { force: opts?.force, timeout: opts?.timeout ?? DEFAULT_TIMEOUT, log: false })
    );
  }

  isVisible(): Promise<boolean> {
    return cypressChainToPromise<boolean>(() =>
      cy.get("body", { log: false }).then<boolean>(($body) => {
        const $el = $body.find(this.selector);
        return $el.length > 0 && $el.is(":visible");
      })
    );
  }

  textContent(): Promise<string | null> {
    // Cast at the chain boundary, not a shortcut: Cypress's own `.then<S>()` typings union
    // whatever `S` a callback returns with the incoming subject type unless `S` matches one
    // of a few narrow built-in overloads (exactly `string | number | boolean`, `HTMLElement`,
    // etc.) — `string | null` doesn't qualify, so without the cast TS would report the
    // resolved type as `string | JQuery<HTMLBodyElement> | null` even though the callback
    // below can only ever actually return a `string` or `null`. See the top-of-file comment
    // in `CypressUiDriver.ts` for the wider async/await-vs-command-queue tension this adapter
    // is already navigating; this is a narrower, purely type-level instance of the same
    // "the contract wants a plain type, Cypress's types want to describe the whole queue"
    // friction.
    return cypressChainToPromise<string | null>(
      () =>
        cy.get("body", { log: false }).then(($body) => {
          const $el = $body.find(this.selector);
          return $el.length > 0 ? $el.text() : null;
        }) as unknown as Cypress.Chainable<string | null>
    );
  }

  async waitFor(opts?: {
    state?: "visible" | "hidden" | "attached" | "detached";
    timeout?: number;
  }): Promise<void> {
    const timeout = opts?.timeout ?? DEFAULT_TIMEOUT;
    const state = opts?.state ?? "visible";

    switch (state) {
      case "attached":
        await cypressChainToPromise(() => cy.get(this.selector, { timeout, log: false }));
        return;
      case "detached":
        await cypressChainToPromise(() =>
          cy.get("body", { timeout, log: false }).should(($body) => {
            expect($body.find(this.selector)).to.have.length(0);
          })
        );
        return;
      case "hidden":
        await cypressChainToPromise(() =>
          cy.get("body", { timeout, log: false }).should(($body) => {
            const $el = $body.find(this.selector);
            expect($el.length === 0 || $el.is(":hidden")).to.eq(true);
          })
        );
        return;
      case "visible":
      default:
        await cypressChainToPromise(() => cy.get(this.selector, { timeout, log: false }).should("be.visible"));
        return;
    }
  }
}
