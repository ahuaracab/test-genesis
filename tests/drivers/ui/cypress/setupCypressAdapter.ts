import { setActiveStepRunner } from "@core/StepRunner";
import { setActiveResultSink } from "@core/decorators";
import { CypressStepRunner } from "@drivers/ui/cypress/CypressStepRunner";
import { CypressResultSink } from "@drivers/ui/cypress/CypressResultSink";

/**
 * Registers the Cypress `StepRunner` and `ResultSink` so every `@testCase`/`@step`-decorated
 * Business Component method traces and persists correctly. Cypress has no fixture-injection
 * mechanism the way Playwright does (`test.extend()`), so this is called explicitly instead —
 * typically once from a Cypress support file (`cypress/support/e2e.ts`) via `before(setupCypressAdapter)`,
 * or at the top of each spec if you're not using a support file.
 *
 * Requires the Node-side task registered too — see `cypressNodeTasks.ts`.
 *
 * This only wires tracing/persistence. Business Components still need a `UiDriver` passed in
 * their `TestContextOptions` — for Cypress that's the shared `cypressUiDriver` singleton
 * exported from `CypressUiDriver.ts` (there's nothing per-test to inject, unlike Playwright/
 * Selenium/Appium): `new YourPage({ uiDriver: cypressUiDriver })`.
 */
export function setupCypressAdapter(): void {
  setActiveStepRunner(new CypressStepRunner());
  setActiveResultSink(new CypressResultSink());
}
