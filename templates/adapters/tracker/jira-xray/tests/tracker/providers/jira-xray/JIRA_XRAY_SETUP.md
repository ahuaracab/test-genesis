# Jira + Xray Cloud tracker Systempter — setup

Operational setup only. For the abstract field/workflow contract this Systempter implements, see
`../../TrackerSystempter.ts`, `.agents/tracker-required.yaml`, and `.agents/tracker-workflows.yaml`.
For the design decisions and known limitations (especially around Xray GraphQL), see the header
comment in `JiraXraySystempter.ts`.

This Systempter needs **two separate credential pairs** — Jira Cloud REST auth and Xray Cloud GraphQL
auth are not the same system, even though Xray is a Jira app. Skipping the Xray pair still lets the
Systempter manage Test/Test Plan/Test Execution issues and every abstract field; you only lose
structured step import and native Test Run result import (both degrade to a plain-text
representation — see `JiraXraySystempter.ts`).

## 1. Jira Cloud API token (REST auth)

1. Log in to <https://id.atlassian.com/manage-profile/security/api-tokens> with the Atlassian
   account you want the Systempter to act as (a dedicated "QA automation" account is recommended over
   a personal one, so comments/created issues are attributed consistently).
2. Click **Create API token**, name it (e.g. `test-genesis`), copy the value immediately — it is
   shown once.
3. This is `JIRA_API_TOKEN`. The account's login email is `JIRA_EMAIL`.

### Required permissions

The account needs, at minimum, on the target project:
- **Browse Projects**
- **Create Issues** (for Test / Test Execution creation)
- **Edit Issues** (for `writeField`, `transition`, description fallback writes)
- **Add Comments** (for comment fallback writes)
- **Link Issues** (for `linkTestToStory`)
- **Transition Issues**

If Xray is installed, the project should also have the Xray issue types (`Test`, `Test Plan`,
`Test Execution`, `Test Set`, `Precondition`) enabled on its issue type scheme — this is normally
automatic once Xray is installed and associated with the project, but Team-managed ("next-gen")
projects sometimes need it added explicitly under **Project settings → Issue types**.

## 2. Jira base URL and project key

- `JIRA_BASE_URL` — your site's root, e.g. `https://your-domain.atlassian.net` (no trailing slash,
  no `/rest/...` suffix — the Systempter appends REST paths itself).
- `JIRA_PROJECT_KEY` — the project key (e.g. `QA`) that Test and Test Execution issues get created
  under by `createTestCase()` / `recordExecution()`.

## 3. Xray Cloud API key (GraphQL auth — optional but recommended)

Xray Cloud's structured test-step and Test Run result APIs live behind a separate GraphQL endpoint
authenticated with its own API key, independent of the Jira account above.

1. In Jira, go to **Apps → Xray → API Keys** (site admin permission required to generate one; ask
   your Xray site admin if you don't have access).
2. Click **Create API Key**, copy the **Client ID** and **Client Secret** — the secret is shown
   once.
3. These are `XRAY_CLIENT_ID` and `XRAY_CLIENT_SECRET`. The Systempter exchanges them at call time for
   a short-lived bearer token via `POST https://xray.cloud.getxray.app/api/v2/authenticate` — no
   separate manual token-refresh step is needed.

If these are omitted, `createTestCase()` still creates a valid Test issue (with
precondition/action/expected folded into the description instead of structured steps), and
`recordExecution()` still creates and links a Test Execution issue (with the result folded into a
comment instead of an Xray Test Run status).

## 4. Environment variables

Add to `.env` (never commit real values — see `AGENTS.md` rule 1):

```
JIRA_BASE_URL=https://your-domain.atlassian.net
JIRA_EMAIL=qa-automation@your-domain.com
JIRA_API_TOKEN=xxxxx...
JIRA_PROJECT_KEY=QA

# Optional — enables structured Xray step/result import (see JiraXraySystempter.ts limitations)
XRAY_CLIENT_ID=xxxxx...
XRAY_CLIENT_SECRET=xxxxx...
```

`JiraXraySystempter`'s constructor reads all of these automatically when the corresponding
`JiraXraySystempterConfig` fields are omitted:

```ts
import { JiraXraySystempter } from "@tracker/providers/jira-xray/JiraXraySystempter";

const tracker = new JiraXraySystempter(); // reads all vars above from process.env
```

## 5. Field mapping (required — Jira has no safe default)

Unlike Notion, Jira custom fields are addressed by an internal id (`customfield_10047`) that is
unrelated to the field's on-screen label and differs per site. There is no safe hardcoded default
map, so `fieldMap` (abstractKey -> `customfield_XXXXX`) should be populated for every
`tracker-required.yaml` field your project actually has a dedicated Jira field for:

```ts
const tracker = new JiraXraySystempter({
  fieldMap: {
    severity: "customfield_10041",
    root_cause: "customfield_10052",
    // ...
  },
});
```

To find a field's id, call `GET /rest/api/3/field` (e.g. via `curl -u email:token
https://your-domain.atlassian.net/rest/api/3/field`) and match by the `name` you see in the Jira
UI. Any abstractKey left unmapped falls back to a **best-effort** name-based lookup at runtime (not
guaranteed correct — see `JiraXraySystempter.ts`), and finally to the `comment`/`description` fallback
declared in `.agents/tracker-required.yaml` if no field is found at all.

## 6. Transition mapping (recommended)

Jira transition ids are assigned per-workflow and are not predictable from a status name alone.
`transitionMap` (work_type -> abstract status -> transition id) avoids relying on runtime discovery
(which only sees transitions reachable from the issue's *current* status and matches by name):

```ts
const tracker = new JiraXraySystempter({
  transitionMap: {
    bug: { triaged: "21", in_progress: "31", fixed: "41" },
  },
});
```

Omitted entries fall back to calling `GET /rest/api/3/issue/{key}/transitions` and matching the
target abstract status against the available transitions' names — this works out of the box for
workflows using conventional status names, but throws (rather than silently no-op'ing) if no match
is found.
