# TMS Agnósticidad Migration Guide

**Date**: 2026-09-01 (Post-Phase 5)  
**Scope**: Users migrating from Jira-only to multi-TMS support  
**Timeline**: Zero downtime; backward compatible

---

## Quick Start

### For Jira Users (No Changes Required)

Your current workflow continues to work **exactly as before**:

```bash
# These commands still work (aliases to agnóstic versions):
bun run jira:check                          # → bun run tms:check
bun run jira:sync-issues get <KEY>          # → bun run context:hydrate (agnóstic)
bun run jira:sync-fields                    # → still Jira-specific (advanced)
```

### For Notion/Azure Users (New!)

```bash
# Configure your TMS in .agents/project.yaml:
tracker:
  provider: notion              # or: azure-devops, jira-native, jira-xray
  base_url: https://...
  tracker_cli: notion-cli       # or: az boards, acli

# Run the same scripts (now agnóstic):
bun run tms:check                           # Validates Notion/Azure instead of Jira
bun run context:hydrate                     # Syncs from your TMS (automatic!)
```

---

## What Changed

### Old (Jira-Only) Approach

```
.agents/project.yaml:
  issue_tracker:
    atlassian_url: https://...
    tms_cli: acli

.env:
  ATLASSIAN_EMAIL=...
  ATLASSIAN_API_TOKEN=...

Commands:
  bun run jira:check              (Jira-hardcoded)
  bun run jira:sync-issues        (Jira REST API)
  bun run context:hydrate         → sync-jira-issues.ts
```

### New (Agnóstic) Approach

```
.agents/project.yaml:
  tracker:
    provider: notion              (or: jira-native, jira-xray, azure-devops)
    base_url: https://...
    tracker_cli: notion-cli       (auto-detected from provider)

.env:
  NOTION_API_TOKEN=...            (or ATLASSIAN_EMAIL, AZURE_DEVOPS_PAT)
  NOTION_DATABASE_ID=...

Commands:
  bun run tms:check               (agnóstic to any TMS)
  bun run tms:sync-issues         (calls adapter, which calls appropriate API)
  bun run context:hydrate         → sync-issues.ts → adapter.syncIssues()
```

---

## Migration Path

### Option 1: Stay on Jira (Recommended for Now)

**If you're happy with Jira**, no action needed. Everything works:

```yaml
# .agents/project.yaml
tracker:
  provider: jira-native          # or jira-xray for Xray
  base_url: https://your-jira.atlassian.net
```

Your `bun run jira:*` commands remain aliases and work identically.

### Option 2: Switch to Notion

**Prerequisites**:
1. Create a Notion workspace with an issues database
2. Get Notion API credentials:
   - Visit https://www.notion.so/my-integrations
   - Create a new integration, get the token
   - Add integration to your database
   - Get the database ID from the URL

**Steps**:
```bash
# 1. Update .env
export NOTION_API_TOKEN="secret_..."
export NOTION_DATABASE_ID="123abc..."

# 2. Update .agents/project.yaml
tracker:
  provider: notion
  base_url: https://notion.so
  tracker_cli: notion-cli

# 3. Validate setup
bun run tms:check                   # Should succeed

# 4. Sync existing issues (first-time setup)
bun run context:hydrate             # Fetches all Notion pages → .context/PBI/
```

### Option 3: Switch to Azure DevOps

**Prerequisites**:
1. Create an Azure DevOps project
2. Get Azure credentials:
   - Visit https://dev.azure.com/<ORG>/_usersSettings/tokens
   - Create a Personal Access Token (PAT)
   - Grant "Work Items (Read & Write)" scope

**Steps**:
```bash
# 1. Update .env
export AZURE_DEVOPS_ORG="your-org"
export AZURE_DEVOPS_PAT="secret_..."
export AZURE_DEVOPS_PROJECT="your-project"

# 2. Update .agents/project.yaml
tracker:
  provider: azure-devops
  base_url: https://dev.azure.com/<ORG>/<PROJECT>
  tracker_cli: az boards

# 3. Validate setup
bun run tms:check                   # Should succeed

# 4. Sync existing items
bun run context:hydrate             # Fetches all work items → .context/PBI/
```

---

## Backward Compatibility

### What's Preserved

| Command | Old | New | Status |
|---------|-----|-----|--------|
| `bun run jira:check` | `check-jira-setup.ts` | → `tms:check` | ✅ Alias works |
| `bun run jira:sync-issues` | `sync-jira-issues.ts` | → `tms:sync-issues` | ✅ Alias works |
| `bun run context:hydrate` | `sync-jira-issues.ts` | → `sync-issues.ts` | ✅ Same result |
| Skills (project-discovery, etc.) | `/acli` tool | → adapter | ✅ Same logic |
| Field resolution | hardcoded IDs | → `adapter.resolveFields()` | ✅ Transparent |

### What's Different

| Aspect | Old | New | Notes |
|--------|-----|-----|-------|
| Tool loading | `/acli`, `/xray-cli` | None (adapter internal) | Skills don't load tools anymore |
| Credentials | Jira-only | TMS-agnóstic | Different env vars per TMS |
| Config structure | `issue_tracker:` | `tracker:` | Single source of truth |
| Jira-specific scripts | `jira:sync-fields`, `jira:sync-workflows` | Still exist | For advanced Jira users |

---

## Testing Your Migration

### 1. Validate Setup
```bash
bun run tms:check
# Should output:
# ✅ TMS Provider: notion (or your chosen TMS)
# ✅ Instance URL: https://notion.so
# ✅ Credentials valid
```

### 2. Sync Test
```bash
bun run context:hydrate
# Should output:
# 🔄 TMS Sync — Provider: notion
# ⏳ Syncing issues from notion...
# 📊 Sync Results:
#    ✅ Fetched: N issues
#    ➕ Created: N cache files
```

### 3. Run a Skill
```bash
# Skills now work with any TMS:
# project-discovery, shift-left-testing, etc.
# No changes to skill invocation — they auto-detect TMS from config
```

---

## Troubleshooting

### Error: "No TMS provider configured"
**Cause**: `tracker.provider` not set in `.agents/project.yaml`  
**Fix**:
```bash
bun run agents:setup    # Interactive setup wizard
```

### Error: "TMS credentials invalid"
**Cause**: Wrong `.env` variables for your TMS  
**Fix**: Verify you set the correct credentials:

```bash
# For Notion:
echo $NOTION_API_TOKEN   # Should be set
echo $NOTION_DATABASE_ID # Should be set

# For Azure:
echo $AZURE_DEVOPS_ORG   # Should be set
echo $AZURE_DEVOPS_PAT   # Should be set
echo $AZURE_DEVOPS_PROJECT # Should be set

# For Jira:
echo $ATLASSIAN_EMAIL     # Should be set
echo $ATLASSIAN_API_TOKEN # Should be set
```

### Error: "Unknown TMS provider: <name>"
**Cause**: Typo in `tracker.provider`  
**Fix**: Use one of: `jira-native`, `jira-xray`, `notion`, `azure-devops`

### Skill output mentions Jira APIs
**Cause**: Stale skill cache  
**Fix**: Restart your session or clear `.session/` cache

---

## FAQ

### Q: Can I switch TMSs mid-project?

**A**: Yes, but you'll need to re-sync:

```bash
# 1. Update .agents/project.yaml (tracker.provider)
# 2. Update .env (new TMS credentials)
# 3. Run bun run context:hydrate (re-syncs from new TMS)
# 4. Story IDs may differ (revalidate if needed)
```

Recommend: Keep the old TMS accessible during transition.

### Q: Will my Jira scripts break?

**A**: No. `bun run jira:*` commands remain as aliases and work exactly as before.

### Q: What about Xray Test Plans?

**A**: Xray-specific operations are handled by the `jira-xray` adapter.

```yaml
tracker:
  provider: jira-xray    # Not just jira-native
```

### Q: Do I need to update my skills?

**A**: No. Skills are already refactored to use the adapter pattern. They auto-detect your TMS from `.agents/project.yaml`.

### Q: What if my TMS isn't supported?

**A**: Supported: Jira (native + Xray), Notion, Azure DevOps

Others (Linear, GitHub Issues, ClickUp) would need adapter implementations. See `.agents/adapters/` for the interface to implement.

---

## What's Next

After migration:

1. **Test all workflows** with your TMS:
   - project-discovery (onboarding)
   - shift-left-testing (refinement)
   - sprint-testing (execution)
   - test-automation (coding)
   - test-documentation (scoring)
   - regression-testing (coverage)

2. **Feedback**: Report issues or feature requests for your TMS adapter

3. **Iterate**: As adapters mature, more TMS-specific features may be added

---

## Contact & Support

- **Adapter Issues**: Check `.agents/adapters/<tms>/` for implementation details
- **TMS Setup Help**: Run `bun run agents:setup --help`
- **General Questions**: See `.agents/skills/agentic-qa-core/references/adapter-usage.md`
