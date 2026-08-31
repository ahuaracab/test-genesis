# Migration Playbook: Fictional HU → Real TMS

**Purpose**: Step-by-step guide for migrating from fictional HU mode (code-derived synthetic stories) to a real TMS (Jira, Azure, Notion) when it becomes available.

**Timeline**: 1-2 hours end-to-end

---

## Pre-Migration Checklist

Before starting, verify:

- [ ] Real TMS (Jira, Azure, Notion, GitHub) is set up and accessible
- [ ] TMS has project created with at least one Story in backlog
- [ ] TMS credentials (token / API key) available
- [ ] `.context/master-test-plan.md` exists (or will create during discovery)
- [ ] Current test results documented in `.context/business/fictional-test-results.md`
- [ ] Team aligned on migration timeline (no major testing scheduled during migration)

---

## Step 1: Disable Fictional HU Mode & Set Up Real TMS

### 1.1 Disable Fictional HU in .env

```bash
# Edit .env:
# OLD: FICTIONAL_HU_MODE=true
# NEW: FICTIONAL_HU_MODE=false  (or remove the line)

echo "FICTIONAL_HU_MODE=false" >> .env
```

### 1.2 Add Real TMS Credentials to .env

```bash
# For Jira:
ATLASSIAN_EMAIL=your-email@example.com
ATLASSIAN_API_TOKEN=your-jira-token
JIRA_HOST=https://your-company.atlassian.net

# For Azure DevOps:
AZURE_DEVOPS_ORG=your-org
AZURE_DEVOPS_TOKEN=your-pat-token

# For Notion:
NOTION_API_KEY=secret_xxxxxxxxxxxxx
```

### 1.3 Run Agents Setup

```bash
bun run agents:setup
```

**Prompts**:
- Select real TMS (Jira, Azure, Notion, GitHub)
- Enter credentials
- Create TMS Systempter configuration

---

## Step 2: Re-Run Discovery (Real TMS Mode)

```bash
# CRITICAL: Run WITHOUT --fictional-mode flag
bun run project:discover

# Output:
# - .context/discovery-manifest.json (fictional_hu_mode: false)
# - .context/business/business-feature-map.md (@fictional markers removed)
# - .context/business/business-data-map.md (unchanged)
# - .context/business/business-api-map.md (unchanged)
# - .context/master-test-plan.md (with real epic keys)
```

**What changed**:
- `discovery-manifest.json` now has `fictional_hu_mode: false`
- Feature map removes `@fictional('ID')` markers
- Real Story keys from TMS are now available

---

## Step 3: Migrate Fictional Test Results to TMS

### 3.1 Review Existing Results

```bash
cat .context/business/fictional-test-results.md
```

**Format**:
```
| HU_ID | Title | Result | Evidence |
|-------|-------|--------|----------|
| @fictional('PROJ-001') | User Login | PASS | login_flow.png |
```

### 3.2 Map Fictional IDs to Real Story Keys

For each fictional story, find/create corresponding Story in TMS:

```bash
# Example: @fictional('PROJ-001') mapped to REAL-123

cat << 'EOF' > .context/business/migration-mapping.csv
fictional_id,real_story_key,title
@fictional('PROJ-001'),REAL-123,User Authentication
@fictional('PROJ-002'),REAL-124,Data Export
@fictional('PROJ-003'),REAL-125,Payment Processing
EOF
```

### 3.3 Migrate Test Results

For each mapped story, manually update TMS:

```bash
# For Story REAL-123:
bun run jira:sync-issues get REAL-123

# Manually add comment to Story with results:
# ```
# ## Prior Test Results (Fictional HU Phase)
# - Status: PASS
# - Evidence: login_flow.png
# - Date: 2026-08-31
# - Note: Tested in fictional mode; ready for formal testing
# ```

# Repeat for each story
```

**Alternative**: Use sprint-testing to formally re-test each story:

```bash
# Once stories are in Jira and ready for QA:
bun run sprint-testing REAL-123
# (This will create ATP/ATR, overwriting fictional results)
```

---

## Step 4: Update Skill Invocations

Replace all `@fictional()` invocations with real Story keys:

### OLD (Fictional Mode)
```bash
bun run shift-left-testing @fictional('PROJ-001') @fictional('PROJ-002')
bun run sprint-testing @fictional('PROJ-001')
bun run test-documentation @fictional('PROJ-001')
```

### NEW (Real TMS Mode)
```bash
bun run shift-left-testing REAL-100 REAL-101 REAL-102
bun run sprint-testing REAL-100
bun run test-documentation REAL-100
```

---

## Step 5: Verify TMS Integration

### 5.1 Run Setup-Doctor

```bash
bun run setup-doctor
```

**Expected**: All Jira/Azure/Notion checks pass.

### 5.2 Test Skill with Real TMS

```bash
# Try shift-left testing on a real Story:
bun run shift-left-testing REAL-100

# Verify in TMS:
# - Story transitioned to "Shift-Left QA" state
# - ATP field populated with outlines
# - Comments added to Story

# If any steps fail → see troubleshooting below
```

---

## Step 6: Archive Fictional Artifacts

```bash
# Move fictional results to history:
mkdir -p .context/.archive/fictional-phase-2026-08
mv .context/business/fictional-test-results.md .context/.archive/fictional-phase-2026-08/
mv .context/business/fictional-hu-log.md .context/.archive/fictional-phase-2026-08/
mv .context/business/fictional-analysis-log.md .context/.archive/fictional-phase-2026-08/

# Keep migration mapping for reference:
mv .context/business/migration-mapping.csv .context/.archive/fictional-phase-2026-08/

# Commit:
git add .context/.archive/fictional-phase-2026-08/
git commit -m "chore: archive fictional HU phase, migrated to real TMS"
```

---

## Step 7: Repoint All CI/Automation

If CI workflows reference fictional stories:

### 7.1 Update GitHub Actions Workflows

```bash
# Find references:
grep -r "@fictional" .github/workflows/

# Replace with real Story keys or epic-based queries:
# OLD: bun run test-automation @fictional('PROJ-001')
# NEW: bun run test-automation REAL-100
```

### 7.2 Update Test Suites

```bash
# If regression suite references fictional stories:
grep -r "@fictional" tests/ scripts/

# Replace with real test case IDs or new test structure
```

---

## Step 8: Update Documentation

### 8.1 Update README

```bash
# If README had fictional HU setup instructions:
# - Remove "Fictional HU Mode" section (optional, keep for reference)
# - Add "Real TMS Integration" section with Jira/Azure/Notion details
```

### 8.2 Update Skill Docs

```bash
# If you documented how to run with fictional stories:
# .context/business/skill-dependency-map.md
# .agents/skills/*/SKILL.md (shift-left-testing, sprint-testing, etc.)

# Update examples:
# @fictional('PROJ-001') → REAL-100
```

---

## Troubleshooting

### Issue: "TMS credentials invalid after migration"

**Cause**: Credentials in `.env` wrong or token expired.

**Fix**:
```bash
# Regenerate token in TMS:
# Jira: Settings → Security → API tokens → Create new
# Azure: DevOps Settings → Personal Access Tokens → New Token
# Notion: https://www.notion.com/my-integrations → Create new integration

# Update .env:
ATLASSIAN_API_TOKEN=new-token-here
# (or equivalent for your TMS)

# Test:
bun run jira:check  # (or setup-doctor)
```

---

### Issue: "Story not found in TMS"

**Cause**: Story key typo, or Story doesn't exist in TMS yet.

**Fix**:
```bash
# List all Stories:
bun run jira:sync-issues jql "project = {KEY} AND type = Story"

# Create missing Stories:
# Manual Jira/Azure/Notion UI, or create via API

# Update migration mapping with correct keys
```

---

### Issue: "Shift-left-testing fails with 'TMS operation skipped'"

**Cause**: Real TMS is now active; fictional HU check failed.

**Diagnosis**:
```bash
# Verify discovery-manifest.json:
cat .context/discovery-manifest.json | grep fictional_hu_mode
# Expected: "fictional_hu_mode": false

# If still true, re-run discovery:
bun run project:discover  # (no --fictional-mode flag)
```

---

### Issue: "Tests stored locally instead of TMS"

**Cause**: Skill still thinks it's in fictional mode.

**Fix**:
```bash
# Check HU_TYPE in ATP/ATS/ATR metSystemta:
cat .context/PBI/.../acceptance-test-plan.md | grep HU_TYPE
# Expected: HU_TYPE: @real (not @fictional)

# If wrong, re-run shift-left-testing:
bun run shift-left-testing REAL-100
# (This will regenerate ATP with correct HU_TYPE)
```

---

## Post-Migration Validation

### Checklist

- [ ] `discovery-manifest.json` has `fictional_hu_mode: false`
- [ ] `.env` has real TMS credentials (not fictional flags)
- [ ] `bun run setup-doctor` passes all Jira/Azure/Notion checks
- [ ] `bun run shift-left-testing REAL-100` transitions Story in TMS
- [ ] `bun run sprint-testing REAL-100` creates ATP + ATR in TMS
- [ ] `bun run test-documentation REAL-100` creates TCs in TMS
- [ ] CI/CD workflows updated to use real Story keys
- [ ] Team trained on new workflow (real TMS instead of fictional)
- [ ] Fictional phase archived under `.context/.archive/`

---

## Rolling Back (If Needed)

If migration fails critically:

```bash
# Restore fictional mode:
git checkout .env  # (if .env was committed — it shouldn't be)
echo "FICTIONAL_HU_MODE=true" >> .env

# Restore fictional artifacts:
cp -r .context/.archive/fictional-phase-2026-08/* .context/business/

# Re-run with fictional mode:
bun run project:discover --fictional-mode
bun run shift-left-testing @fictional('PROJ-001')

# Investigate TMS issue, then re-attempt migration
```

---

## Timeline Example

```
T+0:00  - Disable fictional HU, set up real TMS credentials
T+0:10  - Run agents:setup
T+0:20  - Re-run project:discover (real mode)
T+0:30  - Map fictional IDs to real Story keys
T+0:45  - Migrate test results to TMS (manual comments)
T+1:00  - Update CI/CD workflows with real Story keys
T+1:15  - Run setup-doctor, verify TMS integration
T+1:30  - Test shift-left-testing on real Story
T+1:45  - Archive fictional phase, commit
T+2:00  - Done! Ready for real TMS testing
```

---

## Reference

- **Fictional HU Schema**: `.context/business/fictional-hu-discovery-manifest-schema.md`
- **TMS Operations**: `.context/business/tms-operations-guide.md`
- **Jira Setup**: `.context/business/jira-setup-guide.md`
- **Skill Dependency Map**: `.context/business/skill-dependency-map.md`
