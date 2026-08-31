# Fictional HU Integration & discovery-manifest.json Schema

**For**: Teams testing without a real TMS (no Jira, Azure, Notion, GitHub)  
**Purpose**: Understand how the framework generates synthetic test stories from code

---

## What is a Fictional HU?

**Fictional HU** = Synthetic User Story auto-generated from code + critical flows, when real TMS unavailable.

**When to use**:
- ✅ Testing existing codebase (no backlog tickets)
- ✅ Proof-of-concept before TMS integration
- ✅ Brownfield project with no AC documentation
- ❌ Real TMS available (use real stories instead)

---

## How It Works: 3-Flow Model

### Flow 1: Fictional HU (Code Only)
```
Existing Code + Critical Flows
    ↓
project-discovery Phase 4.5 (fictional HU generation)
    ↓
@fictional('PROJ-001') markers in business-feature-map.md
    ↓
sprint-testing uses synthetic AC (from code analysis)
    ↓
Test results written locally (.context/business/fictional-test-results.md)
    ↓
NO TMS updates (can't update non-existent tickets)
```

### Flow 2: Real HU, No Code
```
TMS Story (no implementation yet)
    ↓
shift-left-testing (refine ACs)
    ↓
Optional manual QA (if code exists)
    ↓
Hand off to development
```

### Flow 3: Real HU + Code
```
TMS Story + Implementation
    ↓
shift-left-testing (pre-sprint AC refinement)
    ↓
sprint-testing (manual QA with TMS updates)
    ↓
test-documentation (formal TC in TMS)
    ↓
test-automation (code)
    ↓
regression-testing (suite)
```

---

## Setup: Enable Fictional HU Mode

### Step 1: Run Discovery

```bash
bun run project:discover --fictional-mode

# Output:
# .context/discovery-manifest.json (with fictional_hu_mode: true)
# .context/business/fictional-hu-log.md (registry of synthetic stories)
# .context/business/business-feature-map.md (@fictional markers added)
```

### Step 2: Check discovery-manifest.json

After discovery, verify this file exists:

```bash
cat .context/discovery-manifest.json
```

**You should see**:
```json
{
  "version": "1.0",
  "fictional_hu_mode": true,
  "discovered_repos": [
    {
      "name": "my-project",
      "path": "/path/to/repo",
      "commit": "abc123def456",
      "stack": "Python/FastAPI + React",
      "fictional_stories_generated": 3,
      "story_ids": ["@fictional('PROJ-001')", "@fictional('PROJ-002')", "@fictional('PROJ-003')"]
    }
  ]
}
```

### Step 3: Review Fictional HU Log

```bash
cat .context/business/fictional-hu-log.md
```

**Expected format**:
```markdown
# Fictional HU Log — Auto-Generated from Code Analysis

| ID | Feature | AC | Source |
|----|---------|----|----|
| @fictional('PROJ-001') | User Login | User can log in with email + password | auth/login.py:45-78 |
| @fictional('PROJ-002') | Order Processing | Order moves from pending to shipped | orders/models.py:120-200 |
```

---

## discovery-manifest.json Full Schema

**Location**: `.context/discovery-manifest.json`

```json
{
  "version": "1.0",
  "discovery_date": "2026-09-01T10:30:00Z",
  "fictional_hu_mode": true,  // ← CRITICAL: tells all skills "use fictional flow"
  "discovered_repos": [
    {
      "name": "backend",
      "path": "/path/to/backend",
      "commit": "abc123def456",
      "last_discovered": "2026-09-01T10:30:00Z",
      "stack": {
        "language": "Python",
        "framework": "FastAPI",
        "database": "PostgreSQL",
        "testing_framework": "pytest"
      },
      "fictional_stories_generated": 5,
      "story_ids": [
        "@fictional('BACKEND-001')",
        "@fictional('BACKEND-002')"
      ],
      "critical_flows": [
        "User authentication",
        "Order processing",
        "Payment integration"
      ]
    }
  ]
}
```

### Schema Definition

| Field | Type | Required | Purpose |
|-------|------|----------|---------|
| `version` | string | ✅ | Version of manifest format (for future migrations) |
| `fictional_hu_mode` | boolean | ✅ | **SET TO TRUE TO ENABLE FICTIONAL HU** |
| `discovered_repos` | array | ✅ | List of analyzed repositories |
| `discovered_repos[].name` | string | ✅ | Short name of repo (e.g., "backend", "frontend") |
| `discovered_repos[].path` | string | ✅ | Absolute path to repo on disk |
| `discovered_repos[].commit` | string | ✅ | Git commit hash (for diff-on-rediscovery) |
| `discovered_repos[].stack` | object | ✅ | Language, framework, DB, test tools |
| `discovered_repos[].fictional_stories_generated` | number | ✅ | Count of @fictional() IDs created |
| `discovered_repos[].story_ids` | array | ✅ | List of `@fictional('ID')` markers |
| `discovered_repos[].critical_flows` | array | ✅ | End-to-end scenarios (for TC planning) |

---

## Using Fictional HU in Skills

### In `project-discovery`:

```bash
bun run project:discover --fictional-mode

# Phase 4.5 (new): Fictional HU Generation
# - Analyzes code + critical flows
# - Generates @fictional('ID') markers
# - Populates fictional-hu-log.md
# - Sets fictional_hu_mode: true in discovery-manifest.json
```

### In `sprint-testing`:

```bash
bun run sprint-testing @fictional('PROJ-001')

# HU Input Router detects:
# - discovery-manifest.json fictional_hu_mode: true
# - @fictional('PROJ-001') in fictional-hu-log.md
# - Routes to FICTIONAL path (no TMS updates)
# - Reads synthetic AC from fictional-hu-log.md
# - Writes results to .context/business/fictional-test-results.md
```

### In `test-documentation`:

```bash
bun run test-documentation @fictional('PROJ-001')

# Pre-Phase-0 HU Type Detection:
# - Reads HU_TYPE: @fictional from ATP/ATS/ATR
# - SKIPS TMS operations (no transitions, no comments)
# - Creates local TC registry (.context/business/fictional-test-cases.md)
# - Does NOT create Jira/Azure/Notion issues
```

### In `test-automation`:

```bash
bun run test-automation @fictional('PROJ-001')

# Works identically to real HU:
# - Reads ACs from fictional-hu-log.md
# - Codes tests normally
# - Records results locally
# - No TMS integration needed
```

---

## Fictional HU Workflow Example

**Day 1: Discover**
```bash
bun run project:discover --fictional-mode

# Output:
# .context/discovery-manifest.json (fictional_hu_mode: true)
# .context/business/fictional-hu-log.md
# .context/business/business-feature-map.md (@fictional markers added)
```

**Day 2: Test the first fictional story**
```bash
cat .context/business/fictional-hu-log.md
# Pick first story: @fictional('PROJ-001') — User Login

bun run sprint-testing @fictional('PROJ-001')
# ✅ Reads synthetic AC
# ✅ Executes test
# ✅ Writes results to .context/business/fictional-test-results.md
# ✅ NO TMS updates (safe, local-only)
```

**Day 3: Formalize tests**
```bash
bun run test-documentation @fictional('PROJ-001')
# ✅ Creates local TC registry
# ✅ Scores tests for automation
# ✅ Skips TMS (reads HU_TYPE: @fictional)
```

**Day 4: Automate**
```bash
bun run test-automation @fictional('PROJ-001')
# ✅ Codes the tests
# ✅ Uses same patterns as real HU
# ✅ No TMS integration needed
```

---

## Migration: Fictional → Real TMS

When you're ready to integrate a real TMS:

### Step 1: Set up TMS

```bash
bun run agents:setup
# Choose: Jira / Azure DevOps / Notion / GitHub
# Enter credentials
```

### Step 2: Re-run Discovery (TMS Mode)

```bash
bun run project:discover
# fictional_hu_mode: false (automatically)
# Creates TMS tickets for all fictional stories
# Migrates results from .context/business → TMS
```

### Step 3: Continue

All existing tests + results port over seamlessly. No changes to skill code.

---

## Limitations & Caveats

| Limitation | Impact | Workaround |
|-----------|--------|-----------|
| No real TMS ticket tracking | Can't filter by status/assignee | Use local .md files for state |
| No TMS comments | Can't create audit trail | Write markdown notes locally |
| No TMS linking | Can't link defects ↔ stories | Use backlinks in .md (manual) |
| Fictional AC may be incomplete | May miss edge cases PO would catch | Run shift-left with PO once TMS available |

---

## Troubleshooting

| Problem | Cause | Fix |
|---------|-------|-----|
| `fictional_hu_mode: false` but should be true | Discovery didn't detect --fictional-mode flag | Re-run: `bun run project:discover --fictional-mode` |
| `@fictional('ID')` not in fictional-hu-log.md | Discovery Phase 4.5 failed silently | Check discovery logs; verify critical-flows.md exists |
| Sprint-testing won't read synthetic AC | discovery-manifest.json missing or invalid JSON | Validate file: `cat .context/discovery-manifest.json` |
| Results not in fictional-test-results.md | test-documentation didn't detect HU_TYPE: @fictional | Verify ATP has HU_TYPE metSystemta; re-run sprint-testing |

---

## Reference

- **3-Flow Model**: `.context/business/qa-pipeline-flows.md`
- **Fictional HU Logic**: `.agents/skills/project-discovery/SKILL.md` (Phase 4.5)
- **HU Input Router**: `.agents/skills/sprint-testing/SKILL.md` (HU Input Router section)
- **Data Contract**: `.context/business/sprint-to-documentation-contract.md`
- **HU Type Detection**: `.agents/skills/test-documentation/SKILL.md` (Pre-Phase-0)

---

## Quick Start

```bash
# Enable fictional HU mode
bun run project:discover --fictional-mode

# Test the first story
bun run sprint-testing @fictional('PROJ-001')

# You're ready!
```

**Version**: v1.0 (2026-09-01)  
**Status**: STABLE  
**Last tested**: genesis-final v1.3 agnósticidad release
