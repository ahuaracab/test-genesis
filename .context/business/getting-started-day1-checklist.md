# Getting Started — Day 1 Checklist for Genesis Final

**For**: New QA teams on-boarding test-genesis-final  
**Duration**: First 4 hours of setup + first sprint (~2 days working)  
**Goal**: Complete skill pipeline end-to-end (discovery → testing → docs → automation)

---

## Pre-Day 1: Prerequisites (30 min before starting)

- [ ] `bun` installed (v1.0+)
- [ ] Node 18+
- [ ] Git configured (git config user.name, user.email)
- [ ] GitHub account (for gh CLI)
- [ ] Target repository cloned locally
- [ ] `.env` ready (TMS credentials, API URLs — see `.env.example`)

---

## HOUR 1: Understand the Framework (20 min reading + 10 min setup)

### Read These (in order):

1. **README.md** (this repo) — Architecture overview (5 min)
2. **.agents/AGENTS.md** — Operational rules (5 min)
3. **.context/business/README.md** — Context structure (5 min)
4. **Brief**: How skills fit together (5 min)
   - project-discovery → project understanding
   - shift-left-testing → pre-sprint refinement
   - sprint-testing → in-sprint manual QA
   - test-documentation → TC formalization
   - test-automation → coding tests
   - regression-testing → running test suites

### Setup:

```bash
# Navigate to repo
cd /path/to/your/repo

# Run interactive setup
bun run agents:setup
# Choose: TMS (Jira / Azure / Notion), UI framework (Playwright / Cypress / Selenium)
```

**After setup:**
- [ ] `.env` populated with TMS credentials
- [ ] `.agents/project.yaml` has your project details
- [ ] Adapter directories match your TMS choice (others pruned)

---

## HOUR 2: Project Discovery (30-40 min active work)

**Goal**: Generate baseline context docs so all skills have facts to work from

```bash
# Run project discovery on your repository
bun run project:discover

# This creates:
# .context/business/PRD.md — What your product is
# .context/business/SRS.md — Technical requirements
# .context/business/data-model.md — Entity relationships
# .context/business/business-feature-map.md — Feature catalog
# .context/business/critical-flows.md — 3-6 end-to-end scenarios
# .context/business/risk-assessment.md — Risks & gaps
# .context/business/tracker-access.md — How to reach your TMS
```

**After discovery:**
- [ ] All 8 context docs exist in `.context/business/`
- [ ] You've reviewed PRD + feature map (verify they make sense)
- [ ] You've noted any HIGH risks from risk-assessment.md

**If discovery fails**: Check `.env` credentials, TMS access, read error logs.

---

## HOUR 3: Domain Glossary (20 min with product owner)

**Goal**: Define canonical vocabulary so tests use consistent terms

```bash
# Edit the template
code .context/business/domain-glossary-template.md

# With your PO/tech lead, fill out:
# 1. Core entities (Customer, Order, Payment, etc.)
# 2. Status machine (what states can entities be in?)
# 3. Enums (severity levels, user roles, etc.)
# 4. Anti-patterns (what NOT to call things)

# Save as (remove -template):
mv .context/business/domain-glossary-template.md .context/business/domain-glossary.md
```

**After glossary:**
- [ ] Domain glossary saved (no "-template" in filename)
- [ ] You've walked through it with your PO (they agree)
- [ ] Committed to git

---

## HOUR 4: First Sprint Setup (20 min)

**Goal**: Set up your first sprint with a real or test story

### Pick a Story:

```bash
# Option A: Use an existing story from your backlog
# Example: PROJ-123 "User can log in with email"

# Option B: Use fictional HU (if no real TMS):
# The framework auto-generates test stories from code
```

### Run Shift-Left Testing (pre-sprint refinement):

```bash
bun run shift-left-testing <STORY_KEY>
# Or, if fictional HU:
bun run shift-left-testing --fictional PROJ-001

# This creates:
# 1. Refined acceptance criteria (shift-left pass)
# 2. ATP outline (acceptance test plan)
# 3. Risk map (what could go wrong)
# 4. Ready-for-sprint sign-off
```

**After shift-left:**
- [ ] Story moved to "Ready for QA" status
- [ ] ATP field populated with test scenarios
- [ ] Risk map reviewed (no surprises)

---

## SPRINT DAY 1: Manual Testing (1-2 hours)

**Goal**: Execute the story, find bugs, create test cases

### Run Sprint Testing:

```bash
bun run sprint-testing <STORY_KEY>

# This guides you through:
# Stage 1: Planning (ATP + risk score)
# Stage 2: Execution (smoke test + exploration)
# Stage 3: Reporting (bug filing + verdict)
```

**After sprint-testing:**
- [ ] ATP + ATR created in your TMS
- [ ] Smoke test passed (or documented failure)
- [ ] Evidence captured in `.context/PBI/`
- [ ] Any bugs filed

---

## SPRINT DAY 2: Document & Automate (2-3 hours)

### Test Documentation (create formal TC registry):

```bash
bun run test-documentation <STORY_KEY>

# This creates:
# 1. Formal Test Cases in TMS (if automation ROI > manual)
# 2. Automation priority scores
# 3. Regression candidate flags
```

**After test-documentation:**
- [ ] Test Cases exist in your TMS
- [ ] Regression candidates labeled
- [ ] Ready for automation step

### Test Automation (code the tests):

```bash
bun run test-automation <STORY_KEY>

# This guides you through:
# 1. Plan which tests to automate (from Candidate TCs)
# 2. Code using KATA (Page Objects + ATCs)
# 3. Review for quality + compliance
```

**After test-automation:**
- [ ] Automated tests written
- [ ] CI/CD integration ready
- [ ] Test suite can run independently

---

## AFTER DAY 2: You're Ready

**You've completed the full pipeline:**

```
Project Discovery
    ↓
Domain Glossary
    ↓
Shift-Left Testing (AC refinement)
    ↓
Sprint Testing (manual execution)
    ↓
Test Documentation (TC formalization)
    ↓
Test Automation (code)
    ↓
Regression Testing (suite execution)
```

**Next steps:**
1. Repeat for 3-5 more stories (you'll get faster)
2. Build up test case library
3. Schedule regression suite for CI/CD
4. Review + iterate on process

---

## Troubleshooting: Day 1 Gotchas

| Problem | Cause | Fix |
|---------|-------|-----|
| `agents:setup` fails | TMS credentials wrong | Double-check `.env` values, re-run setup |
| `project:discover` hangs | GitHub/TMS API timeout | Check internet, verify API access, retry |
| Glossary feels incomplete | PO feedback loops required | It's OK to iterate; save v1 and revisit after sprint |
| Shift-left finds no stories | Backlog is empty or wrong status | Create a test story or use `--fictional` flag |
| Sprint testing crashes | Playwright/Selenium not installed | Run `bun run pw:install` or equivalent |

---

## What You Now Know

✅ How to run project-discovery  
✅ How to create a domain glossary  
✅ How to run shift-left-testing  
✅ How to run sprint-testing (manual QA)  
✅ How to run test-documentation  
✅ How to run test-automation  
✅ How the skills connect  

**You are ready to test!** 🚀

---

## Next: Read More

- **For in-sprint QA**: Read `.agents/skills/sprint-testing/SKILL.md`
- **For test cases**: Read `.agents/skills/test-documentation/SKILL.md`
- **For automation**: Read `.agents/skills/test-automation/SKILL.md`
- **For regression**: Read `.agents/skills/regression-testing/SKILL.md`

---

## Quick Reference: Command Palette

```bash
# Discovery & Planning
bun run project:discover                    # Analyze repo
bun run shift-left-testing <KEY>           # Refine ACs pre-sprint

# In-Sprint Testing
bun run sprint-testing <KEY>               # Manual test execution
bun run sprint-testing --batch SPRINT-1    # Batch mode (multiple stories)

# Formal Documentation
bun run test-documentation <KEY>           # Create formal TCs

# Automation
bun run test-automation <KEY>              # Code tests
bun run test-automation --explain <KEY>    # Explain existing tests

# Regression
bun run regression-testing                 # Run full regression suite
bun run regression-testing --report        # Generate report

# Configuration
bun run agents:setup                       # Interactive TMS/framework selection
bun run test:manifest                      # Regenerate test registry
```

---

**Version**: v1.0 (2026-09-01)  
**Last updated**: After v1.3 agnósticidad fixes
