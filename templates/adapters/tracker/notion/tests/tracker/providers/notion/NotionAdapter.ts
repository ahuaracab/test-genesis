/**
 * NotionSystempter — reference implementation of `TrackerSystempter` (see
 * `../../TrackerSystempter.ts`) backed by the official Notion SDK (`@notionhq/client`).
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * ASSUMED WORKSPACE SCHEMA (see `./NOTION_SETUP.md` for click-by-click setup)
 * ─────────────────────────────────────────────────────────────────────────────
 * Notion has no native "Test Execution" item like Jira/Xray or Azure DevOps Test
 * Plans. Per the project plan, the model is synthesized as 4 related databases
 * that this Systempter assumes already exist (it never creates databases):
 *
 *   1. User Stories       title "Name"
 *                          relation "Test Plans"      -> Test Plans
 *                          relation "Test Executions" -> Test Executions
 *                          select "Status"            backlog | ready | in_progress |
 *                                                      in_review | in_qa | blocked | done
 *                                                      (transition() needs this property to
 *                                                      exist; Jira/ADO need nothing extra here
 *                                                      because their Story item ships a native
 *                                                      status field, Notion does not)
 *                          multi_select "Labels"       free-form tags a workflow skill sets
 *                                                      (e.g. shift-left-reviewed)
 *
 *   2. Test Plans          title "Name"
 *                          relation "User Story"      -> User Stories (back-relation)
 *                          rich_text "Test Coverage"
 *                          rich_text "Test Analysis"
 *                          status "Status"            draft | complete
 *
 *   3. Test Cases           title "Name"
 *                          rich_text "Precondition"
 *                          rich_text "Action"
 *                          rich_text "Expected"
 *                          relation "Test Plan"       -> Test Plans
 *                          relation "Story" (optional) -> User Stories
 *                          status "Status"            draft | ready | automated | deprecated
 *
 *   4. Test Executions      title "Name"
 *                          relation "User Story"      -> User Stories
 *                          relation "Test Cases"      -> Test Cases (executed in this run)
 *                          status "Status"            not_run | in_progress | passed | failed | blocked
 *                          rich_text "Test Summary Report"
 *                          date "Executed At"
 *
 * All property names above are DEFAULTS. Every one of them is overridable via the
 * constructor's `fieldMap` / `relationProps` / `titleProperty` config, because Notion
 * resolves properties by NAME (not by a stable numeric field id like Jira), so a
 * workspace that renamed a column just needs a config override, not a code change.
 *
 * STATUS LITERALS: `transition()` writes `statusValueMap[workType][toAbstractStatus]`,
 * defaulting to `toTitleCase(slug)` (e.g. "in_progress" -> "In Progress") when no mapping
 * exists. That default is a guess, not a guarantee it matches your actual Select/Status
 * option names — it is not authoritative over what the real Notion property options are.
 * `loadDiscoveredStatusMap()` below reads `.agents/tracker-workflows.json`'s `statuses`
 * section (a per-project file recording the REAL option names as they exist in the
 * workspace, produced once by hand or by a discovery pass — see
 * `test-documentation/references/tms-setup.md` §7) and merges it under any explicit
 * `statusValueMap` passed to the constructor. No file present = no error, just the naive
 * `toTitleCase()` fallback, same as before this mechanism existed.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * DESIGN DECISIONS (non-obvious, called out per task instructions)
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * 1. Relation bidirectionality: Notion relation properties sync automatically
 *    ONLY when the property was created as a "synced"/dual property (i.e. Notion
 *    generated a paired property on the related database, e.g. `dual_property` in
 *    the database property schema). We do NOT assume the workspace configured
 *    sync. `linkTestToStory()` therefore explicitly writes BOTH sides (Test Case
 *    -> Story and Story -> Test Case) via read-modify-write on the relation array.
 *    This is safe/idempotent even when the workspace DID configure a synced
 *    property: Notion just reports the value as already present and the second
 *    write is a no-op in effect (deduplicated before sending).
 *
 * 2. Field resolution vs. field existence: `resolveField()` only maps an abstract
 *    key to a Notion property NAME (a naming lookup — it cannot know if that
 *    property exists on a given page's database schema). `writeField()` /
 *    `readField()` additionally check the property against the actually
 *    retrieved page before using it, and only fall back (per
 *    `.agents/tracker-required.yaml` `fallback.target`) when the property is
 *    genuinely absent from that page's schema. This lets `test_status` — which
 *    per the manifest lives on `test_case`, a slot our default Test Cases schema
 *    does not carve out (Test Cases only has a lifecycle `Status`, not an
 *    execution-result status) — degrade to a comment automatically, without the
 *    Systempter needing a special case.
 *
 * 3. Fallback targets are implemented for real (never a TODO): `comment` calls
 *    `comments.create`; `description` appends a paragraph block to the page body
 *    via `blocks.children.append` (a Notion page IS a block container, so the
 *    page id doubles as a block id for this call).
 *
 * 4. The `.agents/tracker-required.yaml` fallback table is mirrored here as
 *    `FALLBACK_TABLE` (see below) rather than parsed from YAML at runtime, to
 *    keep this Systempter dependency-free of a repo-root-relative path lookup that
 *    would break once templates are instantiated into a consumer project. Keep
 *    the two in sync by hand; a drift check could be added to
 *    `scripts/lint-vars.ts` later if this becomes a real footgun.
 *
 * 5. `getRichContext()` — the only method in this Systempter that reads a page's FULL
 *    content rather than a single declared field — is implemented as a recursive walk
 *    of `blocks.children.list`, paginating at every level and recursing into any block
 *    reporting `has_children: true` (toggles, synced blocks, table rows, columns, etc.
 *    all nest children this way). This is the only correct way to read a Notion page's
 *    body: the SDK has no "give me the whole page as one flattened document" call. Two
 *    caveats worth knowing before relying on the result:
 *      a. Notion-hosted files (`image`/`video`/`pdf`/`file` blocks whose sub-object is
 *         `type: "file"`, i.e. uploaded directly into Notion rather than linked) return a
 *         `file.url` that EXPIRES roughly 1 hour after the API call that produced it. A
 *         caller that needs the asset beyond that window must download it immediately,
 *         not persist the URL for later use. `external.url` (a link to an
 *         externally-hosted asset, e.g. a Figma export pasted as an external image) has
 *         no such expiry.
 *      b. The Comments API's `created_by` is a `PartialUserObjectResponse` — an id only,
 *         no display name. Resolving it to a human-reSystemble name would need one
 *         `users.retrieve()` call per unique commenter, which this method does not do
 *         (to avoid an unbounded N+1 fan-out on threads with many distinct commenters).
 *         `RichContextComment.author` is therefore the raw Notion user id, not a name.
 *      c. Block types this walk does not extract text/links/attachments from directly
 *         (dividers, tables' own cell grid beyond their child rows, breadcrumbs, table of
 *         contents, equations, synced-block *pointers*, unsupported/legacy blocks) are
 *         silently skipped rather than guessed at — see the `default` branch in
 *         `collectBlockContent()`. Their nested children (e.g. a column's blocks, a table
 *         row's cells represented as rich_text within `table_row`) are NOT separately
 *         extracted either; only the block types listed in `collectBlockContent()`
 *         contribute to `description`/`attachments`/`externalLinks`.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client } from "@notionhq/client";
import type {
  AppendBlockChildrenParameters,
  BlockObjectResponse,
  CreateCommentParameters,
  CreatePageParameters,
  GetPageResponse,
  ListBlockChildrenParameters,
  ListCommentsParameters,
  PageObjectResponse,
  RichTextItemResponse,
  UpdatePageParameters,
} from "@notionhq/client/build/src/api-endpoints";

// `RichTextItemRequest` is a local (non-exported) type in the SDK's api-endpoints module,
// so we declare a minimal structural equivalent for the plain-text rich_text items this
// Systempter constructs. Anything richer (mentions, equations, annotations beyond bold) is
// out of scope — the SDK's own request types still validate the final payload shape.
type NotionRichTextItem = {
  type: "text";
  text: { content: string; link?: null };
  annotations?: Partial<{
    bold: boolean;
    italic: boolean;
    strikethrough: boolean;
    underline: boolean;
    code: boolean;
    color: string;
  }>;
};
import type {
  AbstractDefectPayload,
  AbstractExecutionResult,
  AbstractTestCase,
  RichContext,
  RichContextAttachment,
  RichContextComment,
  TrackerSystempter,
} from "@tracker/TrackerSystempter";

// ── Config types ──────────────────────────────────────────────────────────

export interface NotionDatabaseIds {
  userStories: string;
  testPlans: string;
  testCases: string;
  testExecutions: string;
  /**
   * Optional on purpose — unlike the other 4, NOTION_SETUP.md's original 4-database schema
   * never included a Bugs database (createDefect() didn't exist yet when that schema was
   * written). Provide `NOTION_DB_BUGS` / `databases.bugs` once you've created one to get real
   * Bug/Defect/Improvement filing; without it, `createDefect()` degrades to a structured
   * comment on `sourceStoryId` (see its own doc comment) rather than throwing outright.
   */
  bugs?: string;
}

export interface NotionSystempterConfig {
  /** Defaults to `process.env.NOTION_API_KEY`. */
  apiKey?: string;
  /** Defaults to reading the 4 `NOTION_DB_*` env vars documented in NOTION_SETUP.md. */
  databases?: Partial<NotionDatabaseIds>;
  /**
   * Page id to create a QA process group under when `findOrCreateGroup()` can't find one by
   * search. Defaults to `process.env.NOTION_ROOT_PAGE_ID`. Only required for the CREATE half —
   * search works without it (searches the whole workspace the integration can see).
   */
  rootPageId?: string;
  /** abstractKey (from tracker-required.yaml) -> Notion property name. Merged over defaults. */
  fieldMap?: Partial<Record<string, string>>;
  /** work_type (from tracker-workflows.yaml) -> Notion status/select property name. */
  statusPropertyMap?: Partial<Record<string, string>>;
  /** work_type -> abstract status slug -> literal Notion option name. Defaults to Title Case. */
  statusValueMap?: Partial<Record<string, Partial<Record<string, string>>>>;
  /** Title property name per database. Defaults to "Name" for all 4. */
  titleProperty?: Partial<Record<keyof NotionDatabaseIds, string>>;
  /** Relation property names used by linkTestToStory / recordExecution. */
  relationProps?: Partial<{
    testCaseToTestPlan: string;
    testCaseToStory: string;
    storyToTestCase: string;
    testPlanToStory: string;
    executionToStory: string;
    executionToTestCases: string;
    /** Bugs -> User Stories, written by createDefect()'s best-effort sourceStoryId link. */
    defectToStory: string;
  }>;
}

type FallbackTarget = "comment" | "description";

interface FallbackSpec {
  target: FallbackTarget;
  label: string;
}

// Mirrors `.agents/tracker-required.yaml` `fallback:` blocks. Keep in sync by hand (see
// design decision #4 above).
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

// abstractKey -> default Notion property name. Overridable via `fieldMap`.
const DEFAULT_FIELD_MAP: Record<string, string> = {
  test_status: "Status",
  severity: "Severity",
  acceptance_criteria: "Acceptance Criteria",
  automation_candidate: "Automation Candidate",
  acceptance_test_plan: "Test Plan",
  acceptance_test_results: "Test Summary Report",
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

const DEFAULT_STATUS_PROPERTY: Record<string, string> = {
  user_story: "Status",
  bug: "Status",
  test_case: "Status",
  test_plan: "Status",
  test_execution: "Status",
};

const DEFAULT_TITLE_PROPERTY: Record<keyof NotionDatabaseIds, string> = {
  userStories: "Name",
  testPlans: "Name",
  testCases: "Name",
  testExecutions: "Name",
  bugs: "Name",
};

interface RelationProps {
  testCaseToTestPlan: string;
  testCaseToStory: string;
  storyToTestCase: string;
  testPlanToStory: string;
  executionToStory: string;
  executionToTestCases: string;
  defectToStory: string;
}

const DEFAULT_RELATION_PROPS: RelationProps = {
  testCaseToTestPlan: "Test Plan",
  testCaseToStory: "Story",
  storyToTestCase: "Test Cases",
  testPlanToStory: "User Story",
  executionToStory: "User Story",
  executionToTestCases: "Test Cases",
  defectToStory: "Source Story",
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
 * Reads `.agents/tracker-workflows.json`'s `statuses` section — the per-project,
 * discovered-from-the-real-workspace status map (see `test-documentation/references/tms-setup.md`
 * §7). Absent file/section is normal (a project that hasn't discovered its real status names yet)
 * and NOT an error: this Systempter still works via `toTitleCase()`'s naive default, it just risks
 * writing a status literal that doesn't match any option on the target property until the file
 * exists. Resolved relative to `process.cwd()` — every skill/script in this repo runs from the
 * project root (see `package.json` scripts), so this matches how `.env`/`.agents/project.yaml` are
 * already resolved elsewhere in the framework.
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

function text(content: string): NotionRichTextItem {
  return { type: "text", text: { content } };
}

// Convenience subset of `RichContext.externalLinks` — see design decision #5.
const FIGMA_URL_PATTERN = /figma\.com\/(file|design|proto)\//i;

// Best-effort raw-URL matcher, used to catch a URL that appears as plain text (never
// hyperlinked) inside a rich_text run — `RichTextItemResponse.href` alone only catches
// URLs Notion actually stored as a link.
const RAW_URL_PATTERN = /https?:\/\/[^\s)>\]]+/g;

function requireEnv(name: string, provided: string | undefined): string {
  const value = provided ?? process.env[name];
  if (!value) {
    throw new NotionSystempterError(
      `Missing required configuration: ${name}. Set it in .env or pass it explicitly in NotionSystempterConfig.`
    );
  }
  return value;
}

export class NotionSystempterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotionSystempterError";
  }
}

export class NotionSystempter implements TrackerSystempter {
  readonly provider = "notion" as const;

  private readonly client: Client;
  private readonly databases: NotionDatabaseIds;
  private readonly rootPageId: string | undefined;
  private readonly fieldMap: Record<string, string>;
  private readonly statusPropertyMap: Record<string, string>;
  private readonly statusValueMap: Partial<Record<string, Partial<Record<string, string>>>>;
  private readonly titleProperty: Record<keyof NotionDatabaseIds, string>;
  private readonly relationProps: RelationProps;

  constructor(config: NotionSystempterConfig = {}) {
    const apiKey = requireEnv("NOTION_API_KEY", config.apiKey);
    this.client = new Client({ auth: apiKey });

    this.databases = {
      userStories: requireEnv("NOTION_DB_USER_STORIES", config.databases?.userStories),
      testPlans: requireEnv("NOTION_DB_TEST_PLANS", config.databases?.testPlans),
      testCases: requireEnv("NOTION_DB_TEST_CASES", config.databases?.testCases),
      testExecutions: requireEnv("NOTION_DB_TEST_EXECUTIONS", config.databases?.testExecutions),
      // Optional — see NotionDatabaseIds.bugs's doc comment. No requireEnv(): absence is a
      // legitimate, documented state (createDefect() degrades instead of construction failing).
      bugs: config.databases?.bugs ?? process.env.NOTION_DB_BUGS,
    };
    this.rootPageId = config.rootPageId ?? process.env.NOTION_ROOT_PAGE_ID;

    this.fieldMap = mergeDefined(DEFAULT_FIELD_MAP, config.fieldMap);
    this.statusPropertyMap = mergeDefined(DEFAULT_STATUS_PROPERTY, config.statusPropertyMap);
    this.statusValueMap = mergeStatusMaps(loadDiscoveredStatusMap(), config.statusValueMap);
    this.titleProperty = mergeDefined(DEFAULT_TITLE_PROPERTY, config.titleProperty);
    this.relationProps = mergeDefined(DEFAULT_RELATION_PROPS, config.relationProps);
  }

  // ── TrackerSystempter ─────────────────────────────────────────────────────

  async resolveField(_entity: string, abstractKey: string): Promise<string> {
    // Notion resolves properties by name globally (not per-entity-type ids like Jira),
    // so `entity` is accepted for interface conformance / future disambiguation but is
    // not currently part of the lookup key. See design decision #2 for why existence
    // is checked separately, at write/read time, against the real page.
    const name = this.fieldMap[abstractKey];
    if (!name) {
      throw new NotionSystempterError(
        `No Notion property mapped for abstract field "${abstractKey}". Add it to fieldMap.`
      );
    }
    return name;
  }

  async transition(itemId: string, workType: string, toAbstractStatus: string): Promise<void> {
    const propertyName = this.statusPropertyMap[workType];
    if (!propertyName) {
      throw new NotionSystempterError(
        `No status property configured for work_type "${workType}". Add it to statusPropertyMap.`
      );
    }

    const page = await this.retrievePage(itemId);
    const prop = page.properties[propertyName];
    if (!prop) {
      throw new NotionSystempterError(
        `Page ${itemId} has no property "${propertyName}" — cannot transition work_type "${workType}". ` +
          `Add a status/select property named "${propertyName}" to its database, or override statusPropertyMap.`
      );
    }

    const literalValue =
      this.statusValueMap[workType]?.[toAbstractStatus] ?? toTitleCase(toAbstractStatus);

    if (prop.type === "status") {
      await this.client.pages.update({
        page_id: itemId,
        properties: { [propertyName]: { status: { name: literalValue } } },
      } as UpdatePageParameters);
    } else if (prop.type === "select") {
      await this.client.pages.update({
        page_id: itemId,
        properties: { [propertyName]: { select: { name: literalValue } } },
      } as UpdatePageParameters);
    } else {
      throw new NotionSystempterError(
        `Property "${propertyName}" on page ${itemId} is of type "${prop.type}", expected "status" or "select".`
      );
    }
  }

  async writeField(itemId: string, abstractKey: string, value: unknown): Promise<void> {
    const propertyName = this.fieldMap[abstractKey];
    const page = await this.retrievePage(itemId);
    const prop = propertyName ? page.properties[propertyName] : undefined;

    if (propertyName && prop) {
      await this.client.pages.update({
        page_id: itemId,
        properties: { [propertyName]: this.buildPropertyPayload(prop.type, value) },
      } as UpdatePageParameters);
      return;
    }

    // Degrade gracefully per fallback.target in tracker-required.yaml (see FALLBACK_TABLE).
    const fallback = FALLBACK_TABLE[abstractKey];
    if (!fallback) {
      throw new NotionSystempterError(
        `Abstract field "${abstractKey}" is neither mapped to an existing Notion property nor ` +
          `declared with a fallback in tracker-required.yaml. Cannot write.`
      );
    }
    await this.writeFallback(itemId, fallback, value);
  }

  async readField(itemId: string, abstractKey: string): Promise<unknown> {
    const propertyName = this.fieldMap[abstractKey];
    const page = await this.retrievePage(itemId);
    const prop = propertyName ? page.properties[propertyName] : undefined;
    if (!prop) return undefined;
    return this.extractPropertyValue(prop);
  }

  async createTestCase(payload: AbstractTestCase): Promise<{ id: string }> {
    const properties: Record<string, unknown> = {
      [this.titleProperty.testCases]: { title: [text(payload.title)] },
      [this.fieldMapOr("precondition", "Precondition")]: {
        rich_text: [text(payload.precondition)],
      },
      [this.fieldMapOr("action", "Action")]: { rich_text: [text(payload.action)] },
      [this.fieldMapOr("expected", "Expected")]: {
        rich_text: [text(payload.expected.map((e) => `- ${e}`).join("\n"))],
      },
    };

    const created = await this.client.pages.create({
      parent: { database_id: this.databases.testCases },
      properties,
    } as CreatePageParameters);

    if (payload.linkedStoryId) {
      // Best-effort: the "Story" relation on Test Cases is optional in the documented
      // schema (a Test Case is more naturally linked via its Test Plan). Attempt it and
      // do not fail createTestCase if the property/relation doesn't exist in this
      // workspace — linkTestToStory already logs/throws distinctly if truly absent, so
      // we surface but don't abort here.
      try {
        await this.linkTestToStory(created.id, payload.linkedStoryId);
      } catch (err) {
        // Non-fatal: the test case was created successfully; the story relation is
        // best-effort convenience only.
        console.warn(
          `[NotionSystempter] createTestCase: could not link ${created.id} to story ${payload.linkedStoryId}: ` +
            `${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return { id: created.id };
  }

  async linkTestToStory(testId: string, storyId: string): Promise<void> {
    // See design decision #1: write both sides explicitly, don't rely on Notion's
    // synced-property auto-sync being configured. The Test Case -> Story direction is required
    // by NOTION_SETUP.md's documented schema ("Story (optional)" on Test Cases means a given
    // test case may leave the *value* empty, not that the property is missing) and fails loud
    // if absent. The Story -> Test Case back-relation is NOT part of the documented User
    // Stories schema at all (only "Test Plans"/"Test Executions" are) — best-effort, same
    // pattern as recordExecution()'s story-relation convenience write below: skip silently if
    // the property was never added, don't force every workspace to carry a redundant
    // back-relation this schema deliberately made one-way.
    await this.appendRelation(testId, this.relationProps.testCaseToStory, storyId);
    try {
      await this.appendRelation(storyId, this.relationProps.storyToTestCase, testId);
    } catch (err) {
      if (err instanceof NotionSystempterError && /has no relation property/.test(err.message)) {
        return; // optional back-relation not present on this workspace's User Stories schema
      }
      throw err;
    }
  }

  async recordExecution(testId: string, result: AbstractExecutionResult): Promise<{ id: string }> {
    const statusPropertyName = this.statusPropertyMap["test_execution"] ?? "Status";
    const literalStatus =
      this.statusValueMap["test_execution"]?.[result.status] ?? toTitleCase(result.status);

    const summaryParts: string[] = [];
    if (result.notes) summaryParts.push(result.notes);
    if (result.evidence?.length) {
      summaryParts.push("Evidence:\n" + result.evidence.map((e) => `- ${e}`).join("\n"));
    }

    // recordExecution() *creates* a page, so there's no existing page to inspect the property's
    // real type from (unlike appendRelation()/transition(), which retrieve a page first) — the
    // status/select choice has to come from the DATABASE schema instead. Notion's `Status` type
    // (auto-managed groups) and `Select` are both legitimate choices for this column depending
    // on how the workspace set it up (NOTION_SETUP.md doesn't mandate one); hardcoding either
    // payload shape breaks the other, so ask the database which one it actually is.
    const statusPropertyPayload = await this.buildStatusPropertyPayload(
      this.databases.testExecutions,
      statusPropertyName,
      literalStatus
    );

    const properties: Record<string, unknown> = {
      [this.titleProperty.testExecutions]: {
        title: [text(`Execution — ${result.testCaseId} — ${new Date().toISOString()}`)],
      },
      [statusPropertyName]: statusPropertyPayload,
      [this.fieldMapOr("acceptance_test_results", "Test Summary Report")]: {
        rich_text: [text(summaryParts.join("\n\n") || "(no summary provided)")],
      },
      [this.fieldMapOr("executed_at", "Executed At")]: {
        date: { start: new Date().toISOString() },
      },
      [this.relationProps.executionToTestCases]: { relation: [{ id: testId }] },
    };

    // Best-effort: also relate the execution to the story the test case belongs to,
    // if that relation is resolvable from the test case page.
    try {
      const testCasePage = await this.retrievePage(testId);
      const storyRelationProp = testCasePage.properties[this.relationProps.testCaseToStory];
      if (storyRelationProp?.type === "relation" && storyRelationProp.relation.length > 0) {
        properties[this.relationProps.executionToStory] = {
          relation: storyRelationProp.relation.map((r) => ({ id: r.id })),
        };
      }
    } catch {
      // Non-fatal: story relation is a convenience enrichment only.
    }

    const created = await this.client.pages.create({
      parent: { database_id: this.databases.testExecutions },
      properties,
    } as CreatePageParameters);

    return { id: created.id };
  }

  async findOrCreateGroup(name: string): Promise<{ id: string; created: boolean }> {
    const results = await this.client.search({
      query: name,
      filter: { property: "object", value: "page" },
    });
    const exact = results.results.find((r) => {
      if (!("properties" in r)) return false;
      const page = r as PageObjectResponse;
      return Object.values(page.properties).some(
        (prop) => prop.type === "title" && prop.title.map((t) => t.plain_text).join("") === name
      );
    });
    if (exact) return { id: exact.id, created: false };

    if (!this.rootPageId) {
      throw new NotionSystempterError(
        `No page titled "${name}" found (search only sees what this integration has access to — ` +
          `confirm sharing per NOTION_SETUP.md §3), and no rootPageId configured ` +
          `(NotionSystempterConfig.rootPageId / NOTION_ROOT_PAGE_ID) to create one under.`
      );
    }
    const created = await this.client.pages.create({
      parent: { page_id: this.rootPageId },
      properties: { title: { title: [text(name)] } },
    } as CreatePageParameters);
    return { id: created.id, created: true };
  }

  async createDefect(payload: AbstractDefectPayload): Promise<{ id: string }> {
    if (!this.databases.bugs) {
      // No Bugs database configured (see NotionDatabaseIds.bugs) — degrade to a structured
      // comment on the source story rather than throwing outright, per createDefect()'s own
      // interface doc comment. Only throw when there is truly nowhere to attach it.
      if (!payload.sourceStoryId) {
        throw new NotionSystempterError(
          `No "bugs" database configured (NOTION_DB_BUGS / NotionSystempterConfig.databases.bugs) and ` +
            `no sourceStoryId given to attach a fallback comment to. Cannot file this ${payload.classification}.`
        );
      }
      const lines = [
        `**${toTitleCase(payload.classification)} — ${payload.title}**`,
        payload.description,
        payload.severity ? `Severity: ${payload.severity}` : undefined,
        payload.component ? `Component: ${payload.component}` : undefined,
        payload.actualResult ? `Actual result: ${payload.actualResult}` : undefined,
        payload.expectedResult ? `Expected result: ${payload.expectedResult}` : undefined,
        payload.rootCause ? `Root cause: ${payload.rootCause}` : undefined,
        payload.errorType ? `Error type: ${payload.errorType}` : undefined,
        payload.testEnvironment ? `Test environment: ${payload.testEnvironment}` : undefined,
        payload.evidence?.length ? `Evidence:\n${payload.evidence.map((e) => `- ${e}`).join("\n")}` : undefined,
        payload.qaAssignee ? `QA Assignee: ${payload.qaAssignee}` : undefined,
      ].filter((line): line is string => Boolean(line));
      const comment = await this.client.comments.create({
        parent: { page_id: payload.sourceStoryId },
        rich_text: [text(lines.join("\n\n"))],
      } as CreateCommentParameters);
      return { id: comment.id };
    }

    const created = await this.client.pages.create({
      parent: { database_id: this.databases.bugs },
      properties: {
        [this.titleProperty.bugs ?? "Name"]: { title: [text(payload.title)] },
      },
      children: [
        { object: "block", type: "paragraph", paragraph: { rich_text: [text(payload.description)] } },
      ],
    } as CreatePageParameters);

    // Classification and Component are best-effort — neither has an abstract fieldMap slot
    // (per tracker-required.yaml, `component` is deliberately a native, per-tracker field, not
    // an abstract one; `classification` isn't a tracker-required.yaml field at all). Try common
    // property names/types, skip silently if this workspace's Bugs database doesn't have them.
    await this.tryWriteSelectOrText(created.id, "Classification", toTitleCase(payload.classification));
    if (payload.component) await this.tryWriteSelectOrText(created.id, "Component", payload.component);

    // Every abstract field below already has a fieldMap default + FALLBACK_TABLE entry —
    // writeField() handles "property missing on this Bugs database" degrSystemtion on its own,
    // so this loop never needs its own try/catch per field.
    const abstractFields: Array<[string, unknown]> = [
      ["severity", payload.severity],
      ["actual_result", payload.actualResult],
      ["expected_result", payload.expectedResult],
      ["root_cause", payload.rootCause],
      ["error_type", payload.errorType],
      ["test_environment", payload.testEnvironment],
      ["evidence", payload.evidence],
      ["qa_assignee", payload.qaAssignee],
    ];
    for (const [key, value] of abstractFields) {
      if (value === undefined) continue;
      await this.writeField(created.id, key, value);
    }

    // Initial status — best-effort; a workspace may not have wired `bug` into statusPropertyMap
    // at all (DEFAULT_STATUS_PROPERTY.bug exists, but the property itself may not, since Bugs
    // is a database this workspace just created and may not have finished setting up).
    try {
      await this.transition(created.id, "bug", "open");
    } catch {
      // Non-fatal: the defect was filed; its initial status just wasn't set.
    }

    if (payload.sourceStoryId) {
      try {
        await this.appendRelation(created.id, this.relationProps.defectToStory, payload.sourceStoryId);
      } catch (err) {
        console.warn(
          `[NotionSystempter] createDefect: could not link ${created.id} to story ${payload.sourceStoryId}: ` +
            `${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    if (payload.parentGroupId) {
      // Notion pages have exactly ONE structural parent, already spent on `this.databases.bugs`
      // — a second, literal page-parent the way Jira's Epic Link or ADO's hierarchy relation
      // works isn't representable here. Best-effort approximation: record the group's URL in a
      // text/URL property (tries "QA Group" then falls back to appending a comment), which at
      // least makes the relationship visible to a human even though it isn't a query-able
      // structural link the way `sourceStoryId`'s relation is.
      try {
        const groupPage = (await this.client.pages.retrieve({
          page_id: payload.parentGroupId,
        })) as PageObjectResponse;
        const wrote = await this.tryWriteSelectOrText(created.id, "QA Group", groupPage.url);
        if (!wrote) {
          await this.client.comments.create({
            parent: { page_id: created.id },
            rich_text: [text(`QA process group: ${groupPage.url}`)],
          } as CreateCommentParameters);
        }
      } catch (err) {
        console.warn(
          `[NotionSystempter] createDefect: could not record parentGroupId ${payload.parentGroupId} on ` +
            `${created.id}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return { id: created.id };
  }

  /**
   * Best-effort property write used by createDefect() for fields with no abstract fieldMap
   * slot. Returns whether it actually wrote something, so a caller (createDefect()'s
   * parentGroupId handling) can fall back further — a comment — when the property doesn't
   * exist at all.
   */
  private async tryWriteSelectOrText(
    pageId: string,
    propertyName: string,
    value: string
  ): Promise<boolean> {
    try {
      const page = await this.retrievePage(pageId);
      const prop = page.properties[propertyName];
      if (prop?.type === "select") {
        await this.client.pages.update({
          page_id: pageId,
          properties: { [propertyName]: { select: { name: value } } },
        } as UpdatePageParameters);
        return true;
      }
      if (prop?.type === "rich_text") {
        await this.client.pages.update({
          page_id: pageId,
          properties: { [propertyName]: { rich_text: [text(value)] } },
        } as UpdatePageParameters);
        return true;
      }
      // Any other type (or missing entirely): the property is genuinely optional/absent.
      return false;
    } catch {
      // Non-fatal: best-effort enrichment only.
      return false;
    }
  }

  async getRichContext(itemId: string): Promise<RichContext> {
    // See design decision #5 for the recursive-walk approach and its caveats
    // (expiring Notion-hosted file URLs, comment author being an id not a name).
    const textParts: string[] = [];
    const attachments: RichContextAttachment[] = [];
    const linkSet = new Set<string>();

    await this.collectBlockTree(itemId, textParts, attachments, linkSet);

    const comments: RichContextComment[] = [];
    let cursor: string | undefined;
    do {
      const page = await this.client.comments.list({
        block_id: itemId,
        start_cursor: cursor,
      } as ListCommentsParameters);
      for (const comment of page.results) {
        comments.push({
          author: comment.created_by.id,
          text: this.flattenRichText(comment.rich_text),
          createdAt: comment.created_time,
        });
        this.collectLinks(comment.rich_text, linkSet);
      }
      cursor = page.has_more ? (page.next_cursor ?? undefined) : undefined;
    } while (cursor);

    const externalLinks = Array.from(linkSet);
    const figmaLinks = externalLinks.filter((url) => FIGMA_URL_PATTERN.test(url));

    return {
      description: textParts.filter((part) => part.length > 0).join("\n\n"),
      comments,
      attachments,
      externalLinks,
      figmaLinks,
    };
  }

  // ── Internal helpers ───────────────────────────────────────────────────

  private fieldMapOr(abstractKey: string, fallbackName: string): string {
    return this.fieldMap[abstractKey] ?? fallbackName;
  }

  private async retrievePage(pageId: string): Promise<PageObjectResponse> {
    const page: GetPageResponse = await this.client.pages.retrieve({ page_id: pageId });
    if (!("properties" in page)) {
      throw new NotionSystempterError(
        `Page ${pageId} returned a partial object (insufficient integration permissions?).`
      );
    }
    return page;
  }

  /**
   * Recursively walks `block_id`'s children (paginating each level), accumulating plain
   * text into `textParts`, attachment blocks into `attachments`, and every URL found
   * into `links`. A page id doubles as a block id for this call (see design decision #3
   * on `blocks.children.append`, the same holds for `blocks.children.list`), so this is
   * called with `itemId` at the top level and then with each child block's own id when
   * that block reports `has_children: true`.
   */
  private async collectBlockTree(
    blockId: string,
    textParts: string[],
    attachments: RichContextAttachment[],
    links: Set<string>
  ): Promise<void> {
    let cursor: string | undefined;
    let index = 0;
    do {
      const page = await this.client.blocks.children.list({
        block_id: blockId,
        start_cursor: cursor,
      } as ListBlockChildrenParameters);

      for (const block of page.results) {
        if (!("type" in block)) continue; // PartialBlockObjectResponse — no reSystemble content
        index += 1;
        this.collectBlockContent(block, textParts, attachments, links, index);
        if (block.has_children) {
          await this.collectBlockTree(block.id, textParts, attachments, links);
        }
      }

      cursor = page.has_more ? (page.next_cursor ?? undefined) : undefined;
    } while (cursor);
  }

  /** Extracts text / attachment / link content out of a single block. See design
   * decision #5c for which block types are intentionally not handled here. */
  private collectBlockContent(
    block: BlockObjectResponse,
    textParts: string[],
    attachments: RichContextAttachment[],
    links: Set<string>,
    index: number
  ): void {
    switch (block.type) {
      case "paragraph":
        textParts.push(this.flattenRichText(block.paragraph.rich_text));
        this.collectLinks(block.paragraph.rich_text, links);
        break;
      case "heading_1":
        textParts.push(this.flattenRichText(block.heading_1.rich_text));
        this.collectLinks(block.heading_1.rich_text, links);
        break;
      case "heading_2":
        textParts.push(this.flattenRichText(block.heading_2.rich_text));
        this.collectLinks(block.heading_2.rich_text, links);
        break;
      case "heading_3":
        textParts.push(this.flattenRichText(block.heading_3.rich_text));
        this.collectLinks(block.heading_3.rich_text, links);
        break;
      case "bulleted_list_item":
        textParts.push(`- ${this.flattenRichText(block.bulleted_list_item.rich_text)}`);
        this.collectLinks(block.bulleted_list_item.rich_text, links);
        break;
      case "numbered_list_item":
        textParts.push(`- ${this.flattenRichText(block.numbered_list_item.rich_text)}`);
        this.collectLinks(block.numbered_list_item.rich_text, links);
        break;
      case "to_do":
        textParts.push(
          `[${block.to_do.checked ? "x" : " "}] ${this.flattenRichText(block.to_do.rich_text)}`
        );
        this.collectLinks(block.to_do.rich_text, links);
        break;
      case "toggle":
        textParts.push(this.flattenRichText(block.toggle.rich_text));
        this.collectLinks(block.toggle.rich_text, links);
        break;
      case "quote":
        textParts.push(this.flattenRichText(block.quote.rich_text));
        this.collectLinks(block.quote.rich_text, links);
        break;
      case "callout":
        textParts.push(this.flattenRichText(block.callout.rich_text));
        this.collectLinks(block.callout.rich_text, links);
        break;
      case "code":
        textParts.push(this.flattenRichText(block.code.rich_text));
        this.collectLinks(block.code.rich_text, links);
        break;
      case "image": {
        const img = block.image;
        const url = img.type === "external" ? img.external.url : img.file.url;
        const caption = this.flattenRichText(img.caption);
        attachments.push({ name: caption || `image-${index}`, url, kind: "image" });
        this.collectLinks(img.caption, links);
        break;
      }
      case "video": {
        const vid = block.video;
        const url = vid.type === "external" ? vid.external.url : vid.file.url;
        const caption = this.flattenRichText(vid.caption);
        attachments.push({ name: caption || `video-${index}`, url, kind: "video" });
        this.collectLinks(vid.caption, links);
        break;
      }
      case "pdf": {
        const pdf = block.pdf;
        const url = pdf.type === "external" ? pdf.external.url : pdf.file.url;
        const caption = this.flattenRichText(pdf.caption);
        attachments.push({
          name: caption || `pdf-${index}`,
          url,
          mimeType: "application/pdf",
          kind: "file",
        });
        this.collectLinks(pdf.caption, links);
        break;
      }
      case "file": {
        const file = block.file;
        const url = file.type === "external" ? file.external.url : file.file.url;
        const name = file.name || this.flattenRichText(file.caption) || `file-${index}`;
        attachments.push({ name, url, kind: "file" });
        this.collectLinks(file.caption, links);
        break;
      }
      case "bookmark":
        links.add(block.bookmark.url);
        break;
      case "embed":
        links.add(block.embed.url);
        break;
      case "link_preview":
        links.add(block.link_preview.url);
        break;
      default:
        // Intentionally not extracted — see design decision #5c.
        break;
    }
  }

  private flattenRichText(richText: RichTextItemResponse[]): string {
    return richText.map((item) => item.plain_text).join("");
  }

  private collectLinks(richText: RichTextItemResponse[], sink: Set<string>): void {
    for (const item of richText) {
      if (item.href) sink.add(item.href);
      const rawMatches = item.plain_text.match(RAW_URL_PATTERN);
      if (rawMatches) for (const match of rawMatches) sink.add(match);
    }
  }

  /**
   * Builds the correct write payload for a Status-shaped property on a page that does not
   * exist yet (recordExecution()'s only caller — see the comment at its call site for why this
   * can't reuse transition()'s/appendRelation()'s "retrieve the page, inspect its property"
   * pattern). Retrieves the DATABASE schema instead of a page's, and branches on whether the
   * property is Notion's native `status` type or a plain `select` — both are valid choices for
   * this column, NOTION_SETUP.md never mandates one, so guessing wrong silently corrupts the
   * write with a `validation_error` instead of writing the value.
   */
  private async buildStatusPropertyPayload(
    databaseId: string,
    propertyName: string,
    literalValue: string
  ): Promise<unknown> {
    const db = await this.client.databases.retrieve({ database_id: databaseId });
    const prop = (db as { properties?: Record<string, { type?: string }> }).properties?.[
      propertyName
    ];
    if (prop?.type === "select") return { select: { name: literalValue } };
    if (prop?.type === "status") return { status: { name: literalValue } };
    throw new NotionSystempterError(
      `Property "${propertyName}" on database ${databaseId} is of type "${prop?.type ?? "(missing)"}", ` +
        `expected "status" or "select".`
    );
  }

  private async appendRelation(pageId: string, propertyName: string, relatedId: string): Promise<void> {
    const page = await this.retrievePage(pageId);
    const prop = page.properties[propertyName];
    if (!prop) {
      throw new NotionSystempterError(
        `Page ${pageId} has no relation property "${propertyName}". Create it in the database ` +
          `schema or override relationProps.`
      );
    }
    if (prop.type !== "relation") {
      throw new NotionSystempterError(
        `Property "${propertyName}" on page ${pageId} is of type "${prop.type}", expected "relation".`
      );
    }
    const existingIds = new Set(prop.relation.map((r) => r.id));
    if (existingIds.has(relatedId)) return; // already linked — idempotent no-op
    existingIds.add(relatedId);
    await this.client.pages.update({
      page_id: pageId,
      properties: {
        [propertyName]: { relation: Array.from(existingIds).map((id) => ({ id })) },
      },
    } as UpdatePageParameters);
  }

  private buildPropertyPayload(
    propType: PageObjectResponse["properties"][string]["type"],
    value: unknown
  ): Record<string, unknown> {
    switch (propType) {
      case "title":
        return { title: [text(String(value))] };
      case "rich_text":
        return { rich_text: [text(String(value))] };
      case "select":
        return { select: { name: String(value) } };
      case "status":
        return { status: { name: String(value) } };
      case "multi_select":
        return {
          multi_select: (Array.isArray(value) ? value : [value]).map((v) => ({ name: String(v) })),
        };
      case "checkbox":
        return { checkbox: Boolean(value) };
      case "number":
        return { number: typeof value === "number" ? value : Number(value) };
      case "date":
        return { date: { start: String(value) } };
      case "url":
        return { url: String(value) };
      case "relation":
        return {
          relation: (Array.isArray(value) ? value : [value]).map((v) => ({ id: String(v) })),
        };
      case "people":
        return { people: (Array.isArray(value) ? value : [value]).map((v) => ({ id: String(v) })) };
      default:
        throw new NotionSystempterError(
          `writeField: unsupported/unwritable Notion property type "${propType}".`
        );
    }
  }

  private extractPropertyValue(prop: PageObjectResponse["properties"][string]): unknown {
    switch (prop.type) {
      case "title":
        return prop.title.map((t) => t.plain_text).join("");
      case "rich_text":
        return prop.rich_text.map((t) => t.plain_text).join("");
      case "select":
        return prop.select?.name ?? null;
      case "status":
        return prop.status?.name ?? null;
      case "multi_select":
        return prop.multi_select.map((o) => o.name);
      case "checkbox":
        return prop.checkbox;
      case "number":
        return prop.number;
      case "date":
        return prop.date?.start ?? null;
      case "url":
        return prop.url;
      case "relation":
        return prop.relation.map((r) => r.id);
      case "people":
        return prop.people.map((p) => p.id);
      case "files":
        return prop.files.map((f) => ("external" in f ? f.external.url : f.file.url));
      default:
        return undefined;
    }
  }

  private async writeFallback(itemId: string, fallback: FallbackSpec, value: unknown): Promise<void> {
    const rendered = this.renderFallbackValue(value);
    if (fallback.target === "comment") {
      await this.client.comments.create({
        parent: { page_id: itemId },
        rich_text: [text(`${fallback.label}: ${rendered}`)],
      } as CreateCommentParameters);
      return;
    }
    // target === "description": append a paragraph block to the page body. A Notion
    // page doubles as a block container, so its page id is also a valid block_id here.
    const labelRun: NotionRichTextItem = {
      type: "text",
      text: { content: `${fallback.label}: ` },
      annotations: { bold: true },
    };
    await this.client.blocks.children.append({
      block_id: itemId,
      children: [
        {
          object: "block",
          type: "paragraph",
          paragraph: { rich_text: [labelRun, text(rendered)] },
        },
      ],
    } as AppendBlockChildrenParameters);
  }

  private renderFallbackValue(value: unknown): string {
    if (Array.isArray(value)) return value.map((v) => `- ${String(v)}`).join("\n");
    if (value && typeof value === "object") return JSON.stringify(value);
    return String(value);
  }
}
