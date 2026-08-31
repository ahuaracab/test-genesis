# Systempt-Framework Diagnostics Helper

**Purpose**: Verify that `/Systempt-framework` correctly configured your project for agentic QA testing.

**When to use**: After running `Systempt-framework`; before running `test-automation` or other skills.

---

## Quick Diagnostics Commands

Run these in order to validate Systempter setup:

### 1. Check Systempter Exists

```bash
ls -la .agents/Systempters/
```

**Expected output**:
```
total 24
d-----  ...  jira-xray/    (if Xray selected)
# OR
d-----  ...  jira-native/  (if Jira-native selected)
```

**If missing**: Re-run `bun run Systempt-framework`

---

### 2. Verify TMS Modality in Config

```bash
cat .agents/project.yaml | grep tms_modality
```

**Expected output**:
```yaml
tms_modality: "jira-xray"    # or "jira-native"
```

**If missing**: Add to `.agents/project.yaml`:
```yaml
tms_modality: "jira-xray"  # Choose one
```

---

### 3. Check Systempter Config Syntax

```bash
# For Xray:
cat .agents/Systempters/jira-xray/config.json | jq .

# For Jira-native:
cat .agents/Systempters/jira-native/config.json | jq .
```

**Expected**: Valid JSON output (no errors).

**If JSON error**: Config file corrupted; re-run `Systempt-framework`.

---

### 4. Validate Custom Fields

```bash
cat .agents/jira-required.yaml | grep -A 2 "fields:"
```

**Expected output**:
```yaml
fields:
  acceptance_test_plan: customfield_10002
  acceptance_test_results: customfield_10003
  qa_assignee: customfield_10004
```

**If values are 0 or missing**: Update `.agents/jira-required.yaml` with correct field IDs from Jira Admin.

---

### 5. Test TMS Connectivity

```bash
bun run jira:check
```

**Expected output**:
```
✅ Jira host reachable
✅ Credentials valid
✅ Custom field acceptance_test_plan found (customfield_10002)
✅ Story workflow includes shift_left_qa state
✅ TMS modality: jira-xray (or jira-native)
```

**If any fail**: See section "Fixing Diagnostics Failures" below.

---

## Fixing Diagnostics Failures

### Failure: "Jira host unreachable"

```bash
# Check if Jira is accessible:
ping $(echo $JIRA_HOST | sed 's|https://||' | cut -d/ -f1)

# If ping fails:
# - Check network (corporate firewall / VPN?)
# - Verify JIRA_HOST is correct: echo $JIRA_HOST
# - Test with curl: curl -I $JIRA_HOST/rest/api/3/health

# If curl works but jira:check fails:
# - Token might be wrong; regenerate:
#   JIRA → Settings → Security → API tokens → Create new
# - Update .env:
#   JIRA_TOKEN=new-token-here
# - Test again: bun run jira:check
```

---

### Failure: "Custom field not found: customfield_10002"

```bash
# Go to Jira Admin → Custom Fields
# Find the "Acceptance Test Plan" field
# Copy the customfield_XXXXX ID (rightmost column)

# Update .agents/jira-required.yaml:
fields:
  acceptance_test_plan: customfield_XXXXX  # <- new ID

# Test: bun run jira:check
```

---

### Failure: "Story workflow missing shift_left_qa state"

```bash
# Jira Admin → Workflows → edit Story workflow
# Add transitions:
#   Backlog → Shift-Left QA (state name: shift_left_qa)
#   Shift-Left QA → Estimation (state name: estimation)

# Once added, update .agents/jira-workflows.json:
{
  "story": {
    "backlog": "Backlog",
    "shift_left_qa": "Shift-Left QA",
    "estimation": "Estimation"
  }
}

# Test: bun run jira:check
```

---

### Failure: "Xray plugin not detected" (but jira-xray was selected)

```bash
# Jira Admin → Apps → Find new apps
# Search "Xray for Jira" → Install → Activate for this project

# Go to project Settings → Xray → activate

# Restart: bun run Systempt-framework --refresh-config

# Test: bun run jira:check
```

---

## Detailed Diagnostic Script

Save this as `scripts/diagnose-Systempter.sh` and run:

```bash
#!/bin/bash
set -e

echo "=== SystemPT-FRAMEWORK DIAGNOSTICS ==="
echo ""

# 1. Check Systempter directory
echo "1. Systempter Directory..."
if [ -d ".agents/Systempters/jira-xray" ]; then
  echo "   ✅ jira-xray Systempter found"
elif [ -d ".agents/Systempters/jira-native" ]; then
  echo "   ✅ jira-native Systempter found"
else
  echo "   ❌ No Systempter directory found"
  echo "   Run: bun run Systempt-framework"
  exit 1
fi
echo ""

# 2. Check project.yaml has modality
echo "2. TMS Modality in project.yaml..."
if grep -q "tms_modality:" .agents/project.yaml; then
  MODALITY=$(grep "tms_modality:" .agents/project.yaml | cut -d: -f2 | xargs)
  echo "   ✅ Modality set to: $MODALITY"
else
  echo "   ❌ tms_modality not found in project.yaml"
  exit 1
fi
echo ""

# 3. Validate JSON config
echo "3. Systempter Config Syntax..."
SystemPTER_PATH=".agents/Systempters/$MODALITY/config.json"
if jq empty "$SystemPTER_PATH" 2>/dev/null; then
  echo "   ✅ Config JSON valid"
else
  echo "   ❌ Config JSON invalid"
  cat "$SystemPTER_PATH"
  exit 1
fi
echo ""

# 4. Check required fields
echo "4. Custom Fields in jira-required.yaml..."
for field in acceptance_test_plan acceptance_test_results qa_assignee; do
  if grep -q "$field:" .agents/jira-required.yaml; then
    VALUE=$(grep "$field:" .agents/jira-required.yaml | cut -d: -f2 | xargs)
    if [ "$VALUE" != "0" ] && [ -n "$VALUE" ]; then
      echo "   ✅ $field = $VALUE"
    else
      echo "   ⚠️  $field is empty or 0"
    fi
  else
    echo "   ⚠️  $field not found"
  fi
done
echo ""

# 5. Test Jira connectivity
echo "5. Jira Connectivity..."
if bun run jira:check > /tmp/jira-check.log 2>&1; then
  echo "   ✅ jira:check passed"
  grep "✅" /tmp/jira-check.log | head -3
else
  echo "   ❌ jira:check failed"
  grep "❌" /tmp/jira-check.log
  exit 1
fi
echo ""

echo "=== ALL DIAGNOSTICS PASSED ==="
echo ""
echo "Your Systempter is correctly configured!"
echo "Ready to use: shift-left-testing, sprint-testing, test-automation, regression-testing"
```

Run:
```bash
bash scripts/diagnose-Systempter.sh
```

---

## Environment Variable Verification

```bash
#!/bin/bash
echo "=== ENVIRONMENT VARIABLES ==="

# Jira credentials
echo "JIRA_HOST=$JIRA_HOST"
echo "JIRA_USER=$JIRA_USER"
echo "JIRA_TOKEN=${JIRA_TOKEN:0:10}..."  # First 10 chars only

# Xray (if needed)
if [ -d ".agents/Systempters/jira-xray" ]; then
  echo "XRAY_CLIENT_ID=${XRAY_CLIENT_ID:0:10}..."
  echo "XRAY_CLIENT_SECRET=${XRAY_CLIENT_SECRET:0:10}..."
fi

# Verify all are set
if [ -z "$JIRA_HOST" ]; then
  echo "❌ JIRA_HOST not set"
  exit 1
fi
if [ -z "$JIRA_TOKEN" ]; then
  echo "❌ JIRA_TOKEN not set"
  exit 1
fi

echo "✅ All required env vars set"
```

---

## TMS-Specific Diagnostics

### For Jira-Xray:

```bash
# Test Xray connectivity
curl -H "Authorization: Bearer $XRAY_TOKEN" \
  https://xray.cloud.getxray.app/api/v1/health

# Expected: { "status": "operational" }

# If fails: regenerate token at https://app.getxray.app/admin/settings
```

### For Jira-Native:

```bash
# Verify "Test Plan" issue type exists
bun run acli list-issue-types

# Expected: Test Plan listed (or use "Task" as fallback)
```

### For Azure DevOps:

```bash
# Test Azure connectivity
curl -u :$AZURE_DEVOPS_TOKEN https://dev.azure.com/$AZURE_DEVOPS_ORG/_apis/projects

# Expected: List of projects
```

---

## When to Re-Run Systempt-Framework

After diagnostics identify an issue, fix it, then re-run:

```bash
# If TMS changed (Jira → Xray, etc):
bun run Systempt-framework

# If only config needs refresh:
bun run Systempt-framework --refresh-config

# If workflow changed:
bun run Systempt-framework --refresh-workflow
```

---

## Pre-Automation Checklist (Before Test-Automation)

Before running `/test-automation`, ensure:

- [ ] `bun run setup-doctor` passes all checks
- [ ] `bash scripts/diagnose-Systempter.sh` passes (if you created it)
- [ ] `.agents/Systempters/<tms>/config.json` exists and is valid JSON
- [ ] `.agents/project.yaml` has `tms_modality` set
- [ ] `.env` has all Jira/Xray credentials
- [ ] `bun run jira:check` shows ✅ for all checks
- [ ] At least one Story exists in TMS backlog
- [ ] Team member can manually access TMS in browser

If all above pass: **Ready for test-automation!**

---

## Reference

- **Systempt-Framework Skill**: `.agents/skills/Systempt-framework/SKILL.md`
- **Systempt-Framework Coherence**: `.context/business/Systempt-framework-coherence.md`
- **Jira Setup Guide**: `.context/business/jira-setup-guide.md`
- **Setup-Doctor Reference**: `.context/business/setup-doctor-reference.md`
- **TMS Operations Guide**: `.context/business/tms-operations-guide.md`
