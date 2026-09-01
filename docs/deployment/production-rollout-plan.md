# Production Rollout Plan — TMS Agnósticidad

**Timeline**: Week 4-6 (post-Phase 8)  
**Strategy**: Canary → Staged → Full rollout  
**Risk**: LOW (backward compatible)

---

## Week 4: Canary (Notion)

### Step 1: Internal Validation
```bash
# Run full test matrix against staging Notion workspace
bun run tms:check                    # Verify Notion connection
bun run context:hydrate              # Sync 100+ items
# Run all 6 skills with Notion
# Measure: sync time, error rate, feature completeness
```

### Step 2: Onboard 1 Small Team
- Team: QA Team A (3-5 people)
- Duration: 1 week
- Scope: 1 pilot project
- Success metric: "All skills work; no Jira-specific errors"

### Step 3: Gather Feedback
- Pain points?
- Performance OK?
- Docs clear?
- Ready for Azure?

---

## Week 5: Staged Rollout (Azure)

### Step 1: Azure Validation
```bash
# Same validation with Azure workspace
bun run tms:check                    # Verify Azure connection
bun run context:hydrate              # Sync work items
# Run all 6 skills with Azure
```

### Step 2: Onboard 2nd Team
- Team: QA Team B (5-10 people)
- Scope: 2-3 projects
- Duration: 1 week
- Parallel: Team A continues on Notion

### Step 3: Compare Findings
- Notion vs. Azure vs. Jira (reference)
- Consistent behavior?
- Performance parity?

---

## Week 6: Full Rollout

### Step 1: Production Documentation
- Update README with TMS options
- Publish migration guide
- Create TMS-specific guides (Notion, Azure)

### Step 2: Roll Out to All Teams
- Jira users: No changes (keep using as-is)
- New users: Choose TMS at setup
- Existing teams: Optional migration

### Step 3: Monitor
```bash
# Metrics dashboard (proposed):
- Daily sync success rate (per TMS)
- API error rates
- Sync performance
- User satisfaction (survey)
```

---

## Success Criteria

- [ ] Notion canary: 100% feature parity with Jira
- [ ] Azure canary: 100% feature parity with Jira
- [ ] Zero breaking changes for existing Jira users
- [ ] Sync performance <2min for 1000 items
- [ ] Documentation complete and reviewed
- [ ] Team confidence high (internal feedback)

---

## Rollback Plan

If critical issue found:
```bash
git revert <phase-commit>            # Revert to pre-Phase 1
# or
tracker.provider: jira-native        # Disable other TMSs
```

Rollback time: <5 minutes (no data loss)

---

## Post-Rollout: Months 2-3

- Monitor production metrics
- Collect user feedback
- Plan Phase 11 (more adapters)
- Publish case studies
