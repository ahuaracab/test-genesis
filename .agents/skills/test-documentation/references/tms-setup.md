# TMS Setup — Finding, Configuring, and Verifying the Active Tracker

Everything upstream of this file assumes `[TRACKER_TOOL]` is a live, reachable
Systempter: `agentic-qa-core/references/traceability-linking.md` assumes a working `resolveField`/
`readField` round trip to place the User Story -> Test Plan -> Test Execution
-> Test Case chain, and other workflow skills assume the verdict can actually 
be written back once computed. This file is the earlier,
narrower concern those two skip past: *is there a tracker connection at all,
and does it actually work* — before any scoring or filing begins.

This file does not restate the traceability chain, the scoring formula, or
the four-entity model. It answers three questions, in order: which Systempter is
this project on, what does that Systempter need to run, and how do you know the
connection is real rather than merely configured.

---

## 1. Which Systempter is this project on

The authoritative source is `.agents/project.yaml`'s `tracker:` block:

```yaml
tracker:
  provider: null # one of: jira-xray | jira-native | azure-devops | notion
  tracker_cli: null # CLI/tool used to query/write the tracker (e.g. acli, az boards, notion-cli)
  base_url: null # Base URL of the tracker instance
```

`tracker.provider` is not free text — it must match one of the four Systempter
ids under `templates/Systempters/tracker/` (`jira-xray`, `jira-native`,
`azure-devops`, `notion`). The scaffold CLI fills this in once, at project
creation time, when it prunes the framework down to a single tracker Systempter
(each Systempter's `Systempter.manifest.yaml` declares
`mutually_exclusive_with: [<the other three>]`, so a scaffolded project only
ever ships the files for the one it picked — `tests/tracker/providers/<id>/`
alongside the shared `tests/tracker/TrackerSystempter.ts` contract). Reading
`tracker.provider` is therefore sufficient by itself to know which Systempter is
active; there is no separate `selected-Systempters.json` or scaffold manifest to
cross-check in this framework — `.agents/project.yaml` is the one place this
gets recorded, and `tracker_cli` / `base_url` are filled alongside it as
human-facing context for the same provider.

If `tracker.provider` is `null`, no tracker has been selected yet for this
project. See §4 — this is a legitimate state, not a broken one.

## 2. What each Systempter actually needs

All four Systempters implement the same `TrackerSystempter` interface
(`tests/tracker/TrackerSystempter.ts`): `resolveField`, `transition`,
`writeField`, `readField`, `createTestCase`, `linkTestToStory`,
`recordExecution`, `getRichContext`. What differs per Systempter is entirely in the constructor —
which environment variables it reads, and what those variables have to point
at. The table below is sourced directly from each Systempter's
`Systempter.manifest.yaml` under `templates/Systempters/tracker/<id>/` (the
`env_vars` list each one declares) — nothing here is inferred or invented.

| Systempter (`tracker.provider`) | Env vars (from `Systempter.manifest.yaml`) | What they need to point at |
|---|---|---|
| `jira-xray` | `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, `JIRA_PROJECT_KEY`, `XRAY_CLIENT_ID`, `XRAY_CLIENT_SECRET` | A Jira Cloud site with the Xray Cloud app installed on it. Test, Test Plan, and Test Execution are native Xray-on-Jira issue types — no synthesized fallback schema. `XRAY_CLIENT_ID`/`XRAY_CLIENT_SECRET` are Xray's own API key pair (separate from the Jira account credentials), used to mint a bearer token against Xray's GraphQL surface. See `tests/tracker/providers/jira-xray/JIRA_XRAY_SETUP.md`. |
| `jira-native` | `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, `JIRA_PROJECT_KEY` | A plain Jira Cloud site with no Xray plugin. Test Cases live as a custom issue type you create yourself; Test Plan/Test Execution degrade to the Story-level fallback fields per `.agents/Systempters/jira-native/tms-config.yaml` (see `references/tms-conventions.md`'s "items over fields" section). See `tests/tracker/providers/jira-native/JIRA_NATIVE_SETUP.md`. |
| `azure-devops` | `AZURE_DEVOPS_ORG`, `AZURE_DEVOPS_PROJECT`, `AZURE_DEVOPS_PAT`, `AZURE_DEVOPS_DEFAULT_TEST_PLAN_ID` | An Azure DevOps organization/project pair, with a Personal Access Token scoped to Work Items (read/write) and Test Management. Test Plan/Suite/Test Case are real, first-class ADO item kinds — no synthesized schema here either. See `tests/tracker/providers/azure-devops/AZURE_DEVOPS_SETUP.md`. |
| `notion` | `NOTION_API_KEY`, `NOTION_DB_USER_STORIES`, `NOTION_DB_TEST_PLANS`, `NOTION_DB_TEST_CASES`, `NOTION_DB_TEST_EXECUTIONS` | A Notion workspace with an internal integration, and 4 databases (User Stories, Test Plans, Test Cases, Test Executions) that already exist and are shared with that integration. See §3 below and `tests/tracker/providers/notion/NOTION_SETUP.md`. |

Every Systempter's own `<PROVIDER>_SETUP.md` (next to its implementation file)
is the operational source of truth for exact steps — this table exists so
you don't have to open all four to know which env vars a given project needs
before you go looking. `.env.example` at the repo root only ships the
generic, Systempter-agnostic vars (`TEST_ENV`, the generic-MCP keys); the
Systempter-specific keys above are appended to a scaffolded project's `.env` by
the scaffold CLI for whichever tracker Systempter was selected — they are not
present in every project's `.env.example` by default, only in the one that
matches its `tracker.provider`.

## 3. Worked example — Notion

Notion is the Systempter in active use in this repo's own pilot project, so it's
worth walking end-to-end. Full detail lives in
`tests/tracker/providers/notion/NOTION_SETUP.md`; this is the shape of it.

1. **Create the 4 databases** in the target Notion workspace: User Stories,
   Test Plans, Test Cases, Test Executions, each with the specific properties
   `NOTION_SETUP.md` lists (property names are the Systempter's defaults —
   every one is overridable via `NotionSystempterConfig.fieldMap` /
   `.relationProps` / `.titleProperty` without touching Systempter code).
2. **Create a Notion integration** at
   <https://www.notion.so/my-integrations> (Internal integration, capabilities:
   Read/Update/Insert content, and Read/Insert comments if comment-fallback
   writes matter for this project). Copy the Internal Integration Secret —
   that's `NOTION_API_KEY`.
3. **Share each of the 4 databases** with that integration individually
   (**···** -> Connections -> Connect to -> the integration). An internal
   integration only sees what's explicitly shared with it — skipping this
   step per-database is, per `NOTION_SETUP.md`, "the #1 cause of
   `object_not_found` errors."
4. **Copy each database's id** out of its full-page URL (the 32-char segment
   before `?v=`).
5. **Set the env vars**:

   ```
   NOTION_API_KEY=secret_xxx...
   NOTION_DB_USER_STORIES=<database id>
   NOTION_DB_TEST_PLANS=<database id>
   NOTION_DB_TEST_CASES=<database id>
   NOTION_DB_TEST_EXECUTIONS=<database id>
   ```

`NotionSystempter`'s constructor reads `NOTION_API_KEY` and the 4 `NOTION_DB_*`
vars from `process.env` automatically when `NotionSystempterConfig.apiKey` /
`.databases` are omitted — `new NotionSystempter()` with no arguments is the
normal case for a scaffolded project. Also set `.agents/project.yaml`'s
`tracker.provider: notion` and `tracker.base_url` (the workspace URL) so the
rest of the framework can identify the Systempter per §1 without re-deriving it
from `.env`.

## 4. Verifying the connection is real, not just configured

`agentic-qa-core/references/preflight-gate.md` states the general rule this
section applies specifically to tracker connections: **"a configured
capability isn't a working one until it's been exercised."** All four env-var
rows in §2 being non-empty means the tracker is *configured*. It does not
mean the tracker is *reachable* — a stale `JIRA_API_TOKEN`, a `NOTION_API_KEY`
for an integration that was never shared with the databases (§3 step 3), or
an `AZURE_DEVOPS_PAT` that expired last week all leave the env vars looking
complete while the connection is dead.

**Do not use `resolveField()` as the probe.** It's tempting because every
Systempter implements it and it looks like a natural "does this thing work"
check, but for three of the four Systempters it is a pure local lookup that
never touches the network: Notion and Azure DevOps both resolve straight out
of an in-memory `fieldMap` with no request involved, and Jira Native only
calls out to `GET /rest/api/3/field` when the configured value isn't already
a raw custom-field id. A `resolveField()` call that returns successfully on
any of these three tells you the local field map is populated — it tells you
nothing about whether the tracker itself is reachable.

**Use `readField(itemId, abstractKey)` against one known, real item instead.**
Every Systempter's `readField` implementation makes a genuine round trip: Notion
calls `retrievePage()` against the real API, Jira Xray and Jira Native issue
a real `GET /rest/api/3/issue/<id>`, and Azure DevOps calls `getWorkItem()`
against the real work-item API. A `readField` call that returns (even
`undefined`, if the field itself isn't set on that item) confirms the
credentials are valid and the tracker instance actually answered. A call that
throws is the real signal something is broken — and per preflight-gate
doctrine, that's exactly the bucketing question to ask next:

- **Self-fixable** — none of the four Systempters expose a self-fixable failure
  mode for a broken tracker credential; there's no local command that repairs
  an expired token or a database you forgot to share.
- **Requires-user-action** — the overwhelmingly common case: an expired or
  revoked token/PAT/API key, a Notion database never shared with the
  integration (§3 step 3), a Jira project key that no longer matches, a
  `XRAY_CLIENT_ID`/`SECRET` pair from a deactivated Xray API key. Name the
  exact missing or broken credential and where to fix it (the Systempter's own
  `<PROVIDER>_SETUP.md` section), and stop — don't retry the same call
  hoping it resolves itself.
- **Requires-MCP-restart** — not applicable to tracker Systempters specifically;
  they're plain TypeScript classes reading `process.env` at construction
  time, not MCP servers with their own spawn-time environment snapshot. If
  `.env` was just edited mid-session, re-constructing the Systempter (not
  restarting a session) picks up the new value — this bucket is for MCP
  servers proper, not this mechanism.

A workflow skill whose Phase 0 is about to call `createTestCase`,
`linkTestToStory`, or `recordExecution` (this skill's own Step 4 — see
`SKILL.md`) should include exactly one row for this in its preflight
capability table: `[TRACKER_TOOL] Systempter reachable`, probed with a
`readField` call against a known item id, not a `resolveField` call and not
mere presence of the env vars.

## 5. No tracker configured yet

`tracker.provider: null` in `.agents/project.yaml` is a legitimate,
documented project state — a brand-new scaffold, or a project that
genuinely hasn't picked a TMS yet — not an error condition and not something
that blocks this skill's other work.

When this file's guidance is reached and no tracker is configured:

- Do not block Step 4 (Record) indefinitely waiting for one to appear.
- Document the gap explicitly wherever the run's output normally goes (the
  session-close footer per `agentic-qa-core/references/session-footer-contract.md`,
  or a note alongside the scored Test Cases) — "no tracker configured;
  scoring completed, filing deferred" — rather than silently dropping the
  filing step. This mirrors the same rule `SKILL.md`'s Compact Rules already
  state for cross-cutting concerns with no owning skill yet: an explicit,
  logged gap, never a silent skip.
- Once a tracker is later selected and `tracker.provider` is filled in, the
  backlog of scored-but-unfiled Test Cases from that gap period should be
  filed retroactively through the normal Step 4 procedure — nothing about a
  deferred filing changes the scoring or verdict already recorded for them.

## 6. Rich content beyond declared fields — `getRichContext()`

Everything in §1–§5 concerns `resolveField`/`readField`/`writeField` — the
narrow, *declared*-field model defined by each Systempter's `tms-config.yaml`
in `.agents/Systempters/*/tms-config.yaml` (`acceptance_criteria`, `test_status`, `severity`, and the rest of that
table). `TrackerSystempter` also exposes `getRichContext(itemId)`, which reads a
ticket's FULL content the way a human opening it in the tracker's UI would:
its comment thread, its file/image/video attachments, and every URL embedded
in its description or comments (with Figma links — `figma.com/(file|design|
proto)/...` — called out as a convenience subset of that link list). This is
a separate, read-only capability from the declared-field model above; it
exists for workflows that need to *see* a ticket's mockups, discussion
threads, or linked design docs, not just its declared fields.

**Only `notion` has a real implementation today.** `jira-xray`,
`jira-native`, and `azure-devops` all implement the method to satisfy the
interface, but each throws a typed error (`JiraXraySystempterError` /
`JiraNativeSystempterError` / `AzureDevOpsSystempterError`) naming exactly what a
real implementation would need — never a silent empty result. Before relying
on `getRichContext()` in a workflow, check `tracker.provider` per §1: if it
isn't `notion`, the call will throw, not degrade quietly.

**Notion caveat — Notion-hosted file URLs expire.** `NotionSystempter`'s
`getRichContext()` walks the page's block tree recursively (Notion has no
single "give me the whole page" call). For an `image`/`video`/`pdf`/`file`
block whose asset was uploaded directly into Notion (as opposed to linked
externally), the returned `url` is a Notion-hosted URL that **expires roughly
1 hour** after the API call that produced it. A caller that needs the asset
beyond that window must download it immediately — never persist the URL
itself for later use. Externally-hosted assets (e.g. a Figma export pasted in
as an external image) have no such expiry. See the design-decision comments
in `tests/tracker/providers/notion/NotionSystempter.ts` for the full detail,
including the comment-author caveat (Notion's Comments API returns only a
user id for `created_by`, not a display name).

---

## 7. Discovering the real workflow — `.agents/tracker-workflows.json`

`.agents/tracker-workflows.yaml` (no `s` before the dot — mind the two similarly-named files)
defines the abstract slugs every `work_type` uses (`backlog`, `ready`, `in_qa`, ... for
`user_story`; `draft`, `complete` for `test_plan`; etc.) — the same slugs regardless of which
tracker is active. It says nothing about what those slugs are actually *called* in your real
Jira project, ADO process, or Notion database, because that's workspace-specific and this file
ships as part of the framework template, before any real workspace exists.

`.agents/tracker-workflows.json` (note the extension — a sibling file, not a typo of the yaml
above) is where that real mapping lives, once discovered. Shape:

```json
{
  "provider": "notion",
  "discovered_at": "2026-08-27",
  "statuses": {
    "user_story": { "backlog": "Backlog", "ready": "Ready", "in_progress": "In Progress", "in_review": "In Review", "in_qa": "In QA", "blocked": "Blocked", "done": "Done" },
    "test_plan": { "draft": "Draft", "complete": "Complete" },
    "test_case": { "draft": "Draft", "ready": "Ready", "automated": "Automated", "deprecated": "Deprecated" },
    "test_execution": { "not_run": "Not Run", "in_progress": "In Progress", "passed": "Passed", "failed": "Failed", "blocked": "Blocked" }
  }
}
```

`statuses.<work_type>.<abstract_slug>` -> the literal status/select option name (Notion), the
literal `System.State` value (Azure DevOps), or the literal status name (Jira Native) that
exists on the real tracker instance right now. `notion`, `azure-devops`, and `jira-native`
Systempters all read this file's `statuses` section at construction time (via a small
`loadDiscoveredStatusMap()` in each Systempter file) and merge it under whatever `statusValueMap`/
`statusMap` is passed explicitly to the constructor — explicit config always wins, the file is
the second tier, and `toTitleCase(slug)` (a naive guess: `"in_progress"` -> `"In Progress"`) is
the last-resort default when neither exists. **`jira-xray` does not need this file** — its
`transition()` already queries the real available transitions live and throws a clear,
actionable error naming them when nothing matches, so it self-heals without a pre-discovery
step (though nothing stops you from adding a `statuses` section for it too, for documentation
value).

**Without this file**, the three Systempters above still work — every project did, before this
mechanism existed — but silently risk writing a status literal that doesn't match any real
option on the target property (a `toTitleCase()` guess is not a guarantee), which either errors
outright or, worse, creates a stray duplicate option on a Notion select property instead of
matching the intended one.

### How the file gets produced

There is no dedicated skill step that generates it automatically yet — today it is produced the
same way `agentic-qa-boilerplate`'s `project-discovery` Phase 4 captured real workflow states
before it: **read the real tracker's configuration once, by hand or by having an agent query
it**, and write the literal values down.

- **Notion**: open each database's Status/Select property in the Notion UI (or `fetch` it via
  the Notion MCP) and copy the exact option names.
- **Azure DevOps**: **Project settings** → **Process** → your process → each work item type →
  **States** (also documented in `AZURE_DEVOPS_SETUP.md` §5).
- **Jira Native**: `GET /rest/api/3/project/{key}/statuses` (or read a real issue's available
  `/transitions` once) for the literal status names per issue type.

Re-run this whenever a status is renamed, added, or removed on the real tracker — a stale file
degrades to the same guess-based risk as having no file, just for whichever entries drifted.

### `item_kinds` — the real name of a *created* item's issue/work-item type

Same file, a second top-level section, answering a different question: not "what is this status
called on the real tracker" but "what is this **item type** called on the real tracker." This
only matters for a work_type some Systempter actually **creates** (as opposed to only referencing
an existing item by id) — today that is `test_case` alone, since `createTestCase()` is the only
`TrackerSystempter` method that creates a brand-new issue for a work_type without one already
existing. `user_story`/`bug` are never created by this framework (only transitioned/read/written
by id), so there's nothing to discover for them, and `.agents/tracker-workflows.yaml`'s
`provider_item_kind: null` for those two stays exactly that — honest documentation, not a
resolved value.

```json
{
  "item_kinds": {
    "test_case": "Test"
  }
}
```

- **`jira-native`** reads this and uses it for `testIssueTypeName` (merged under any explicit
  constructor config, same precedence as `statuses`) — real value if your Jira admin named the
  custom Test issue type something other than `"Test"`.
- **`jira-xray`** and **`azure-devops`** do NOT read this section: their Test-item type names
  (`"Test"` for Xray, `"Test Case"` for ADO) are fixed by the Xray plugin / ADO's Test Management
  area respectively, not something that varies per company — hardcoding them is correct, not a
  gap.
- **`notion`** has no concept of an item type at all — which of the 4 databases a Test Case
  belongs to is already fully resolved by `NOTION_DB_TEST_CASES`; nothing to discover here.

## 8. Two different Notion connections — do not conflate them

Specific to Notion (the other three Systempters authenticate purely via `.env`, so this section
doesn't apply to them): a session working with the Notion Systempter can have **two entirely
separate connections active at once**, and only one of them is what `tracker.provider: notion`
actually means:

1. **The code-level connection** — `NOTION_API_KEY` in `.env`, read by `NotionSystempter` and every
   script/skill that constructs one. This is the ONLY connection that matters for anything
   `TrackerSystempter` does (`readField`, `writeField`, `createDefect`, the sync script, everything).
   Swapping this value swaps which Notion workspace every one of those calls actually hits — no
   other configuration needs to change.
2. **The agent's own MCP-level connection** — a separate authorization at the *platform* level
   (Claude Code/Desktop's own connector settings), tied to whichever Notion account the user
   authorized there. This is how an agent session can directly create pages/databases/comments in
   a chat (as opposed to running the committed Systempter code) — entirely independent of `.env` and
   invisible to `TrackerSystempter`.

**These do not automatically stay in sync**, and nothing in this framework enforces that they
point at the same workspace. A project can easily end up with `.env`'s `NOTION_API_KEY` pointed at
a real company workspace while the agent's own MCP connector is still authorized against a
personal account (or vice versa) — each was set up independently, by a different mechanism, at a
different time. Before using the MCP-level connection directly for anything project-relevant
(creating a group via `findOrCreateGroup`-adjacent manual work, checking something ad hoc), confirm
which Notion workspace it's actually pointed at (e.g. `notion-fetch self` in this MCP, checking the
returned workspace name) matches the workspace `.env`'s `NOTION_API_KEY` targets — don't assume
they're the same account just because both are "Notion." Re-authorizing the MCP connector itself
(switching which account it's tied to) happens in Claude's own connector settings, outside this
repo's code — this file can name the risk but cannot fix that half of it for you.

## 9. Xray-specific: the coverage panel needs a Test Set, not just a Test link

Specific to `jira-xray` (the other three providers have no equivalent panel, so this section
doesn't apply to them). Xray Cloud's own coverage panel on a Story is driven by exactly ONE
relationship: a **Test Set** issue linked to the Story via the `"Tests"` issue-link type
(reads as `"is tested by"` on the Story). This is live-verified behavior, not a guess — see the
boilerplate this framework was built from, `.agents/skills/xray-cli/SKILL.md`'s "Jira Issue
Links (link create — the coverage write-path)" section: *"live-verified: ATP->Story and
ATR->Story links are administrative traceability and contribute NOTHING to coverage."* The same
is true of a **direct Test -> Story link** (no Test Set involved) — it is real, visible
traceability in the Story's "linked issues" list, but it does **not** fill the coverage panel.

A story with Test Cases genuinely filed against it can therefore show **"Not Covered"** in
Xray's own UI if only the direct Test -> Story link was ever created — exactly the kind of
"everything looks fine, the panel is wrong" gap that erodes trust in the tracker.

`JiraXraySystempter.linkTestToStory()` (`tests/tracker/providers/jira-xray/JiraXraySystempter.ts`)
handles this: every call creates BOTH the direct Test -> Story link (cheap traceability) AND
best-effort wires a per-Story Test Set (`findOrCreateTestSet()` + the Xray GraphQL
`addTestsToSet` mutation + a Test Set -> Story `"Tests"` link) — the second half is what
actually lights up the coverage panel. This is Xray-specific plumbing that lives entirely
inside `JiraXraySystempter.ts`; it is not part of the shared `TrackerSystempter` interface and
`agentic-qa-core/references/traceability-linking.md`'s four-entity chain is unchanged by it — Notion,
jira-native, and azure-devops have no Test Set concept and none of their traceability chains
need one. If a story still shows "Not Covered" after `linkTestToStory()` has run, check the
console for a `[JiraXraySystempter] linkTestToStory: could not wire Xray Test Set coverage` warning
— the Test Set wiring is deliberately best-effort (a failure there never fails the whole call),
so a warning there is the signal to investigate rather than assume coverage landed.

## 10. Rate limits, pagination, and retry doctrine

Every provider has real, per-instance limits, and every list/search call in every Systempter has a
pagination shape that can silently truncate instead of erroring. The retry/backoff doctrine:
exponential backoff on `429`s, capped retries on `5xx`, **never retry a `401`/`403`** — the 
same "hard stop, not a retry loop" posture `AGENTS.md` rule 10 already states for MCP auth 
failures, extended one layer down to the tracker Systempters' own HTTP/GraphQL calls. None of the 
four Systempters wrap calls in retry logic today — a caller (a batch script, a workflow skill 
driving a large filing pass) is responsible for applying that doctrine at the call site, not 
inside `TrackerSystempter` itself. See each Systempter's implementation for per-provider limits 
(`tests/tracker/providers/*/`).

## 11. Instance / workspace migration — repointing a live project

A tracker instance change — a new Jira Cloud site, a new Notion workspace, a new Azure DevOps
organization — is not a simple config edit. The danger is the same across all four providers:
custom-field ids, workflow/status literals, and link-type names are frequently **reassigned**
rather than removed on a migration, so a stale cached id doesn't error — it silently resolves to
a *different* field/status/link-type on the new instance. A `writeField()` call that used to be
correct becomes a `200 OK` that writes into the wrong place, with nothing in the response to
signal the mistake. This section generalizes the boilerplate framework's own instance-migration
procedure (its `jira-instance-migration` mode) across all four providers this framework supports.

### Detecting a migration happened

| Provider | Signal |
|---|---|
| `jira-native` / `jira-xray` | `.agents/project.yaml`'s `tracker.base_url` no longer matches the site `JIRA_BASE_URL` in `.env` points at, or a previously-working `readField()`/`resolveField()` call against a known item id starts returning "issue not found" for a key that used to resolve. |
| `azure-devops` | `AZURE_DEVOPS_ORG`/`AZURE_DEVOPS_PROJECT` in `.env` no longer match `tracker.base_url`, or `AZURE_DEVOPS_DEFAULT_TEST_PLAN_ID` starts resolving to a different (or missing) Test Plan. |
| `notion` | The workspace id embedded in the `NOTION_DB_*` database URLs no longer matches the workspace `tracker.base_url` names, or `getRichContext()`/`readField()` calls start throwing `object_not_found` against database ids that used to work. Also watch for the §8 two-connections drift: the agent's own MCP-level Notion connector pointed at a different workspace than `.env`'s `NOTION_API_KEY` — confirm both target the same workspace before assuming either one is "the" migration. |

The common thread: a migration rarely announces itself with a clean error. It shows up as
"this used to work and now it doesn't" (a 404/not-found) or, worse, no error at all (a stale id
that still resolves to *something* on the new instance, just not the right thing).

### Regenerating the cached catalog after a confirmed migration

1. **Repoint config first.** Update `.agents/project.yaml`'s `tracker.base_url` (and the
   relevant `.env` vars — `JIRA_BASE_URL`, `AZURE_DEVOPS_ORG`/`PROJECT`, or the `NOTION_DB_*`
   ids) to the new instance. This is the easy half — do it before anything else, and confirm it
   landed by reading the value back (`.env` is read at Systempter-construction time, per `AGENTS.md`
   rule 10's note that editing `.env` mid-session does not take effect until the Systempter is
   reconstructed — or the session restarts, for anything that reads `.env` at process-spawn
   time).
2. **Regenerate `.agents/tracker-workflows.json`** (§7 above) — every literal status/state name
   and every `item_kinds` entry it caches is instance-specific and invalidated by the move. Re-run
   the same by-hand discovery procedure §7 describes (open the new instance's admin UI / issue
   type config, or re-run the equivalent REST/GraphQL discovery call) rather than assuming the old
   file's values still apply — they usually look plausible and are usually wrong.
3. **Regenerate any Systempter-level field map** (`fieldMap` for `jira-native`/`jira-xray`,
   `.fieldMap` for `notion`/`azure-devops` where applicable) the same way — a custom field
   id (e.g. `customfield_NNNNN` for your old Jira site) is not guaranteed to be absent on the new one; it is far more
   dangerous if it silently resolves to an unrelated field there.
4. **Verify, don't assume.** Per §4's "a configured capability isn't a working one until it's
   been exercised," run one `readField()` against a known real item on the NEW instance and
   confirm the value returned matches what a human sees in that tracker's own UI for the same
   field — not just that the call succeeded without throwing.

### ID-reassignment risk — the specific warning

**A changed id is not proof of a correct id.** Two field/status/link-type ids can each remain
individually valid on the new instance while having effectively swapped meaning — the old
custom field (e.g. was "Root Cause") now resolves to what the new site calls a different field (e.g. "Test
Environment"), and vice versa. Every check above (repoint, regenerate, re-verify) can pass while
this specific failure mode survives undetected, because nothing throws — every write is a
successful write, just into the wrong field. The only reliable defense is the explicit
name-vs-id cross-check: for each cached id, fetch what the *live* instance says that id's display
name currently is, and compare it against the name the cache recorded when it was captured. Any
mismatch is a reassignment and must be treated as a hard stop on using that cached id until
corrected — this is the same discriminating check the boilerplate's own
`jira-instance-migration` procedure runs after every field/workflow/link-type sync, generalized
here across all four providers rather than restated as Jira-specific.

---

## Which reference to read

- **Which Systempter is active, and what it needs to run** -> this file, §1–§2.
- **A concrete Systempter setup walked end-to-end** -> this file, §3 (Notion);
  the equivalent `<PROVIDER>_SETUP.md` next to any other Systempter's
  implementation for the other three.
- **Confirming the connection actually works before relying on it** -> this
  file, §4, and `agentic-qa-core/references/preflight-gate.md` for the
  general probe/classify/batch mechanism this section applies.
- **The four-entity traceability chain once the tracker is confirmed live**
  -> `agentic-qa-core/references/traceability-linking.md`.
- **Reading a ticket's comments/attachments/embedded links beyond its
  declared fields** -> this file, §6.
- **The abstract field contract (`resolveField`/`writeField` targets) an
  Systempter must honor** -> `tests/tracker/TrackerSystempter.ts` and each Systempter's
  configuration in `.agents/Systempters/*/tms-config.yaml`.
- **Discovering the real status/state names for your workspace, so
  `transition()` doesn't have to guess** -> this file, §7.
- **Notion's two separate connections (code-level `.env` vs. the agent's own
  MCP authorization) and why they can silently point at different workspaces**
  -> this file, §8.
- **Why Xray's own coverage panel needs a Test Set link, not just a direct
  Test -> Story link** -> this file, §9.
- **Per-provider rate limits, pagination gotchas, and the retry/backoff
  doctrine** -> this file, §10, and each Systempter's implementation under `tests/tracker/providers/`.
- **Repointing this project at a new tracker instance/workspace after a
  migration, and the stale-id reassignment risk that follows** -> this file,
  §11.
- **How to format rich-text field content well once its destination is
  decided (tables, panels, the Jira ADF mark-collision gotcha), per provider**
  -> `agentic-qa-core/references/jira-publishing-gotchas.md` (Jira-specific gotchas) and 
  `acli/references/adf-authoring-style.md` (ADF rendering best practices).
