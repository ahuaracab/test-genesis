export interface AbstractTestCase {
  title: string;
  precondition: string;
  action: string;
  expected: string[];
  linkedStoryId?: string;
}

export interface AbstractExecutionResult {
  testCaseId: string;
  status: "passed" | "failed" | "blocked" | "skipped";
  evidence?: string[]; // paths or URLs to screenshots/traces
  notes?: string;
}

/**
 * `classification` follows `qa-core/references/defect-management-doctrine.md` Part 1's
 * Bug/Defect/Improvement split (by feature lifecycle stage, never by where it was found) —
 * all three share this one payload shape and one `createDefect()` method; only the
 * classification value (and, per adapter, which native item type/label that maps to) differs.
 * Every field beyond `title`/`description`/`classification` is optional and, when a concrete
 * adapter has no native field for it, degrades through the SAME `writeField()` fallback path
 * already used by `.agents/tracker-required.yaml` — `createDefect()` does not duplicate that
 * degradation logic, it creates the shell item and then calls `writeField()` per populated key.
 */
export interface AbstractDefectPayload {
  classification: "bug" | "defect" | "improvement";
  title: string;
  description: string; // steps to reproduce / what happened — the item's body/description
  severity?: "blocker" | "critical" | "normal" | "minor" | "trivial"; // tracker-required.yaml `severity`
  component?: string; // native `components` field — see defect-management-doctrine.md Part 3
  actualResult?: string;
  expectedResult?: string;
  rootCause?: string;
  errorType?: "functional" | "ui" | "performance" | "security" | "data" | "integration" | "other";
  testEnvironment?: string;
  evidence?: string[];
  qaAssignee?: string;
  sourceStoryId?: string; // originating Story/feature — the "issue link" causal/coverage axis (Part 4), NEVER the parent
  /**
   * The QA process group's id (from `findOrCreateGroup()`, typically cached in
   * `.agents/project.yaml` `qa.qa_groups.defect_group.id`) — Part 4's `parent` axis, never
   * confused with `sourceStoryId`'s `issue link` axis. Optional: a caller that hasn't resolved
   * the group yet may file without one and set the parent later via a direct tracker edit.
   */
  parentGroupId?: string;
}

export interface RichContextComment {
  author: string;
  text: string;
  createdAt: string; // ISO 8601
}

export interface RichContextAttachment {
  name: string;
  url: string;
  mimeType?: string;
  kind: "image" | "video" | "file";
}

export interface RichContext {
  description: string; // best-effort plain-text flatten of the item's body/description
  comments: RichContextComment[];
  attachments: RichContextAttachment[];
  externalLinks: string[]; // every URL found in description + comments + embed blocks, deduped
  figmaLinks: string[]; // subset of externalLinks matching a Figma URL pattern (figma.com/(file|design|proto)/...) — convenience field, not a separate fetch
}

/**
 * None of the four concrete implementations wrap their underlying HTTP/GraphQL calls in retry
 * or backoff logic — every method below either succeeds or throws on the first attempt. A
 * caller driving a large batch (many `createTestCase`/`writeField`/`recordExecution` calls in
 * one pass) is responsible for applying rate-limit and retry doctrine at the call site: see
 * `test-documentation/references/tracker-rate-limits.md` for the per-provider limits
 * (Jira ~10 req/s plus 2026 point-based limits, Xray GraphQL's own budget + 20MB/request cap,
 * Notion ~3 req/s, Azure DevOps's point-based throttling), the pagination gotchas each
 * provider's list/search calls carry (silent truncation, not an error), and the retry/backoff
 * rules — exponential backoff on `429`, capped retries on `5xx`, and **never retry a
 * `401`/`403`**, the same "hard stop, not a retry loop" posture `AGENTS.md` rule 10 already
 * states for MCP auth failures, extended one layer down to this interface's own calls.
 */
export interface TrackerAdapter {
  readonly provider: "jira-xray" | "jira-native" | "azure-devops" | "notion";

  resolveField(entity: string, abstractKey: string): Promise<string>;

  transition(itemId: string, workType: string, toAbstractStatus: string): Promise<void>;

  /**
   * TODO(implementation, Phase 2/4): concrete adapters must honor the `fallback`
   * declared for `abstractKey` in `.agents/tracker-required.yaml`. If the provider
   * has no field matching `abstractKey`, the adapter must NOT throw — it must degrade
   * gracefully by writing the value to the fallback target instead (`comment`: append
   * a structured comment; `description`: append to the item body), per that field's
   * `fallback.target` and `fallback.label`. This interface only declares the contract;
   * the fallback logic itself is adapter-specific and lives in each concrete
   * implementation, not here. For HOW to format rich content well once the destination
   * is decided (tables, nested lists, panels, the Jira ADF inline-code/bold mark-collision
   * gotcha) see `test-documentation/references/rich-text-formatting.md` — a separate,
   * provider-agnostic style layer on top of this mechanical fallback contract.
   */
  writeField(itemId: string, abstractKey: string, value: unknown): Promise<void>;

  readField(itemId: string, abstractKey: string): Promise<unknown>;

  createTestCase(payload: AbstractTestCase): Promise<{ id: string }>;

  linkTestToStory(testId: string, storyId: string): Promise<void>;

  recordExecution(testId: string, result: AbstractExecutionResult): Promise<{ id: string }>;

  /**
   * Files a Bug/Defect/Improvement — see `AbstractDefectPayload`'s doc comment for the
   * classification model and the writeField()-based degradation this method relies on for
   * every optional field. Concrete adapters MUST NOT throw merely because a NATIVE FIELD is
   * missing (that's writeField()'s fallback contract, already proven out); they MAY throw when
   * there is genuinely no native ITEM TYPE / no configured location to create the shell item at
   * all (e.g. Notion with no `bugs` database configured and no `sourceStoryId` to attach a
   * fallback comment to) — that is a real, actionable gap, not something to silently swallow.
   *
   * `sourceStoryId`, when given, gets a best-effort causal/coverage link (never a parent —
   * Part 4's three-axis model) once the shell item exists; a failure to link is non-fatal, same
   * pattern as `linkTestToStory()`/`recordExecution()`'s own best-effort relations.
   *
   * `parentGroupId`, when given, sets the Part 4 `parent` axis — resolve it first via
   * `findOrCreateGroup()` (below). This is best-effort too, for the same reason: the defect is
   * already validly filed once the shell item exists, and a parenting failure (permissions, a
   * stale cached id) shouldn't undo that.
   */
  createDefect(payload: AbstractDefectPayload): Promise<{ id: string }>;

  /**
   * Finds the QA process group's native container by exact name (Part 4 — an Epic-type issue
   * in Jira/ADO-style trackers, a plain page in Notion), or creates one if none exists yet.
   * This is the generic "find-or-create a container by name" primitive
   * `defect-management-doctrine.md` Part 4 describes; `createDefect()`'s `parentGroupId` is
   * meant to be fed straight from this method's result.
   *
   * Callers (a skill, or a human running one-off setup) are responsible for caching the
   * returned id into `.agents/project.yaml` `qa.qa_groups.<group>.id` so this only round-trips
   * once per group, not once per issue filed — `TrackerAdapter` implementations never read or
   * write that file themselves; they only know about the tracker, not local project config.
   */
  findOrCreateGroup(name: string): Promise<{ id: string; created: boolean }>;

  /**
   * Reads an item's FULL rich content — its comment thread, its file/image/video
   * attachments, and every URL embedded in its description or comments (with Figma
   * links called out as a convenience subset) — as opposed to `readField`/`writeField`,
   * which only ever touch the narrow, declared abstract-field model driven by
   * `.agents/tracker-required.yaml` (acceptance_criteria, test_status, severity, etc.).
   * Use this when a workflow needs to *see* a ticket the way a human reading it in the
   * tracker's UI would — a Figma mockup link buried in a comment, an attached screenshot,
   * a design discussion thread — not just its declared fields.
   *
   * Implementations are not required to be complete. A provider's own adapter file's
   * header comment documents what its `getRichContext()` actually covers (which block/
   * content types it walks, any pagination or size caveats) and what it does not. A
   * provider with no working implementation yet MUST still implement this method to
   * satisfy the interface, but MUST throw a clear, typed error (its own adapter's error
   * class) explaining what's missing — it must never silently return an empty or
   * fabricated `RichContext`.
   */
  getRichContext(itemId: string): Promise<RichContext>;
}
