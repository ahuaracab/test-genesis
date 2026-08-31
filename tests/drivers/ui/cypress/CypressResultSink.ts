import type { ResultSink, TestCaseResult } from "@core/decorators";
import { cypressChainToPromise } from "@drivers/ui/cypress/cypressPromise";

/** The `cy.task()` name this sink invokes — must match what `registerResultSinkTask` registers. */
export const RESULT_SINK_TASK_NAME = "testGenesis:appendTestCaseResult";

/**
 * Browser-side `ResultSink` for Cypress. Cypress spec code runs inside the browser sandbox,
 * where there is no filesystem — so this sink cannot write NDJSON directly the way
 * `NodeFileResultSink` does for Node-based adapters. Instead it hands the result to
 * `cy.task()`, which crosses into Cypress's Node-side plugin process, where the actual file
 * write happens (see `cypressNodeTasks.ts`, `registerResultSinkTask`).
 *
 * Register this once per spec (or in a global `before`/`beforeEach` hook) via
 * `setActiveResultSink(new CypressResultSink())`, alongside `setActiveStepRunner(new CypressStepRunner())`.
 */
export class CypressResultSink implements ResultSink {
  async persist(result: TestCaseResult): Promise<void> {
    // `cy.task()` returns a Cypress chainable, not a native Promise — bridged through the
    // same helper every other file in this adapter uses (see cypressPromise.ts) instead of
    // re-deriving the wrapping logic here.
    await cypressChainToPromise(() => cy.task(RESULT_SINK_TASK_NAME, result, { log: false }));
  }
}
