/**
 * JiraNativeSystempter — `TrackerSystempter` implementation (see `../../TrackerSystempter.ts`) for a
 * Jira Cloud site that does NOT have the Xray plugin installed. Talks to the stock
 * `/rest/api/3/*` REST API only, via the platform's native `fetch` — no SDK dependency.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHY THIS SystemPTER EXISTS (vs. a hypothetical `jira-xray` Systempter)
 * ─────────────────────────────────────────────────────────────────────────────
 * Vanilla Jira Cloud ships exactly three issue types out of the box (Epic, Story/Task,
 * Bug) plus whatever the project template added — none of them are "Test", "Test Plan",
 * or "Test Execution". Those only exist once the Xray marketplace app is installed, which
 * registers its own issue types and REST endpoints (`/rest/raven/...`). This Systempter
 * targets sites where that app is absent (see `./JIRA_NATIVE_SETUP.md`), so every QA
 * concept the methodology needs is synthesized from stock Jira primitives:
 *
 *   - Test Case  -> an issue of a CUSTOM issue type (default name "Test", configurable via
 *                   `testIssueTypeName`) that the Jira admin creates once by hand — see the
 *                   setup doc. This is the cleanest option because it gives test cases their
 *                   own icon, workflow, and JQL-filterable type without touching the
 *                   built-in Task/Story workflow. (The alternative considered — reusing
 *                   `Task` plus a `Test Type` custom field — was rejected as the default
 *                   because it pollutes the Task backlog with test cases and makes JQL
 *                   ("only show me test cases") clumsy; it still works if a site truly
 *                   cannot create issue types, by pointing `testIssueTypeName` at a `Task`
 *                   subtype value instead — see setup doc §3.)
 *   - Test Plan / Test Execution -> NOT native item kinds here (per
 *     `tracker-workflows.yaml`, Test Plan/Test Execution should be first-class items when
 *     the provider supports them; vanilla Jira does not). They degrade to the
 *     `acceptance_test_plan` / `acceptance_test_results` fields on the Story, which
 *     `tracker-required.yaml` already declares with `fallback.target: comment`. This
 *     Systempter leaves those two abstract keys OUT of `DEFAULT_FIELD_MAP` on purpose so the
 *     generic fallback machinery in `writeField()` fires for them by default — see
 *     `JIRA_NATIVE_SETUP.md` if you'd rather create real custom fields for them.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * DESIGN DECISIONS (non-obvious, called out per task instructions)
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * 1. Field discovery is by NAME, cached once. `GET /rest/api/3/field` lists every field
 *    visible to the authenticated user (system + custom) with a stable numeric-suffixed id
 *    (`customfield_10050`) and a human name that Jira admins can rename freely. `fieldMap`
 *    therefore maps an abstract key to whichever the caller finds more stable: pass a
 *    literal id (matched via `/^customfield_\d+$/` and used as-is, no lookup) or a display
 *    name (resolved against the cached field list). The field list is fetched once per
 *    Systempter instance and memoized in `fieldsCache` — Jira does not let a single API token
 *    add/remove fields mid-session, so this is safe and avoids a network round trip per
 *    read/write.
 *
 * 2. `resolveField` throws instead of degrading — degrSystemtion is `writeField`'s job.
 *    Per the `TrackerSystempter` contract, only `writeField` (not `resolveField`) is required
 *    to honor the fallback table. `resolveField` is a pure lookup: if the abstract key has
 *    no configured mapping, or the configured field name isn't visible to this account, it
 *    throws `JiraNativeSystempterError`. `writeField`/`readField` catch that and consult
 *    `FALLBACK_TABLE` (mirrors `.agents/tracker-required.yaml`, kept in sync by hand — same
 *    tradeoff the Notion Systempter documents for the same reason: no repo-root-relative YAML
 *    read once this template is copied into a consumer project).
 *
 * 3. Transitions are resolved by workflow, not guessed. Jira workflows are per-project and
 *    per-issue-type, so the same abstract status (e.g. `done`) can require a different
 *    transition name (or even not exist) on different issue types. `transition()` always
 *    calls `GET /rest/api/3/issue/{key}/transitions` first to read the *actual* transitions
 *    available on that specific issue right now, and matches by literal name
 *    (`statusMap[workType][toAbstractStatus]`, defaulting to Title Case of the slug) rather
 *    than assuming a fixed transition id — transition ids are workflow-instance-specific
 *    and not safe to hardcode.
 *
 * 4. Minimal ADF (Atlassian Document Format) generation, no external parser. Jira Cloud
 *    REST v3 requires `description`/comment `body` fields to be ADF documents, not plain
 *    strings. This Systempter never needs rich formatting (tables, mentions, code blocks) —
 *    only labeled paragraphs and a heading per section — so `adfDoc()` builds the smallest
 *    valid shape by hand:
 *      { type: "doc", version: 1, content: [ <paragraph|heading nodes> ] }
 *    where a paragraph node is `{ type: "paragraph", content: [{ type: "text", text }] }`
 *    and a heading node is the same with `type: "heading", attrs: { level }`. This is the
 *    documented minimum ADF shape Jira Cloud accepts (see Atlassian's ADF spec) — anything
 *    beyond plain paragraphs/headings (lists, mentions, panels) is intentionally out of
 *    scope, matching the Notion Systempter's decision to hand-roll only what's needed instead
 *    of pulling in an ADF builder dependency.
 *
 * 5. `recordExecution` has no native Test Execution to create, so per the task and
 *    `tracker-required.yaml`'s fallback pattern it does two writes: (a) `test_status` on
 *    the Test Case itself (resolved field, or a comment if the site has no such field
 *    yet), and (b) a structured comment on the linked Story via the
 *    `acceptance_test_results` fallback (`fallback.target: comment`), summarizing the
 *    result. The Story is discovered by reading the Test Case's `issuelinks` and taking
 *    the first issue connected via `linkTypeName` (default `"Relates"`) — this mirrors how
 *    `linkTestToStory()` created that link. If no linked Story is found, step (b) is
 *    skipped with a console warning (best-effort, matching the Notion Systempter's treatment
 *    of optional relations) rather than failing the whole call — the Test Case's own
 *    status write already succeeded and is the primary source of truth.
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

// ── ADF (Atlassian Document Format) — minimal builder, see design decision #4 ──────────

interface AdfTextNode {
  type: "text";
  text: string;
}

interface AdfBlockNode {
  type: "paragraph" | "heading";
  attrs?: { level: number };
  content: AdfTextNode[];
}

interface AdfDoc {
  type: "doc";
  version: 1;
  content: AdfBlockNode[];
}

function adfText(value: string): AdfTextNode {
  return { type: "text", text: value };
}

function adfParagraph(value: string): AdfBlockNode {
  return { type: "paragraph", content: [adfText(value)] };
}

function adfHeading(value: string, level = 3): AdfBlockNode {
  return { type: "heading", attrs: { level }, content: [adfText(value)] };
}

function adfDoc(blocks: AdfBlockNode[]): AdfDoc {
  return { type: "doc", version: 1, content: blocks.length > 0 ? blocks : [adfParagraph("")] };
}

/** Best-effort flatten of an ADF doc back to plain text — used only to read a description
 * back before appending to it (design decision #4: we never need to parse rich structure,
 * just recover the text runs so we can add a paragraph after them). */
function adfToPlainParagraphs(doc: unknown): AdfBlockNode[] {
  if (
    !doc ||
    typeof doc !== "object" ||
    !("content" in doc) ||
    !Array.isArray((doc as { content: unknown }).content)
  ) {
    return [];
  }
  return (doc as { content: AdfBlockNode[] }).content;
}

// ── Config types ─────────────────────────────────────────────────────────────────────

export interface JiraNativeSystempterConfig {
  /** e.g. "https://yourcompany.atlassian.net". Defaults to `process.env.JIRA_BASE_URL`. */
  baseUrl?: string;
  /** Atlassian account email used for Basic Auth. Defaults to `process.env.JIRA_EMAIL`. */
  email?: string;
  /** Atlassian API token (id.atlassian.com/manage-profile/security/api-tokens). Defaults to `process.env.JIRA_API_TOKEN`. */
  apiToken?: string;
  /** Project key test cases/executions are created under, e.g. "QA". Defaults to `process.env.JIRA_PROJECT_KEY`. */
  projectKey?: string;
  /** abstractKey (tracker-required.yaml) -> Jira field name OR literal `customfield_NNNNN` id. Merged over defaults. */
  fieldMap?: Partial<Record<string, string>>;
  /** work_type (tracker-workflows.yaml) -> abstract status slug -> literal Jira transition name. Defaults to Title Case. */
  statusMap?: Partial<Record<string, Partial<Record<string, string>>>>;
  /** Name of the custom issue type used for Test Cases. Defaults to "Test". See JIRA_NATIVE_SETUP.md. */
  testIssueTypeName?: string;
  /** Jira issue link type name used to connect Test Case <-> Story. Defaults to "Relates". */
  linkTypeName?: string;
}

type FallbackTarget = "comment" | "description";

interface FallbackSpec {
  target: FallbackTarget;
  label: string;
}

// Mirrors `.agents/tracker-required.yaml` `fallback:` blocks. Keep in sync by hand (see
// design decision #2 above).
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

// abstractKey -> default Jira field NAME to look up via GET /rest/api/3/field.
// `acceptance_test_plan` / `acceptance_test_results` are deliberately absent — see design
// decision above: leaving them unmapped makes them degrade through FALLBACK_TABLE by
// default, which is the documented behavior for a Jira site with no Xray Test Plan/Test
// Execution item kind. Add them here (after creating the matching custom fields — see
// JIRA_NATIVE_SETUP.md) if a given site wants to graduate off the comment fallback.
const DEFAULT_FIELD_MAP: Record<string, string> = {
  test_status: "Test Status",
  severity: "Severity",
  automation_candidate: "Automation Candidate",
  actual_result: "Actual Result",
  expected_result: "Expected Result",
  root_cause: "Root Cause",
  error_type: "Error Type",
  test_environment: "Test Environment",
  evidence: "Evidence",
  workaround: "Workaround",
  fix: "Fix",
  qa_assignee: "QA Assignee",
  link_types: "Link Types",
};

const CUSTOM_FIELD_ID_RE = /^customfield_\d+$/;

function toTitleCase(slug: string): string {
  return slug
    .split("_")
    .map((w) => (w.length === 0 ? w : w[0]!.toUpperCase() + w.slice(1)))
    .join(" ");
}

/**
 * Reads `.agents/tracker-workflows.json`'s `statuses` section — the per-project, real Jira
 * workflow status names (see `test-documentation/references/tms-setup.md` §7). This Systempter
 * already self-heals at call time (`transition()` queries `GET /transitions` live and throws
 * a clear error naming the real options when `statusMap` guesses wrong), so this file mainly
 * saves that discovery round-trip and doubles as human-reSystemble documentation of the real
 * workflow. Absent file/section is normal — falls through to the existing live-discovery path.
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
 * Reads `.agents/tracker-workflows.json`'s `item_kinds` section — the per-project, real Jira
 * issue-type NAME for a work_type that this Systempter actually creates issues of. Today that's
 * only `test_case` (`testIssueTypeName`, defaulting to `"Test"`) — `user_story`/`bug` are never
 * created by this Systempter (only referenced by existing id via `transition`/`readField`/
 * `writeField`), so there is nothing to discover for them yet. See
 * `test-documentation/references/tms-setup.md` §7.
 */
function loadDiscoveredItemKind(workType: string): string | undefined {
  try {
    const raw = readFileSync(resolve(process.cwd(), ".agents/tracker-workflows.json"), "utf-8");
    const parsed = JSON.parse(raw) as { item_kinds?: Partial<Record<string, string>> };
    return parsed.item_kinds?.[workType];
  } catch {
    return undefined;
  }
}

function requireConfig(name: string, provided: string | undefined, envVar: string): string {
  const value = provided ?? process.env[envVar];
  if (!value) {
    throw new JiraNativeSystempterError(
      `Missing required configuration: ${envVar}. Set it in .env or pass it explicitly in JiraNativeSystempterConfig.`
    );
  }
  return value;
}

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

export class JiraNativeSystempterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JiraNativeSystempterError";
  }
}

interface JiraFieldMeta {
  id: string;
  name: string;
  schemaType?: string;
}

interface JiraTransition {
  id: string;
  name: string;
}

export class JiraNativeSystempter implements TrackerSystempter {
  readonly provider = "jira-native" as const;

  private readonly baseUrl: string;
  private readonly authHeader: string;
  private readonly projectKey: string;
  private readonly fieldMap: Record<string, string>;
  private readonly statusMap: Partial<Record<string, Partial<Record<string, string>>>>;
  private readonly testIssueTypeName: string;
  private readonly linkTypeName: string;

  private fieldsCache: Promise<JiraFieldMeta[]> | null = null;

  constructor(config: JiraNativeSystempterConfig = {}) {
    const baseUrl = requireConfig("baseUrl", config.baseUrl, "JIRA_BASE_URL");
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    const email = requireConfig("email", config.email, "JIRA_EMAIL");
    const apiToken = requireConfig("apiToken", config.apiToken, "JIRA_API_TOKEN");
    this.authHeader = "Basic " + Buffer.from(`${email}:${apiToken}`, "utf-8").toString("base64");
    this.projectKey = requireConfig("projectKey", config.projectKey, "JIRA_PROJECT_KEY");

    this.fieldMap = mergeDefined(DEFAULT_FIELD_MAP, config.fieldMap);
    this.statusMap = mergeStatusMaps(loadDiscoveredStatusMap(), config.statusMap);
    this.testIssueTypeName =
      config.testIssueTypeName ?? loadDiscoveredItemKind("test_case") ?? "Test";
    this.linkTypeName = config.linkTypeName ?? "Relates";
  }

  // ── TrackerSystempter ───────────────────────────────────────────────────────────────

  async resolveField(_entity: string, abstractKey: string): Promise<string> {
    // `entity` is accepted for interface conformance: Jira custom fields are resolved
    // globally by name/id (they are not namespaced per issue type the way, say, a Notion
    // database property is per-database), so it is not part of the lookup key here.
    const configured = this.fieldMap[abstractKey];
    if (!configured) {
      throw new JiraNativeSystempterError(
        `No Jira field mapped for abstract field "${abstractKey}". Add it to fieldMap or create ` +
          `the custom field and map it (see JIRA_NATIVE_SETUP.md).`
      );
    }
    if (CUSTOM_FIELD_ID_RE.test(configured)) return configured;

    const fields = await this.getFields();
    const match = fields.find((f) => f.name.toLowerCase() === configured.toLowerCase());
    if (!match) {
      throw new JiraNativeSystempterError(
        `Configured Jira field "${configured}" (for abstract key "${abstractKey}") was not found ` +
          `via GET /rest/api/3/field. Create the custom field in Jira Admin or fix fieldMap.`
      );
    }
    return match.id;
  }

  async transition(itemId: string, workType: string, toAbstractStatus: string): Promise<void> {
    const literalName =
      this.statusMap[workType]?.[toAbstractStatus] ?? toTitleCase(toAbstractStatus);

    const available = await this.request<{ transitions: JiraTransition[] }>(
      `/rest/api/3/issue/${encodeURIComponent(itemId)}/transitions`,
      { method: "GET" }
    );
    const match = available.transitions.find(
      (t) => t.name.toLowerCase() === literalName.toLowerCase()
    );
    if (!match) {
      const names = available.transitions.map((t) => t.name).join(", ") || "(none available)";
      throw new JiraNativeSystempterError(
        `Issue ${itemId} has no transition named "${literalName}" for work_type "${workType}" -> ` +
          `"${toAbstractStatus}". Transitions currently available on this issue: ${names}. ` +
          `Configure statusMap["${workType}"]["${toAbstractStatus}"] to match your workflow, or ` +
          `add the transition to the Jira workflow.`
      );
    }

    await this.request(`/rest/api/3/issue/${encodeURIComponent(itemId)}/transitions`, {
      method: "POST",
      body: { transition: { id: match.id } },
    });
  }

  async writeField(itemId: string, abstractKey: string, value: unknown): Promise<void> {
    try {
      const fieldId = await this.resolveField("", abstractKey);
      const fields = await this.getFields();
      const meta = fields.find((f) => f.id === fieldId);
      await this.request(`/rest/api/3/issue/${encodeURIComponent(itemId)}`, {
        method: "PUT",
        body: { fields: { [fieldId]: this.buildFieldPayload(meta?.schemaType, value) } },
      });
      return;
    } catch (err) {
      if (!(err instanceof JiraNativeSystempterError)) throw err;
      // Degrade gracefully per fallback.target in tracker-required.yaml (see FALLBACK_TABLE).
      const fallback = FALLBACK_TABLE[abstractKey];
      if (!fallback) {
        throw new JiraNativeSystempterError(
          `Abstract field "${abstractKey}" is neither mapped to an existing Jira field nor ` +
            `declared with a fallback in tracker-required.yaml. Cannot write. Original error: ${err.message}`
        );
      }
      await this.writeFallback(itemId, fallback, value);
    }
  }

  async readField(itemId: string, abstractKey: string): Promise<unknown> {
    let fieldId: string;
    try {
      fieldId = await this.resolveField("", abstractKey);
    } catch {
      return undefined;
    }
    const issue = await this.request<{ fields: Record<string, unknown> }>(
      `/rest/api/3/issue/${encodeURIComponent(itemId)}?fields=${encodeURIComponent(fieldId)}`,
      { method: "GET" }
    );
    return this.extractFieldValue(issue.fields[fieldId]);
  }

  async createTestCase(payload: AbstractTestCase): Promise<{ id: string }> {
    const description = adfDoc([
      adfHeading("Precondition"),
      adfParagraph(payload.precondition || "(none)"),
      adfHeading("Action"),
      adfParagraph(payload.action),
      adfHeading("Expected"),
      ...payload.expected.map((e) => adfParagraph(`- ${e}`)),
    ]);

    const created = await this.request<{ id: string; key: string }>("/rest/api/3/issue", {
      method: "POST",
      body: {
        fields: {
          project: { key: this.projectKey },
          issuetype: { name: this.testIssueTypeName },
          summary: payload.title,
          description,
        },
      },
    });

    if (payload.linkedStoryId) {
      // Best-effort, mirroring the Notion Systempter's treatment of the optional Story
      // relation: the Test Case was already created successfully, so a failure here
      // (e.g. the linkTypeName doesn't exist in this Jira site) shouldn't fail the call.
      try {
        await this.linkTestToStory(created.key, payload.linkedStoryId);
      } catch (err) {
        console.warn(
          `[JiraNativeSystempter] createTestCase: could not link ${created.key} to story ` +
            `${payload.linkedStoryId}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return { id: created.key };
  }

  async linkTestToStory(testId: string, storyId: string): Promise<void> {
    // Direction footgun (see the boilerplate's `acli/references/workitem.md` "Directionality
    // — EMPIRICAL FLAG INVERSION" section, which documents `acli`'s own `--out`/`--in` CLI
    // flags silently swapping the outward/inward party). That specific empirical finding is
    // about `acli`'s flag layer; this Systempter calls the raw REST `/rest/api/3/issueLink`
    // endpoint directly with explicit `inwardIssue`/`outwardIssue` keys, so the CLI-specific
    // inversion doesn't apply — but getting inward/outward reversed here is the same class of
    // bug: it silently flips which party's link description applies to which issue. For the
    // default symmetric "Relates" link type this is low-risk (Jira shows "relates to" on
    // both sides regardless of order), but a project that reconfigures `linkTypeName` to an
    // asymmetric type (e.g. "Tests") must re-verify direction via
    // `GET /rest/api/3/issue/{key}?fields=issuelinks` after the first link, per the same
    // "verify direction" discipline the boilerplate's finding recommends.
    await this.request("/rest/api/3/issueLink", {
      method: "POST",
      body: {
        type: { name: this.linkTypeName },
        inwardIssue: { key: testId },
        outwardIssue: { key: storyId },
      },
    });
  }

  async recordExecution(
    testId: string,
    result: AbstractExecutionResult
  ): Promise<{ id: string }> {
    // (a) test_status on the Test Case itself — real field if mapped, else a comment
    // (FALLBACK_TABLE["test_status"].target === "comment").
    await this.writeField(testId, "test_status", result.status);

    // (b) structured summary on the linked Story, via the acceptance_test_results fallback
    // (there is no native Test Execution item — see design decision #5 above).
    const storyId = await this.findLinkedStoryKey(testId);
    if (storyId) {
      const summary = this.renderExecutionSummary(testId, result);
      await this.writeField(storyId, "acceptance_test_results", summary);
    } else {
      console.warn(
        `[JiraNativeSystempter] recordExecution: no issue linked to ${testId} via "${this.linkTypeName}" ` +
          `— skipped writing the Story-level Test Summary Report fallback. Call linkTestToStory() first.`
      );
    }

    // No native Test Execution item is created; the Test Case id is the closest stable
    // identifier for "the thing this execution result was recorded against".
    return { id: testId };
  }

  async createDefect(payload: AbstractDefectPayload): Promise<{ id: string }> {
    // Bug/Improvement are standard Jira issue types present by default on essentially every
    // project — unlike Notion, there's no schema-existence gap here (see NotionSystempter's
    // createDefect() doc comment for that contrast). "Defect" is not standard on most
    // instances, so it reuses "Bug" unless `.agents/tracker-workflows.json`'s
    // `item_kinds.<classification>` overrides it (tms-setup.md §7) — same mechanism already
    // wired up for `testIssueTypeName` above.
    const issueTypeDefaults: Record<AbstractDefectPayload["classification"], string> = {
      bug: "Bug",
      defect: "Bug",
      improvement: "Improvement",
    };
    const issueTypeName =
      loadDiscoveredItemKind(payload.classification) ?? issueTypeDefaults[payload.classification];

    const description = adfDoc([
      adfParagraph(payload.description),
      ...(payload.actualResult ? [adfHeading("Actual Result"), adfParagraph(payload.actualResult)] : []),
      ...(payload.expectedResult
        ? [adfHeading("Expected Result"), adfParagraph(payload.expectedResult)]
        : []),
    ]);

    const fields: Record<string, unknown> = {
      project: { key: this.projectKey },
      issuetype: { name: issueTypeName },
      summary: payload.title,
      description,
    };
    if (payload.component) fields.components = [{ name: payload.component }];
    if (payload.parentGroupId) {
      // See JiraXraySystempter.createDefect()'s identical comment: native `parent` works on
      // team-managed (next-gen) projects; classic projects use a custom Epic Link field this
      // Systempter doesn't discover/set here yet.
      fields.parent = { key: payload.parentGroupId };
    }

    const created = await this.request<{ id: string; key: string }>("/rest/api/3/issue", {
      method: "POST",
      body: { fields },
    });

    // Every remaining field already has a fallback path through writeField() — no bespoke
    // per-field code needed here, same as createTestCase()'s siblings in the other Systempters.
    const abstractFields: Array<[string, unknown]> = [
      ["severity", payload.severity],
      ["root_cause", payload.rootCause],
      ["error_type", payload.errorType],
      ["test_environment", payload.testEnvironment],
      ["evidence", payload.evidence],
      ["qa_assignee", payload.qaAssignee],
    ];
    for (const [key, value] of abstractFields) {
      if (value === undefined) continue;
      await this.writeField(created.key, key, value);
    }

    if (payload.sourceStoryId) {
      // Reuses `this.linkTypeName` (default "Relates") — the same generic link type
      // `linkTestToStory()` uses, since this Systempter has no native Test<->Story-specific
      // link type the way Xray's "Tests" is; one configurable link type covers both.
      // Same direction-footgun caveat as `linkTestToStory()` above applies here — verify
      // `inwardIssue`/`outwardIssue` order if `linkTypeName` is ever set to an asymmetric type.
      try {
        await this.request("/rest/api/3/issueLink", {
          method: "POST",
          body: {
            type: { name: this.linkTypeName },
            inwardIssue: { key: created.key },
            outwardIssue: { key: payload.sourceStoryId },
          },
        });
      } catch (err) {
        console.warn(
          `[JiraNativeSystempter] createDefect: could not link ${created.key} to story ` +
            `${payload.sourceStoryId}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return { id: created.key };
  }

  async findOrCreateGroup(name: string): Promise<{ id: string; created: boolean }> {
    // See JiraXraySystempter.findOrCreateGroup()'s identical rationale: exact-phrase JQL match
    // plus a client-side exact-summary re-check, since `~` alone is a fuzzy tokenized search.
    const jql = `project = ${this.projectKey} AND issuetype = Epic AND summary ~ "\\"${name}\\""`;
    const found = await this.request<{ issues: Array<{ key: string; fields: { summary: string } }> }>(
      `/rest/api/3/search?jql=${encodeURIComponent(jql)}`,
      { method: "GET" }
    );
    const exact = found.issues.find((i) => i.fields.summary === name);
    if (exact) return { id: exact.key, created: false };

    const created = await this.request<{ id: string; key: string }>("/rest/api/3/issue", {
      method: "POST",
      body: {
        fields: {
          project: { key: this.projectKey },
          issuetype: { name: "Epic" },
          summary: name,
        },
      },
    });
    return { id: created.key, created: true };
  }

  /**
   * NOT IMPLEMENTED YET. Per `TrackerSystempter.getRichContext`'s contract, a provider
   * without a working implementation must still satisfy the interface but throw a clear,
   * typed error rather than return an empty or fabricated `RichContext` — this is that
   * throw. A real implementation for vanilla Jira Cloud would need:
   *
   *   1. `GET /rest/api/3/issue/{key}?fields=comment,attachment` — a single call returns
   *      both the comment list (each entry's `body` is an ADF document, same shape as
   *      `description`) and the attachment list (`filename`, `content` download URL,
   *      `mimeType`, `size`) in one response, so no separate attachments endpoint call is
   *      needed the way Notion needs a recursive block walk.
   *   2. ADF traversal for `description` and each comment's `body` — this file already
   *      has `adfToPlainParagraphs()` (see design decision #4 / the ADF builder section
   *      above) for a best-effort flatten to plain text; extend it (or add a sibling
   *      walker) to ALSO collect every `type: "text"` node whose `marks` include a `link`
   *      mark (`{ type: "link", attrs: { href } }`) into `externalLinks`, plus scan plain
   *      text runs for raw (non-hyperlinked) URLs the way the Notion Systempter's
   *      `collectLinks()` does.
   *   3. `figmaLinks` is then just `externalLinks.filter(url => /figma\.com\/(file|design|proto)\//i.test(url))`
   *      — no separate fetch, same as the Notion Systempter.
   *   4. Each attachment's `content` field from step 1 is a REST URL requiring the same
   *      auth header as any other call in this Systempter (`this.authHeader`), not a public
   *      URL — document that for callers the way Notion's Systempter documents its own
   *      URL-expiry caveat.
   */
  async getRichContext(_itemId: string): Promise<RichContext> {
    throw new JiraNativeSystempterError(
      "getRichContext() is not implemented for jira-native yet. A real implementation " +
        "needs GET /rest/api/3/issue/{key}?fields=comment,attachment plus ADF traversal " +
        "of the description and each comment body for embedded links (reusing/extending " +
        "adfToPlainParagraphs() above) — see this method's doc comment for the concrete plan."
    );
  }

  // ── Internal helpers ─────────────────────────────────────────────────────────────

  private async getFields(): Promise<JiraFieldMeta[]> {
    if (!this.fieldsCache) {
      this.fieldsCache = this.request<
        Array<{ id: string; name: string; schema?: { type?: string } }>
      >("/rest/api/3/field", { method: "GET" }).then((raw) =>
        raw.map((f) => ({ id: f.id, name: f.name, schemaType: f.schema?.type }))
      );
    }
    return this.fieldsCache;
  }

  private buildFieldPayload(schemaType: string | undefined, value: unknown): unknown {
    switch (schemaType) {
      case "option":
        return { value: String(value) };
      case "array":
        return (Array.isArray(value) ? value : [value]).map((v) => ({ value: String(v) }));
      case "date":
      case "datetime":
        return String(value);
      case "number":
        return typeof value === "number" ? value : Number(value);
      case "user":
        return { accountId: String(value) };
      default:
        // "string" and anything unrecognized: write the plain value as-is.
        return value;
    }
  }

  private extractFieldValue(raw: unknown): unknown {
    if (raw && typeof raw === "object" && "value" in raw) {
      return (raw as { value: unknown }).value;
    }
    if (Array.isArray(raw)) {
      return raw.map((v) =>
        v && typeof v === "object" && "value" in v ? (v as { value: unknown }).value : v
      );
    }
    return raw;
  }

  private async findLinkedStoryKey(testId: string): Promise<string | undefined> {
    const issue = await this.request<{
      fields: {
        issuelinks?: Array<{
          type: { name: string };
          inwardIssue?: { key: string };
          outwardIssue?: { key: string };
        }>;
      };
    }>(`/rest/api/3/issue/${encodeURIComponent(testId)}?fields=issuelinks`, { method: "GET" });

    const link = (issue.fields.issuelinks ?? []).find(
      (l) => l.type.name.toLowerCase() === this.linkTypeName.toLowerCase()
    );
    return link?.outwardIssue?.key ?? link?.inwardIssue?.key;
  }

  private renderExecutionSummary(testId: string, result: AbstractExecutionResult): string {
    const parts = [`Test Case: ${testId}`, `Status: ${result.status}`];
    if (result.notes) parts.push(`Notes: ${result.notes}`);
    if (result.evidence?.length) parts.push(`Evidence:\n${result.evidence.map((e) => `- ${e}`).join("\n")}`);
    parts.push(`Recorded at: ${new Date().toISOString()}`);
    return parts.join("\n");
  }

  private async writeFallback(itemId: string, fallback: FallbackSpec, value: unknown): Promise<void> {
    const rendered = this.renderFallbackValue(value);
    if (fallback.target === "comment") {
      await this.request(`/rest/api/3/issue/${encodeURIComponent(itemId)}/comment`, {
        method: "POST",
        body: { body: adfDoc([adfParagraph(`${fallback.label}: ${rendered}`)]) },
      });
      return;
    }

    // target === "description": read the current description ADF (if any) and append a
    // labeled paragraph after its existing content, per design decision #4.
    const issue = await this.request<{ fields: { description: unknown } }>(
      `/rest/api/3/issue/${encodeURIComponent(itemId)}?fields=description`,
      { method: "GET" }
    );
    const existing = adfToPlainParagraphs(issue.fields.description);
    const updated = adfDoc([...existing, adfHeading(fallback.label), adfParagraph(rendered)]);
    await this.request(`/rest/api/3/issue/${encodeURIComponent(itemId)}`, {
      method: "PUT",
      body: { fields: { description: updated } },
    });
  }

  private renderFallbackValue(value: unknown): string {
    if (Array.isArray(value)) return value.map((v) => `- ${String(v)}`).join("\n");
    if (value && typeof value === "object") return JSON.stringify(value);
    return String(value);
  }

  private async request<T>(
    path: string,
    init: { method: string; body?: unknown }
  ): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: init.method,
      headers: {
        Authorization: this.authHeader,
        Accept: "application/json",
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new JiraNativeSystempterError(
        `Jira API ${init.method} ${path} failed: ${res.status} ${res.statusText}${
          bodyText ? ` — ${bodyText}` : ""
        }`
      );
    }

    // Some endpoints (e.g. POST transitions, POST issueLink) return 204 No Content.
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }
}
