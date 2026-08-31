# Notion tracker Systempter — setup

Operational setup only. For the abstract field/workflow contract this Systempter implements, see
`../../TrackerSystempter.ts`, `.agents/tracker-required.yaml`, and `.agents/tracker-workflows.yaml`.
For the schema rationale and design decisions, see the header comment in `NotionSystempter.ts`.

## 1. Create the 4 databases

Notion has no native "Test Execution"/"Test Plan" item type, so the methodology's items are
modeled as 4 full-page databases in your workspace. Create each with exactly these properties
(names are the Systempter's defaults — every one is overridable via `NotionSystempterConfig`, see
`NotionSystempter.ts`, if your workspace already uses different names).

### User Stories
| Property | Type |
|---|---|
| Name | Title |
| Test Plans | Relation → Test Plans |
| Test Executions | Relation → Test Executions |
| Status | Select (`Backlog`, `Ready`, `In Progress`, `In Review`, `In QA`, `Blocked`, `Done` — Title Case; note `in_qa`'s naive `toTitleCase()` default is `"In Qa"`, not `"In QA"` — either type the option as `In Qa` to match zero-config, or record the `In QA` override in `.agents/tracker-workflows.json` per §6/§7) |
| Labels | Multi-select (free-form tags a workflow skill sets, e.g. `shift-left-reviewed` from `shift-left-testing`) |

**Why User Stories needs `Status`/`Labels` even though this Systempter never creates a story**: in a Jira/Xray or Azure DevOps project the Story issue type already ships a native status field, so those Systempters need nothing extra here. Notion has no such native field, and `NotionSystempter`'s `DEFAULT_STATUS_PROPERTY` maps `user_story` to a property literally named `Status` — omit it and any workflow skill's `transition()` call on a story (e.g. `shift-left-testing` moving a story `backlog` → `ready`) throws `Page ... has no property "Status"`. `Labels` is the equivalent gap for tag-based skill signals (`shift-left-reviewed` and similar) — Notion has no separate "labels" concept, a multi-select property is the Systempter-appropriate stand-in for whichever tag/label mechanism the active tracker exposes.

### Test Plans
| Property | Type |
|---|---|
| Name | Title |
| User Story | Relation → User Stories |
| Test Coverage | Text |
| Test Analysis | Text |
| Status | Status (`Draft`, `Complete` — Title Case; matches `transition()`'s zero-config default, see §6) |

### Test Cases
| Property | Type |
|---|---|
| Name | Title |
| Precondition | Text |
| Action | Text |
| Expected | Text (one line per expected condition, or a bulleted list) |
| Test Plan | Relation → Test Plans |
| Story (optional) | Relation → User Stories |
| Status | Status (`Draft`, `Ready`, `Automated`, `Deprecated` — Title Case, see §6) |

### Test Executions
| Property | Type |
|---|---|
| Name | Title |
| User Story | Relation → User Stories |
| Test Cases | Relation → Test Cases |
| Status | Status (`Not Run`, `In Progress`, `Passed`, `Failed`, `Blocked` — Title Case, see §6) |
| Test Summary Report | Text |
| Executed At | Date |

### Bugs (optional — only needed for `createDefect()`)
| Property | Type |
|---|---|
| Name | Title |
| Classification | Select (`Bug`, `Defect`, `Improvement`) |
| Component | Select or Text — native product-area field, no abstract fieldMap slot (see `defect-management-doctrine.md` Part 3) |
| Severity | Select (`Blocker`, `Critical`, `Normal`, `Minor`, `Trivial` — Title Case of `tracker-required.yaml`'s `severity` enum) |
| Actual Result | Text |
| Expected Result | Text |
| Root Cause | Text |
| Error Type | Select (`Functional`, `Ui`, `Performance`, `Security`, `Data`, `Integration`, `Other`) |
| Test Environment | Text |
| Evidence | Text (one URL/path per line) |
| QA Assignee | Text or Person |
| Status | Select (`Open`, `Triaged`, `In Progress`, `Fixed`, `Verified`, `Closed` — Title Case; the `bug` statuses in `tracker-workflows.yaml`) |
| Source Story | Relation → User Stories |

**Without this database**, `createDefect()` still works, degraded: it appends a structured
comment to the linked story (`sourceStoryId`) instead of creating a real item, and throws only
when neither the database nor a `sourceStoryId` is available — see the doc comment on
`createDefect()` in `NotionSystempter.ts`. Add `NOTION_DB_BUGS=<database id>` to `.env` once you
create this database for real filing instead of comment fallback.

You can create the databases in either order; relations only need the *target* database to exist
already, so create User Stories and Test Plans first, then Test Cases, then Test Executions.

**On relation direction**: when you add a `Relation` property in the Notion UI, Notion offers a
toggle to "Show on [other database]" — enabling it creates a paired (synced) property on the other
side automatically. This Systempter does **not** assume you enabled that toggle: `linkTestToStory()`
explicitly writes both sides itself, so it works correctly either way (see design decision #1 in
`NotionSystempter.ts`). Leaving the toggle off (or on) is your choice; nothing in this Systempter depends
on it.

## 2. Create a Notion integration and get `NOTION_API_KEY`

1. Go to <https://www.notion.so/my-integrations> and click **New integration**.
2. Choose **Internal integration**, pick the workspace, give it a name (e.g. `test-genesis`).
3. Under **Capabilities**, enable: Read content, Update content, Insert content, and (if you want
   comment fallback writes to work) Read/Insert comments.
4. Copy the **Internal Integration Secret** — this is `NOTION_API_KEY`.

## 3. Share the databases with the integration

An internal integration only sees pages/databases explicitly shared with it. For **each** of the 4
databases:

1. Open the database as a full page.
2. Click **···** (top right) → **Connections** → **Connect to** → select your integration.

Skipping this step is the #1 cause of `object_not_found` errors from the Notion API — the
integration silently cannot see a database it wasn't shared with.

## 4. Get each database's id

Open each database as a full page in the browser and copy the id out of the URL:

```
https://www.notion.so/myworkspace/1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d?v=...
                                   ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ this 32-char id
```

## 5. Environment variables

Add to `.env` (never commit real values — see `AGENTS.md` rule 1):

```
NOTION_API_KEY=secret_xxx...
NOTION_DB_USER_STORIES=<database id>
NOTION_DB_TEST_PLANS=<database id>
NOTION_DB_TEST_CASES=<database id>
NOTION_DB_TEST_EXECUTIONS=<database id>
```

`NotionSystempter`'s constructor reads these automatically when `NotionSystempterConfig.apiKey` /
`.databases` are omitted:

```ts
import { NotionSystempter } from "@tracker/providers/notion/NotionSystempter";

const tracker = new NotionSystempter(); // reads NOTION_API_KEY + the 4 NOTION_DB_* vars from process.env
```

Pass an explicit config (including `fieldMap`, `statusPropertyMap`, `statusValueMap`,
`titleProperty`, `relationProps`) to override any default property name without touching Systempter
code — see the JSDoc block at the top of `NotionSystempter.ts` for every override point.

## 6. Status option names (`statusValueMap`)

Step 1's Title Case status options (`Draft`/`Complete`, `Not Run`/`In Progress`/...) are what the
Systempter's `transition()` writes **by default** (`toTitleCase()` of the abstract slug, e.g.
`"in_progress"` -> `"In Progress"`) — that's a guess based on the slug, not something read from
your workspace; it happens to match Step 1's suggested casing exactly so the zero-config path
works if you typed the options as shown there.
If you typed your Select/Status options with different casing or wording, `transition()` will try
to write a value that doesn't match any real option. Rather than passing `statusValueMap` inline
on every construction site, write the real option names once into
`.agents/tracker-workflows.json`'s `statuses` section — `NotionSystempter` reads it automatically. See
`test-documentation/references/tms-setup.md` §7.
