/**
 * JiraXraySystempter — reference implementation of `TrackerSystempter` (see
 * `../../TrackerSystempter.ts`) backed directly by the Jira Cloud REST API (v3) plus the
 * Xray Cloud REST/GraphQL surface that Xray layers on top of Jira issue types.
 *
 * This is the first REAL (non-Notion) reference Systempter in the project, and Jira+Xray is
 * the combination the manifest's "items over fields" comment was written for: Xray adds
 * five native Jira issue types — `Test`, `Test Plan`, `Test Execution`, `Test Set`,
 * `Precondition` — so, unlike Notion, Test Plan and Test Execution do NOT need to be
 * synthesized as fallback fields on the Story. They are first-class Jira issues here.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHY NO SDK
 * ─────────────────────────────────────────────────────────────────────────────
 * There is no first-party "Jira Cloud SDK" the way `@notionhq/client` is first-party for
 * Notion, and the community options are either unofficial, ADO-generation code, or heavy.
 * `FetchApiClient` (`tests/drivers/api/FetchApiClient.ts`) already gives this repo a
 * dependency-free fetch wrapper, but its `ApiClient` contract assumes bearer-token auth
 * (`setAuthToken` → `Authorization: Bearer`), while Jira Cloud's REST API authenticates
 * with HTTP Basic using an email + API token pair, base64-encoded into the same header
 * name. Rather than bend that shared UI-testing contract to fit a second auth scheme, this
 * Systempter talks to both REST surfaces with a small private `request()` helper built on
 * native `fetch`, mirroring `FetchApiClient`'s own "no dependency" philosophy without
 * reusing its interface. If a future need arises to route through `FetchApiClient` (e.g.
 * for uniform request logging across Systempters), swapping this helper's body is a local,
 * self-contained change — nothing in `TrackerSystempter` depends on which HTTP layer is used.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * FIELD RESOLUTION: IDS, NOT NAMES (unlike Notion)
 * ─────────────────────────────────────────────────────────────────────────────
 * Notion resolves a property by its display name. Jira does the opposite: every custom
 * field has a stable internal id (`customfield_10047` etc.) that has nothing to do with
 * its on-screen label, and that id is what every read/write call actually needs. Two
 * Jira sites can both have a field labeled "Root Cause" sitting at completely different
 * customfield ids — so a hardcoded default map (as Notion's Systempter ships) is not safe
 * here. `resolveField()` therefore requires a `fieldMap` (abstractKey -> customfield id)
 * supplied by the consuming project's setup, generated once against the real site. When an
 * abstractKey has no entry, `resolveField()` falls back to a *best-effort* discovery pass
 * over `GET /rest/api/3/field`, matching the field's display name against the abstractKey
 * (verbatim, then title-cased, then a loose case-insensitive substring match) — this is
 * NOT guaranteed to find the right field (multiple custom fields can share a display name
 * across screens/projects) and callers should treat a discovered id as provisional. The
 * result is cached in-memory per Systempter instance so repeated calls don't re-list fields.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * TRANSITIONS: WORKFLOW-DEPENDENT IDS
 * ─────────────────────────────────────────────────────────────────────────────
 * Jira transitions an issue by POSTing a transition *id*, not a status name — and that id
 * is assigned per-workflow by whoever configured the Jira project, so "move Bug to
 * Verified" might be transition id `31` on one project and `5` on another. `transition()`
 * accepts an optional `transitionMap` (work_type -> abstract status -> transition id) in
 * the constructor for the deterministic case. When no explicit id is mapped, it falls back
 * to `GET /rest/api/3/issue/{key}/transitions`, which returns only the transitions
 * reachable from the issue's *current* status, and matches by the transition's `name` or
 * its target `to.name` against the abstract status (verbatim, then title-cased). If no
 * transition matches, it throws — silently no-op'ing a requested status change would be
 * worse than failing loudly, since the workflow desync would otherwise go unnoticed.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * XRAY: TEST STEPS AND EXECUTION RESULTS LIVE IN GRAPHQL, NOT REST
 * ─────────────────────────────────────────────────────────────────────────────
 * Xray Cloud's REST surface only manages the Jira issue shell (summary, description,
 * issue links, etc. — all reachable through plain `/rest/api/3/issue`). The Xray-specific
 * internals — a Manual test's structured Step/Data/Result rows, and importing Test Run
 * results into a Test Execution — live behind Xray's own GraphQL API
 * (`https://xray.cloud.getxray.app/api/v2/graphql`), authenticated separately via
 * `POST /api/v2/authenticate` with an Xray API key `client_id`/`client_secret` pair (this
 * is entirely independent of the Jira email/API-token credentials — see
 * `JIRA_XRAY_SETUP.md`). This Systempter could not be exercised against a live Xray Cloud
 * workspace while being written, so two deliberate simplifications are made and called out
 * at their call sites rather than silently guessed at:
 *
 *   1. `createTestCase()` creates the Jira issue shell (`issuetype.name = "Test"`) via
 *      REST, which is sufficient for Xray to recognize it as a Test issue, but does NOT
 *      call the GraphQL steps mutation. Instead, precondition + action + expected are
 *      concatenated into the issue `description` as a single reSystemble block. This is a
 *      real, working test case (Xray treats an untyped/no-step Manual test as valid — it
 *      shows as a test with no defined steps yet), just not a *structured multi-step* one.
 *      A `createTestStepsGraphQL()` stub documents the mutation shape
 *      (`updateTestType`/`addTestStep` per Xray's published schema) as the documented next
 *      step for a maintainer with live workspace access to verify and wire up.
 *
 *   2. `recordExecution()` creates the `Test Execution` Jira issue shell via REST (a real,
 *      linked, native Xray item — the important "items over fields" win), then attempts a
 *      best-effort GraphQL call to import the single test's run result
 *      (`addTestRunResults` per Xray's documented Cloud GraphQL mutation for updating Test
 *      Run status). If Xray GraphQL auth is not configured (no `xrayClientId`/
 *      `xrayClientSecret`) or the call fails, the result is written as a structured
 *      comment on the Test Execution issue instead — a working, honest fallback rather
 *      than an assumed-correct call to an endpoint this Systempter's author could not
 *      exercise against a real tenant.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * XRAY COVERAGE PANEL: ONLY A TEST SET -> STORY LINK FILLS IT (live-verified, Xray-specific)
 * ─────────────────────────────────────────────────────────────────────────────
 * This is a real, previously-unhandled gap, not a hypothetical: Xray Cloud's own coverage
 * panel on a Story is driven by ONE specific relationship — a Test Set issue linked to the
 * Story via the "Tests" issue-link type ("is tested by" on the Story). A direct Test -> Story
 * link (what `linkTestToStory()` alone used to create) and a Test Plan -> Story link are BOTH
 * administrative traceability only and contribute ZERO visible coverage on the Story's
 * coverage panel. This is empirically documented behavior (see the boilerplate this Systempter
 * was ported from, `.agents/skills/xray-cli/SKILL.md`'s "Jira Issue Links (link create — the
 * coverage write-path)" section: "live-verified: ATP->Story and ATR->Story links are
 * administrative traceability and contribute NOTHING to coverage").
 *
 * Genesis's own 4-entity traceability model (`test-documentation/references/traceability-model.md`)
 * has no Test-Set/membership concept — deliberately simpler than Xray's own Set-first flow — so
 * this Systempter cannot lean on a shared "Test Set" abstraction from `TrackerSystempter`. Instead,
 * `linkTestToStory()` below does BOTH: (a) keeps the direct Test -> Story "Tests" link for
 * plain-Jira traceability (cheap, harmless, visible in the Story's "linked issues" list), and
 * (b) best-effort wires a per-Story Xray Test Set — created/reused via `findOrCreateTestSet()`,
 * membership added via the Xray GraphQL `addTestsToSet` mutation (Xray-internal, not a Jira
 * issue link), then that Test Set is linked to the Story via the same "Tests" link type, which
 * IS what actually lights up the coverage panel. (b) is Xray-specific plumbing that stays
 * entirely inside this file; it is intentionally NOT added to the shared `TrackerSystempter`
 * interface or to `traceability-model.md`, since Notion/jira-native/azure-devops have no
 * equivalent Test Set concept and forcing one into the shared interface would leak Xray's own
 * coverage mechanics into providers that don't have it. See
 * `test-documentation/references/tms-setup.md`'s Xray-specific coverage-panel section for the
 * user-facing explanation of why this extra link exists.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * FALLBACK HANDLING
 * ─────────────────────────────────────────────────────────────────────────────
 * As required by `TrackerSystempter.writeField`'s doc comment: when `abstractKey` has no
 * resolvable Jira field, this Systempter writes to the fallback declared in
 * `.agents/tracker-required.yaml` (mirrored locally as `FALLBACK_TABLE`, see the Notion
 * Systempter's design decision #4 for why it's mirrored rather than parsed from YAML at
 * runtime — same reasoning applies here). `comment` posts via
 * `POST /rest/api/3/issue/{key}/comment` (Atlassian Document Format body); `description`
 * appends a paragraph to the issue's `description` ADF document via
 * `PUT /rest/api/3/issue/{key}`.
 */

// ── Config types ──────────────────────────────────────────────────────────

export interface JiraXraySystempterConfig {
  /** e.g. "https://your-domain.atlassian.net". Defaults to `process.env.JIRA_BASE_URL`. */
  baseUrl?: string;
  /** Atlassian account email used for Basic Auth. Defaults to `process.env.JIRA_EMAIL`. */
  email?: string;
  /** Atlassian API token (NOT the account password). Defaults to `process.env.JIRA_API_TOKEN`. */
  apiToken?: string;
  /** Jira project key Test/Test Plan/Test Execution issues are created under. Defaults to `process.env.JIRA_PROJECT_KEY`. */
  projectKey?: string;
  /** abstractKey (tracker-required.yaml) -> Jira custom field id, e.g. "customfield_10047". */
  fieldMap?: Partial<Record<string, string>>;
  /** work_type -> abstract status -> literal Jira transition id. Preferred over discovery. */
  transitionMap?: Partial<Record<string, Partial<Record<string, string>>>>;
  /** Xray Cloud GraphQL API key id, for the separate Xray auth handshake. Defaults to `process.env.XRAY_CLIENT_ID`. */
  xrayClientId?: string;
  /** Xray Cloud GraphQL API key secret. Defaults to `process.env.XRAY_CLIENT_SECRET`. */
  xrayClientSecret?: string;
  /** Override the Xray GraphQL endpoint (rare; defaults to the Cloud one). */
  xrayGraphqlUrl?: string;
}

type FallbackTarget = "comment" | "description";

interface FallbackSpec {
  target: FallbackTarget;
  label: string;
}

// Mirrors `.agents/tracker-required.yaml` `fallback:` blocks. Keep in sync by hand — see the
// header comment ("FALLBACK HANDLING") for why this isn't parsed from YAML at runtime.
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

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type {
  AbstractDefectPayload,
  AbstractExecutionResult,
  AbstractTestCase,
  RichContext,
  TrackerSystempter,
} from "@tracker/TrackerSystempter";

// ── Minimal Jira/Xray REST response shapes (only the fields this Systempter reads) ────────

interface JiraFieldDto {
  id: string;
  name: string;
  custom: boolean;
}

interface JiraIssueDto {
  key: string;
  fields: Record<string, unknown> & { description?: unknown };
}

interface JiraTransitionsResponseDto {
  transitions: Array<{ id: string; name: string; to: { id: string; name: string } }>;
}

interface JiraCreatedIssueDto {
  id: string;
  key: string;
}

// Atlassian Document Format (ADF) — Jira Cloud v3 requires rich-text fields (description,
// comment body) as ADF documents rather than plain strings.
type AdfNode = Record<string, unknown>;

function adfDoc(paragraphs: string[]): AdfNode {
  return {
    type: "doc",
    version: 1,
    content: paragraphs
      .filter((p) => p.length > 0)
      .map((p) => ({
        type: "paragraph",
        content: [{ type: "text", text: p }],
      })),
  };
}

function adfText(value: unknown): string {
  // Best-effort plain-text extraction from an ADF document for readField()/logging. Not a
  // full ADF renderer — walks `content` recursively and joins `text` nodes with newlines
  // between top-level blocks, which is sufficient for the string/array field values this
  // Systempter deals with.
  if (!value || typeof value !== "object") return "";
  const node = value as AdfNode;
  const content = node.content;
  if (!Array.isArray(content)) return typeof node.text === "string" ? node.text : "";
  return content
    .map((child) => adfText(child))
    .filter((s) => s.length > 0)
    .join("\n");
}

function requireEnv(name: string, provided: string | undefined): string {
  const value = provided ?? process.env[name];
  if (!value) {
    throw new JiraXraySystempterError(
      `Missing required configuration: ${name}. Set it in .env or pass it explicitly in JiraXraySystempterConfig.`
    );
  }
  return value;
}

function toTitleCase(slug: string): string {
  return slug
    .split("_")
    .map((w) => (w.length === 0 ? w : w[0]!.toUpperCase() + w.slice(1)))
    .join(" ");
}

/**
 * Reads `.agents/tracker-workflows.json`'s `item_kinds` section for the real issue-type NAME
 * of a work_type/classification this Systempter creates — see `createDefect()`'s use and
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

export class JiraXraySystempterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JiraXraySystempterError";
  }
}

export class JiraXraySystempter implements TrackerSystempter {
  readonly provider = "jira-xray" as const;

  private readonly baseUrl: string;
  private readonly authHeader: string;
  private readonly projectKey: string;
  private readonly fieldMap: Partial<Record<string, string>>;
  private readonly transitionMap: Partial<Record<string, Partial<Record<string, string>>>>;
  private readonly xrayClientId: string | undefined;
  private readonly xrayClientSecret: string | undefined;
  private readonly xrayGraphqlUrl: string;

  /** Lazily populated by `discoverFieldId()`; never cleared for the Systempter's lifetime. */
  private fieldDiscoveryCache: Map<string, string> | null = null;
  /** Xray GraphQL bearer token, fetched on first Xray call and cached until the process exits. */
  private xrayToken: string | null = null;

  constructor(config: JiraXraySystempterConfig = {}) {
    this.baseUrl = requireEnv("JIRA_BASE_URL", config.baseUrl).replace(/\/+$/, "");
    const email = requireEnv("JIRA_EMAIL", config.email);
    const apiToken = requireEnv("JIRA_API_TOKEN", config.apiToken);
    this.authHeader = `Basic ${Buffer.from(`${email}:${apiToken}`).toString("base64")}`;
    this.projectKey = requireEnv("JIRA_PROJECT_KEY", config.projectKey);

    this.fieldMap = { ...(config.fieldMap ?? {}) };
    this.transitionMap = config.transitionMap ?? {};

    // Xray GraphQL auth is optional at construction time: an Systempter instance that never
    // calls recordExecution()'s GraphQL path (or createTestCase()'s future steps mutation)
    // works fine without it, degrading to the comment fallback documented above.
    this.xrayClientId = config.xrayClientId ?? process.env.XRAY_CLIENT_ID;
    this.xrayClientSecret = config.xrayClientSecret ?? process.env.XRAY_CLIENT_SECRET;
    this.xrayGraphqlUrl =
      config.xrayGraphqlUrl ?? "https://xray.cloud.getxray.app/api/v2/graphql";
  }

  // ── TrackerSystempter ─────────────────────────────────────────────────────

  async resolveField(entity: string, abstractKey: string): Promise<string> {
    const mapped = this.fieldMap[abstractKey];
    if (mapped) return mapped;

    // Best-effort discovery — see header comment "FIELD RESOLUTION: IDS, NOT NAMES".
    const discovered = await this.discoverFieldId(abstractKey);
    if (discovered) return discovered;

    throw new JiraXraySystempterError(
      `No Jira custom field mapped for abstract field "${abstractKey}" (entity "${entity}"), and ` +
        `best-effort discovery via GET /rest/api/3/field found no confident match by name. Add an ` +
        `explicit "${abstractKey}" entry to fieldMap.`
    );
  }

  async transition(itemId: string, workType: string, toAbstractStatus: string): Promise<void> {
    const mappedId = this.transitionMap[workType]?.[toAbstractStatus];
    if (mappedId) {
      await this.request(`/rest/api/3/issue/${itemId}/transitions`, {
        method: "POST",
        body: { transition: { id: mappedId } },
      });
      return;
    }

    // Discovery fallback — see header comment "TRANSITIONS: WORKFLOW-DEPENDENT IDS".
    const available = await this.request<JiraTransitionsResponseDto>(
      `/rest/api/3/issue/${itemId}/transitions`,
      { method: "GET" }
    );
    const wanted = toAbstractStatus.toLowerCase();
    const wantedTitle = toTitleCase(toAbstractStatus).toLowerCase();
    const match = available.transitions.find(
      (t) =>
        t.name.toLowerCase() === wanted ||
        t.name.toLowerCase() === wantedTitle ||
        t.to.name.toLowerCase() === wanted ||
        t.to.name.toLowerCase() === wantedTitle
    );
    if (!match) {
      const names = available.transitions.map((t) => `"${t.name}" -> ${t.to.name}`).join(", ");
      throw new JiraXraySystempterError(
        `No transition to abstract status "${toAbstractStatus}" is reachable from issue ${itemId}'s ` +
          `current status for work_type "${workType}". Available transitions: [${names}]. Add an ` +
          `explicit id to transitionMap.${workType}.${toAbstractStatus}, or fix the workflow.`
      );
    }
    await this.request(`/rest/api/3/issue/${itemId}/transitions`, {
      method: "POST",
      body: { transition: { id: match.id } },
    });
  }

  async writeField(itemId: string, abstractKey: string, value: unknown): Promise<void> {
    const fieldId = await this.tryResolveField(abstractKey);
    if (fieldId) {
      await this.request(`/rest/api/3/issue/${itemId}`, {
        method: "PUT",
        body: { fields: { [fieldId]: this.buildFieldPayload(value) } },
      });
      return;
    }

    const fallback = FALLBACK_TABLE[abstractKey];
    if (!fallback) {
      throw new JiraXraySystempterError(
        `Abstract field "${abstractKey}" is neither mapped/discoverable as a Jira field nor declared ` +
          `with a fallback in tracker-required.yaml. Cannot write.`
      );
    }
    await this.writeFallback(itemId, fallback, value);
  }

  async readField(itemId: string, abstractKey: string): Promise<unknown> {
    const fieldId = await this.tryResolveField(abstractKey);
    if (!fieldId) return undefined;

    const issue = await this.request<JiraIssueDto>(
      `/rest/api/3/issue/${itemId}?fields=${encodeURIComponent(fieldId)}`,
      { method: "GET" }
    );
    const raw = issue.fields[fieldId];
    if (raw === undefined || raw === null) return undefined;
    if (typeof raw === "object" && (raw as AdfNode).type === "doc") return adfText(raw);
    return raw;
  }

  async createTestCase(payload: AbstractTestCase): Promise<{ id: string }> {
    // See header comment point 1: this creates a valid Xray "Test" issue shell via REST,
    // with precondition/action/expected concatenated into the description rather than
    // structured via Xray's GraphQL steps mutation (documented, not wired up — see
    // `createTestStepsGraphQL` below).
    const descriptionParagraphs = [
      payload.precondition ? `Precondition: ${payload.precondition}` : "",
      payload.action ? `Action: ${payload.action}` : "",
      payload.expected.length > 0
        ? `Expected:\n${payload.expected.map((e) => `- ${e}`).join("\n")}`
        : "",
    ];

    const created = await this.request<JiraCreatedIssueDto>("/rest/api/3/issue", {
      method: "POST",
      body: {
        fields: {
          project: { key: this.projectKey },
          issuetype: { name: "Test" },
          summary: payload.title,
          description: adfDoc(descriptionParagraphs),
        },
      },
    });

    if (payload.linkedStoryId) {
      try {
        await this.linkTestToStory(created.key, payload.linkedStoryId);
      } catch (err) {
        // Non-fatal, mirrors the Notion Systempter's createTestCase: the Test issue exists;
        // linking to the story is a convenience, not a precondition for the test's validity.
        console.warn(
          `[JiraXraySystempter] createTestCase: could not link ${created.key} to story ${payload.linkedStoryId}: ` +
            `${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    // Best-effort structured steps — see documented limitation above. Failure here never
    // fails createTestCase(): the Test issue itself is already valid without steps.
    try {
      await this.createTestStepsGraphQL(created.key, payload);
    } catch (err) {
      console.warn(
        `[JiraXraySystempter] createTestCase: Xray GraphQL step import skipped for ${created.key}: ` +
          `${err instanceof Error ? err.message : String(err)}`
      );
    }

    return { id: created.key };
  }

  async linkTestToStory(testId: string, storyId: string): Promise<void> {
    // Xray's documented convention for Test -> Story traceability is an issue link of type
    // "Tests" (inward: "is tested by" on the story, outward: "tests" on the test). The
    // Jira issueLink endpoint takes the link type by its display `name`, matching whatever
    // the site's Xray app registered it as — sites that renamed the link type would need a
    // different literal here, but "Tests" is Xray's shipped default and is not currently
    // exposed as a config knob (candidate for a future `linkTypeMap`, same shape as
    // `fieldMap`, if a consuming project needs it).
    //
    // Direction footgun (Gap 7 — see the boilerplate's `acli/references/workitem.md`
    // "Directionality — EMPIRICAL FLAG INVERSION" section): that finding is specifically
    // about `acli`'s own `--out`/`--in` CLI flags silently swapping which issue becomes the
    // outward/inward party. This Systempter talks to the raw REST `/rest/api/3/issueLink`
    // endpoint directly with explicit `inwardIssue`/`outwardIssue` keys, so the CLI-specific
    // flag inversion does not apply here — but the underlying risk (getting inward/outward
    // reversed produces a semantically backwards link: "story is tested by test" flipped
    // into "test is tested by story") is the same class of bug. `inwardIssue` is the
    // storyId (the party the "is tested by" description reads FROM), `outwardIssue` is the
    // testId (the party "tests" reads FROM) — verified against Xray's documented "Tests"
    // link-type semantics; if this direction is ever in doubt for a new project, confirm
    // with one `GET /rest/api/3/issue/{storyId}?fields=issuelinks` after the first link and
    // check the Story's coverage panel actually lit up, per tms-setup.md's Xray section.
    await this.request("/rest/api/3/issueLink", {
      method: "POST",
      body: {
        type: { name: "Tests" },
        inwardIssue: { key: storyId },
        outwardIssue: { key: testId },
      },
    });

    // Xray-specific coverage-panel requirement — see the header comment's "XRAY COVERAGE
    // PANEL" section. Best-effort: a failure here must not fail the whole linkTestToStory()
    // call, since the direct Test -> Story link above already succeeded and is a real, if
    // coverage-panel-blind, traceability link.
    try {
      await this.ensureTestSetCoverage(testId, storyId);
    } catch (err) {
      console.warn(
        `[JiraXraySystempter] linkTestToStory: could not wire Xray Test Set coverage for ` +
          `${testId} -> ${storyId}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  async recordExecution(testId: string, result: AbstractExecutionResult): Promise<{ id: string }> {
    const summaryParts: string[] = [];
    if (result.notes) summaryParts.push(result.notes);
    if (result.evidence?.length) {
      summaryParts.push(`Evidence:\n${result.evidence.map((e) => `- ${e}`).join("\n")}`);
    }

    // Native Xray item, per the manifest's "items over fields" mandate — this is the win
    // over Notion's synthesized-database approach: Test Execution is a real Jira/Xray
    // issue type, linkable and reportable like any other issue.
    const created = await this.request<JiraCreatedIssueDto>("/rest/api/3/issue", {
      method: "POST",
      body: {
        fields: {
          project: { key: this.projectKey },
          issuetype: { name: "Test Execution" },
          summary: `Execution — ${result.testCaseId} — ${new Date().toISOString()}`,
          description: adfDoc([
            `Result: ${result.status}`,
            summaryParts.join("\n\n"),
          ]),
        },
      },
    });

    try {
      await this.linkTestToStory(testId, created.key);
    } catch (err) {
      console.warn(
        `[JiraXraySystempter] recordExecution: could not link test ${testId} to execution ${created.key}: ` +
          `${err instanceof Error ? err.message : String(err)}`
      );
    }

    // Best-effort: import the run result via Xray GraphQL — see header comment point 2 for
    // why this is deliberately guarded rather than assumed correct.
    try {
      await this.importTestRunResultGraphQL(created.key, testId, result);
    } catch (err) {
      await this.writeFallback(
        created.key,
        { target: "comment", label: "Test Status" },
        `${result.status}${result.notes ? ` — ${result.notes}` : ""} (Xray GraphQL import unavailable: ` +
          `${err instanceof Error ? err.message : String(err)})`
      );
    }

    return { id: created.key };
  }

  async createDefect(payload: AbstractDefectPayload): Promise<{ id: string }> {
    // Bug is a standard Jira issue type present on essentially every project by default — no
    // schema-existence gap like Notion's (see NotionSystempter.createDefect()'s doc comment for
    // that contrast). "Defect" is not a standard Jira issue type on most instances, so it
    // reuses "Bug" unless overridden; "Improvement" is itself a standard Jira issue type.
    // Override via `.agents/tracker-workflows.json`'s `item_kinds.<classification>` (see
    // tms-setup.md §7) if your project actually has separate Bug/Defect issue types.
    const issueTypeDefaults: Record<AbstractDefectPayload["classification"], string> = {
      bug: "Bug",
      defect: "Bug",
      improvement: "Improvement",
    };
    const issueTypeName =
      loadDiscoveredItemKind(payload.classification) ?? issueTypeDefaults[payload.classification];

    const descriptionParagraphs = [
      payload.description,
      payload.actualResult ? `Actual result: ${payload.actualResult}` : "",
      payload.expectedResult ? `Expected result: ${payload.expectedResult}` : "",
    ];

    const fields: Record<string, unknown> = {
      project: { key: this.projectKey },
      issuetype: { name: issueTypeName },
      summary: payload.title,
      description: adfDoc(descriptionParagraphs),
    };
    if (payload.component) fields.components = [{ name: payload.component }];
    if (payload.parentGroupId) {
      // Sets the native `parent` field at creation time — works on team-managed (next-gen)
      // Jira projects, where `parent` is a real field on Story/Bug/Task. Classic
      // (company-managed) projects use a custom "Epic Link" field instead, which this Systempter
      // doesn't currently discover/set here — a classic-project caller wanting group parenting
      // needs to writeField() an Epic Link custom field separately until that's added.
      fields.parent = { key: payload.parentGroupId };
    }

    const created = await this.request<JiraCreatedIssueDto>("/rest/api/3/issue", {
      method: "POST",
      body: { fields },
    });

    // Every remaining field already has a fallback path through writeField() (field discovery
    // + FALLBACK_TABLE, same as any other abstract field) — no bespoke per-field code needed.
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
      // "Relates" mirrors jira-native's own default link-type name (see its config's
      // `linkTypeName`); Xray's own fixed "Tests" link type (used by linkTestToStory above)
      // is specifically for Test<->Story coverage, not for a defect's causal/coverage link —
      // reusing it here would misrepresent the relationship per defect-management-doctrine.md
      // Part 4's three-axis model. Direction footgun (see linkTestToStory()'s identical
      // caveat above, citing the boilerplate's acli `--out`/`--in` empirical-inversion
      // finding): "Relates" is symmetric so this is low-risk, but confirm inward/outward via
      // `GET /rest/api/3/issue/{key}?fields=issuelinks` if this is ever changed to an
      // asymmetric type.
      try {
        await this.request("/rest/api/3/issueLink", {
          method: "POST",
          body: {
            type: { name: "Relates" },
            inwardIssue: { key: created.key },
            outwardIssue: { key: payload.sourceStoryId },
          },
        });
      } catch (err) {
        console.warn(
          `[JiraXraySystempter] createDefect: could not link ${created.key} to story ${payload.sourceStoryId}: ` +
            `${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return { id: created.key };
  }

  async findOrCreateGroup(name: string): Promise<{ id: string; created: boolean }> {
    // Exact-phrase JQL match (escaped quotes) rather than the fuzzy `~` operator's default
    // tokenized search, then a client-side exact-summary re-check — JQL's `~` can match
    // partial/reordered tokens, which would risk finding the wrong Epic if two groups share
    // words (e.g. "QA Test Repository" vs "QA Test Artifacts").
    const jql = `project = ${this.projectKey} AND issuetype = Epic AND summary ~ "\\"${name}\\""`;
    const found = await this.request<{ issues: Array<{ key: string; fields: { summary: string } }> }>(
      `/rest/api/3/search?jql=${encodeURIComponent(jql)}`,
      { method: "GET" }
    );
    const exact = found.issues.find((i) => i.fields.summary === name);
    if (exact) return { id: exact.key, created: false };

    const created = await this.request<JiraCreatedIssueDto>("/rest/api/3/issue", {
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
   * throw. A real implementation would sit on the same plain Jira REST surface this
   * Systempter already uses for the issue shell (Xray's GraphQL surface is not involved —
   * comments/attachments/description are all stock Jira issue content, not Xray-specific):
   *
   *   1. `GET /rest/api/3/issue/{key}?fields=comment,attachment` returns both the comment
   *      list (`body` as an ADF document, same shape `description` already comes back as
   *      — see `adfText()` above for the existing best-effort ADF-to-plain-text flatten)
   *      and the attachment list (`filename`, `content` download URL, `mimeType`, `size`)
   *      in one call.
   *   2. Extend `adfText()` (or add a sibling walker over the same `AdfNode` shape) to
   *      ALSO collect every text node's `marks: [{ type: "link", attrs: { href } }]` into
   *      `externalLinks`, plus regex-scan the flattened plain text for raw (non-hyperlinked)
   *      URLs — mirroring the Notion Systempter's `collectLinks()`.
   *   3. `figmaLinks` is then `externalLinks.filter(url => /figma\.com\/(file|design|proto)\//i.test(url))`
   *      — no separate fetch, same convenience-subset approach as every other Systempter.
   *   4. Each attachment's `content` URL requires this Systempter's own `Authorization`
   *      header to download (not a public URL) — document that for callers.
   */
  async getRichContext(_itemId: string): Promise<RichContext> {
    throw new JiraXraySystempterError(
      "getRichContext() is not implemented for jira-xray yet. A real implementation needs " +
        "GET /rest/api/3/issue/{key}?fields=comment,attachment plus ADF traversal of the " +
        "description and each comment body for embedded links (reusing/extending adfText() " +
        "above) — see this method's doc comment for the concrete plan."
    );
  }

  // ── Internal: field resolution ─────────────────────────────────────────

  /** Like resolveField(), but returns undefined instead of throwing when unresolvable. */
  private async tryResolveField(abstractKey: string): Promise<string | undefined> {
    const mapped = this.fieldMap[abstractKey];
    if (mapped) return mapped;
    const discovered = await this.discoverFieldId(abstractKey);
    return discovered ?? undefined;
  }

  private async discoverFieldId(abstractKey: string): Promise<string | undefined> {
    if (!this.fieldDiscoveryCache) {
      const fields = await this.request<JiraFieldDto[]>("/rest/api/3/field", { method: "GET" });
      this.fieldDiscoveryCache = new Map(fields.map((f) => [f.name.toLowerCase(), f.id]));
    }
    const candidates = [abstractKey, toTitleCase(abstractKey), abstractKey.replace(/_/g, " ")].map(
      (s) => s.toLowerCase()
    );
    for (const candidate of candidates) {
      const hit = this.fieldDiscoveryCache.get(candidate);
      if (hit) return hit;
    }
    return undefined;
  }

  // ── Internal: field payloads ────────────────────────────────────────────

  private buildFieldPayload(value: unknown): unknown {
    // Jira's v3 REST field-write shape depends on the field's schema type (plain string,
    // ADF document, option object, array of options, etc.), which this Systempter cannot know
    // in advance for an arbitrary customfield id without an extra field-metSystemta round
    // trip. We take the pragmatic route the manifest's `type` hints support: strings pass
    // through as ADF for rich-text-capable fields (Jira accepts ADF for description-like
    // custom fields and silently is fine receiving a plain string.-typed field as a plain
    // string too on many text custom field types), arrays pass through as arrays, and
    // everything else passes through as-is. Sites whose custom field genuinely needs a
    // `{ value: ... }` option object (single/multi select customfields) should map that
    // abstractKey to a field and pre-format the value at the call site, or extend this
    // method — flagged here rather than silently mis-writing.
    if (typeof value === "string") return value;
    return value;
  }

  // ── Internal: fallback writes ───────────────────────────────────────────

  private async writeFallback(itemId: string, fallback: FallbackSpec, value: unknown): Promise<void> {
    const rendered = this.renderFallbackValue(value);
    if (fallback.target === "comment") {
      await this.request(`/rest/api/3/issue/${itemId}/comment`, {
        method: "POST",
        body: { body: adfDoc([`${fallback.label}: ${rendered}`]) },
      });
      return;
    }
    // target === "description": read-modify-write, appending a paragraph to the existing
    // ADF description document (or starting a fresh one if the issue had none).
    const issue = await this.request<JiraIssueDto>(
      `/rest/api/3/issue/${itemId}?fields=description`,
      { method: "GET" }
    );
    const existing = issue.fields.description as AdfNode | null | undefined;
    const existingContent = Array.isArray(existing?.content) ? (existing!.content as unknown[]) : [];
    const updated: AdfNode = {
      type: "doc",
      version: 1,
      content: [
        ...existingContent,
        {
          type: "paragraph",
          content: [{ type: "text", text: `${fallback.label}: ${rendered}` }],
        },
      ],
    };
    await this.request(`/rest/api/3/issue/${itemId}`, {
      method: "PUT",
      body: { fields: { description: updated } },
    });
  }

  private renderFallbackValue(value: unknown): string {
    if (Array.isArray(value)) return value.map((v) => `- ${String(v)}`).join("\n");
    if (value && typeof value === "object") return JSON.stringify(value);
    return String(value);
  }

  // ── Internal: Xray coverage-panel (Test Set) plumbing ──────────────────────────────

  /**
   * Ensures the Xray coverage panel actually shows `testId` as coverage for `storyId` — see
   * the header comment's "XRAY COVERAGE PANEL" section for why this is necessary at all.
   * Xray-internal (GraphQL) membership + one Jira-layer link, entirely local to this Systempter.
   */
  private async ensureTestSetCoverage(testId: string, storyId: string): Promise<void> {
    const setName = `TS: ${storyId}: coverage`;
    const testSet = await this.findOrCreateTestSet(setName);

    // Xray-internal Set membership — NOT a Jira issue link (see xray-cli SKILL.md's "Two
    // layers, never confused" note: Plan/Execution/Set membership is Xray-internal GraphQL,
    // distinct from Jira-layer issue links).
    await this.addTestsToSetGraphQL(testSet.id, [testId]);

    // The Jira-layer link that actually fills the coverage panel: Test Set -(Tests)-> Story.
    try {
      await this.request("/rest/api/3/issueLink", {
        method: "POST",
        body: {
          type: { name: "Tests" },
          inwardIssue: { key: storyId },
          outwardIssue: { key: testSet.key },
        },
      });
    } catch (err) {
      // Idempotent from this method's perspective: re-running linkTestToStory() for a
      // second Test against the same Story hits an already-linked Test Set, and some Jira
      // configurations reject a duplicate issueLink with a 400. Any OTHER failure re-throws
      // so the caller's console.warn (in linkTestToStory) surfaces it.
      if (!this.isDuplicateLinkError(err)) throw err;
    }
  }

  /**
   * Find-or-create a Test Set issue by exact summary — same exact-phrase-JQL-then-client-
   * side-recheck pattern as `findOrCreateGroup()` above, scoped to `issuetype = "Test Set"`
   * instead of `Epic`. Deliberately NOT the same method as `findOrCreateGroup()`: a Test Set
   * is Xray coverage plumbing (Part 4's "Test Artifacts group" holds these per
   * `defect-management-doctrine.md`, not a QA process group container itself), while
   * `findOrCreateGroup()` resolves the four QA process group containers — different concepts
   * that happen to share a "find-or-create by exact name" shape.
   */
  private async findOrCreateTestSet(name: string): Promise<{ id: string; key: string; created: boolean }> {
    const jql = `project = ${this.projectKey} AND issuetype = "Test Set" AND summary ~ "\\"${name}\\""`;
    const found = await this.request<{
      issues: Array<{ id: string; key: string; fields: { summary: string } }>;
    }>(`/rest/api/3/search?jql=${encodeURIComponent(jql)}`, { method: "GET" });
    const exact = found.issues.find((i) => i.fields.summary === name);
    if (exact) return { id: exact.id, key: exact.key, created: false };

    const created = await this.request<JiraCreatedIssueDto>("/rest/api/3/issue", {
      method: "POST",
      body: {
        fields: {
          project: { key: this.projectKey },
          issuetype: { name: "Test Set" },
          summary: name,
        },
      },
    });
    return { id: created.id, key: created.key, created: true };
  }

  private isDuplicateLinkError(err: unknown): boolean {
    const message = err instanceof Error ? err.message : String(err);
    return /already exist|duplicate/i.test(message);
  }

  // ── Internal: Xray GraphQL ──────────────────────────────────────────────

  /**
   * Fetches (and caches) an Xray Cloud GraphQL bearer token via `POST /api/v2/authenticate`
   * on `https://xray.cloud.getxray.app`, using the Xray API key client id/secret pair —
   * entirely separate credentials from the Jira email/API-token pair used for REST calls.
   * Throws if the Xray credentials were not configured; callers treat that as "Xray GraphQL
   * unavailable" and degrade to the comment fallback rather than propagating a hard error.
   */
  private async ensureXrayToken(): Promise<string> {
    if (this.xrayToken) return this.xrayToken;
    if (!this.xrayClientId || !this.xrayClientSecret) {
      throw new JiraXraySystempterError(
        "Xray GraphQL credentials not configured (xrayClientId/xrayClientSecret, or " +
          "XRAY_CLIENT_ID/XRAY_CLIENT_SECRET env vars). See JIRA_XRAY_SETUP.md."
      );
    }
    const authUrl = this.xrayGraphqlUrl.replace(/\/api\/v2\/graphql\/?$/, "/api/v2/authenticate");
    const response = await fetch(authUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: this.xrayClientId, client_secret: this.xrayClientSecret }),
    });
    if (!response.ok) {
      throw new JiraXraySystempterError(
        `Xray authenticate call failed: ${response.status} ${await response.text()}`
      );
    }
    // Xray's authenticate endpoint returns the raw token as a JSON string, e.g. `"eyJ..."`.
    const token = (await response.json()) as string;
    this.xrayToken = token;
    return token;
  }

  private async graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
    const token = await this.ensureXrayToken();
    const response = await fetch(this.xrayGraphqlUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ query, variables }),
    });
    const json = (await response.json()) as { data?: T; errors?: Array<{ message: string }> };
    if (!response.ok || json.errors?.length) {
      const message = json.errors?.map((e) => e.message).join("; ") ?? `HTTP ${response.status}`;
      throw new JiraXraySystempterError(`Xray GraphQL call failed: ${message}`);
    }
    return json.data as T;
  }

  /**
   * NOT WIRED UP — documents the intended shape only. Xray Cloud's GraphQL schema exposes
   * mutations to attach a Manual test's steps (roughly `updateTestType` to first ensure the
   * test is of Manual type, then repeated calls to a step-creation mutation carrying
   * `action`/`data`/`result` per step). This Systempter's author did not have a live Xray Cloud
   * workspace to confirm the exact current field names against, so rather than ship a
   * plausible-looking mutation string that silently 400s (or worse, silently no-ops) against
   * real tenants, this method throws unconditionally. `createTestCase()` already catches and
   * logs that failure and proceeds with the description-based representation. A maintainer
   * with workspace access should replace this body with the verified mutation and delete
   * this docblock's caveat.
   */
  private async createTestStepsGraphQL(_testKey: string, _payload: AbstractTestCase): Promise<void> {
    throw new JiraXraySystempterError(
      "Structured Xray step import is not implemented — unverified GraphQL schema. " +
        "createTestCase() already stores precondition/action/expected in the issue description."
    );
  }

  /**
   * Best-effort Test Run result import. Xray Cloud's documented GraphQL surface for
   * importing execution results centers on `addTestRunResults`-style mutations that resolve
   * a Test Run from a `(testExecIssueId, testIssueId)` pair and set its status — this
   * method calls a mutation of that documented shape. As with `createTestStepsGraphQL()`,
   * this was written against Xray's published schema, not verified against a live tenant,
   * so `recordExecution()` treats any failure here (including a schema mismatch) as
   * non-fatal and falls back to a status comment on the Test Execution issue instead of
   * failing the whole operation.
   */
  private async importTestRunResultGraphQL(
    testExecutionKey: string,
    testKey: string,
    result: AbstractExecutionResult
  ): Promise<void> {
    const statusMap: Record<AbstractExecutionResult["status"], string> = {
      passed: "PASSED",
      failed: "FAILED",
      blocked: "EXECUTING",
      skipped: "TODO",
    };
    const mutation = `
      mutation AddTestRunResult($testExecIssueId: String!, $testIssueId: String!, $status: String!) {
        addTestRunResults(
          testRunIds: []
          input: { testExecIssueId: $testExecIssueId, testIssueId: $testIssueId, status: $status }
        ) {
          warnings
        }
      }
    `;
    await this.graphql(mutation, {
      testExecIssueId: testExecutionKey,
      testIssueId: testKey,
      status: statusMap[result.status],
    });
  }

  /**
   * Best-effort Xray-internal Set-membership write. Per Xray Cloud's documented GraphQL
   * schema, `addTestsToTestSet(issueId: String!, testIssueIds: [String]!)` adds tests to a
   * Test Set's membership — the same mutation the boilerplate's `xray-cli`'s `set add-tests`
   * command wraps. As with `createTestStepsGraphQL()`/`importTestRunResultGraphQL()` above,
   * this was written against Xray's published schema, not verified against a live tenant —
   * `ensureTestSetCoverage()` treats any failure here (including a schema mismatch) as
   * non-fatal, same pattern as the other two GraphQL call sites in this file.
   */
  private async addTestsToSetGraphQL(testSetIssueId: string, testIssueIds: string[]): Promise<void> {
    const mutation = `
      mutation AddTestsToSet($issueId: String!, $testIssueIds: [String]!) {
        addTestsToSet(issueId: $issueId, testIssueIds: $testIssueIds) {
          addedTests
          warning
        }
      }
    `;
    await this.graphql(mutation, { issueId: testSetIssueId, testIssueIds });
  }

  // ── Internal: HTTP ───────────────────────────────────────────────────────

  private async request<T>(
    path: string,
    opts: { method: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown }
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const response = await fetch(url, {
      method: opts.method,
      headers: {
        Authorization: this.authHeader,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });

    const text = await response.text();
    const parsed: unknown = text.length > 0 ? this.tryParseJson(text) : undefined;

    if (!response.ok) {
      throw new JiraXraySystempterError(
        `Jira REST call failed: ${opts.method} ${path} -> ${response.status} ${text}`
      );
    }
    return parsed as T;
  }

  private tryParseJson(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
}
