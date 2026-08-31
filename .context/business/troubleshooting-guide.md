# Troubleshooting Guide — Agentic QA Common Issues

**Purpose**: Quick reference for diagnosing and fixing common errors during agentic QA workflows.

**How to use**: Find your error message or symptom in the left column; follow the fix in the right column.

---

## Jira Integration Issues

### "Jira sync hangs" / "Command times out"

**Cause**: Jira credentials invalid, network unreachable, or Jira instance overloaded.

**Fix**:
1. Verify `.env` has valid credentials:
   ```bash
   cat .env | grep JIRA
   ```
   Expected: `JIRA_HOST`, `JIRA_USER`, `JIRA_TOKEN` are set
2. Test connectivity:
   ```bash
   bun run jira:check
   ```
3. If failing, regenerate token:
   - Go to Jira → Profile → Security → API tokens → Create token
   - Copy new token to `.env` as `JIRA_TOKEN`
4. Retry the failed skill

**Prevention**: Rotate API tokens every 90 days; test credentials before running large batches.

---

### "Custom field not found" / "Field customfield_10001 does not exist"

**Cause**: Field ID in `.agents/jira-required.yaml` is wrong or field was deleted.

**Fix**:
1. Go to Jira Admin → Custom Fields → search for the field name
2. Copy the correct `customfield_XXXXX` ID
3. Update `.agents/jira-required.yaml`:
   ```yaml
   fields:
     acceptance_test_plan: customfield_10002  # <- update this ID
   ```
4. Run the skill again

**Prevention**: Before deleting any custom field, check if it's referenced in jira-required.yaml.

---

### "Status not in workflow" / "Cannot transition to shift_left_qa"

**Cause**: Story workflow doesn't include shift-left states (shift_left_qa, estimation).

**Fix**:
1. Go to Jira Admin → Workflows → edit Story workflow
2. Add transitions:
   - Backlog → Shift-Left QA (state name: `shift_left_qa`)
   - Shift-Left QA → Estimation (state name: `estimation`)
   - Estimation → Ready For Dev
3. Update `.agents/jira-workflows.json` with exact state names:
   ```json
   "story": {
     "backlog": "Backlog",
     "shift_left_qa": "In Analysis",
     "estimation": "In Estimation"
   }
   ```
4. Restart the skill

**Prevention**: Design Story workflow to include pre-sprint states before running shift-left-testing.

---

### "Cannot set qa_assignee: Permission denied"

**Cause**: Authenticated user lacks permission to edit custom field.

**Fix**:
1. Verify authenticated user has "Edit" permission on Stories
   - Jira Admin → Projects → [Project] → Permission Scheme → Edit
   - Ensure your user has "Edit Issue" permission
2. If permission is correct, try REST API directly:
   ```bash
   curl -X PUT "https://jira.example.com/rest/api/3/issue/PROJ-123" \
     -H "Authorization: Bearer TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"fields": {"customfield_10004": {"accountId": "YOUR_ACCOUNT_ID"}}}'
   ```
3. If that works, issue may be with the CLI wrapper; check `bun run acli --help`

---

## Fictional HU Issues

### "Fictional HU not detected" / "discovery-manifest.json missing"

**Cause**: Project discovery was not run with `--fictional-mode` flag, or manifest file wasn't generated.

**Fix**:
1. Run discovery with fictional flag:
   ```bash
   bun run project:discover --fictional-mode
   ```
2. Verify output:
   ```bash
   cat .context/discovery-manifest.json | grep fictional_hu_mode
   ```
   Expected: `"fictional_hu_mode": true`
3. Check fictional-hu-log.md was created:
   ```bash
   ls -la .context/business/fictional-hu-log.md
   ```
4. Retry the skill

**Prevention**: Always include `--fictional-mode` in project discovery if real TMS is unavailable.

---

### "@fictional('ID') syntax rejected" / "Story key not recognized"

**Cause**: Story key doesn't match `@fictional('ID')` pattern, or entry doesn't exist in fictional-hu-log.md.

**Fix**:
1. Verify the Story key format:
   ```bash
   cat .context/business/fictional-hu-log.md | grep "@fictional"
   ```
   Expected: `@fictional('PROJ-001')`, `@fictional('PROJ-002')`, etc.
2. Ensure you're passing the EXACT key, including the `@fictional()` wrapper:
   ```bash
   # ✅ Correct
   bun run sprint-testing @fictional('PROJ-001')
   
   # ❌ Wrong
   bun run sprint-testing PROJ-001
   bun run sprint-testing fictional-PROJ-001
   ```
3. If the key exists in the manifest but not the log, re-run discovery:
   ```bash
   bun run project:discover --fictional-mode
   ```

**Prevention**: Always copy Story keys from fictional-hu-log.md directly into commands.

---

### "TMS operations fail post-pruning" / "Systempter config not found"

**Cause**: User pruned Xray from Jira, but Systempter config still expects Xray or vice versa.

**Fix**:
1. Check which TMS is actually configured:
   ```bash
   cat .context/master-test-plan.md | grep "^TMS:"
   ```
2. Verify Systempter directory exists:
   ```bash
   ls -la .agents/Systempters/
   ```
   Expected: `jira-xray/` or `jira-native/` directory (matching TMS)
3. If Systempter missing, run setup to regenerate:
   ```bash
   bun run agents:setup
   ```
4. Select the correct TMS modality when prompted
5. Retry the skill

**Prevention**: After changing TMS (install/remove Xray), re-run `agents:setup` to reconfigure Systempters.

---

## Shift-Left Testing Issues

### "Batch refinement blocked on missing context files"

**Cause**: One or more required business context files missing (business-feature-map.md, business-data-map.md, business-api-map.md, master-test-plan.md).

**Fix**:
1. Check what's missing:
   ```bash
   ls -la .context/business/business-*.md .context/master-test-plan.md
   ```
2. Run discovery to generate them:
   ```bash
   bun run project-discovery
   ```
3. Retry shift-left-testing

**Prevention**: Always run `/project-discovery` first before using other skills.

---

### "Phase 2 refinement produces vague PO questions"

**Cause**: AC in Story is too sparse, or refinement analysis was shallow.

**Fix**:
1. Check Story description + AC detail:
   ```bash
   bun run jira:sync-issues get PROJ-100
   ```
2. If AC is thin, add concrete examples / data scenarios before re-refining
3. Use `shift-left-testing/references/refinement-questions.md` as a checklist when re-running Phase 2

**Prevention**: Before shift-left refinement, ensure Story AC has at least: Given/When/Then structure + 1-2 concrete data examples.

---

### "Subtask '[QA] Shift-Left Review' creation skipped"

**Cause**: Project doesn't support sub-tasks, or sub-task work type not in jira-workflows.json.

**Fix**:
1. Check if project allows sub-tasks:
   - Jira Admin → Projects → [Project] → Issue Types
   - Look for "Sub-task" type
2. If missing, enable sub-tasks:
   - Jira Admin → Issue Types → enable "Sub-task"
3. Verify sub-task is in jira-workflows.json:
   ```bash
   cat .agents/jira-workflows.json | grep -A 5 "subtask"
   ```
4. If missing, add it:
   ```json
   "subtask": {
     "work_type": "Sub-task",
     "in_progress": "In Progress",
     "done": "Done"
   }
   ```
5. Retry

**This is non-blocking**: Shift-left refinement continues even if sub-task creation fails (logged as warning in batch report).

---

## Sprint Testing Issues

### "Sprint-testing won't accept this Story"

**Cause**: Story status not `Ready For QA`, or Story type is not Story (e.g., Bug).

**Fix**:
1. Verify Story status:
   ```bash
   bun run jira:sync-issues get PROJ-100 | grep -i status
   ```
   Expected: Status = `Ready For QA` (or custom equivalent)
2. If in wrong status, transition it manually in Jira, or:
   ```bash
   bun run shift-left-testing PROJ-100  # Run pre-sprint refinement first
   ```
3. If it's a Bug/Spike/Tech-debt, use `/sprint-testing` only for Stories

**Prevention**: Run `/shift-left-testing` pre-sprint to transition Stories to Ready For QA.

---

### "Playwright browser automation fails"

**Cause**: Browser not installed, environment variable `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=0` not set, or headless mode misconfigured.

**Fix**:
1. Verify Playwright installed:
   ```bash
   bun run --bun npx playwright --version
   ```
2. If missing, install:
   ```bash
   bun add -D @playwright/test
   bun exec playwright install
   ```
3. Set environment variable:
   ```bash
   export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=0
   ```
4. Add to `.env` for persistence:
   ```
   PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=0
   ```
5. Retry

**Prevention**: Include browser setup in project onboarding docs.

---

## Test Documentation Issues

### "TMS operations timeout or hang"

**Cause**: Xray API slow, network latency, or large test case payload.

**Fix**:
1. Check Xray API status:
   - Go to Jira → Help → Atlassian Status Page
   - Look for Xray/Jira incident reports
2. If Xray is up, test manually:
   ```bash
   curl -H "Authorization: Bearer TOKEN" \
     https://xray.cloud.getxray.app/api/v1/health
   ```
3. If timeout persists, reduce batch size:
   - Instead of documenting 100 TCs at once, run on 20-30 TC batches
4. Retry with smaller scope

**Prevention**: Monitor Jira/Xray uptime; schedule documentation during off-peak hours.

---

### "Xray Test Case creation fails with 'field X not supported'"

**Cause**: Custom field in Xray test template doesn't exist in project, or field configuration is incorrect.

**Fix**:
1. Check Xray project settings:
   - Jira Admin → Xray → Test Management → Project Config
2. Verify test case custom fields are enabled for your project
3. If field is required but missing, add it via Jira Admin → Custom Fields
4. Retry test-documentation

**Prevention**: Before running test-documentation at scale, verify Xray project config in a small pilot (5-10 TCs).

---

## Test Automation Issues

### "Pytest collection failed" / "No tests discovered"

**Cause**: Test file naming convention wrong, or test functions don't start with `test_`.

**Fix**:
1. Verify test file naming:
   - Files: `test_*.py` or `*_test.py`
   - Functions: `def test_*():`
2. Check file location:
   ```bash
   find . -name "test_*.py" | head -20
   ```
3. Run pytest collection manually:
   ```bash
   bun run test -- --collect-only
   ```
4. If pytest shows no tests, fix naming convention, then retry

**Prevention**: Use pytest project template with correct naming from `/test-automation`.

---

### "Database fixture fails: connection refused"

**Cause**: DB server not running, credentials wrong, or `.env` DB URL invalid.

**Fix**:
1. Verify DB is running:
   ```bash
   docker ps | grep postgres  # (or your DB)
   ```
2. If not running:
   ```bash
   docker run -d -p 5432:5432 postgres:latest
   ```
3. Check `.env` DB credentials:
   ```bash
   cat .env | grep DATABASE
   ```
4. Test connection:
   ```bash
   psql postgresql://user:pass@localhost:5432/dbname -c "SELECT 1"
   ```
5. If connection works, retry tests

**Prevention**: Use `docker-compose.yml` to manage test DB lifecycle; document startup in README.

---

## Regression Testing Issues

### "Regression suite not found" / "No suites match criteria"

**Cause**: Suite name doesn't match filter, or regression suite wasn't created by `/test-automation`.

**Fix**:
1. List available suites:
   ```bash
   bun run regression-testing --list-suites
   ```
2. If empty, create suite first:
   ```bash
   bun run test-automation --suite-name="regression-v1.0"
   ```
3. Retry regression-testing with exact suite name

**Prevention**: Name regression suites consistently (e.g., `regression-{version}`); document naming in README.

---

## General / Setup Issues

### "Template skeleton empty"

**Cause**: Template files not yet created (this has been fixed in the audit).

**Fix**:
This issue is now resolved. Template skeleton stubs are available at:
```bash
ls -la .context/templates/repo-docs/
```

Expected files:
- `README.md` — Guide to templates
- `feature-template.md` — Feature documentation
- `domain-entity-template.md` — Domain entity definition
- `api-endpoint-template.md` — API endpoint spec
- `workflow-template.md` — State machine / workflow

Copy the relevant template to your working directory and fill it in.

---

## Still Stuck?

If your issue isn't listed above:

1. **Check the reference docs**:
   - Full TMS guide: `.context/business/tms-operations-guide.md`
   - Jira setup: `.context/business/jira-setup-guide.md`
   - Fictional HU: `.context/business/fictional-hu-integration-guide.md`

2. **Enable debug mode**:
   ```bash
   export DEBUG=true
   bun run [skill-name]
   ```
   Capture full log and review for error details

3. **Run setup validation**:
   ```bash
   bun run setup-doctor
   ```
   This checks all preconditions and surfaces misconfigurations

4. **Check git history** for similar issues:
   ```bash
   git log --grep="error message" --oneline | head -10
   ```

---

## Contributing

Found a common issue not listed here? Add it:

1. Edit this file (`.context/business/troubleshooting-guide.md`)
2. Add new row with: Problem | Cause | Fix
3. Commit with message: `docs: add troubleshooting entry for [issue]`
