# Jira (native, no Xray) tracker Systempter — setup

Operational setup only. For the abstract field/workflow contract this Systempter implements, see
`../../TrackerSystempter.ts`, `.agents/tracker-required.yaml`, and `.agents/tracker-workflows.yaml`.
For the schema rationale and design decisions, see the header comment in `JiraNativeSystempter.ts`.

This Systempter targets a Jira Cloud site with **no Xray app installed** — no `Test`, `Test Plan`,
or `Test Execution` issue types are available out of the box, so this doc walks through
synthesizing the same concepts from stock Jira primitives.

## 1. Create the `Test` custom issue type

Jira Admin → **Issue types** → **Add issue type**.

| Field | Value |
|---|---|
| Name | `Test` |
| Type | Standard (or Sub-task, if you want test cases nested under a Story) |
| Icon | Pick anything that reads as "test" at a glance |

Then add it to your project's issue type scheme: **Project settings → Issue types → Add
existing issue type → Test**.

This is the Systempter's default (`testIssueTypeName: "Test"`). If your Jira admin cannot create
issue types (some restrictive site configurations disallow it), you can instead reuse `Task`
and rely on a `Test Type` custom field to distinguish test-case issues from regular tasks —
pass `testIssueTypeName: "Task"` and filter/tag on that field yourself; the Systempter does not
require this pattern but does not prevent it either, since it only ever reads
`testIssueTypeName` as a literal issue-type name to send to Jira.

## 2. Create the custom fields

Jira Admin → **Custom fields** → **Create custom field**. All of these are optional — any field
you skip simply falls back to a structured comment (see `FALLBACK_TABLE` in
`JiraNativeSystempter.ts` and `tracker-required.yaml`), so start with just `Test Status` and add
the rest as your team wants sharper reporting.

| Field name | Type | Applies to | Abstract key |
|---|---|---|---|
| Test Status | Select List (single choice) — options: `Not Run`, `Passed`, `Failed`, `Blocked`, `Skipped` | `Test` | `test_status` |
| Severity | Select List (single choice) — options: `Blocker`, `Critical`, `Normal`, `Minor`, `Trivial` | `Bug` | `severity` |
| Automation Candidate | Select List (single choice) — options: `Candidate`, `Manual`, `Deferred` | `Test` | `automation_candidate` |
| Actual Result | Text (multi-line) | `Bug` | `actual_result` |
| Expected Result | Text (multi-line) | `Bug` | `expected_result` |
| Root Cause | Text (multi-line) | `Bug` | `root_cause` |
| Error Type | Select List (single choice) — options: `Functional`, `UI`, `Performance`, `Security`, `Data`, `Integration`, `Other` | `Bug` | `error_type` |
| Test Environment | Text (single line) | `Bug` | `test_environment` |

**Test Plan / Test Execution (optional, degraded by default):** since vanilla Jira has no
native item kind for either, `acceptance_test_plan` and `acceptance_test_results` are left
unmapped in `DEFAULT_FIELD_MAP` on purpose — every write goes through the comment fallback on
the Story automatically. If your team wants them as real fields instead of comments, create:

| Field name | Type | Applies to | Abstract key |
|---|---|---|---|
| Acceptance Test Plan | Text (multi-line) | `Story` | `acceptance_test_plan` |
| Acceptance Test Results | Text (multi-line) | `Story` | `acceptance_test_results` |

...then pass them explicitly in `fieldMap` when constructing the Systempter (field names are
matched case-insensitively against `GET /rest/api/3/field`; you may also pass the literal
`customfield_NNNNN` id if you'd rather skip the name lookup):

```ts
new JiraNativeSystempter({
  fieldMap: {
    acceptance_test_plan: "Acceptance Test Plan",
    acceptance_test_results: "Acceptance Test Results",
  },
});
```

## 3. Confirm the Story <-> Test Case link type

`linkTestToStory()` uses a Jira **issue link type** (Jira Admin → **Issue linking**) — the
Systempter defaults to `"Relates"`, which every Jira Cloud site has by default, so no setup is
required unless you want a more specific link type (e.g. a custom `"Tests"` link type). If you
create one, pass it in the constructor:

```ts
new JiraNativeSystempter({ linkTypeName: "Tests" });
```

## 4. Create an API token

1. Go to <https://id.atlassian.com/manage-profile/security/api-tokens>.
2. Click **Create API token**, name it (e.g. `test-genesis`), copy the value — this is
   `JIRA_API_TOKEN`. It is shown once.

Authentication is HTTP Basic Auth using your Atlassian account **email** + this **API token**
(the same mechanism Jira Cloud REST v3 uses everywhere — there is no separate Xray-specific
auth step for this Systempter, unlike an Xray-backed Systempter which additionally needs Xray's own
client id/secret for its GraphQL API).

## 5. Environment variables

Add to `.env` (never commit real values — see `AGENTS.md` rule 1):

```
JIRA_BASE_URL=https://yourcompany.atlassian.net
JIRA_EMAIL=you@yourcompany.com
JIRA_API_TOKEN=ATATT3xxxxx...
JIRA_PROJECT_KEY=QA
```

`JiraNativeSystempter`'s constructor reads these automatically when the matching
`JiraNativeSystempterConfig` fields are omitted:

```ts
import { JiraNativeSystempter } from "@tracker/providers/jira-native/JiraNativeSystempter";

const tracker = new JiraNativeSystempter(); // reads the 4 JIRA_* vars from process.env
```

Pass an explicit config (`fieldMap`, `statusMap`, `testIssueTypeName`, `linkTypeName`) to
override any default without touching Systempter code — see the JSDoc block at the top of
`JiraNativeSystempter.ts` for every override point.

## 6. Workflow transition names

`transition()` matches by the **literal transition name** currently available on the issue
(read live via `GET /rest/api/3/issue/{key}/transitions`), not a hardcoded transition id —
Jira transition ids are workflow-instance-specific and differ per project/issue type. If your
project's workflow uses different transition labels than the Title Case of the abstract status
slug (e.g. `in_progress` -> Jira's default guess `"In Progress"`), override `statusMap`:

```ts
new JiraNativeSystempter({
  statusMap: {
    user_story: { in_qa: "Ready for QA", done: "Done" },
    test_case: { ready: "Ready for Execution" },
  },
});
```

Since `transition()` already self-heals live (queries real available transitions and throws a
clear error naming them when nothing matches), `statusMap` is optional here, not required before
first use like it is for Notion/ADO. But writing the discovered names into
`.agents/tracker-workflows.json`'s `statuses` section instead of inline config still saves that
discovery round-trip on every call and gives every skill the mapping via plain
`new JiraNativeSystempter()` — no per-call-site config needed. See
`test-documentation/references/tms-setup.md` §7.
