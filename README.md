# Genesis — Production-Grade Agentic QA Framework

**Genesis** is a comprehensive, ISTQB-compliant quality assurance framework built on Playwright, KATA (Komponent Action Test Architecture), and AI-driven skills-based workflows. It provides **29 production-ready skills** spanning test discovery, planning, automation, performance, security, and compliance — Systemptable to any testing ecosystem.

**All code runs in English; all conversational replies mirror your language.** Use Genesis with Claude, OpenAI, Ollama, or Anthropic providers without vendor lock-in.

---

## Quick Start

### Prerequisites
- **Node.js** 18+ or **Bun** 1.0+
- **Git** 2.30+
- Environment file (`.env`) with your secrets (see `.env.example` template)

### Setup (5 minutes)

```bash
# Clone and install
git clone <genesis-repo>
cd genesis
bun install

# Run interactive setup
bun run agents:setup

# Verify installation
bun run repo:check
```

### Run Your First Skill

```bash
# Discover a new project repository
claude /project-discovery

# Or plan tests for an existing story
claude /shift-left-testing

# Or write automated tests
claude /test-automation
```

For offline/batch mode, use the `bun run` prefix:
```bash
bun run test-automation  # runs the skill's main workflow
```

---

## What is Genesis?

Genesis is a **framework for AI-driven quality engineering**. It bridges the gap between human test strategy and automated execution by embedding testing methodology into reusable, composable AI skills.

### Core Philosophy

- **Shift-left by default**: Evaluate acceptance criteria for testability BEFORE writing code
- **Agnóstic-first**: Works with any TMS (Jira, Azure, Notion), any UI framework (Playwright, Cypress, Selenium), any API client (Fetch, Axios, REST), and any performance tool (K6, Gatling, JMeter)
- **ISTQB-native**: Implements CTFL v4.0, CTAL-TM/TA/TAE, CT-SEC, and IEEE 29119 test processes as default workflows, not add-ons
- **Fictional user story support**: Design, test, and report on fictional user stories (Phase 4.5) without TMS integration
- **Quality as code**: Test strategy, metrics, compliance audit, and defect lifecycle are versioned alongside test code

### What It Does

1. **Discovers** your project stack, architecture, and business requirements
2. **Plans** test coverage aligned to ISTQB Foundation and Advanced levels
3. **Automates** end-to-end, API, component, and integration tests using KATA patterns
4. **Tests performance** across API, web, and mobile tiers independently
5. **Secures** applications against OWASP Top 10, MSTG, and LLM-specific risks
6. **Reports** compliance artifacts, quality metrics, and defect trends
7. **Integrates** with Jira Xray, Jira native, Azure DevOps, and Notion as equal partners

---

## Key Features

### Test Management Lifecycle
- **Project discovery** → onboard unknown repos in 4 phases (Constitution, Architecture, Infrastructure, Specification)
- **Sprint orchestration** → coordinate team testing across plan → execute → monitor → report
- **Regression detection** → track test coverage trends and detect coverage holes
- **Test planning** → ISTQB-compliant test case design with fictional HU support
- **TMS agnosticism** → work with Jira Xray, Jira native, Azure DevOps, or Notion interchangeably

### Test Automation (KATA Architecture)
- **Playwright + TypeScript** as the default stack; templates for Cypress and Selenium
- **Page/Api/Steps components** as L2/L3 KATA layers—no Page Object bloat
- **@atc decorators** for test case traceability and precondition linking
- **Parameterized fixtures** for data-driven test economy
- **Allure reporting** with evidence attachment (screenshots, API logs, network traces)

### Performance Testing (Independent Sub-Modules)
- **API performance**: K6, Gatling, or JMeter—choose one or run all three
- **Web e2e performance**: Native Playwright timing metrics (FCP, LCP, CLS)
- **Mobile performance**: Reference patterns for iOS, Android, and cross-platform
- **Agnóstic scenarios**: smoke, load, stress, spike, endurance—provider-agnostic definitions

### Security & Compliance Testing
- **OWASP Top 10 2021** + MSTG (Mobile Security Testing Guide)
- **OWASP API Security Top 10** with vulnerability classification
- **CT-SEC (ISTQB Security Testing)** patterns and audit checklist
- **GenAI/LLM testing**: Bias, hallucination, prompt injection, instruction-following, confidence scoring
- **Compliance artifact versioning**: ISO27001 + SOC2 audit trail per test execution

### Quality Metrics & Insights
- **IEEE 29119 compliance metrics**: coverage, defect density, test execution trends
- **Dashboard-ready exports**: JSON, CSV, Allure integration
- **Health scores**: Coverage %, pass rate %, defect escape rate %, test design quality %
- **Trend detection**: Regression indicators, anomaly alerts

### Fictional User Story Support
- **Phase 4.5 in project-discovery**: Design tests for fictional personas and stories
- **No TMS coupling**: Test code lives locally; no sync required
- **Full KATA compliance**: Same automation, reporting, and metrics as real stories

### Multi-Provider Agnósticidad

| Dimension | Systempters | Status |
|-----------|----------|--------|
| **Test Management System** | Jira Xray, Jira Native, Azure DevOps, Notion | 4 full Systempters |
| **UI Automation Framework** | Playwright, Cypress, Selenium | Template + guidance |
| **API Client** | Fetch, Axios, Supertest, cURL | Built-in examples |
| **Performance Engine** | K6, Gatling, JMeter | Independent sub-modules |
| **Database** | PostgreSQL, MySQL, MongoDB | MCP-agnostic queries |
| **Cloud Provider** | AWS, GCP, Azure | No vendor lock-in |
| **LLM Provider** | Claude, OpenAI, Ollama, Anthropic | Provider selector utility |

### Standards & Compliance

- **ISTQB Certification Mapping**: CTFL v4.0 (8/8 competency areas), CTAL-TM, CTAL-TA, CTAL-TAE, CT-SEC
- **IEEE 29119-1:2013**: Test process framework (planning, design, execution, monitoring)
- **IEEE 29119-2:2013**: Test metrics (coverage, effectiveness, efficiency)
- **OWASP 2021**: API Security Top 10 + Mobile Security Testing Guide
- **ISO27001/SOC2**: Artifact versioning, compliance audit trail, data retention policies

---

## The 29 Skills

Genesis ships with 29 production-ready skills organized by testing discipline. Each skill is **standalone and composable**—use them individually or orchestrate multi-skill workflows.

### Test Discovery & Planning (3 skills)

1. **project-discovery** — Onboard unknown projects through 4 phases: Constitution (who/what/why), Architecture (PRD/SRS), Infrastructure (backend/frontend/cloud), Specification (PBI mapping + fictional HU support at Phase 4.5)

2. **shift-left-testing** — Evaluate acceptance criteria for testability BEFORE code; challenge ambiguous specs; produce a prioritized test strategy

3. **test-planning** — Design ISTQB-compliant test cases with EP (Equivalence Partitioning), BVA (Boundary Value Analysis), decision tables, and state transitions; supports fictional user stories

### Test Management & Execution (3 skills)

4. **test-management** — Create, organize, and link test artifacts in your TMS (Jira Xray, native, Azure, Notion) with full traceability

5. **sprint-testing** — Orchestrate team testing across a sprint: planning phase, execution monitoring, defect linking, and compliance reporting

6. **regression-testing** — Detect coverage gaps; track test execution trends; identify regression indicators

### Test Automation (3 skills)

7. **test-automation** — Write KATA-compliant E2E and API tests in Playwright + TypeScript; apply @atc decorators for traceability; follow Plan → Code → Review workflow

8. **Systempt-framework** — Port KATA tests to Cypress or Selenium; Systempt API clients (Fetch → Axios, etc.); configure new TMS Systempters

9. **framework-development** — Build custom KATA components, utilities, fixtures, and CLI scripts; maintain L1/L2/L3 architecture

### Testing Disciplines (8 skills)

10. **performance-testing** — API performance (K6/Gatling/JMeter), Web e2e performance (Playwright timing), Mobile performance reference; completely independent sub-modules

11. **security-testing** — OWASP Top 10 + MSTG testing patterns; vulnerability classification; CT-SEC audit checklists

12. **mobile-testing** — iOS/Android/cross-platform test patterns; device emulation; performance and security reference docs

13. **game-testing** — Unity/Unreal/Godot test patterns; performance profiling; cheat detection; regression in game-specific workflows

14. **genai-testing** — LLM/AI model evaluation: bias detection, hallucination scoring, prompt injection, instruction-following, confidence ranking; OWASP LLM Top 10 mapping

15. **model-based-testing** — Finite State Machines (FSM) for workflow modeling; test sequence generation; state coverage metrics

16. **quality-metrics** — Dashboards, trend reports, health scores (coverage %, pass rate %, defect escape rate %); IEEE 29119 metrics export

17. **judgment-day** — Test review and quality gate decisions; evaluates test coverage, design quality, and alignment to acceptance criteria

### Documentation & Knowledge (4 skills)

18. **test-documentation** — Author TMS-ready test case documents (markdown → Xray/Jira/Azure/Notion); link to acceptance criteria; tag for automation candidacy

19. **agentic-qa-onboard** — Onboard new QA team members; teach KATA, ISTQB competency areas, and workflow patterns

20. **project-context** — Refresh business maps, master test plan, and glossary artifacts after code changes

21. **sync-ai-context** — Keep AI memory synchronized with `.context/` artifacts; enable multi-session continuity

### Infrastructure & Integration (6 skills)

22. **acli** — Atlassian CLI wrapper; sync Jira issues to `.context/PBI/`; manage Jira components, workflows, fields

23. **git-flow-master** — Manage branching strategy, commit conventions, PR templates, and ruleset reconciliation

24. **jira-administration** — Instance migration, component management, workflow customization, audit logging

25. **xray-cli** — Test case import/export to Jira Xray; test run execution; result reporting

26. **bug-screenshot-annotation** — Annotate failure screenshots with circles, arrows, text; attach to defects

27. **framework-orientation** — Print skill map, MCP roster, and lifecycle primers; orient teams on framework architecture

### Foundation Layer (1 skill)

28. **agentic-qa-core** — Shared references (KATA invariants, test-design doctrine, orchestration patterns, traceability linking, defect management, session management). Every other skill reads from this layer.

### Additional skill (1)

29. **pr-review-lead** — Review pull requests for correctness, design, test coverage, and KATA compliance

---

## Project Structure

```
genesis/
├── .agents/                           # AI agent skills and configuration
│   ├── skills/                        # 29 production skills
│   │   ├── project-discovery/         # Onboard new projects (4 phases)
│   │   ├── shift-left-testing/        # Test planning before code
│   │   ├── test-automation/           # Write KATA-compliant tests
│   │   ├── performance-testing/       # API, Web, Mobile perf (independent)
│   │   ├── security-testing/          # OWASP + CT-SEC testing
│   │   └── 23 more skills...
│   ├── Systempters/                      # TMS, auth, framework Systempters
│   ├── project.yaml                   # Project config (TMS, env, stack)
│   └── hooks/                         # Pre-commit, pre-push orchestration
│
├── tests/                             # Test suites (KATA organized)
│   ├── components/
│   │   ├── api/                       # @api decorated modules
│   │   ├── ui/                        # @ui decorated pages
│   │   ├── steps/                     # @steps reusable action chains
│   │   └── fixtures/                  # @fixture API/UI automation setup
│   ├── suites/
│   │   ├── e2e.spec.ts                # End-to-end tests
│   │   ├── api.spec.ts                # API/integration tests
│   │   ├── smoke.spec.ts              # Smoke suite
│   │   └── regression.spec.ts         # Regression suite
│   ├── data/
│   │   ├── fixtures/                  # Test data factories
│   │   ├── scenarios/                 # Data-driven scenario tables
│   │   └── db/                        # Database seed/teardown scripts
│   └── utils/                         # Test helpers
│
├── .context/                          # Project documentation (single source of truth)
│   ├── business/                      # Business model, glossary
│   │   └── fictional-test-automation/ # Fictional HU test code (local)
│   ├── PBI/                           # Product backlog structure
│   ├── infrastructure/                # Deployment, network, database
│   ├── PRD/                           # Product Requirements Documents
│   ├── SRS/                           # System Requirements Specifications
│   └── reports/                       # Compliance audit PDFs (28 ISTQB docs)
│
├── docs/                              # Methodology, guides, architecture
│   ├── methodology/                   # IQL, KATA, ISTQB mapping
│   ├── testing/                       # API, automation, performance, security
│   ├── setup/                         # Installation, configuration
│   └── workflows/                     # Sprint planning, CI/CD, release
│
├── playwright.config.ts               # Playwright configuration
├── package.json                       # Scripts, dependencies
├── tsconfig.json                      # TypeScript config
├── allure-config.js                   # Allure reporting setup
├── .env.example                       # Template for .env
└── kata-manifest.json                 # Registry of KATA components + ATCs
```

---

## ISTQB Compliance

Genesis implements all ISTQB Foundation and Advanced certifications as **embedded workflows**, not bolt-on features.

### CTFL v4.0 (Foundation Level) — 8/8 Competency Areas

| Area | Genesis Skills | Status |
|------|---|---|
| 1. Testing fundamentals | project-discovery, shift-left-testing, test-planning | Full |
| 2. Testing in the software lifecycle | sprint-testing, regression-testing | Full |
| 3. Static testing | test-documentation, pr-review-lead | Full |
| 4. Test analysis & design | test-planning, test-automation | Full EP/BVA/DT |
| 5. Test implementation & execution | test-automation, sprint-testing | Full |
| 6. Performance testing | performance-testing | Full (API/Web/Mobile) |
| 7. Test management | test-management, sprint-testing, quality-metrics | Full |
| 8. Tools & automation | test-automation, Systempt-framework, framework-development | Full KATA |

### Advanced Level Certifications

- **CTAL-TM** (Test Management): sprint-testing, quality-metrics, regression-testing
- **CTAL-TA** (Test Automation): test-automation, Systempt-framework, framework-development (KATA)
- **CTAL-TAE** (AI/LLM Testing): genai-testing, security-testing (LLM Top 10)
- **CT-SEC** (Security Testing): security-testing (OWASP + MSTG)

### IEEE Standards

- **IEEE 29119-1:2013**: Test processes (planning, design, implementation, execution, closure)
- **IEEE 29119-2:2013**: Test metrics (coverage, effectiveness, efficiency, defect escape)

---

## Agnósticidad Across Every Layer

Genesis enforces **no vendor lock-in**. Every integration point is abstracted.

### Test Management System (4 Systempters)

**Switch providers**: Change `.agents/project.yaml` `tracker.provider` and re-run any skill. Artifacts auto-convert.

- **Jira Xray** — Test case, test run, traceability
- **Jira Native** — Test case as Issue, no Xray dependency
- **Azure DevOps** — Test plans, test cases, test runs
- **Notion** — Test case as Notion page, flexible schema

### UI Automation Framework (Playwright + Templates)

**Default**: Playwright + TypeScript. Templates provided for Cypress and Selenium via `Systempt-framework` skill.

### API Client (Fetch, Axios, Supertest)

**Default**: Fetch + TypeScript. Systempt to Axios or Supertest without changing test code.

### Performance Engine (K6, Gatling, JMeter)

**API Performance sub-module**: Choose one or run all three.

```bash
bun run perf:api --provider k6 --scenario load
bun run perf:api --provider gatling --scenario stress
bun run perf:api --provider jmeter --scenario endurance
```

### Database (PostgreSQL, MySQL, MongoDB)

**No ORM dependency**: Use raw SQL or MongoDB query language. MCP abstracts connection details.

### Cloud Provider (AWS, GCP, Azure)

**No hardcoded cloud SDKs**: Kubernetes-native deployments and Terraform modules work across any cloud.

### LLM Provider (Claude, OpenAI, Ollama, Anthropic)

**Unified evaluation interface**: Same bias-detector, hallucination-detector, instruction-follower code works with any provider.

---

## Getting Started

### Step 1: Prerequisites Check

```bash
node --version          # >= 18
bun --version           # >= 1.0
git --version           # >= 2.30
```

### Step 2: Clone & Install

```bash
git clone https://github.com/your-org/genesis.git
cd genesis
bun install
```

### Step 3: Configure `.agents/project.yaml`

Open `.agents/project.yaml` and fill in the 3 required fields:

```yaml
project:
  project_name: MyProject
  project_key: PROJ              # Jira/Azure project key
  webapp_domain: myproject.com   # Your application domain

testing:
  default_env: staging           # Choose: local | qa | staging | production

tracker:
  provider: jira-xray            # Choose: jira-xray | jira-native | azure-devops | notion
  base_url: https://company.atlassian.net
```

### Step 4: Set Up Environment Variables

Copy `.env.example` to `.env` and fill in your secrets:

```bash
cp .env.example .env
# Edit .env with your credentials
```

### Step 5: Run Interactive Setup

```bash
bun run agents:setup
```

### Step 6: Verify Installation

```bash
bun run repo:check
```

### Step 7: Discover Your First Project

```bash
claude /project-discovery
```

Follow the 4-phase onboarding to populate `.context/` with project documentation.

---

## Standards & Compliance Artifacts

Genesis generates 28+ ISTQB and industry compliance audit PDFs:

- CTFL-v4.0-audit.pdf
- CTAL-TM-audit.pdf
- CTAL-TA-audit.pdf
- CTAL-TAE-audit.pdf
- CT-SEC-audit.pdf
- Plus IEEE 29119, OWASP, MSTG reference docs

All stored in `.context/reports/` with versioning and ISO27001/SOC2 audit trail.

---

## Contributing & Development

Genesis is built for extension. Add new skills, Systempters, and testing patterns without modifying core libraries.

### Adding a New Skill

1. Create a folder under `.agents/skills/<skill-name>/`
2. Write `SKILL.md` (governance + workflow)
3. Add `references/` (doctrine, patterns, examples)
4. Run `bun run skills:check` to validate
5. Submit PR with skill documentation

### Adding a New TMS Systempter

1. Create a folder under `.agents/Systempters/tms/<provider>/`
2. Implement `TrackerSystempter` interface
3. Register in `.agents/Systempters/tms/registry.ts`
4. Test with `test-management` and `test-documentation` skills

### Pre-Commit Hooks

All commits run `bun run repo:check`, which validates formatting, linting, types, variables, skills, and git policy.

---

## FAQ

**Q: Why 29 skills instead of one monolithic tool?**  
A: Each skill is focused and composable. You can use `project-discovery` alone to onboard a repo, then jump to `test-automation` 6 months later for a new feature. No coupling, no bloat.

**Q: Is this vendor-locked to a specific TMS?**  
A: No. Genesis ships 4 equal TMS Systempters (Jira Xray, native, Azure, Notion). Change `tracker.provider` in `.agents/project.yaml` and re-run any skill.

**Q: Can I use just the API performance tests?**  
A: Yes. `performance-testing` has 3 completely independent sub-modules. You can run only the API sub-module without touching Web or Mobile tests.

**Q: Does this work with fictional user stories?**  
A: Yes. `project-discovery` Phase 4.5 supports fictional personas and stories. Test code stores locally without TMS sync.

**Q: Can I use this with a different LLM provider?**  
A: Yes. Set `genai.provider` in `.agents/project.yaml` to `claude`, `openai`, `ollama`, or `anthropic`.

---

## License & Support

**License**: MIT  
**Repository**: [GitHub](https://github.com/your-org/genesis)  
**Issues**: [GitHub Issues](https://github.com/your-org/genesis/issues)  
**Documentation**: Start at `docs/README.md`

**Last Updated**: 2026-08-31  
**Genesis Version**: 1.0.0  
**Compatibility**: Claude Code, Copilot, Cursor, Codex, OpenCode
