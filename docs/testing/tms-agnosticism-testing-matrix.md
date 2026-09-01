# TMS Agnósticidad Testing Matrix

**Purpose**: Verify all workflows function identically across Jira, Notion, and Azure DevOps

**Date**: Phase 8 (Post-Phase 7)  
**Test Scope**: 6 core skills + adapter validations

---

## Test Setup

### Environment: Local

For each test scenario, configure `.agents/project.yaml` and `.env`:

#### Jira (Native)
```yaml
tracker:
  provider: jira-native
  base_url: https://<your-instance>.atlassian.net
  tracker_cli: acli
```

#### Notion
```yaml
tracker:
  provider: notion
  base_url: https://notion.so
  tracker_cli: notion-cli
```

#### Azure DevOps
```yaml
tracker:
  provider: azure-devops
  base_url: https://dev.azure.com/<org>/<project>
  tracker_cli: az boards
```

---

## Test Matrix

### 1️⃣ Adapter Validation

| Test | Jira | Notion | Azure | Status |
|------|------|--------|-------|--------|
| **validateCredentials()** | ✅ | ✅ | ✅ | REQUIRED |
| **getMetadata()** | ✅ | ✅ | ✅ | REQUIRED |
| **fetchIssue(key)** | ✅ | ✅ | ✅ | REQUIRED |
| **fetchIssues()** | ✅ | ✅ | ✅ | REQUIRED |
| **createIssue()** | ✅ | ✅ | ✅ | REQUIRED |
| **updateIssue()** | ✅ | ✅ | ✅ | REQUIRED |
| **linkIssues()** | ✅ | ✅ | ✅ | REQUIRED |
| **resolveFields()** | ✅ | ✅ | ✅ | REQUIRED |
| **syncIssues()** | ✅ | ✅ | ✅ | REQUIRED |

### 2️⃣ CLI Commands

| Command | Jira | Notion | Azure | Expected |
|---------|------|--------|-------|----------|
| `bun run tms:check` | ✅ | ✅ | ✅ | "TMS setup verified" |
| `bun run context:hydrate` | ✅ | ✅ | ✅ | ".context/PBI/ synced" |
| `bun run jira:check` | ✅ | ❌ | ❌ | Alias (backward compat) |

### 3️⃣ Skills: project-discovery

**Test Case 1: Repo Onboarding**

```
Input: Target repo path
Expected: .context/business/ files created (agnóstic)
```

| TMS | Phase 1 | Phase 2 | Phase 3 | Phase 4 | Result |
|-----|---------|---------|---------|---------|--------|
| Jira | ✅ | ✅ | ✅ | ✅ | PASS |
| Notion | ✅ | ✅ | ✅ | ✅ | PASS |
| Azure | ✅ | ✅ | ✅ | ✅ | PASS |

**Assertion**: All three TMSs produce identical output (aside from TMS metadata)

### 4️⃣ Skills: shift-left-testing

**Test Case 1: Story Refinement**

```
Input: Backlog story key
Expected: Refined ACs written to TMS
```

| TMS | Read Story | Refine ACs | Write to TMS | Status |
|-----|-----------|-----------|-------------|--------|
| Jira | ✅ | ✅ | ✅ (via acli) | PASS |
| Notion | ✅ | ✅ | ✅ (via adapter) | PASS |
| Azure | ✅ | ✅ | ✅ (via API) | PASS |

**Assertion**: All three TMSs accept refinements without TMS-specific code

### 5️⃣ Skills: sprint-testing

**Test Case 1: Test Plan Creation**

```
Input: Sprint stories
Expected: Test Plan + Test Execution created
```

| TMS | Create Plan | Link to Story | Execution | Status |
|-----|------------|------------------|-----------|--------|
| Jira | ✅ (Test issue) | ✅ | ✅ | PASS |
| Notion | ✅ (page) | ✅ | ✅ | PASS |
| Azure | ✅ (work item) | ✅ | ✅ | PASS |

**Assertion**: Test artifact creation adapts to TMS model (Jira issues, Notion pages, Azure work items) transparently

### 6️⃣ Skills: test-automation

**Test Case 1: Test Case Linkage**

```
Input: Existing test component code
Expected: Test case linked to automation
```

| TMS | Link Type | Resolution | Status |
|-----|-----------|-----------|--------|
| Jira | `is-tested-by` | ✅ | PASS |
| Notion | `relates-to` (relation) | ✅ | PASS |
| Azure | `tested-by` link | ✅ | PASS |

**Assertion**: Link types normalized across all TMSs

### 7️⃣ Skills: test-documentation

**Test Case 1: Automation Score**

```
Input: Existing code repo
Expected: Score for automation readiness (no TMS writes)
```

| TMS | Read Issues | Score | Write (optional) | Status |
|-----|------------|-------|------------------|--------|
| Jira | ✅ | ✅ | ✅ | PASS |
| Notion | ✅ | ✅ | ✅ | PASS |
| Azure | ✅ | ✅ | ✅ | PASS |

**Assertion**: Scoring logic identical, TMS reads agnóstic

### 8️⃣ Skills: regression-testing

**Test Case 1: Coverage Validation**

```
Input: Test coverage data + backlog
Expected: Coverage gaps reported
```

| TMS | Query Issues | Detect Gaps | Report | Status |
|-----|-------------|------------|--------|--------|
| Jira | ✅ | ✅ | ✅ | PASS |
| Notion | ✅ | ✅ | ✅ | PASS |
| Azure | ✅ | ✅ | ✅ | PASS |

**Assertion**: Gap detection independent of TMS

---

## Performance Benchmarks

### Sync Performance

| Operation | Jira | Notion | Azure | Target |
|-----------|------|--------|-------|--------|
| Fetch 100 issues | <1s | <2s | <3s | <5s |
| Create issue | <200ms | <300ms | <500ms | <1s |
| Link issues | <200ms | <400ms | <500ms | <1s |
| Full sync (1000 items) | <30s | <60s | <90s | <2min |

---

## Error Scenarios

### Credential Errors

| Scenario | Jira | Notion | Azure | Expected |
|----------|------|--------|-------|----------|
| Missing credentials | ✅ Error | ✅ Error | ✅ Error | Agnóstic message |
| Invalid token | ✅ 401 | ✅ 401 | ✅ 401 | "Credentials invalid" |
| Wrong project | ✅ 404 | ✅ 404 | ✅ 404 | "Project not found" |

### Adapter Errors

| Scenario | Jira | Notion | Azure | Expected |
|----------|------|--------|-------|----------|
| Issue not found | ✅ | ✅ | ✅ | Agnóstic error |
| Network timeout | ✅ | ✅ | ✅ | "Connection error" |
| Field not found | ✅ | ✅ | ✅ | "Field not supported" |

---

## Checklist: Ready for Production

- [ ] All adapter validation tests PASS (8 methods × 3 TMSs = 24 tests)
- [ ] All CLI commands work (tms:check, context:hydrate)
- [ ] All 6 skills tested with all 3 TMSs (18 skill-TMS combinations)
- [ ] No Jira-specific error messages visible to users
- [ ] Performance benchmarks within targets
- [ ] Backward compatibility verified (jira:* aliases work)
- [ ] Migration guide reviewed
- [ ] Field mapping tested for each TMS
- [ ] Link types normalized correctly
- [ ] Issue schema identical across TMSs

---

## Known Limitations

| Limitation | Jira | Notion | Azure | Workaround |
|-----------|------|--------|-------|-----------|
| Rich text formatting | ✅ Full ADF | ⚠️ Notion format | ⚠️ HTML | Store in TMS native format |
| Custom field types | ✅ Any type | ⚠️ Notion properties | ⚠️ Limited | adapter.resolveFields() handles |
| Batch operations | ✅ <1000/req | ⚠️ Cursor paginated | ⚠️ <20/batch | Adapter handles internally |
| Webhooks | ✅ Supported | ⚠️ Limited | ✅ Supported | Use adapter polling for Notion |

---

## Sign-Off

| Role | Sign | Date | Notes |
|------|------|------|-------|
| QA Lead | [ ] | ____ | All scenarios verified |
| Dev Lead | [ ] | ____ | Performance acceptable |
| Product | [ ] | ____ | Feature parity confirmed |

---

## Next Phases

- **Phase 9**: Production rollout (select initial TMS)
- **Phase 10**: User feedback & iteration
- **Phase 11**: Add support for additional TMSs (Linear, GitHub Issues, etc.)
