/// <reference types="cypress" />

import type { StepRunner } from "@core/StepRunner";

/**
 * Layer 3 (framework-specific).
 *
 * Uses `Cypress.log()` (the synchronous, documented log-entry API meant for custom commands
 * to report themselves in the Command Log) rather than the `cy.log()` COMMAND, and — like
 * every other `StepRunner`/decorator in this codebase — is NOT `async`. Both are load-bearing:
 * `cy.log()` is a queued command needing the `cypressChainToPromise` bridge, and `async`
 * unconditionally wraps whatever `fn()` returns in a genuine native `Promise`. Either one
 * alone has been observed, via real spec runs, to make a decorated method lose its return
 * value on the way back to the outer `cy...then()` — see `cypressPromise.ts` and the
 * file-level note in `core/decorators.ts` for the confirmed root cause. `Cypress.log()` never
 * touches the command queue, and plain `.then()`/`.catch()` chaining never introduces the
 * native-Promise wrapper, so this method adds zero risk regardless of how many steps `fn`
 * performs internally.
 */
export class CypressStepRunner implements StepRunner {
  run<T>(title: string, fn: () => Promise<T>): Promise<T> {
    Cypress.log({ name: "step", message: `▶ ${title}` });
    const startedAt = Date.now();

    return fn().then(
      (result) => {
        const durationMs = Date.now() - startedAt;
        Cypress.log({ name: "step", message: `✔ ${title} (${durationMs}ms)` });
        return result;
      },
      (error: unknown) => {
        const durationMs = Date.now() - startedAt;
        Cypress.log({ name: "step", message: `✘ ${title} (${durationMs}ms)` });
        throw error;
      }
    );
  }
}
