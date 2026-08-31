# Setup-Doctor Reference — Understanding Output

**Purpose**: Interpret the output of `bun run setup-doctor` and fix identified issues.

**When to run**: After initial project setup; before running agentic QA skills.

---

## Running Setup-Doctor

```bash
bun run setup-doctor
```

Output lists all checks; each shows status: ✅ PASS, ⚠️ WARN, ❌ FAIL.

---

## Check Categories & Fixes

### 1. Environment & Credentials

#### ❌ JIRA_HOST missing or unreachable

**Meaning**: `.env` missing `JIRA_HOST`, or Jira instance is down.

**Fix**:
```bash
# Add to .env:
JIRA_HOST=https://jira.example.com

# Test:
curl $JIRA_HOST/rest/api/3/myself -H "Authorization: Bearer $JIRA_TOKEN"
```

#### ❌ JIRA_TOKEN invalid or expired

**Meaning**: Token doesn't work (revoked, wrong token, wrong instance).

**Fix**:
```bash
# Regenerate in Jira:
# Jira → Profile → Security → API tokens → Create token
# Copy to .env:
JIRA_TOKEN=new_token_here

# Test:
curl $JIRA_HOST/rest/api/3/myself -H "Authorization: Bearer $JIRA_TOKEN"
# Expected: { "accountId": "...", "emailAddress": "..." }
```

#### ⚠️ XRAY_TOKEN missing (non-fatal if jira-native)

**Meaning**: Xray token not set, but may not be needed (if using jira-native modality).

**Fix (if Xray intended)**:
```bash
# Get token from Xray:
# https://xray.cloud.getxray.app/admin/settings → API Tokens
# Add to .env:
XRAY_TOKEN=token_here

# Test:
curl -H "Authorization: Bearer $XRAY_TOKEN" \
  https://xray.cloud.getxray.app/api/v1/health
# Expected: { "status": "operational" }
```

**If jira-native**: This warning is expected; ignore it.

---

### 2. Jira Configuration

#### ❌ Custom field `acceptance_test_plan` not found

**Meaning**: Field doesn't exist in Jira or ID is wrong in `jira-required.yaml`.

**Fix**:
```bash
# Find field in Jira Admin → Custom Fields
# Copy customfield_XXXXX
# Update .agents/jira-required.yaml:
fields:
  acceptance_test_plan: customfield_10002  # <- new ID

# Re-run:
bun run setup-doctor
```

#### ❌ Story workflow missing "Shift-Left QA" state

**Meaning**: Story workflow doesn't have the pre-sprint states needed.

**Fix**:
```bash
# Jira Admin → Workflows → edit Story workflow
# Add states: "Shift-Left QA" (shift_left_qa), "Estimation" (estimation)
# Update .agents/jira-workflows.json:
{
  "story": {
    "backlog": "Backlog",
    "shift_left_qa": "Shift-Left QA",  # <- add this
    "estimation": "Estimation"  # <- add this
  }
}

# Re-run:
bun run setup-doctor
```

#### ⚠️ Test Plan issue type not found (non-fatal if jira-native)

**Meaning**: Xray Test Plan work type missing (expected for jira-native).

**Fix (if Xray intended)**:
```bash
# Reinstall Xray plugin:
# Jira → Apps → Find new apps → search "Xray for Jira" → Install
# Go to project settings → activate Xray
# Re-run setup-doctor
```

**If jira-native**: Expected; skip.

---

### 3. Systempter Configuration

#### ❌ Systempter directory missing

**Meaning**: `.agents/Systempters/` wasn't created by `Systempt-framework`.

**Fix**:
```bash
# Run Systempt-framework:
bun run Systempt-framework

# Select TMS modality when prompted (jira-xray or jira-native)
# Verify:
ls -la .agents/Systempters/
# Should have jira-xray/ or jira-native/ subdirectory
```

#### ❌ TMS modality not recorded in project.yaml

**Meaning**: `tms_modality` field missing from `.agents/project.yaml`.

**Fix**:
```bash
# Add to .agents/project.yaml:
tms_modality: "jira-xray"  # or "jira-native"

# Re-run:
bun run setup-doctor
```

---

### 4. Business Context Files

#### ⚠️ business-feature-map.md missing

**Meaning**: Project discovery hasn't run, or feature map wasn't generated.

**Fix**:
```bash
# Run project discovery:
bun run project:discover

# Verify:
ls -la .context/business/business-*.md
# Should show feature-map, data-map, api-map

# Re-run setup-doctor:
bun run setup-doctor
```

#### ⚠️ master-test-plan.md missing

**Meaning**: Regression strategy not documented yet.

**Fix**:
```bash
# This is created by project-discovery or manually
# For now, can be skipped (non-blocking)
# If needed:
bun run master-test-plan
# (or run project-discovery again)
```

---

### 5. Testing Framework

#### ⚠️ Playwright not installed

**Meaning**: E2E testing framework not ready.

**Fix**:
```bash
# Install:
bun add -D @playwright/test

# Install browsers:
bun exec playwright install

# Verify:
bun run --bun npx playwright --version
```

#### ⚠️ pytest not installed (for API/integration tests)

**Meaning**: Python test runner not ready.

**Fix**:
```bash
# Install:
pip install pytest pytest-asyncio

# Verify:
pytest --version
```

---

### 6. CI/CD Setup

#### ⚠️ GitHub Actions not configured

**Meaning**: No CI workflows for regression testing yet.

**Fix (optional)**:
```bash
# Create GitHub Actions workflow:
# .github/workflows/regression-tests.yml

# Or use regression-testing skill in manual mode:
bun run regression-testing
# (skill supports both CI-driven and manual execution)
```

---

## Common Failure Scenarios

### Scenario 1: "All Jira checks fail"

**Likely cause**: Wrong `JIRA_HOST` or network unreachable.

**Diagnostic**:
```bash
# Test network:
ping $(echo $JIRA_HOST | cut -d/ -f3)

# Test Jira directly:
curl $JIRA_HOST/rest/api/3/health
# Should return JSON with status info

# If not reachable:
# - Check firewall (corporate VPN?)
# - Check hostname spelling
# - Verify JIRA_HOST includes https://
```

### Scenario 2: "Setup-doctor passes but skills fail"

**Likely cause**: Systempter configuration mismatch or cached config.

**Fix**:
```bash
# Force refresh:
rm -rf .agents/Systempters/
bun run Systempt-framework --refresh-all

# Re-test:
bun run setup-doctor
```

### Scenario 3: "Custom field checks pass locally but fail in CI"

**Likely cause**: CI env vars not set in GitHub/GitLab secrets.

**Fix**:
```bash
# Add to GitHub repo settings:
# Settings → Secrets and variables → Actions → New repository secret
# Add: JIRA_HOST, JIRA_USER, JIRA_TOKEN, XRAY_TOKEN (if Xray)

# Verify in workflow:
# .github/workflows/your-workflow.yml includes:
env:
  JIRA_HOST: ${{ secrets.JIRA_HOST }}
  JIRA_TOKEN: ${{ secrets.JIRA_TOKEN }}
  # etc.
```

---

## Exit Codes

```bash
bun run setup-doctor
echo $?
```

- **0**: All checks passed ✅
- **1**: One or more FAIL checks (blocks agentic QA)
- **2**: One or more WARN checks (non-blocking; can proceed with caution)

---

## What to Do After Fixing Issues

1. Fix the issue (based on the check above)
2. Re-run `setup-doctor`
3. If all PASS / WARN (no FAIL): Ready to proceed
4. Start with `/project-discovery` or `/shift-left-testing`

---

## Troubleshooting Setup-Doctor Itself

### "setup-doctor command not found"

```bash
# Verify script exists:
ls -la scripts/setup-doctor.ts
# or
ls -la package.json | grep setup-doctor

# If package.json doesn't have it, add:
# "setup-doctor": "tsx scripts/setup-doctor.ts"

# Run:
bun run setup-doctor
```

### "setup-doctor hangs or times out"

**Likely cause**: Jira instance is very slow or unresponsive.

**Fix**:
```bash
# Increase timeout in .env:
JIRA_TIMEOUT_MS=30000  # 30 seconds

# Or test manually:
time curl $JIRA_HOST/rest/api/3/myself \
  -H "Authorization: Bearer $JIRA_TOKEN"
# If this is slow, it's Jira server issue, not setup-doctor
```

---

## Next Steps After Green Light

Once `setup-doctor` passes (all PASS, any WARN OK):

```bash
# 1. Run project discovery
bun run project:discover

# 2. Run shift-left testing on backlog
bun run shift-left-testing [STORY-KEYS]

# 3. As stories enter sprint:
bun run sprint-testing [STORY-KEY]

# 4. etc. (see skill-dependency-map.md for full flow)
```

---

## Reference

- **Jira Setup**: `.context/business/jira-setup-guide.md`
- **TMS Operations**: `.context/business/tms-operations-guide.md`
- **Systempt-Framework Coherence**: `.context/business/Systempt-framework-coherence.md`
- **MCP Verification**: `.context/business/mcp-verification-guide.md`
