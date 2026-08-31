import type { Page, Response as PwResponse } from "@playwright/test";
import type { InterceptedExchange, InterceptHandle, InterceptRule, NetworkInterceptor } from "@drivers/ui/UiDriver";

/**
 * Layer 3 (framework-specific).
 *
 * Design note — "register before act" vs Playwright's "waitForResponse alongside act":
 * The `NetworkInterceptor` contract is modeled on Cypress, where `cy.intercept()` (register)
 * happens strictly before the triggering action. Playwright has no equivalent standalone
 * registration primitive — `page.waitForResponse(matcher)` must be set up together with
 * (immediately before, in a `Promise.all`) the action that triggers the response, or the
 * response can race ahead and be missed.
 *
 * To reconcile the two: `register()` does NOT touch Playwright at all. It only stores the
 * `InterceptRule` in an internal `Map<string, InterceptRule>` keyed by a generated handle id
 * and returns the handle immediately — this satisfies "register before act" at the contract
 * level without any side effect on the page. The real Playwright wiring is deferred entirely
 * to `waitFor()`, which looks up the stored rule, builds a URL/method matcher function from
 * it, and runs `Promise.all([page.waitForResponse(matcherFn), action()])` — this is the
 * point where Playwright's own "register alongside act" requirement is actually satisfied,
 * just deferred until the caller supplies the action. The two-phase contract and Playwright's
 * one-phase requirement are bridged by simply not calling into Playwright during `register()`.
 */
export class PlaywrightNetworkInterceptor implements NetworkInterceptor {
  private readonly rules = new Map<string, InterceptRule>();
  private nextId = 0;

  constructor(private readonly page: Page) {}

  register(rule: InterceptRule): InterceptHandle {
    const id = `intercept-${this.nextId++}`;
    this.rules.set(id, rule);
    return { id };
  }

  async waitFor<TReq = unknown, TRes = unknown>(
    handle: InterceptHandle,
    action: () => Promise<void>,
    opts?: { timeout?: number }
  ): Promise<InterceptedExchange<TReq, TRes>> {
    const rule = this.rules.get(handle.id);
    if (!rule) {
      throw new Error(`No InterceptRule registered for handle "${handle.id}". Call network.register() first.`);
    }

    const matches = (response: PwResponse): boolean => {
      const url = response.url();
      const urlMatches =
        typeof rule.urlPattern === "string" ? url.includes(rule.urlPattern) : rule.urlPattern.test(url);
      if (!urlMatches) return false;
      if (rule.method && response.request().method().toUpperCase() !== rule.method.toUpperCase()) {
        return false;
      }
      return true;
    };

    const [response] = await Promise.all([
      this.page.waitForResponse(matches, { timeout: opts?.timeout }),
      action(),
    ]);

    let requestBody: TReq | null = null;
    try {
      requestBody = (response.request().postDataJSON() as TReq) ?? null;
    } catch {
      requestBody = null;
    }

    let responseBody: TRes | null = null;
    try {
      responseBody = (await response.json()) as TRes;
    } catch {
      responseBody = null;
    }

    return {
      url: response.url(),
      method: response.request().method(),
      status: response.status(),
      requestBody,
      responseBody,
    };
  }
}
