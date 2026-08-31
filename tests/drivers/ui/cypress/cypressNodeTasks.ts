import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { RESULT_SINK_TASK_NAME } from "@drivers/ui/cypress/CypressResultSink";

/**
 * Node-side counterpart to `CypressResultSink`. Cypress's `setupNodeEvents` function runs
 * in a real Node process (unlike spec code, which is bundled into the browser), so this is
 * where the actual filesystem write for `@testCase` results happens for the Cypress adapter.
 *
 * Wire it into your project's `cypress.config.ts`:
 *
 *   import { defineConfig } from "cypress";
 *   import { registerResultSinkTask } from "./tests/drivers/ui/cypress/cypressNodeTasks";
 *
 *   export default defineConfig({
 *     e2e: {
 *       setupNodeEvents(on) {
 *         registerResultSinkTask(on);
 *       },
 *     },
 *   });
 */
export function registerResultSinkTask(
  on: (event: "task", tasks: Record<string, (arg: unknown) => unknown>) => void,
  path = "reports/.test-case-partial.ndjson"
): void {
  on("task", {
    [RESULT_SINK_TASK_NAME]: async (result: unknown) => {
      await mkdir(dirname(path), { recursive: true });
      await appendFile(path, `${JSON.stringify(result)}\n`, "utf8");
      return null; // cy.task() requires a non-undefined return value.
    },
  });
}
