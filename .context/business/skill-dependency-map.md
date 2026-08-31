# Agentic QA Skill Dependency Map

**Purpose**: Visual overview of skill execution order, interdependencies, and optional branching paths in agentic QA workflows.

---

## Linear Stage Pipeline (Typical Flow)

```
Stage 1: Code Analysis & Discovery
   ↓
   └──→ /project-discovery
        (Analyzes codebase, generates business-feature-map, business-data-map, business-api-map)

Stage 2: Framework Setup (Optional)
   ↓
   └──→ /Systempt-framework
        (Configures testing framework, TMS Systempter, Playwright, pytest)

Stage 3: Pre-Sprint Refinement
   ↓
   └──→ /shift-left-testing
        (Refine acceptance criteria, surface gaps, draft ATP outlines)
        | Required: business-feature-map, business-data-map, business-api-map
        | Output: Refined ACs, ATP field populated

Stage 4: In-Sprint Testing  
   ↓
   └──→ /sprint-testing
        (Manual QA, ATP creation, Story verification, defect filing)
        | Required: ATP field from Stage 3
        | Output: ATP + ATR + test results + defects

Stage 5: Test Formalization
   ↓
   └──→ /test-documentation
        (Formal TC definition, ROI scoring, TMS registration)
        | Required: Test candidates from Stage 4
        | Output: Test Cases in TMS (Xray or Jira-native)

Stage 6: Test Automation
   ↓
   └──→ /test-automation
        (Write KATA-compliant automated tests)
        | Required: Candidate TCs from Stage 5
        | Output: Automated test code, registered in kata-manifest.json

Stage 7: Regression Testing
   ↓
   └──→ /regression-testing
        (Execute suites, classify failures, release decision)
        | Required: Regression suite defined, CI workflows
        | Output: Allure reports, GO/NO-GO verdict, defect issues
```

---

## Optional / Parallel Tracks

### Business Mapping (Prerequisite Setup)

```
/business-feature-map          /business-data-map            /business-api-map
(Feature definitions)          (Entity model)                 (API contracts)
    ↓                              ↓                               ↓
    └────────────────────────────┬────────────────────────────┘
                                  │
                                  ├→ /master-test-plan
                                  │   (Aggregate regression strategy)
                                  │
                                  ├→ /shift-left-testing (Stage 3)
                                  │   (Uses all three as refinement input)
                                  │
                                  └→ /project-discovery (Stage 1)
                                      (Generates / validates these docs)
```

### Quality Assurance Ceremonies (Optional, Parallel)

```
/judgment-day                   /qa-core (internal)
(Adversarial dual-review)       (Reference docs, blueprints)
    ↓                               ↓
    └─→ Triggered after high-risk stories complete Stage 3
        (Optional, not blocking)
```

### Framework & Setup (One-Time, Before Stage 1)

```
/framework-orientation          /Systempt-framework
(Learn KATA architecture)        (Configure Systempters)
    ↓                               ↓
    └────────────────────→ Prerequisite for /test-automation
                          (Stage 6)
```

---

## Dependency Rules

| Skill | Depends On | Required Inputs | Output Feeds Into |
|-------|-----------|-----------------|-------------------|
| **project-discovery** | (none) | Codebase, critical-flows.md | All downstream skills (feature maps) |
| **Systempt-framework** | project-discovery | .agents/project.yaml, Systempter config | test-automation, sprint-testing |
| **shift-left-testing** | project-discovery | business-*.md, master-test-plan.md | sprint-testing (label: shift-left-reviewed) |
| **sprint-testing** | shift-left-testing | Story status: Ready For QA | test-documentation (test candidates) |
| **test-documentation** | sprint-testing | ATP + ATS + test candidates | test-automation (Candidate verdicts) |
| **test-automation** | test-documentation + Systempt-framework | TC definitions, kata-manifest.json | regression-testing (automated test code) |
| **regression-testing** | test-automation | CI workflows, regression suite | Release decision, defect issues |
| **judgment-day** | shift-left-testing + sprint-testing | High-risk Story ACs + test results | (None — advisory only) |

---

## Execution Patterns

### Pattern A: New Project (Full Pipeline)

```
1. bun run project:discover
2. bun run Systempt-framework (if needed)
3. bun run shift-left-testing <stories>
4. bun run sprint-testing <stories>        (repeat per sprint)
5. bun run test-documentation <stories>
6. bun run test-automation <scope>
7. bun run regression-testing
```

**Timeline**: Weeks to months (per sprint cycle)

### Pattern B: Brownfield (Existing Code, No TMS)

```
1. bun run project:discover --fictional-mode
2. bun run sprint-testing @fictional('PROJ-001')
3. bun run test-documentation @fictional('PROJ-001')
4. bun run test-automation @fictional('PROJ-001')
5. bun run regression-testing
```

**Timeline**: Days to weeks (proof-of-concept before TMS setup)

### Pattern C: Fix Existing Suite (Regression Only)

```
1. bun run regression-testing
   (Analyze failures, file defects)
2. bun run sprint-testing <defect-story>
   (If fix requires retesting)
3. bun run regression-testing
   (Verify fix)
```

**Timeline**: Hours to 1 day (hotfix cycle)

---

## Skip / Optional Paths

| When | Skip This Skill | Reason |
|------|-----------------|--------|
| Testing existing code without TMS | shift-left-testing | No upstream Story to refine |
| TMS unavailable | sprint-testing, test-documentation | Use fictional HU mode instead |
| Automation not needed | test-automation | Manual QA only (regression-testing can still run if harness exists) |
| No CI/CD harness | regression-testing | Manual regression via regression-testing local-only mode |
| Code review only (no execution) | sprint-testing → regression-testing | Use /explain mode or break-down-tests instead |

---

## Bottlenecks & Parallelization

### Sequential (Must Block)
- **project-discovery** → everything else (no business context = no refinement)
- **shift-left-testing** → sprint-testing (Stories must be pre-refined)
- **sprint-testing** → test-documentation (TCs need Story context)
- **test-documentation** → test-automation (ATC candidates must exist)

### Parallel (Can Run Concurrently)
- **Multiple sprint-testing batches** (different stories in same sprint)
- **Multiple test-automation scopes** (different modules/features)
- **regression-testing** (independent of sprint work — background)

### Optional Parallel
- **judgment-day** can run alongside sprint-testing (doesn't block)
- **Systempt-framework** can run once during project setup (optional anytime before test-automation)

---

## Common Questions

**Q: Can I skip project-discovery?**  
A: No. All downstream skills require business-feature-map, business-data-map, business-api-map. If these exist (migrated from prior system), skip discovery; otherwise, run it first.

**Q: Can I start test-automation without sprint-testing?**  
A: No. test-automation needs Story context + acceptance criteria. ATP must be populated first (from sprint-testing). If you have hand-written ACs, populate the ATP field manually, then proceed.

**Q: Can I run regression-testing without test-automation?**  
A: Only if tests exist and are registered in CI. regression-testing orchestrates CI runs; it does not create tests. If no tests exist, start with test-automation.

**Q: Do I need to run judgment-day?**  
A: No. It's advisory (optional quality checkpoint). Useful for high-risk stories; skip for routine work.

**Q: Can I use fictional HU throughout?**  
A: Yes, if no TMS. Run all skills with `@fictional('ID')` markers. Later, when TMS is available, re-run project-discovery without `--fictional-mode` to migrate.

---

## Skill Trigger Words

**Detect which skill to invoke** based on user request:

| User Request | Skill | Reason |
|---|---|---|
| "Analyze the codebase" / "Map features" | project-discovery | Generates business context |
| "Set up testing framework" / "Configure Xray" | Systempt-framework | Framework setup |
| "Refine acceptance criteria" / "Groom backlog" | shift-left-testing | Pre-sprint QA |
| "Test this story" / "Manual QA" / "Create ATP" | sprint-testing | In-sprint testing |
| "Document tests" / "Formal TCs" / "TMS registration" | test-documentation | Formalize tests |
| "Write automation" / "Code tests" | test-automation | Automated tests |
| "Run regression" / "Release decision" | regression-testing | Suite execution |
| "Double-check this" / "Adversarial review" | judgment-day | Quality review |

---

## Reference

- Full skill documentation: `.agents/skills/REGISTRY.md`
- TMS operations: `.context/business/tms-operations-guide.md`
- Session management: `.agents/skills/agentic-qa-core/references/session-management.md`
- Orchestration doctrine: `.agents/skills/agentic-qa-core/references/orchestration-doctrine.md`
