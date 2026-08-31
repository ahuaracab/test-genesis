/// <reference types="cypress" />

/**
 * Layer 3 (framework-specific). Reference `UiDriver` implementation backed by Cypress's
 * global `cy` command API — the first REAL `UiDriver` reference for a framework whose
 * execution model does not match the interface it is being asked to implement.
 *
 * ---- STATUS: confirmed partial. Read before relying on this adapter. ----
 *
 * Verified by running real specs against a live browser (not just type-checked), across many
 * iterations:
 *
 *  - A `UiDriver` method called ALONE from an outer `cy.wrap(x).then(() => driver.method())`
 *    works reliably. `cypressChainToPromise()` (see `cypressPromise.ts`) returns the built
 *    `Cypress.Chainable` directly (cast as `Promise<T>`) rather than wrapping it in a
 *    separately-constructed Promise, which is what makes this much work at all — an earlier
 *    version wrapped in `new Cypress.Promise(...)` and deadlocked outright.
 *
 *  - A Business Component method that chains multiple `this.driver.*` calls via explicit
 *    `.then()` (`this.driver.goto(x).then(() => this.driver.currentUrl())`), called directly
 *    from `cy.wrap(x).then(() => component.method())` with NO `@testCase` decorator involved,
 *    also works reliably.
 *
 *  - The same method wrapped in this framework's `@testCase` decorator (`core/decorators.ts`)
 *    does NOT reliably return its value — the outer `.then()` receives whatever the initial
 *    `cy.wrap()` subject was instead of the method's actual return. This reproduces even after
 *    removing every `async function` from the call path (decorator, `StepRunner`, `ResultSink`
 *    persistence) in favor of plain `.then()`/`.catch()` chaining throughout, which fixed
 *    several related failures but not this one. The remaining cause has not been isolated.
 *
 * Practical consequence: use this adapter's `UiDriver` methods directly, or compose them with
 * `.then()` in a spec or a plain (non-decorated) Business Component method, with confidence.
 * Do NOT rely on `@testCase`/`@step`-decorated methods to correctly return a value when used
 * with this adapter until this is root-caused — treat decorated Cypress Business Components as
 * unverified, and prefer asserting inside the method (or via `cy` commands after it) rather
 * than depending on its resolved return value reaching the caller.
 *
 * What still works regardless: retry-ability WITHIN a single chain (`cy.get(x, {timeout}).should(...)`
 * still retries natively, since the whole chain is built and queued synchronously before the
 * wrapping value is ever consumed); command failures still fail the running test directly via
 * Cypress's own reporting rather than surfacing as a caught `Promise` rejection (a deliberate
 * non-goal, not a bug — reimplementing Cypress's failure reporting on top of rejection would
 * fight the test runner). The escape hatch every adapter provides still applies here too: reach
 * through `driver.raw` (the real `cy` object) from a file explicitly marked
 * `// framework-specific` (see AGENTS.md rule 14) and write idiomatic Cypress directly for any
 * flow this adapter doesn't yet handle cleanly.
 */
import type { Locator, NavigationResult, NetworkInterceptor, UiDriver } from "@drivers/ui/UiDriver";
import { CypressLocator } from "@drivers/ui/cypress/CypressLocator";
import { CypressNetworkInterceptor } from "@drivers/ui/cypress/CypressNetworkInterceptor";
import { cypressChainToPromise } from "@drivers/ui/cypress/cypressPromise";

export class CypressUiDriver implements UiDriver {
  readonly name = "cypress";
  readonly network: NetworkInterceptor;

  constructor() {
    this.network = new CypressNetworkInterceptor();
  }

  async goto(path: string, opts?: { timeout?: number }): Promise<NavigationResult> {
    await cypressChainToPromise(() => cy.visit(path, { timeout: opts?.timeout, log: false }));
    const url = await cypressChainToPromise(() => cy.url({ log: false }));
    return {
      url,
      // `cy.visit()` yields the remote `AUTWindow`, not a `Response`-like object — Cypress
      // tracks the navigation's HTTP status internally only to decide whether to honor
      // `failOnStatusCode`, and does not expose it back through the public `cy` API. Same
      // honest `null` as `SeleniumUiDriver.goto()`, and for an analogous reason: the native
      // driver genuinely has no primitive to read it from here.
      status: null,
    };
  }

  locator(selector: string): Locator {
    return new CypressLocator(selector);
  }

  async evaluate<T>(fn: (...args: unknown[]) => T, ...args: unknown[]): Promise<T> {
    // Unlike Playwright, which runs the app across a CDP boundary and therefore has to ship
    // `fn`'s source as a string to reconstitute inside the page, Cypress runs the
    // application-under-test in an iframe within the SAME browser tab/JS realm as the test
    // itself. `cy.window()` hands back that real `Window` object directly, so `fn` can just
    // be invoked as-is (with `win` as `this`) — no serialization trick required.
    // Same cast-at-the-boundary reasoning as `CypressLocator.textContent()`: with `T` an
    // unconstrained generic, `.then<T>()` can never match Cypress's narrow built-in overloads,
    // so its typings fall back to unioning `T` with the previous subject (`AUTWindow`) instead
    // of resolving to plain `Chainable<T>`. The cast is a type-level fix only — at runtime
    // `fn.apply(win, args)` really does produce a `T`.
    return cypressChainToPromise<T>(
      () => cy.window({ log: false }).then((win) => fn.apply(win, args)) as unknown as Cypress.Chainable<T>
    );
  }

  async screenshot(opts?: { path?: string }): Promise<Buffer | void> {
    // `cy.screenshot()` does not hand the captured bytes back to in-browser test code — the
    // actual image capture happens out-of-process, driven by Cypress's Node-side server over
    // CDP, and is written straight to disk (under the project's configured `screenshotsFolder`
    // unless overridden). There is no `Buffer` to return here, unlike Playwright/Selenium,
    // which can read the raw bytes back into the driver process. `opts.path`, if given, is
    // passed through as Cypress's screenshot "name" argument — it resolves relative to
    // `screenshotsFolder`, it is not an arbitrary absolute filesystem path the way
    // `PlaywrightUiDriver.screenshot()`'s `path` is.
    if (opts?.path) {
      await cypressChainToPromise(() => cy.screenshot(opts.path as string, { log: false }));
      return;
    }
    await cypressChainToPromise(() => cy.screenshot({ log: false }));
  }

  currentUrl(): Promise<string> {
    return cypressChainToPromise(() => cy.url({ log: false }));
  }

  /** Escape hatch. Only use inside a file marked `// framework-specific`. See AGENTS.md rule 14. */
  get raw(): Cypress.cy {
    return cy;
  }
}

/**
 * Shared singleton instance. Unlike Playwright/Selenium/Appium — where each `UiDriver` wraps
 * a specific injected `page`/`driver` handle and a fresh instance is built per test by the
 * fixture layer — Cypress commands always run against one implicit global `cy`, so there is
 * nothing per-test to inject: every `CypressUiDriver` instance behaves identically. Business
 * Components construct with `new YourPage({ uiDriver: cypressUiDriver })` (or via a small
 * project-level helper that does the same) rather than receiving a driver from a fixture.
 */
export const cypressUiDriver = new CypressUiDriver();
