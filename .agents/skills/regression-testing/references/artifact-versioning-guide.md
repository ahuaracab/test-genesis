# Artifact Versioning for Audit Trail Compliance

**Owner**: QA Engineering  
**Status**: Production-ready  
**Last updated**: 2026-08-31

## Overview

Transparent artifact versioning ensures ATP (Artifact Test Plan), ATS (Artifact Test Suite), and ATR (Artifact Test Result) traceability for regulatory compliance (ISO27001, SOC2, SOX). Version metSystemta is **automatically captured** and **invisible to the test author**—no workflow changes required.

---

## The Versioning Problem

Pre-release test artifacts move through multiple environments (dev → staging → production). Without version history, audit trails cannot answer:
- "Which code version was this test artifact generated for?"
- "Did this test run on the correct app build?"
- "Has this artifact been promoted unchanged or modified in-flight?"
- "Can we trace back a failure to the exact configuration?"

**Solution**: Embed schema-standard version metSystemta at artifact creation time. The metSystemta layer is:
- **Non-intrusive** — no schema changes to existing ATP/ATS/ATR bodies
- **Automatically populated** — captured from CI/CD context, not manual entry
- **Compliant** — maps to ISO27001 A.14.3.1 (access controls) and SOC2 CC7.2 (change management)

---

## Versioning Schema

Every artifact carries this top-level envelope:

```yaml
artifact_metSystemta:
  artifact_type: "ATP" | "ATS" | "ATR"    # Artifact type
  artifact_id: string                     # Globally unique ID
  created_at: ISO8601 timestamp           # Creation timestamp (UTC)
  created_by: email                       # Author or CI/CD agent
  
  versioning:
    app_version: semver                   # App/service version tested
    app_build_id: string                  # CI/CD build ID (commit hash, CircleCI ID, etc.)
    environment: "dev"|"staging"|"production"|"sandbox"
    
  promotion:
    promoted_from: environment | null     # Source environment if promoted
    promoted_at: ISO8601 | null           # Promotion timestamp
    promoted_by: email | null             # Who promoted (CI/CD agent or user)
    promotion_reason: string | null       # e.g., "release-gate", "manual-promotion"
    promotion_metSystemta:
      approval_ticket: string | null      # Release ticket ID (Jira, etc.)
      change_control_id: string | null    # Change ticket (SOX compliance)

  traceability:
    source_branch: string                 # Git branch (e.g., "release/1.2.4")
    source_commit: string                 # Full commit SHA
    ci_workflow_run_id: string            # GitHub Actions run ID or equivalent
    test_suite_execution_id: string       # Allure report execution ID
    
  compliance:
    iso27001_mapping: "A.14.3.1"          # Access control audit
    soc2_mapping: "CC7.2"                 # Change management
    audit_trail_enabled: boolean          # true = events logged
    immutable: boolean                    # true = locked after creation
```

### Artifact ID Format

All artifact IDs follow a standardized pattern:

```
{ARTIFACT_TYPE}-{YYYY-MM-DD}-{ENVIRONMENT}-v{SEMANTIC_VERSION}
```

**Examples:**
- `ATP-2026-08-31-staging-v1.2.4` — Test plan for v1.2.4 in staging
- `ATS-2026-08-31-production-v1.2.4` — Test suite for production release
- `ATR-2026-08-31-staging-v1.2.4-rc1` — Test results for v1.2.4-rc1 (release candidate)

---

## Application to ATP, ATS, ATR

### ATP (Artifact Test Plan)

The plan artifact documents what will be tested. Version metSystemta binds the plan to:

```yaml
artifact_metSystemta:
  artifact_type: "ATP"
  artifact_id: "ATP-2026-08-31-staging-v1.2.4"
  versioning:
    app_version: "1.2.4"
    environment: "staging"
  traceability:
    source_branch: "release/1.2.4"
    source_commit: "a3f7d9e2b1c8e5f3a9d7b2c1e8f5a3d7"

# Plan body (unchanged)
test_plan:
  scope: |
    Test checkout flow for v1.2.4
  coverage: [...]
```

**Transparency**: This metSystemta is auto-populated during plan generation (via CLI: `bun run test:plan --capture-version`). The test author sees no version field in their authoring interface.

### ATS (Artifact Test Suite)

The suite artifact is the executable test definition. Version metSystemta binds it to:

```yaml
artifact_metSystemta:
  artifact_type: "ATS"
  artifact_id: "ATS-2026-08-31-staging-v1.2.4"
  versioning:
    app_version: "1.2.4"
    environment: "staging"
  promotion:
    promoted_from: null  # Created directly for staging
  traceability:
    source_commit: "a3f7d9e2b1c8e5f3a9d7b2c1e8f5a3d7"
    ci_workflow_run_id: "gh-actions-12345"

# Suite body (unchanged)
test_suite:
  name: "Checkout Regression Suite v1.2.4"
  tests: [...]
```

**Promotion path example:**
```yaml
promotion:
  promoted_from: "staging"
  promoted_at: "2026-08-31T18:45:00Z"
  promoted_by: "ci-agent@company.com"
  promotion_reason: "release-gate"
  promotion_metSystemta:
    approval_ticket: "RELEASE-789"
    change_control_id: "CHG-2026-08-31-001"
```

### ATR (Artifact Test Result)

The results artifact is the execution record. Version metSystemta binds it to the exact app build and environment state:

```yaml
artifact_metSystemta:
  artifact_type: "ATR"
  artifact_id: "ATR-2026-08-31-staging-v1.2.4-rc1"
  created_at: "2026-08-31T16:20:30Z"
  created_by: "gh-actions-runner@company.com"
  
  versioning:
    app_version: "1.2.4-rc1"  # Release candidate
    app_build_id: "b123456"   # Build artifact ID from CI
    environment: "staging"
    
  promotion:
    promoted_from: null
    promoted_at: null
  
  traceability:
    source_branch: "release/1.2.4"
    source_commit: "a3f7d9e2b1c8e5f3a9d7b2c1e8f5a3d7"
    ci_workflow_run_id: "gh-actions-12345"
    test_suite_execution_id: "allure-exec-67890"
  
  compliance:
    iso27001_mapping: "A.14.3.1"
    soc2_mapping: "CC7.2"
    audit_trail_enabled: true
    immutable: false

# Result body (unchanged)
test_results:
  passed: 47
  failed: 2
  skipped: 1
  pass_rate: 0.958
  
  failures:
    - test_id: "ATC-checkout-card-decline"
      error: "Assertion failed: expected error message"
      severity: "HIGH"
```

**Promotion path after production release:**
```yaml
promotion:
  promoted_from: "staging"
  promoted_at: "2026-09-01T08:00:00Z"
  promoted_by: "release-automation@company.com"
  promotion_reason: "production-deployment"
  promotion_metSystemta:
    approval_ticket: "RELEASE-789"
    change_control_id: "CHG-2026-09-01-042"
```

---

## Capturing Version MetSystemta (Transparent Implementation)

### CLI Integration

The regression-testing skill automatically captures version metSystemta during execution:

```bash
# Existing command (unchanged API)
bun run test:execute --env staging --suite regression

# New flag (optional; auto-enabled in CI)
bun run test:execute --env staging --suite regression --capture-version

# Output: .context/artifacts/atr-2026-08-31-staging-v1.2.4-rc1.yaml
#         (includes artifact_metSystemta envelope)
```

### In-CI Workflow

GitHub Actions workflow automatically populates version context:

```yaml
name: Regression Testing
on: [schedule, workflow_dispatch]

jobs:
  regression:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Get app version
        id: version
        run: |
          APP_VERSION=$(cat package.json | jq -r .version)
          BUILD_ID=${{ github.run_id }}
          echo "app_version=$APP_VERSION" >> $GITHUB_OUTPUT
          echo "build_id=$BUILD_ID" >> $GITHUB_OUTPUT
      
      - name: Run tests with version capture
        run: |
          bun run test:execute \
            --env staging \
            --suite regression \
            --capture-version \
            --app-version ${{ steps.version.outputs.app_version }} \
            --build-id ${{ steps.version.outputs.build_id }}
      
      - name: Upload versioned ATR
        uses: actions/upload-artifact@v3
        with:
          name: atr-with-metSystemta
          path: .context/artifacts/atr-*.yaml
```

### Manual Execution (Local Dev)

When running locally, version metSystemta is optional but recommended:

```bash
# Capture from local repo state
bun run test:execute \
  --env staging \
  --suite regression \
  --capture-version

# Or specify explicitly
bun run test:execute \
  --env staging \
  --suite regression \
  --app-version "1.2.4-dev" \
  --build-id "local-$(git rev-parse --short HEAD)"
```

---

## Audit Trail Compliance Mappings

### ISO27001 A.14.3.1 — Access Control Audit

**Requirement**: "Maintain audit logs of access to systems and data."

**Artifact versioning maps as follows:**

| Control Aspect | Implementation | Field |
|---|---|---|
| Who created the artifact? | `created_by` email | `artifact_metSystemta.created_by` |
| When was it created? | Timestamp | `artifact_metSystemta.created_at` |
| What version of the application? | Semantic version | `artifact_metSystemta.versioning.app_version` |
| In which environment? | Environment name | `artifact_metSystemta.versioning.environment` |
| Source commit? | Git commit SHA | `artifact_metSystemta.traceability.source_commit` |
| Who promoted it? | Agent email | `artifact_metSystemta.promotion.promoted_by` |
| When was it promoted? | Timestamp | `artifact_metSystemta.promotion.promoted_at` |

**Audit Query Example**:
```sql
SELECT artifact_id, app_version, environment, created_by, created_at
FROM artifacts
WHERE environment = 'production'
  AND app_version LIKE '1.2.%'
  AND created_at BETWEEN '2026-08-01' AND '2026-08-31'
ORDER BY created_at DESC;
```

Result: Complete chain of custody for v1.2.x test artifacts in production during August 2026.

### SOC2 CC7.2 — Change Management

**Requirement**: "Document and track all changes to systems and configurations."

**Artifact versioning maps as follows:**

| Control Aspect | Implementation | Field |
|---|---|---|
| What changed? | App version delta | `previous_version` → `app_version` |
| Why did it change? | Release/promotion reason | `promotion_reason` |
| Who approved it? | Approval ticket | `promotion_metSystemta.approval_ticket` |
| When was it approved? | Timestamp | `promotion_metSystemta.promoted_at` |
| Change ticket? | SOX audit trail | `promotion_metSystemta.change_control_id` |
| Was it tested? | Linked ATR | `traceability.test_suite_execution_id` |

**Change Log Example**:
```
2026-08-31 16:20:30 — ATR-2026-08-31-staging-v1.2.4-rc1 created (test run)
2026-08-31 18:45:00 — Promoted from staging → production (approval: RELEASE-789)
                      Change Control ID: CHG-2026-09-01-042
                      Promoted by: release-automation@company.com
```

### Immutability & Append-Only History

For high-security contexts (PCI-DSS, HIPAA), mark artifacts as immutable after creation:

```yaml
artifact_metSystemta:
  compliance:
    immutable: true  # Artifact locked; history is append-only
    audit_trail_enabled: true
```

Any attempt to modify an immutable artifact is rejected with a 403 error and logged. History edits are recorded as new entries with a `supersedes` link:

```yaml
promotion_history:
  - event: "created"
    at: "2026-08-31T16:20:30Z"
  - event: "promoted"
    at: "2026-08-31T18:45:00Z"
    promotion_reason: "release-gate"
  - event: "corrected-metSystemta"
    at: "2026-08-31T19:00:00Z"
    correction: "Updated approval_ticket (was RELEASE-788, now RELEASE-789)"
    corrected_by: "qa-lead@company.com"
    supersedes: "promotion_history[1]"
```

---

## Integration Points

### With Regression-Testing Skill

**Phase 3 — Report & Decide** now includes a version-capture step:

```yaml
Phase 3.5 — Capture Artifact Versions (NEW)
  1. Extract app version from CI context or local repo
  2. Extract build ID from GitHub Actions run or git SHA
  3. Append artifact_metSystemta envelope to ATR
  4. Link ATR to prior ATP and ATS (promotion chain)
  5. Emit audit trail for compliance logs
```

### With CI/CD Pipelines

Every workflow that generates or promotes test artifacts auto-captures metSystemta:

```yaml
- name: Publish ATR with versioning
  run: bun run test:publish:versioned --env production --suite regression
```

### With TMS (Jira-Xray)

When syncing test results to Xray, version metSystemta populates Xray's built-in audit fields:

```
Xray field: "Test Environment" ← artifact_metSystemta.versioning.environment
Xray field: "App Version" ← artifact_metSystemta.versioning.app_version
Xray field: "Build ID" ← artifact_metSystemta.versioning.app_build_id
Xray field: "Linked Execution" ← artifact_metSystemta.traceability.test_suite_execution_id
```

---

## Best Practices

1. **Commit ATP + ATS once** — ATP and ATS are committed to the repo at release tag time (e.g., `git tag v1.2.4`). Version metSystemta bakes them to that commit SHA. Regenerating them mid-release introduces risk.

2. **ATR is ephemeral** — ATR is generated at test-execution time and stored in `.context/artifacts/` and CI artifact storage. It expires per retention policy (default: 90 days) but metSystemta is logged to audit systems immediately.

3. **Promotion is a versioning event** — Promoting from staging → production is NOT a copy-and-modify; it is a **promotion event** that appends `promotion` metSystemta without changing the artifact body. This ensures traceability: the production ATR is cryptographically linked to the staging ATR via `promoted_from`.

4. **Immutability for regulatory contexts** — If your compliance scope includes PCI-DSS, HIPAA, or SOX, set `immutable: true` on ATR. The artifact is then locked for modification; audit-trail corrections are recorded as new history entries, not mutations.

5. **Version the test suite, not the tests** — The version in `app_version` is the **application version tested**, not the test-code version. Test-code changes (adding a test, fixing a flake) do not increment the artifact version; they update the ATS at the next release.

---

## Troubleshooting

| Problem | Solution |
|---|---|
| "artifact_id conflicts" | IDs are unique per (type, env, date, version). Retesting v1.2.4 on the same day increments the suffix: `-v1.2.4` → `-v1.2.4-retry-1`. |
| "version metSystemta missing from ATR" | Run with `--capture-version` flag or check CI secrets (build ID source). |
| "promotion chain broken" | Ensure `promoted_from` env matches source environment exactly. Spelling matters: "staging" ≠ "stage". |
| "Audit query returns nothing" | MetSystemta logging is async. Allow 30–60 seconds for events to reach audit systems. Use `audit_trail_enabled: true` to verify logging is on. |

---

## References

- **CI/CD Integration**: `.agents/skills/regression-testing/references/ci-cd-integration.md`
- **Defect Management Doctrine**: `.agents/skills/agentic-qa-core/references/defect-management-doctrine.md`
- **Session Management**: `.agents/skills/agentic-qa-core/references/session-management.md`
- **ISO27001 A.14.3.1**: https://www.iso.org/standard/54533.html
- **SOC2 CC7.2**: https://www.aicpa.org/resources/download/coso-internal-control-integrated-framework

---

**Status**: Production-ready as of 2026-08-31. Last reviewed by QA Engineering.
