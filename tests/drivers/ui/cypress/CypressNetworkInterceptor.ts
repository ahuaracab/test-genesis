/// <reference types="cypress" />

import type { InterceptedExchange, InterceptHandle, InterceptRule, NetworkInterceptor } from "@drivers/ui/UiDriver";
import { cypressChainToPromise } from "@drivers/ui/cypress/cypressPromise";

// `RouteMatcher`/`RouteMatcherOptions` are declared in Cypress's own `net-stubbing.d.ts`, but
// that file is a plain ES module pulled in via a `/// <reference path>` from `cypress`'s
// `types/index.d.ts` — that only adds it to the compilation, it does NOT re-export its named
// types through the `"cypress"` package entrypoint, so `import type { RouteMatcher } from
// "cypress"` does not resolve. Deriving the type from `cy.intercept`'s own first-parameter
// signature sidesteps that packaging quirk without hardcoding a duplicate shape that could
// drift from whatever the installed Cypress version actually accepts.
type InterceptMatcher = Parameters<typeof cy.intercept>[0];

/**
 * Layer 3 (framework-specific).
 *
 * Unlike the Playwright and Selenium adapters, this one does not have to reconcile the
 * `NetworkInterceptor` contract with a mismatched native model — the contract's doc comment
 * says outright that its "register before act, wait after" shape was modeled on Cypress, and
 * this is that native shape: `register()` maps directly onto `cy.intercept()`, and `waitFor()`
 * maps directly onto running the action and then `cy.wait('@alias')`. No bridging trick is
 * needed here beyond the usual `cypressChainToPromise()` conversion every other file in this
 * adapter also uses to hand a `cy` chain back as a real `Promise`.
 *
 * A generated alias (`intercept-0`, `intercept-1`, ...) backs every `InterceptHandle` so
 * callers never have to invent or manage Cypress alias names themselves.
 */
export class CypressNetworkInterceptor implements NetworkInterceptor {
  private readonly aliasesByHandleId = new Map<string, string>();
  private nextId = 0;

  register(rule: InterceptRule): InterceptHandle {
    const id = `intercept-${this.nextId++}`;
    const alias = id;

    // `Parameters<typeof cy.intercept>[0]` resolves to only the LAST overload's first-param
    // type (a plain `StringMatcher`), not a union across all of `cy.intercept`'s overloads —
    // that's a general TypeScript limitation with overloaded function types, not a Cypress
    // quirk. The object literal below (a `{ url, method? }` matcher) is exactly what the
    // FIRST overload accepts instead, so the double cast through `unknown` is intentional:
    // it is telling TypeScript to trust the overload that actually gets picked at the call
    // site below, not the narrower one `Parameters<>` happened to surface.
    const matcher = (
      rule.method ? { url: rule.urlPattern, method: rule.method } : { url: rule.urlPattern }
    ) as unknown as InterceptMatcher;

    // Real side effect against the page, on purpose — this is the point of the "Cypress is
    // the base model" note above. `cy.intercept()` itself queues onto the command queue like
    // any other `cy` call, so this still has to go through `cypressChainToPromise()`; it just
    // doesn't need to be awaited by the caller of `register()`, only enqueued before the
    // `action()` that `waitFor()` will later run.
    void cypressChainToPromise(() => cy.intercept(matcher).as(alias));

    this.aliasesByHandleId.set(id, alias);
    return { id };
  }

  async waitFor<TReq = unknown, TRes = unknown>(
    handle: InterceptHandle,
    action: () => Promise<void>,
    opts?: { timeout?: number }
  ): Promise<InterceptedExchange<TReq, TRes>> {
    const alias = this.aliasesByHandleId.get(handle.id);
    if (!alias) {
      throw new Error(`No InterceptRule registered for handle "${handle.id}". Call network.register() first.`);
    }

    // "Register before act, wait after": the rule is already installed (see `register()`
    // above), so it is safe to run the triggering action first and only then wait for the
    // aliased exchange to resolve — the opposite order from the Playwright adapter, which has
    // to start the wait *before* the action to avoid a race.
    await action();

    const interception = await cypressChainToPromise(() =>
      cy.wait(`@${alias}`, { timeout: opts?.timeout, log: false })
    );

    return {
      url: interception.request.url,
      method: interception.request.method,
      status: interception.response?.statusCode ?? 0,
      requestBody: (interception.request.body as TReq) ?? null,
      responseBody: (interception.response?.body as TRes) ?? null,
    };
  }
}
