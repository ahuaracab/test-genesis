# Jira-Specific Scripts (Deprecated for TMS Agnosticism)

**NOTE**: These scripts are **Jira-only** and hardcoded to Jira REST APIs. They are retained for backward compatibility with existing Jira-native projects, but **should NOT be used for Notion, Azure DevOps, or other TMS providers**.

## Affected Scripts

| Script | Purpose | Status | Alternative |
|--------|---------|--------|-------------|
| `sync-jira-issues.ts` | Sync Jira issues to `.context/PBI/` | Deprecated for non-Jira | `sync-issues.ts` (provider-agnóstic) |
| `sync-jira-fields.ts` | Sync Jira custom field catalog | Jira-only | Use adapter.getAllFields() |
| `sync-jira-workflows.ts` | Sync Jira workflow catalog | Jira-only | Provider-specific workflow resolver |
| `sync-jira-components.ts` | Sync Jira components | Jira-only | Adapter pattern (not yet impl.) |
| `sync-jira-link-types.ts` | Sync Jira link type catalog | Jira-only | Adapter pattern (not yet impl.) |

## How to Migrate to TMS-Agnóstic Scripts

### For Jira Users
If you're using Jira, use the agnóstic scripts which work identically:
```bash
# OLD (Jira-specific)
bun run jira:sync-issues

# NEW (TMS-agnóstic, works for all providers)
bun run tms:sync-issues
```

### For Notion / Azure DevOps Users
**DO NOT use any `sync-jira-*.ts` scripts.** These will fail because they hardcode Jira API calls.

Instead, use:
```bash
# Universal sync script (auto-detects provider from .env)
bun run tms:sync-issues
```

## Setup Scripts

Two setup validators exist:

| Script | Scope | Status |
|--------|-------|--------|
| `check-jira-setup.ts` | Jira-specific (validates Jira credentials + instance) | Deprecated for non-Jira |
| `check-tms-setup.ts` | **TMS-agnóstic** (works for all 4 providers) | ✅ Use this |

## Migration Deadline

**These Jira-specific scripts are DEPRECATED as of 2026-08-31** and will be removed in a future release. If you're still using them for Jira, migrate to `sync-issues.ts` and `check-tms-setup.ts` now.

For issues or questions, see `.agents/skills/agentic-qa-core/references/adapter-usage.md`.
