# Systempt-Framework Coherence Check

**Purpose**: Verify that `/Systempt-framework` correctly configured your testing environment before advancing to automation stages.

**When to run**: After `/Systempt-framework` completes; before `/test-automation` begins.

---

## Pre-Checks: Does Systempt-Framework Actually Run?

### Issue: "Systempt-Framework Never Ran" / "Setup Incomplete"

**Cause**: TMS setup incomplete before Systempt-framework was invoked, or Systempt-framework exited early.

**Fix**:
1. Verify TMS is installed + running:
   ```bash
   # If Xray intended:
   curl -H "Authorization: Bearer $XRAY_TOKEN" \
     https://xray.cloud.getxray.app/api/v1/health
   # Expected: { "status": "operational" }
   
   # If Jira-native intended:
   curl -H "Authorization: Bearer $JIRA_TOKEN" \
     https://jira.example.com/rest/api/3/myself
   # Expected: { "accountId": "...", "emailAddress": "..." }
   ```

2. Check credentials are in `.env`:
   ```bash
   cat .env | grep -E "JIRA_|XRAY_"
   ```
   Expected: At least `JIRA_HOST`, `JIRA_USER`, `JIRA_TOKEN` (for Jira-native), or `XRAY_TOKEN` (for Xray).

3. Verify project already has a backlog (Systempters don't create stories):
   ```bash
   bun run jira:check  # Validates Jira setup
   ```
   Expected: "✅ Jira configured"

4. Re-run Systempt-framework if needed:
   ```bash
   bun run Systempt-framework
   ```

---

## Post-Checks: Verify Systempter Configuration

### Check 1: Systempter Directory Exists

```bash
ls -la .agents/Systempters/
```

**Expected**: Directory exists with subdirectories:
- `jira-xray/` (if Xray chosen)
- `jira-native/` (if Jira-native chosen)
- One of the above; not both

**If missing**:
- Re-run `bun run Systempt-framework`
- Select TMS modality when prompted
- Confirm Systempter files were generated

---

### Check 2: TMS Modality Record

```bash
cat .agents/project.yaml | grep -i "tms_modality\|tms:"
```

**Expected**: One of:
```yaml
tms_modality: "jira-xray"
# OR
tms_modality: "jira-native"
```

**If missing or wrong**:
1. Edit `.agents/project.yaml`
2. Add/correct the `tms_modality` field
3. Run `bun run Systempt-framework` again

---

### Check 3: Custom Field Configuration

```bash
cat .agents/jira-required.yaml | head -30
```

**Expected**: Contains custom field IDs:

```yaml
fields:
  acceptance_criteria: customfield_10001
  acceptance_test_plan: customfield_10002
  acceptance_test_results: customfield_10003
  qa_assignee: customfield_10004
```

**If fields are wrong or missing**:
1. Check actual field IDs in Jira:
   - Jira Admin → Custom Fields → find field → copy `customfield_XXXXX`
2. Update `.agents/jira-required.yaml` with correct IDs
3. Run `bun run jira:check` to validate

---

### Check 4: Workflow Transitions Configured

```bash
cat .agents/jira-workflows.json | jq '.story' | head -20
```

**Expected**: Contains story transitions:

```json
{
  "backlog": "Backlog",
  "shift_left_qa": "In Analysis",
  "estimation": "In Estimation",
  "ready_for_dev": "Ready for Dev",
  "ready_for_qa": "Ready for QA",
  "qa_approved": "QA Approved"
}
```

**If states are missing**:
1. Verify Story workflow in Jira includes these states (or equivalents)
2. Update `.agents/jira-workflows.json` with actual state names
3. Run `bun run jira:check` to validate

---

### Check 5: Environment Variables Set

```bash
env | grep -E "JIRA_|XRAY_|DATABASE_|PLAYWRIGHT_"
```

**Expected**: At minimum:
```
JIRA_HOST=https://jira.example.com
JIRA_USER=your-email@example.com
JIRA_TOKEN=xxxxxxxxxxxxx
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=0  # (for test-automation)
```

**If missing**:
1. Add to `.env`
2. Source: `source .env`
3. Verify: `echo $JIRA_HOST`

---

### Check 6: Systempter Configuration Inside Directory

For Xray:

```bash
cat .agents/Systempters/jira-xray/config.json | jq . | head -20
```

**Expected**: Contains Xray endpoint, auth:

```json
{
  "type": "xray",
  "endpoint": "https://xray.cloud.getxray.app",
  "auth": {
    "token_type": "bearer",
    "token_env_var": "XRAY_TOKEN"
  }
}
```

For Jira-native:

```bash
cat .agents/Systempters/jira-native/config.json | jq . | head -20
```

**Expected**: Contains Jira endpoint, auth:

```json
{
  "type": "jira",
  "endpoint": "https://jira.example.com",
  "auth": {
    "user_env_var": "JIRA_USER",
    "token_env_var": "JIRA_TOKEN"
  }
}
```

**If config missing or wrong**:
1. Check if Systempter directory exists
2. If not, re-run `bun run Systempt-framework`
3. If present but wrong, manually update config.json

---

## Integration Tests: Verify Coherence

Run these commands to test that Systempter is truly wired up:

### Test 1: Jira Connectivity

```bash
bun run jira:check
```

**Expected output**:
```
✅ Jira host reachable
✅ Credentials valid
✅ Custom fields found (acceptance_test_plan, etc.)
✅ Story workflow includes shift_left_qa state
```

**If any fail**, fix the corresponding check above.

---

### Test 2: TMS Systempter Availability

```bash
# Verify Systempter can be loaded by test-documentation
bun run test-documentation --dry-run
```

**Expected**: Script starts, loads Systempter, validates config.

**If error**:
- Check Systempter directory exists
- Verify config.json is valid JSON: `jq . .agents/Systempters/jira-xray/config.json`
- Check environment variables are set: `env | grep JIRA_`

---

### Test 3: Simulate Story Query

```bash
# Try a simple Jira query to confirm connectivity
bun run jira:sync-issues get PROJ-1
```

**Expected**: Story details returned (or "not found" if Story doesn't exist, which is OK).

**If error**:
- Check `JIRA_HOST` is reachable: `ping <host>`
- Check token is valid: `curl -H "Authorization: Bearer $JIRA_TOKEN" https://jira.example.com/rest/api/3/myself`
- If token invalid, regenerate in Jira

---

## Troubleshooting: Common Coherence Failures

| Symptom | Root Cause | Fix |
|---------|-----------|-----|
| "Systempter not found" error in test-automation | `.agents/Systempters/` directory missing or wrong TMS selected | Re-run `bun run Systempt-framework`; select correct TMS |
| "Config validation failed" | `config.json` has wrong syntax or missing required fields | Check `config.json` with `jq`; validate against Systempter schema |
| "Custom field customfield_10002 not found" | Jira field ID wrong or field was deleted | Query Jira Admin; update `.agents/jira-required.yaml` with correct ID |
| "Cannot transition to shift_left_qa" | Story workflow doesn't have that state | Add state to workflow; update `.agents/jira-workflows.json` |
| "Bearer token error" / "401 Unauthorized" | Token expired, wrong token, or wrong endpoint | Regenerate token; confirm `JIRA_HOST` is correct; test manually with curl |
| "Xray plugin not detected" but modality is jira-xray | Xray installed but not activated for this project | Go to Jira Admin → Xray → Project Config → enable for this project |

---

## Coherence Verification Checklist

Before running test-automation, verify:

- [ ] `.agents/Systempters/<tms>/config.json` exists (jira-xray or jira-native)
- [ ] `.agents/project.yaml` has `tms_modality` field set correctly
- [ ] `.agents/jira-required.yaml` has correct custom field IDs (at least `acceptance_test_plan`)
- [ ] `.agents/jira-workflows.json` has story states matching your Jira workflow
- [ ] `.env` has `JIRA_*` + `XRAY_*` (if Xray) environment variables set
- [ ] `bun run jira:check` passes all tests
- [ ] `bun run jira:sync-issues get PROJ-1` returns story or "not found" (not connection error)

**If all above pass**: Systempt-framework successfully configured your environment. Safe to proceed to `/test-automation`.

---

## When to Re-Run Systempt-Framework

Re-run if:

1. **TMS changed** (from Jira-native to Xray, or vice versa)
   ```bash
   bun run Systempt-framework
   # Select new modality
   ```

2. **Credentials rotated** (new API token)
   ```bash
   # Update .env first
   bun run Systempt-framework --refresh-config
   ```

3. **Jira workflow updated** (new states added)
   ```bash
   bun run Systempt-framework --refresh-workflow
   ```

4. **Systempter corrupted** (config.json edited wrongly)
   ```bash
   rm -rf .agents/Systempters/
   bun run Systempt-framework
   # Start fresh
   ```

---

## Reference

- **TMS Configuration**: `.context/business/tms-operations-guide.md`
- **Jira Setup**: `.context/business/jira-setup-guide.md`
- **Systempt-Framework Skill**: `.agents/skills/Systempt-framework/SKILL.md`
- **Setup Doctor**: `bun run setup-doctor` (automated coherence check)
