/**
 * AzureDevOpsSystempter — implementation of `TrackerSystempter` (see `../../TrackerSystempter.ts`)
 * backed by the Azure DevOps Services REST API (`wit` and `test` areas), called with the
 * platform `fetch` — no SDK dependency.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHY THIS SystemPTER LOOKS DIFFERENT FROM THE NOTION ONE
 * ─────────────────────────────────────────────────────────────────────────────
 * Notion has no native Test Plan / Test Suite / Test Case item, so that Systempter had to
 * synthesize the whole methodology out of 4 plain databases. Azure DevOps does not need
 * that: Test Plan, Test Suite and Test Case are real, first-class item kinds with their
 * own dedicated REST surface —
 *
 *   - Work items (User Story, Bug, Test Case, ...):  `_apis/wit/workitems`
 *   - Test Plans / Suites / Suite membership:        `_apis/test/plans`, `_apis/testplan/...`
 *   - Test runs and results (execution):             `_apis/test/runs`
 *
 * so this Systempter is mostly a thin, faithful mapping onto those three surfaces rather
 * than an invented schema. See `AZURE_DEVOPS_SETUP.md` for the PAT scopes and env vars
 * this Systempter expects.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * DESIGN DECISIONS (non-obvious, called out per task instructions)
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * 1. Field resolution is by *reference name*, not display name. Azure DevOps work item
 *    fields are addressed as `System.Title`, `Microsoft.VSTS.Common.Severity`,
 *    `Custom.XXX`, etc. `resolveField()` maps an abstract key (from
 *    `.agents/tracker-required.yaml`) to a reference name via a configurable `fieldMap`,
 *    seeded with `DEFAULT_FIELD_MAP` below. Several abstract keys land on genuine native
 *    ADO fields (`acceptance_criteria` -> `Microsoft.VSTS.Common.AcceptanceCriteria`,
 *    `qa_assignee` -> `System.AssignedTo`); most others have no first-party equivalent
 *    and default to a `Custom.*` reference name that the consumer's ADO process must
 *    define before first use (documented in `AZURE_DEVOPS_SETUP.md`).
 *
 * 2. Field *existence* is checked against the organization's process schema before a
 *    write is attempted, via `GET _apis/wit/fields/{refName}`, which 404s if the field
 *    was never added to the process. Only then does `writeField()` fall back to
 *    `fallback.target` from `tracker-required.yaml` (mirrored locally as
 *    `FALLBACK_TABLE`, same rationale as the Notion Systempter's design decision #4) —
 *    a missing field degrades to a comment/description write instead of throwing.
 *
 * 3. `transition()` writes `System.State` directly. Azure DevOps process templates
 *    (Agile / Scrum / CMMI, or a customized inherited process) each ship *different*
 *    default state names for the same work item type (e.g. Agile's Bug states are
 *    `New/Active/Resolved/Closed`; Scrum's are different again), so there is no safe
 *    universal default for the abstract statuses in `tracker-workflows.yaml`. This
 *    Systempter requires a `statusMap` (work_type -> abstract status -> literal
 *    `System.State` value) for correct behavior; if an entry is missing it falls back
 *    to Title Case of the abstract slug as a best-effort guess and does NOT hide that
 *    guess — callers are expected to have set `statusMap` for real workflows (see
 *    `AZURE_DEVOPS_SETUP.md`).
 *
 * 4. `linkTestToStory()` writes only ONE side of the relation, unlike the Notion
 *    Systempter's explicit both-sides write. Azure DevOps work item links are a platform
 *    concept, not a per-database relation property: the two directional link types in a
 *    pair (`Microsoft.VSTS.Common.TestedBy-Forward` / `-Reverse`) are maintained by the
 *    platform itself — PATCHing one side automatically materializes the inverse link on
 *    the other work item. Patching both sides would create a duplicate-link error.
 *
 * 5. `createTestCase()` writes steps into `Microsoft.VSTS.TCM.Steps`, which Azure DevOps
 *    stores as a specific XML micro-format (an ordered `<steps>` list of `<step>`
 *    elements, each with two `<parameterizedString>` children carrying *HTML-escaped-
 *    inside-XML-escaped* action/expected text). See `buildStepsXml()` for the minimal
 *    valid shape this Systempter emits, and the class-level comment there for why
 *    `precondition` is not part of that XML (ADO's Steps field has no precondition slot;
 *    it is written to `System.Description` instead).
 *
 * 6. `recordExecution()` is a genuine two-step (in practice three-step) flow against the
 *    Test Plans API, because Azure DevOps models "run a test" and "record its outcome"
 *    as separate resources:
 *      a. `POST _apis/test/runs` creates a Test Run scoped to a Test Plan (a Test Run
 *         cannot exist without a plan reference — `defaultTestPlanId` in the Systempter
 *         config is therefore required for this method, not optional).
 *      b. `PATCH _apis/test/runs/{runId}/results` posts the actual pass/fail/etc.
 *         outcome for the Test Case *inside* that run (a `TestCaseResult`, referencing
 *         the Test Case work item by id — it does not require the Test Case to be
 *         pointed/planned into a suite first).
 *      c. `PATCH _apis/test/runs/{runId}` closes the run (`state: "Completed"`) so it
 *         stops showing as in-progress in the Test Plans UI. Steps (a) and (b) are the
 *         two calls the task asked to document; (c) is bookkeeping this Systempter does not
 *         skip, since an eternally "in progress" run is a footgun for the next reader of
 *         the Test Plan.
 *    The returned `{ id }` is `"<runId>#<resultId>"`, since an ADO test result has no
 *    identity independent of the run it lives in.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type {
  AbstractDefectPayload,
  AbstractExecutionResult,
  AbstractTestCase,
  RichContext,
  TrackerSystempter,
} from "@tracker/TrackerSystempter";

// ── Config types ──────────────────────────────────────────────────────────

export interface AzureDevOpsSystempterConfig {
  /** Defaults to `process.env.AZURE_DEVOPS_ORG`. */
  organization?: string;
  /** Defaults to `process.env.AZURE_DEVOPS_PROJECT`. */
  project?: string;
  /** Defaults to `process.env.AZURE_DEVOPS_PAT`. */
  personalAccessToken?: string;
  /** REST api-version query param. Defaults to "7.1". */
  apiVersion?: string;
  /** abstractKey (from tracker-required.yaml) -> ADO field reference name. Merged over defaults. */
  fieldMap?: Partial<Record<string, string>>;
  /** work_type (from tracker-workflows.yaml) -> abstract status slug -> literal System.State value. */
  statusMap?: Partial<Record<string, Partial<Record<string, string>>>>;
  /**
   * Test Plan id that `recordExecution()` creates runs under. Required only for that
   * method — a Test Run cannot exist without a plan reference in Azure DevOps. Defaults
   * to `process.env.AZURE_DEVOPS_DEFAULT_TEST_PLAN_ID` when not passed explicitly.
   */
  defaultTestPlanId?: number;
  /** Link type reference name written from the Test Case side. Defaults to the standard
   *  Test/Requirement traceability pair's reverse leg ("Tests" as seen from a Test Case). */
  linkTypeTestToStory?: string;
}

type FallbackTarget = "comment" | "description";

interface FallbackSpec {
  target: FallbackTarget;
  label: string;
}

// Mirrors `.agents/tracker-required.yaml` `fallback:` blocks. Keep in sync by hand (same
// tradeoff as the Notion Systempter — see its design decision #4 for the rationale).
const FALLBACK_TABLE: Record<string, FallbackSpec> = {
  acceptance_criteria: { target: "description", label: "Acceptance Criteria" },
  test_status: { target: "comment", label: "Test Status" },
  severity: { target: "comment", label: "Severity" },
  automation_candidate: { target: "comment", label: "Automation Candidate" },
  acceptance_test_plan: { target: "comment", label: "Test Plan" },
  acceptance_test_results: { target: "comment", label: "Test Summary Report" },
  actual_result: { target: "description", label: "Actual Result" },
  expected_result: { target: "description", label: "Expected Result" },
  root_cause: { target: "comment", label: "Root Cause" },
  error_type: { target: "comment", label: "Error Type" },
  test_environment: { target: "description", label: "Test Environment" },
  evidence: { target: "comment", label: "Evidence" },
  workaround: { target: "comment", label: "Workaround" },
  fix: { target: "comment", label: "Fix" },
  qa_assignee: { target: "comment", label: "QA Assignee" },
  link_types: { target: "comment", label: "Link Types" },
};

// abstractKey -> default ADO field reference name. Overridable via `fieldMap`. Entries
// marked "native" are real out-of-the-box ADO fields; everything else is a `Custom.*`
// reference name the consumer must add to their process (see AZURE_DEVOPS_SETUP.md).
const DEFAULT_FIELD_MAP: Record<string, string> = {
  acceptance_criteria: "Microsoft.VSTS.Common.AcceptanceCriteria", // native (User Story)
  test_status: "Custom.TestStatus",
  severity: "Microsoft.VSTS.Common.Severity", // native (Bug) — only 4 default levels, see setup doc
  automation_candidate: "Custom.AutomationCandidate",
  acceptance_test_plan: "Custom.AcceptanceTestPlan",
  acceptance_test_results: "Custom.AcceptanceTestResults",
  actual_result: "Microsoft.VSTS.TCM.ReproSteps", // native (Bug), closest first-party fit
  expected_result: "Custom.ExpectedResult",
  root_cause: "Custom.RootCause", // CMMI process ships Microsoft.VSTS.CMMI.RootCause instead — override if used
  error_type: "Custom.ErrorType",
  test_environment: "Custom.TestEnvironment", // CMMI ships Microsoft.VSTS.CMMI.FoundInEnvironment — override if used
  evidence: "Custom.Evidence",
  workaround: "Custom.Workaround",
  fix: "Custom.Fix",
  qa_assignee: "System.AssignedTo", // native
};

const DEFAULT_LINK_TYPE_TEST_TO_STORY = "Microsoft.VSTS.Common.TestedBy-Reverse";

const ADO_OUTCOME_MAP: Record<string, string> = {
  passed: "Passed",
  failed: "Failed",
  blocked: "Blocked",
  // ADO has no literal "Skipped" outcome; "NotApplicable" is the closest first-party value.
  skipped: "NotApplicable",
};

function mergeDefined<T extends Record<string, string>>(base: T, override?: Partial<T>): T {
  const result: T = { ...base };
  if (override) {
    for (const key of Object.keys(override) as Array<keyof T>) {
      const value = override[key];
      if (value !== undefined) result[key] = value;
    }
  }
  return result;
}

function toTitleCase(slug: string): string {
  return slug
    .split("_")
    .map((w) => (w.length === 0 ? w : w[0]!.toUpperCase() + w.slice(1)))
    .join(" ");
}

/**
 * Reads `.agents/tracker-workflows.json`'s `statuses` section — the per-project, real
 * `System.State` names as they actually exist on your process (see
 * `test-documentation/references/tms-setup.md` §7 and `AZURE_DEVOPS_SETUP.md` §5). ADO ships
 * different default states per process template (Agile/Scrum/CMMI) with no safe universal
 * guess, so relying on `toTitleCase()` alone here is much riskier than for Notion. Absent
 * file/section is normal — falls through to `toTitleCase()`, same as before this existed.
 */
function loadDiscoveredStatusMap(): Partial<Record<string, Partial<Record<string, string>>>> {
  try {
    const raw = readFileSync(resolve(process.cwd(), ".agents/tracker-workflows.json"), "utf-8");
    const parsed = JSON.parse(raw) as {
      statuses?: Partial<Record<string, Partial<Record<string, string>>>>;
    };
    return parsed.statuses ?? {};
  } catch {
    return {};
  }
}

/** Explicit constructor config always wins over the discovered file, per work_type. */
function mergeStatusMaps(
  discovered: Partial<Record<string, Partial<Record<string, string>>>>,
  explicit: Partial<Record<string, Partial<Record<string, string>>>> | undefined
): Partial<Record<string, Partial<Record<string, string>>>> {
  const result: Partial<Record<string, Partial<Record<string, string>>>> = { ...discovered };
  if (explicit) {
    for (const workType of Object.keys(explicit)) {
      result[workType] = { ...discovered[workType], ...explicit[workType] };
    }
  }
  return result;
}

/**
 * Reads `.agents/tracker-workflows.json`'s `item_kinds` section for the real work-item-type
 * NAME of a work_type/classification this Systempter creates — see `createDefect()` and
 * `test-documentation/references/tms-setup.md` §7. Absent file/key is normal, not an error.
 */
function loadDiscoveredItemKind(key: string): string | undefined {
  try {
    const raw = readFileSync(resolve(process.cwd(), ".agents/tracker-workflows.json"), "utf-8");
    const parsed = JSON.parse(raw) as { item_kinds?: Partial<Record<string, string>> };
    return parsed.item_kinds?.[key];
  } catch {
    return undefined;
  }
}

function requireEnv(name: string, provided: string | undefined): string {
  const value = provided ?? process.env[name];
  if (!value) {
    throw new AzureDevOpsSystempterError(
      `Missing required configuration: ${name}. Set it in .env or pass it explicitly in AzureDevOpsSystempterConfig.`
    );
  }
  return value;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Wraps plain text as the minimal HTML the ADO web client itself emits for a step, then
 *  XML-escapes that HTML so it can sit inside a `<parameterizedString>` element. */
function toParameterizedString(plainText: string): string {
  const html = `<DIV><P>${escapeXml(plainText)}</P></DIV>`;
  return escapeXml(html);
}

type JsonPatchOp = { op: "add" | "replace" | "remove" | "test"; path: string; value?: unknown };

export class AzureDevOpsSystempterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AzureDevOpsSystempterError";
  }
}

export class AzureDevOpsSystempter implements TrackerSystempter {
  readonly provider = "azure-devops" as const;

  private readonly organization: string;
  private readonly project: string;
  private readonly personalAccessToken: string;
  private readonly apiVersion: string;
  private readonly fieldMap: Record<string, string>;
  private readonly statusMap: Partial<Record<string, Partial<Record<string, string>>>>;
  private readonly defaultTestPlanId?: number;
  private readonly linkTypeTestToStory: string;
  private readonly fieldExistenceCache = new Map<string, boolean>();

  constructor(config: AzureDevOpsSystempterConfig = {}) {
    this.organization = requireEnv("AZURE_DEVOPS_ORG", config.organization);
    this.project = requireEnv("AZURE_DEVOPS_PROJECT", config.project);
    this.personalAccessToken = requireEnv("AZURE_DEVOPS_PAT", config.personalAccessToken);
    this.apiVersion = config.apiVersion ?? "7.1";
    this.fieldMap = mergeDefined(DEFAULT_FIELD_MAP, config.fieldMap);
    this.statusMap = mergeStatusMaps(loadDiscoveredStatusMap(), config.statusMap);
    this.defaultTestPlanId =
      config.defaultTestPlanId ??
      (process.env.AZURE_DEVOPS_DEFAULT_TEST_PLAN_ID
        ? Number(process.env.AZURE_DEVOPS_DEFAULT_TEST_PLAN_ID)
        : undefined);
    this.linkTypeTestToStory = config.linkTypeTestToStory ?? DEFAULT_LINK_TYPE_TEST_TO_STORY;
  }

  // ── TrackerSystempter ─────────────────────────────────────────────────────

  async resolveField(_entity: string, abstractKey: string): Promise<string> {
    // Azure DevOps resolves fields by reference name globally across the project's
    // process (not per-entity like Jira's per-issue-type field ids), so `entity` is
    // accepted for interface conformance / future disambiguation but not part of the
    // lookup key today.
    const refName = this.fieldMap[abstractKey];
    if (!refName) {
      throw new AzureDevOpsSystempterError(
        `No Azure DevOps field mapped for abstract field "${abstractKey}". Add it to fieldMap.`
      );
    }
    return refName;
  }

  async transition(itemId: string, workType: string, toAbstractStatus: string): Promise<void> {
    const literalState =
      this.statusMap[workType]?.[toAbstractStatus] ?? toTitleCase(toAbstractStatus);
    await this.patchWorkItem(itemId, [
      { op: "add", path: "/fields/System.State", value: literalState },
    ]);
  }

  async writeField(itemId: string, abstractKey: string, value: unknown): Promise<void> {
    const refName = this.fieldMap[abstractKey];
    const exists = refName ? await this.fieldExists(refName) : false;

    if (refName && exists) {
      await this.patchWorkItem(itemId, [
        { op: "add", path: `/fields/${refName}`, value: this.renderFieldValue(value) },
      ]);
      return;
    }

    // Degrade gracefully per fallback.target in tracker-required.yaml (see FALLBACK_TABLE).
    const fallback = FALLBACK_TABLE[abstractKey];
    if (!fallback) {
      throw new AzureDevOpsSystempterError(
        `Abstract field "${abstractKey}" is neither mapped to an existing Azure DevOps field ` +
          `nor declared with a fallback in tracker-required.yaml. Cannot write.`
      );
    }
    await this.writeFallback(itemId, fallback, value);
  }

  async readField(itemId: string, abstractKey: string): Promise<unknown> {
    const refName = this.fieldMap[abstractKey];
    if (!refName) return undefined;
    const workItem = await this.getWorkItem(itemId, [refName]);
    return workItem.fields?.[refName];
  }

  async createTestCase(payload: AbstractTestCase): Promise<{ id: string }> {
    const stepsXml = this.buildStepsXml(payload.action, payload.expected);
    const ops: JsonPatchOp[] = [
      { op: "add", path: "/fields/System.Title", value: payload.title },
      { op: "add", path: "/fields/System.Description", value: escapeXml(payload.precondition) },
      { op: "add", path: "/fields/Microsoft.VSTS.TCM.Steps", value: stepsXml },
    ];

    const created = await this.request<{ id: number }>(
      `wit/workitems/$Test%20Case`,
      "POST",
      ops,
      "application/json-patch+json"
    );

    const id = String(created.id);

    if (payload.linkedStoryId) {
      // Best-effort, mirrors the Notion Systempter's stance: the test case itself was
      // created successfully even if the link write fails for some reason (permissions,
      // the story id being from another project, etc.) — surface but don't abort.
      try {
        await this.linkTestToStory(id, payload.linkedStoryId);
      } catch (err) {
        console.warn(
          `[AzureDevOpsSystempter] createTestCase: could not link ${id} to story ${payload.linkedStoryId}: ` +
            `${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return { id };
  }

  async linkTestToStory(testId: string, storyId: string): Promise<void> {
    // See design decision #4: only the Test Case side is patched. Azure DevOps
    // materializes the inverse ("Tests") link on the Story automatically.
    const storyUrl = `https://dev.azure.com/${this.organization}/_apis/wit/workItems/${storyId}`;
    await this.patchWorkItem(testId, [
      {
        op: "add",
        path: "/relations/-",
        value: { rel: this.linkTypeTestToStory, url: storyUrl },
      },
    ]);
  }

  async recordExecution(testId: string, result: AbstractExecutionResult): Promise<{ id: string }> {
    if (!this.defaultTestPlanId) {
      throw new AzureDevOpsSystempterError(
        "recordExecution requires a Test Plan: pass `defaultTestPlanId` in AzureDevOpsSystempterConfig " +
          "or set AZURE_DEVOPS_DEFAULT_TEST_PLAN_ID. Azure DevOps Test Runs cannot exist without a " +
          "plan reference — see design decision #6 in the header comment of this file."
      );
    }

    // Step (a): create the Test Run, scoped to the configured Test Plan.
    const run = await this.request<{ id: number }>("test/runs", "POST", {
      name: `Automated run — ${testId} — ${new Date().toISOString()}`,
      automated: true,
      state: "InProgress",
      plan: { id: this.defaultTestPlanId },
    });

    const comment = [result.notes, result.evidence?.length ? `Evidence:\n${result.evidence.map((e) => `- ${e}`).join("\n")}` : undefined]
      .filter(Boolean)
      .join("\n\n");

    // Step (b): post the outcome for this Test Case inside that run.
    const resultsResponse = await this.request<{ value: Array<{ id: number }> }>(
      `test/runs/${run.id}/results`,
      "PATCH",
      [
        {
          testCase: { id: testId },
          outcome: ADO_OUTCOME_MAP[result.status] ?? "NotApplicable",
          state: "Completed",
          comment: comment || undefined,
        },
      ]
    );
    const resultId = resultsResponse.value?.[0]?.id;

    // Step (c): close the run so it doesn't linger as "in progress" in the Test Plans UI.
    await this.request(`test/runs/${run.id}`, "PATCH", { state: "Completed" });

    return { id: `${run.id}#${resultId ?? "unknown"}` };
  }

  async createDefect(payload: AbstractDefectPayload): Promise<{ id: string }> {
    // "Bug" is a standard ADO work item type across Agile/Scrum/CMMI/Basic by default — no
    // schema-existence gap like Notion's. "Defect" and "Improvement" are NOT standard ADO
    // types on any process template, so both default to "Bug" too unless
    // `.agents/tracker-workflows.json`'s `item_kinds.<classification>` overrides them
    // (tms-setup.md §7) — e.g. a CMMI process that actually has a distinct "Issue" type.
    const issueTypeDefaults: Record<AbstractDefectPayload["classification"], string> = {
      bug: "Bug",
      defect: "Bug",
      improvement: "Bug",
    };
    const workItemType =
      loadDiscoveredItemKind(payload.classification) ?? issueTypeDefaults[payload.classification];

    const descriptionParts = [
      escapeXml(payload.description),
      payload.actualResult ? `<b>Actual Result:</b> ${escapeXml(payload.actualResult)}` : "",
      payload.expectedResult ? `<b>Expected Result:</b> ${escapeXml(payload.expectedResult)}` : "",
    ].filter((p) => p.length > 0);

    const ops: JsonPatchOp[] = [
      { op: "add", path: "/fields/System.Title", value: payload.title },
      { op: "add", path: "/fields/System.Description", value: descriptionParts.join("<br/><br/>") },
    ];
    if (payload.component) {
      ops.push({ op: "add", path: "/fields/System.AreaPath", value: payload.component });
    }
    if (payload.severity) {
      // Native field per DEFAULT_FIELD_MAP — written directly at creation time rather than via
      // writeField() below, since ADO's default Severity picklist has only 4 levels (see
      // AZURE_DEVOPS_SETUP.md's note); a value the process doesn't recognize fails the whole
      // create-work-item call, not just this one field, so it's set here deliberately, in the
      // open, rather than silently inside the generic fallback loop.
      ops.push({ op: "add", path: `/fields/${this.fieldMap.severity ?? "Microsoft.VSTS.Common.Severity"}`, value: payload.severity });
    }

    const created = await this.request<{ id: number }>(
      `wit/workitems/$${encodeURIComponent(workItemType)}`,
      "POST",
      ops,
      "application/json-patch+json"
    );
    const id = String(created.id);

    // Every remaining field already has a fallback path through writeField() — no bespoke
    // per-field code needed, same as createTestCase()'s siblings in the other Systempters.
    const abstractFields: Array<[string, unknown]> = [
      ["root_cause", payload.rootCause],
      ["error_type", payload.errorType],
      ["test_environment", payload.testEnvironment],
      ["evidence", payload.evidence],
      ["qa_assignee", payload.qaAssignee],
    ];
    for (const [key, value] of abstractFields) {
      if (value === undefined) continue;
      await this.writeField(id, key, value);
    }

    if (payload.sourceStoryId) {
      // "System.LinkTypes.Related" is a standard ADO link type present on every organization
      // by default (unlike `linkTypeTestToStory`, which is specifically the Test<->Story
      // coverage relation and would misrepresent a defect's causal/coverage link if reused).
      const storyUrl = `https://dev.azure.com/${this.organization}/_apis/wit/workItems/${payload.sourceStoryId}`;
      try {
        await this.patchWorkItem(id, [
          { op: "add", path: "/relations/-", value: { rel: "System.LinkTypes.Related", url: storyUrl } },
        ]);
      } catch (err) {
        console.warn(
          `[AzureDevOpsSystempter] createDefect: could not link ${id} to story ${payload.sourceStoryId}: ` +
            `${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    if (payload.parentGroupId) {
      // "System.LinkTypes.Hierarchy-Reverse" makes `id` a CHILD of `parentGroupId` — the
      // correct direction for "this Bug's parent is the QA process group Epic" (the reverse
      // direction, Hierarchy-Forward, would make the group a child of the bug instead).
      const groupUrl = `https://dev.azure.com/${this.organization}/_apis/wit/workItems/${payload.parentGroupId}`;
      try {
        await this.patchWorkItem(id, [
          { op: "add", path: "/relations/-", value: { rel: "System.LinkTypes.Hierarchy-Reverse", url: groupUrl } },
        ]);
      } catch (err) {
        console.warn(
          `[AzureDevOpsSystempter] createDefect: could not parent ${id} to group ${payload.parentGroupId}: ` +
            `${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return { id };
  }

  async findOrCreateGroup(name: string): Promise<{ id: string; created: boolean }> {
    // WIQL supports exact string equality directly (unlike Jira JQL's fuzzy `~`), so no
    // client-side re-check is needed here the way the two Jira Systempters need one.
    const escaped = name.replace(/'/g, "''");
    const wiql = `SELECT [System.Id] FROM WorkItems WHERE [System.WorkItemType] = 'Epic' AND [System.Title] = '${escaped}'`;
    const found = await this.request<{ workItems: Array<{ id: number }> }>("wit/wiql", "POST", {
      query: wiql,
    });
    if (found.workItems.length > 0) {
      return { id: String(found.workItems[0]!.id), created: false };
    }

    const created = await this.request<{ id: number }>(
      "wit/workitems/$Epic",
      "POST",
      [{ op: "add", path: "/fields/System.Title", value: name }],
      "application/json-patch+json"
    );
    return { id: String(created.id), created: true };
  }

  /**
   * NOT IMPLEMENTED YET. Per `TrackerSystempter.getRichContext`'s contract, a provider
   * without a working implementation must still satisfy the interface but throw a clear,
   * typed error rather than return an empty or fabricated `RichContext` — this is that
   * throw. A real implementation for Azure DevOps would need:
   *
   *   1. `GET wit/workitems/{id}?$expand=all` — the `relations` array (not present on a
   *      plain `$expand=none`/`fields` fetch) includes an entry per attachment with
   *      `rel: "AttachedFile"`, each carrying a `url` (a REST attachment-content URL,
   *      requiring this Systempter's own `Authorization: Basic` header to download) and an
   *      `attributes.name` (filename) / `attributes.resourceSize`. Map those to
   *      `RichContextAttachment` (`kind` guessed from the file extension, since ADO's
   *      relation payload does not carry a mime type directly — `attributes.resourceSize`
   *      is available but not currently modeled in `RichContextAttachment`).
   *   2. `GET wit/workItems/{id}/comments` (the ADO "new" comments REST API, a SEPARATE
   *      endpoint from the work item itself, unlike Jira/Notion which fold comments into
   *      or alongside the item fetch) — paginate via its `continuationToken`. Each
   *      comment's `text` is HTML, not ADF or Notion rich_text — plain-text flattening
   *      here means stripping tags (e.g. a small regex-based `<[^>]+>` strip, or a proper
   *      HTML-to-text pass if the existing `System.Description`/`Microsoft.VSTS.Common.
   *      AcceptanceCriteria` HTML fields already get one elsewhere in this Systempter —
   *      check before adding a second implementation) rather than an ADF/block walker.
   *   3. `description` comes from the `System.Description` field (already HTML per point
   *      2) on the same `$expand=all` fetch from step 1 — no extra call needed.
   *   4. Scan the flattened HTML text of both the description and every comment for
   *      `href="..."` attributes plus raw URLs, same as every other Systempter's approach,
   *      to build `externalLinks`; `figmaLinks` is then
   *      `externalLinks.filter(url => /figma\.com\/(file|design|proto)\//i.test(url))`.
   */
  async getRichContext(_itemId: string): Promise<RichContext> {
    throw new AzureDevOpsSystempterError(
      "getRichContext() is not implemented for azure-devops yet. A real implementation " +
        "needs GET wit/workitems/{id}?$expand=all for description + AttachedFile relations, " +
        "plus the separate GET wit/workItems/{id}/comments endpoint (paginated via " +
        "continuationToken) for the comment thread, with HTML stripped for plain text — " +
        "see this method's doc comment for the concrete plan."
    );
  }

  // ── Internal helpers ───────────────────────────────────────────────────

  private buildStepsXml(action: string, expected: string[]): string {
    // ADO's Steps field has no precondition slot; precondition is written to
    // System.Description by createTestCase() instead (see design decision #5). This
    // method emits one step: the action text, and the expected conditions rendered as
    // an HTML bullet list in the second parameterizedString, which is the minimal valid
    // shape the ADO web client itself will render and let a user edit further.
    const expectedHtml =
      expected.length > 1
        ? `<UL>${expected.map((e) => `<LI>${escapeXml(e)}</LI>`).join("")}</UL>`
        : escapeXml(expected[0] ?? "");
    const actionParam = toParameterizedString(action);
    const expectedParam = escapeXml(`<DIV>${expectedHtml}</DIV>`);

    return (
      `<steps id="0" last="1">` +
      `<step id="1" type="ActionStep">` +
      `<parameterizedString isformatted="true">${actionParam}</parameterizedString>` +
      `<parameterizedString isformatted="true">${expectedParam}</parameterizedString>` +
      `<description/>` +
      `</step>` +
      `</steps>`
    );
  }

  private renderFieldValue(value: unknown): unknown {
    if (Array.isArray(value)) return value.map((v) => `- ${String(v)}`).join("\n");
    if (value && typeof value === "object") return JSON.stringify(value);
    return value;
  }

  private async fieldExists(refName: string): Promise<boolean> {
    const cached = this.fieldExistenceCache.get(refName);
    if (cached !== undefined) return cached;
    try {
      await this.request(`wit/fields/${encodeURIComponent(refName)}`, "GET");
      this.fieldExistenceCache.set(refName, true);
      return true;
    } catch (err) {
      if (err instanceof AzureDevOpsSystempterError && err.message.includes("404")) {
        this.fieldExistenceCache.set(refName, false);
        return false;
      }
      throw err;
    }
  }

  private async getWorkItem(
    itemId: string,
    fields?: string[]
  ): Promise<{ id: number; fields: Record<string, unknown> }> {
    const query = fields?.length ? `?fields=${fields.map(encodeURIComponent).join(",")}` : "";
    return this.request(`wit/workitems/${itemId}${query}`, "GET");
  }

  private async patchWorkItem(itemId: string, ops: JsonPatchOp[]): Promise<void> {
    await this.request(`wit/workitems/${itemId}`, "PATCH", ops, "application/json-patch+json");
  }

  private async writeFallback(itemId: string, fallback: FallbackSpec, value: unknown): Promise<void> {
    const rendered = this.renderFallbackValue(value);
    if (fallback.target === "comment") {
      // Work item comments are a separate resource from the wit/workitems PATCH surface.
      await this.request(`wit/workItems/${itemId}/comments`, "POST", { text: `${fallback.label}: ${rendered}` }, undefined, "7.1-preview.3");
      return;
    }
    // target === "description": append to System.Description (an HTML field). Read the
    // current value first so the write is additive rather than destructive.
    const current = await this.getWorkItem(itemId, ["System.Description"]);
    const existingHtml = (current.fields?.["System.Description"] as string | undefined) ?? "";
    const appended = `${existingHtml}<div><b>${escapeXml(fallback.label)}:</b> ${escapeXml(rendered)}</div>`;
    await this.patchWorkItem(itemId, [
      { op: "add", path: "/fields/System.Description", value: appended },
    ]);
  }

  private renderFallbackValue(value: unknown): string {
    if (Array.isArray(value)) return value.map((v) => `- ${String(v)}`).join("\n");
    if (value && typeof value === "object") return JSON.stringify(value);
    return String(value);
  }

  private authHeader(): string {
    // Azure DevOps PATs authenticate over Basic auth with an empty username — the
    // standard pattern documented by Azure DevOps Services (see AZURE_DEVOPS_SETUP.md).
    const encoded = Buffer.from(`:${this.personalAccessToken}`).toString("base64");
    return `Basic ${encoded}`;
  }

  private async request<T = unknown>(
    path: string,
    method: "GET" | "POST" | "PATCH",
    body?: unknown,
    contentType: string = "application/json",
    apiVersionOverride?: string
  ): Promise<T> {
    const apiVersion = apiVersionOverride ?? this.apiVersion;
    const separator = path.includes("?") ? "&" : "?";
    const url = `https://dev.azure.com/${this.organization}/${encodeURIComponent(this.project)}/_apis/${path}${separator}api-version=${apiVersion}`;

    const response = await fetch(url, {
      method,
      headers: {
        Authorization: this.authHeader(),
        "Content-Type": contentType,
        Accept: "application/json",
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new AzureDevOpsSystempterError(
        `Azure DevOps API ${method} ${path} failed with ${response.status}: ${text || response.statusText}`
      );
    }

    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }
}
