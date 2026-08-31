# Azure DevOps tracker Systempter — setup

Operational setup only. For the abstract field/workflow contract this Systempter implements, see
`../../TrackerSystempter.ts`, `.agents/tracker-required.yaml`, and `.agents/tracker-workflows.yaml`.
For the API call shapes and design decisions (Steps XML, the Test Run/Result two-step flow,
statusMap), see the header comment in `AzureDevOpsSystempter.ts`.

## 1. Generate a Personal Access Token (PAT)

1. In your Azure DevOps organization, go to **User settings** (top right) → **Personal access
   tokens** → **New Token**.
2. Name it (e.g. `test-genesis`), pick an expiration, and scope it to the organization this
   project lives in.
3. Under **Scopes**, select **Custom defined** and enable:
   - **Work Items** → **Read & write** (work item CRUD, comments, relations/links)
   - **Test Management** → **Read & write** (Test Plans, Test Suites, Test Runs, Test Results)
4. Click **Create**, then copy the token immediately — Azure DevOps only shows it once. This is
   `AZURE_DEVOPS_PAT`.

## 2. Environment variables

Add to `.env` (never commit real values — see `AGENTS.md` rule 1):

```
AZURE_DEVOPS_ORG=my-organization
AZURE_DEVOPS_PROJECT=My Project
AZURE_DEVOPS_PAT=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
# Required only for recordExecution() — a Test Run cannot exist without a Test Plan reference.
AZURE_DEVOPS_DEFAULT_TEST_PLAN_ID=42
```

`AzureDevOpsSystempter`'s constructor reads these automatically when the corresponding
`AzureDevOpsSystempterConfig` fields are omitted:

```ts
import { AzureDevOpsSystempter } from "@tracker/providers/azure-devops/AzureDevOpsSystempter";

const tracker = new AzureDevOpsSystempter(); // reads AZURE_DEVOPS_ORG / _PROJECT / _PAT / _DEFAULT_TEST_PLAN_ID
```

## 3. Create a Test Plan

`recordExecution()` files results under a Test Plan (see design decision #6 in
`AzureDevOpsSystempter.ts`). In Azure DevOps, go to **Test Plans** → **New Test Plan**, create one for
the project/iteration you're testing, and copy its id from the URL
(`.../_testPlans/define?planId=<id>`) into `AZURE_DEVOPS_DEFAULT_TEST_PLAN_ID`. You do not need to
pre-populate it with suites or test points — `recordExecution()` records outcomes directly against
the Test Case work item id, independent of suite membership.

## 4. Custom fields this Systempter expects

Several abstract fields from `tracker-required.yaml` have no first-party Azure DevOps equivalent
and default to a `Custom.*` reference name (see `DEFAULT_FIELD_MAP` in `AzureDevOpsSystempter.ts`).
Fields the Systempter cannot find on your process are not an error — `writeField()` checks existence
via `GET _apis/wit/fields/{refName}` first and transparently degrades to the `fallback.target`
(`comment` or `description`) declared in `tracker-required.yaml` when a field is missing. Adding
the custom fields below to your process gets first-class field writes instead of comment/
description fallbacks:

| Abstract key | Default reference name | Entity | Suggested type |
|---|---|---|---|
| `test_status` | `Custom.TestStatus` | Test Case | Picklist (`not_run`, `passed`, `failed`, `blocked`, `skipped`) |
| `automation_candidate` | `Custom.AutomationCandidate` | Test Case | Picklist (`candidate`, `manual`, `deferred`) |
| `acceptance_test_plan` | `Custom.AcceptanceTestPlan` | User Story | Multi-line text — last resort only; prefer a native Test Plan (step 3) |
| `acceptance_test_results` | `Custom.AcceptanceTestResults` | User Story | Multi-line text — last resort only; prefer the Test Run itself |
| `expected_result` | `Custom.ExpectedResult` | Bug | Multi-line text |
| `root_cause` | `Custom.RootCause` | Bug | Multi-line text (CMMI process ships `Microsoft.VSTS.CMMI.RootCause` instead — override `fieldMap`) |
| `error_type` | `Custom.ErrorType` | Bug | Picklist (`functional`, `ui`, `performance`, `security`, `data`, `integration`, `other`) |
| `test_environment` | `Custom.TestEnvironment` | Bug | Text (CMMI ships `Microsoft.VSTS.CMMI.FoundInEnvironment` instead — override `fieldMap`) |
| `evidence` | `Custom.Evidence` | Bug | Multi-line text (URLs/paths, one per line) |
| `workaround` | `Custom.Workaround` | Bug | Multi-line text |
| `fix` | `Custom.Fix` | Bug | Multi-line text |

Native fields already used as-is, no setup needed: `acceptance_criteria` ->
`Microsoft.VSTS.Common.AcceptanceCriteria`, `severity` -> `Microsoft.VSTS.Common.Severity` (note:
ADO's default Severity picklist has 4 levels — `1 - Critical` .. `4 - Low` — one fewer than the
abstract model's 5; add a 5th option or collapse two abstract levels via `statusMap`/`fieldMap`
value handling in your own skill code if you need an exact match), `actual_result` ->
`Microsoft.VSTS.TCM.ReproSteps`, `qa_assignee` -> `System.AssignedTo`.

To add a custom field: **Project settings** → **Process** → your process → the relevant work item
type → **New field**. Pick **Use an existing field** if you already defined `Custom.TestStatus`
etc. elsewhere in the organization, or **Create a new field** and Azure DevOps generates the
`Custom.*` reference name for you (visible under the field's **Reference name** setting) — pass
that exact string via `fieldMap` if it differs from the defaults above.

## 5. State names (`statusMap`)

Azure DevOps process templates (Agile / Scrum / CMMI, or a customized inherited process) ship
*different* default `System.State` values per work item type — e.g. Agile's Bug states are
`New/Active/Resolved/Closed`, Scrum's are different again. `transition()` has no safe universal
default for the abstract statuses in `tracker-workflows.yaml`, so pass a `statusMap`:

```ts
const tracker = new AzureDevOpsSystempter({
  statusMap: {
    bug: { open: "New", triaged: "Active", in_progress: "Active", fixed: "Resolved", verified: "Closed", closed: "Closed" },
    user_story: { backlog: "New", ready: "Approved", in_progress: "Committed", in_review: "Committed", in_qa: "Committed", blocked: "Committed", done: "Done" },
  },
});
```

Check **Project settings** → **Process** → your process → each work item type → **States** for the
exact literal names in your organization before wiring this up.

**Prefer `.agents/tracker-workflows.json` over hardcoding this inline.** The example above passes
`statusMap` directly to the constructor, which works but means every call site that constructs
`AzureDevOpsSystempter` needs to repeat it. `AzureDevOpsSystempter` also reads
`.agents/tracker-workflows.json`'s `statuses` section automatically (merged under whatever
`statusMap` you do pass explicitly) — write your discovered state names there once and every
skill picks them up with `new AzureDevOpsSystempter()` and no inline config. See
`test-documentation/references/tms-setup.md` §7.
