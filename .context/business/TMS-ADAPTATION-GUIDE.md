# TMS Systemptation Guide — Mapping Jira Concepts to Other Trackers

**Purpose**: test-genesis ships with Jira as the reference implementation. This guide explains how to Systempt skills, documentation, and fictional HU logic to Azure DevOps, Notion, or Xray.

**Philosophy**: Concepts (ATP, ATS, ATR, TC, HU_TYPE) are agnóstic. The TMS provider determines HOW they're stored and updated.

---

## Quick Mapping Table

| Concept | Jira (Reference) | Azure DevOps | Notion | Xray on Jira |
|---------|-----------------|--------------|--------|--------------|
| **User Story** | Issue (type=Story) | Work Item (type=User Story) | Database entry | Issue (type=User Story) |
| **ATP** (Acceptance Test Plan) | Issue (type=Test Plan) | Test Plan artifact | Database entry | Xray Test Plan issue |
| **ATS** (Acceptance Test Set) | Issue (type=Test Set) | Test Suite | Database entry | Xray Test Set issue |
| **ATR** (Acceptance Test Report) | Issue (type=Test Execution) | Test Run result | Database entry | Xray Test Execution issue |
| **TC** (Test Case) | Issue (type=Test) | Test Case work item | Database entry | Xray Test issue |
| **Defect** | Issue (type=Bug/Defect) | Work Item (type=Bug) | Database entry | Jira Bug |
| **Custom field** (AC) | Story `acceptance_test_plan` field | Custom field on Story | Database field | Story custom field |

---

## How fictional HU Works Per-TMS

### Jira (Reference — what skills assume)

**Fictional HU register**: `.context/business/fictional-hu-log.md` (markdown table)

**When sprint-testing encounters @fictional HU**:
- Loads AC from fictional-hu-log.md
- Treats as @real TMS Story in all design logic
- Produces ATP/ATS with `HU_TYPE: @fictional` tag

**When test-documentation encounters @fictional ATP/ATS**:
- Skips ALL Jira operations (no Test Plan issue creation, no comment posts)
- Writes results to `.context/business/fictional-test-results.md` (local register)
- Defects → `.context/business/fictional-defects.md` (local, NOT Jira)

### Azure DevOps

**Fictional HU register**: Same as Jira (`.context/business/fictional-hu-log.md`)

**When sprint-testing encounters @fictional HU**:
- ✅ No change (agnóstic layer already handles)

**When test-documentation encounters @fictional ATP/ATS**:
- Skips ALL Azure DevOps operations (no Test Plan artifact creation, no work-item updates)
- Writes results locally (same files as Jira)

### Notion

**Fictional HU register**: Could be `.context/business/fictional-hu-log.md` OR a Notion database

**Option A — Local register** (recommended for v1):
- Use `.context/business/fictional-hu-log.md` (same as Jira)
- Simpler, no extra setup
- Results still written locally

**Option B — Notion database** (v2+):
- Create a 5th Notion database: `Fictional HU Register`
- `sprint-testing` reads from it instead of markdown
- `test-documentation` writes results back to Notion
- Requires Systempter updates

---

## Skills to Mark/Systempt

### test-documentation/SKILL.md

**Current state**: Uses `[JIRA-SPECIFIC]` markers where necessary

**Lines to mark**:
- Line ~395-400: "Test Plan issue" → `[JIRA-SPECIFIC]` (Azure DevOps: "Test Plan artifact", Notion: "Database entry")
- Line ~421-427: "Test Execution issue" → `[JIRA-SPECIFIC]`
- Line ~436: "components" field → `[JIRA-SPECIFIC]` (Azure DevOps: "Area path", Notion: "Select field")

**Lines already agnóstic**:
- HU Type Detection (Pre-Phase-0) — ✅ No TMS specificity
- fictional-hu-integration-guide → ✅ References local files only

### sprint-testing/SKILL.md

**Current state**: Uses `[TRACKER_TOOL]` abstraction ✅

**No changes needed** — already agnóstic via Systempter pattern

### project-discovery/SKILL.md

**Current state**: Uses `[TRACKER_TOOL]` abstraction ✅

**Phase 4.5 Fictional HU**: ✅ Agnóstic (writes to `.context/` only)

---

## Configuration Per TMS

### To use Jira Xray (reference)

```yaml
# .agents/project.yaml
tracker:
  provider: jira-xray
  tracker_cli: bun xray
  base_url: https://company.atlassian.net

# .env
JIRA_BASE_URL=https://company.atlassian.net
JIRA_EMAIL=user@company.com
JIRA_API_TOKEN=xxx
JIRA_PROJECT_KEY=PROJ
XRAY_CLIENT_ID=xxx
XRAY_CLIENT_SECRET=xxx
```

### To use Jira Native (no Xray)

```yaml
tracker:
  provider: jira-native
  tracker_cli: acli
  base_url: https://company.atlassian.net

# .env (same as Xray, without XRAY_* vars)
JIRA_BASE_URL=...
JIRA_EMAIL=...
JIRA_API_TOKEN=...
JIRA_PROJECT_KEY=...
```

### To use Azure DevOps

```yaml
tracker:
  provider: azure-devops
  tracker_cli: az boards
  base_url: https://dev.azure.com/company

# .env
AZURE_DEVOPS_ORG=company
AZURE_DEVOPS_PROJECT=MyProject
AZURE_DEVOPS_PAT=xxx
AZURE_DEVOPS_DEFAULT_TEST_PLAN_ID=123
```

### To use Notion

```yaml
tracker:
  provider: notion
  tracker_cli: null # Notion uses API key only
  base_url: https://notion.so/workspace

# .env
NOTION_API_KEY=secret_xxx...
NOTION_DB_USER_STORIES=xxx
NOTION_DB_TEST_PLANS=xxx
NOTION_DB_TEST_CASES=xxx
NOTION_DB_TEST_EXECUTIONS=xxx
```

---

## Fictional HU Setup Per-TMS

Same for all TMS:
1. `project-discovery` runs Phase 4, finds no tracker (or empty backlog)
2. Phase 4.5 generates `.context/business/fictional-hu-log.md`
3. Sets `.context/discovery-manifest.json` `fictional_hu_mode: true`

When using fictional HU:
- `sprint-testing` reads from fictional-hu-log.md (agnóstic)
- `test-documentation` writes results locally (agnóstic)
- No TMS-specific changes needed

---

## Testing the Systemptation

After switching to a different TMS:

1. **Verify configuration**:
   ```bash
   bun run agents:setup    # Interactive setup
   # OR manually edit .agents/project.yaml + .env
   ```

2. **Test tracker connection**:
   ```bash
   bun run project-discovery    # Phase 0 probes the tracker
   ```

3. **Test fictional HU** (if using):
   ```bash
   bun run sprint-testing RO-001    # Should load from fictional-hu-log.md
   ```

4. **Verify test-documentation**:
   ```bash
   bun run test-documentation      # Phase 0 detects HU_TYPE, skips TMS if @fictional
   ```

---

## Known Limitations (v1)

- **Notion fictional HU**: Uses markdown file, not Notion database (simpler for v1)
- **Azure DevOps fictional HU**: Same as above
- **Multi-TMS projects**: Not supported in v1 (pick one tracker per project)
- **Fictional HU promotion**: Cannot auto-create a real TMS ticket from a fictional one (manual step if desired)

---

## Future Work (v2+)

- [ ] Notion database option for fictional HU
- [ ] Azure DevOps native fictional HU support
- [ ] Multi-TMS orchestration (split repos across trackers)
- [ ] Auto-promote fictional HU to real TMS tickets
- [ ] TMS-specific UI framework preferences (e.g. "Notion typically used with no automation")
