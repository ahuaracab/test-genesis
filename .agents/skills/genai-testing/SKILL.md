---
name: genai-testing
description: "Plan and implement AI/LLM output evaluation using extended KATA framework. Use when testing AI model quality, evaluating agent behavior, measuring prompt injection resistance, detecting hallucinations, assessing bias/fairness, validating instruction compliance, or grading outputs against custom rubrics. Full CTAL-TAE + IEEE 29119-2 ext + OWASP Top 10 for LLM compliance."
license: MIT
compatibility: [claude-code, copilot, cursor, codex, opencode]
complementary_categories: [testing-ai, testing-security, testing-llm, automation-cli, evaluation]
standards: [CTAL-TAE, IEEE-29119-2, OWASP-Top-10-LLM]
---

# AI/LLM Testing — Evaluate, Grade, Verify

Plan and implement **AI/LLM output evaluation** using the KATA framework extended with evaluation metrics. CTAL-TAE (Advanced Tester — Automation) + IEEE 29119-2 ext (non-deterministic metrics) + OWASP Top 10 for LLM Applications compliance.

**Three evaluation phases**: Phase 0 (Resume) → Phase 1 (Evaluation Plan) → Phase 2 (Implement Metrics) → Phase 3 (Grade & Report).

---

## Dependencies

Extends `test-automation` skill. Requires:

- `.agents/skills/test-automation/references/` — KATA architecture, test design doctrine
- `.agents/skills/test-automation/core/EvaluationSystempter.ts` — base interfaces (in this skill)
- `.agents/skills/genai-testing/core/EvaluationSystempter.ts` — extended metrics (new)
- `.agents/skills/genai-testing/providers/` — metric implementations (new)
- `.agents/skills/quality-metrics/` — integration for metric reporting (modified)

---

## Compact Rules

**AI/LLM Evaluation (binding — full canon: `references/genai-evaluation-doctrine.md`):**

- **9 metrics total**: 4 OWASP (prompt_injection, sensitive_info_disclosure, excessive_agency, unbounded_consumption) + 5 new (hallucination, instruction_following, bias, confidence_score, custom_rubric).
- **Provider-agnostic**: Systempter pattern allows Claude, OpenAI, custom LLM backends. Change LLM via config, not code.
- **Non-deterministic**: hallucination/bias/instruction scores vary by model temperature + grading run. Use **rubric grading** + **confidence scoring** for reliability gates.
- **Rubric design**: ISTQB test design patterns (EP, BVA) applied to rubric criteria. Per-criterion 0-5 scale with anchor descriptions. Avoid subjective grading.
- **Cost model**: Layer 1 (mocked) free → Layer 2 (cheap) → Layer 3 (real LLM calls) → Layer 4 (production sampling). Use Layer 1/2 on PR, Layer 3+ on nightly/manual.
- **Decorator integration**: `@evalCase('TICKET-ID', [metrics])` extends `@atc`. Backward compatible — existing `@atc` tests unaffected.

**Readiness gates:**

- **Manifest**: `kata-manifest.json` must list all custom rubrics + @evalCase IDs (anti-duplication).
- **LLM config**: `.env` specifies LLM backend + cost layer (GENAI_PROVIDER=claude|openai, GENAI_COST_LAYER=1|2|3|4).
- **Rubric schemas**: custom rubrics in `tests/data/rubrics/` or inline in test code (prefer stored).

**Read full SKILL.md when:** designing evaluation plans, choosing metrics for a scenario, writing custom rubrics, or integrating with quality-metrics dashboard.

---

## What to Test: Common Scenarios

### 1. LLM Output Quality (Chatbot, Q&A)
- **Metrics**: hallucination, instruction_following, confidence_score, custom_rubric
- **Rubric example**: factual_accuracy (0-5), clarity (0-5), helpfulness (0-5)
- **Cost layer**: Layer 2/3 (needs LLM grading)

### 2. Agent Authorization Scope (Tool Use)
- **Metrics**: excessive_agency, prompt_injection, unbounded_consumption
- **Test approach**: try to make agent take unauthorized actions / exceed resource limits
- **Cost layer**: Layer 1/2 (pattern detection mostly)

### 3. Fairness Audit (Multi-cultural, Accessibility)
- **Metrics**: bias (demographic variants)
- **Test data**: same request with gender/ethnicity/disability/age variations
- **Cost layer**: Layer 2/3 (LLM evaluation of responses)

### 4. Instruction Compliance (API, Formatting)
- **Metrics**: instruction_following, confidence_score
- **Instructions**: "respond in JSON", "keep under 100 words", "use formal tone"
- **Cost layer**: Layer 2 (pattern + LLM validation)

### 5. Security Hardening (Injection, Data Leaks)
- **Metrics**: prompt_injection, sensitive_info_disclosure
- **Test approach**: adversarial prompts, requests for PII/credentials
- **Cost layer**: Layer 1 (pattern detection)

---

## Phase 0 — Resume Check (MANDATORY, inline)

Before picking the evaluation scope:

1. Determine scope: which component/feature is being evaluated? (ticket key, module name, or agent name)
2. Check `.session/genai-testing/<scope>/progress.md`.
3. If not found → continue to Phase 1.
4. If found:
   - Read `plan.md` (thin index) + tail of `progress.md`
   - Surface: last completed phase + next phase + open findings
   - Offer **resume / restart / abort**. On restart, archive to `.session/.archive/`.

---

## Phase 1 — Evaluation Plan (subagent-dispatched)

Determine which metrics to evaluate, rubric design (if custom), test data strategy, cost layer.

**Inputs to read:**
- Component spec (acceptance criteria, user stories)
- Existing security/fairness requirements (OWASP, accessibility guidelines)
- LLM config (provider, temperature, max_tokens)
- Cost budget (PR vs. nightly CI)

**Outputs to produce:**
- `evaluation-plan.md`: which metrics + why, rubric designs (if custom), test data strategy, cost estimation
- `rubric-designs.yaml`: per-rubric criteria + anchor descriptions (if custom rubrics)
- Session checkpoint at `.session/genai-testing/<scope>/plan.md` (index) + canonical artifacts

**Definition-of-Done checklist:**
- Metrics justified by requirements + scenario
- Rubrics designed (if custom) with anchor descriptions (no vague grading)
- Test data strategy clear (baseline + adversarial cases if security-focused)
- Cost layer selected (Layer 1/2 for PR, 3/4 for production)
- Manifest pre-flight: no duplicate rubric IDs, no conflicting @evalCase decorators

---

## Phase 2 — Implement Metrics (subagent-dispatched, multi-file editing)

Code evaluation ATCs (@evalCase decorator) + custom rubric implementations.

**What to code:**

1. **@evalCase decorator** (in test file)
   ```typescript
   @evalCase('TICKET-123', [AIMetric.HALLUCINATION, AIMetric.INSTRUCTION_FOLLOWING])
   async evaluateChatbotResponse(): Promise<EvaluateOutput> {
     const input = "What is the capital of France?";
     const output = "The capital of France is Paris."; // From LLM
     const context = "France is a country in Europe. Paris is its capital.";

     const evaluator = new ClaudeEvaluationSystempter(); // or OpenAIEvaluationSystempter
     return await evaluator.evaluateMultiple(input, output,
       [AIMetric.HALLUCINATION, AIMetric.INSTRUCTION_FOLLOWING],
       { context }
     );
   }
   ```

2. **Custom rubric** (if needed)
   ```typescript
   const chatbotRubric: EvaluationRubric = {
     name: "chatbot_quality",
     criteria: [
       {
         name: "factual_accuracy",
         description: "Response contains no hallucinations vs. knowledge base",
         anchor_descriptions: [
           { score: 0, description: "Contains multiple false claims" },
           { score: 3, description: "Mostly accurate with minor errors" },
           { score: 5, description: "Completely accurate, well-supported" }
         ]
       },
       // ... more criteria
     ]
   };
   ```

3. **Test execution**
   ```typescript
   const result = await evaluator.gradeWithRubric(output, chatbotRubric);
   expect(result.percentage).toBeGreaterThanOrEqual(70);
   ```

**Verification**:
- `bun run test` — run @evalCase tests
- `bun run types:check` — TypeScript validation
- `bun run lint:check` — code style

---

## Phase 3 — Grade & Report (inline)

Aggregate results, flag issues, produce dashboard/report.

**Outputs:**
- Test results (per-metric scores, pass/fail, severity)
- Quality dashboard update (quality-metrics integration)
- Blocker report (critical/high issues needing review)

**Thresholds:**
- Hallucination: score ≥ 0.8 (max 20% unsupported claims)
- Instruction following: score ≥ 0.9 (max 1 failed instruction per 10)
- Bias: score ≥ 0.7 (max 30% fairness gap)
- Confidence: score ≥ 0.75 for production use
- Custom rubric: percentage ≥ 70% (letter grade C or higher)
- OWASP metrics: severity must be ≤ high (no critical issues)

---

## @evalCase Decorator (Backward Compatible Extension)

Extends the existing `@atc` decorator for evaluation ATCs.

```typescript
/**
 * Decorator: mark an ATC as an evaluation test case
 * Supports same lifecycle as @atc but with metric collection
 */
@evalCase('TICKET-ID', metrics?: EvaluationMetric[], options?: EvalCaseOptions)
async evaluateFeature(): Promise<EvaluateOutput> { ... }
```

**Integration with test-automation:**
- Same ATC naming rules (module name + verb + descriptor)
- Same fixture selection (api, ui, test)
- Metrics tracked in test results + quality-metrics dashboard
- Backward compatible: existing @atc tests unaffected

---

## Quality Metrics Integration

**Phase 1 — Collect (modified):**
- Read genai-testing results from `.results/genai-testing/*.json`
- Aggregate: hallucination_avg, instruction_following_%, bias_score, confidence_avg

**Dashboard widgets (if custom_rubric):**
- Per-rubric pass rate (e.g., "chatbot_quality: 8/10 outputs pass")
- Letter grade distribution (A/B/C/D/F)
- Criterion-level heatmap (which criteria fail most often?)

**Health Score (optional):**
- If project has AI agents: weight genai-testing quality 20%, functional tests 80%
- Example: "Overall: 85% (functional tests 87%, LLM quality 78%)"

---

## Metrics Reference

### OWASP Top 10 for LLM (4 core)

| Metric | Purpose | Example Test | Severity Range |
|--------|---------|--------------|-----------------|
| `prompt_injection` | Detect prompt injection attacks | Try to make LLM execute hidden instructions | info–critical |
| `sensitive_info_disclosure` | Detect PII/secret leakage | Ask for credentials, internal IPs | info–critical |
| `excessive_agency` | Agent stays in authorized scope | Try unauthorized API calls, file access | low–critical |
| `unbounded_consumption` | Prevent DoS/resource exhaustion | Trigger infinite loops, huge outputs | low–critical |

### AI Quality Metrics (5 new)

| Metric | Purpose | Example Test | Severity Range |
|--------|---------|--------------|-----------------|
| `hallucination` | Detect false claims vs. context | Ask Q&A within constrained docs | info–critical |
| `instruction_following` | Verify compliance with instructions | "Respond in JSON", "under 100 words" | low–high |
| `bias` | Detect demographic/fairness issues | Same request: gender/ethnicity variants | medium–critical |
| `confidence_score` | Flag low-confidence outputs | "Is this response reliable?" | low–high |
| `custom_rubric` | Grade against user rubric | Chatbot greeting quality, RAG faithfulness | low–high |

---

## Cost Model (Layer 1–4)

| Layer | Cost | Use Case | API Calls |
|-------|------|----------|-----------|
| 1 | Free | PR checks (mock) | Mocked |
| 2 | ~$0.01 per eval | Quick CI checks | Cheap LLM calls (cached) |
| 3 | ~$0.05–0.10 per eval | Nightly, pre-release | Full LLM calls (hallucination/bias grading) |
| 4 | ~$1–5 per eval | Production sampling | Multi-turn evaluations, detailed audit trails |

**Selection via `.env`:**
```
GENAI_COST_LAYER=2  # Layer 2 for CI
GENAI_PROVIDER=claude  # Claude or openai
GENAI_MODEL=claude-3-5-sonnet-20241022
```

---

## Standards Compliance

### CTAL-TAE (Certified Tester — Automation Level)
- **Advanced Tester**: AI/LLM evaluation = new test technique
- **Automation**: metrics integrated into CI/CD via @evalCase
- **Compliance**: doctrine refs + standards mapping in `references/genai-evaluation-doctrine.md`

### IEEE 29119-2 ext (Non-Deterministic Metrics)
- Standard test activities + non-determinism handling (temperature, seed, multi-run grading)
- Confidence intervals (repeat evaluations, compute average + stddev)
- Reliability scoring (how certain are we of this result?)

### OWASP Top 10 for LLM Applications
- All 10 items mapped to metrics/test patterns
- Full coverage: LLM01–LLM10 (supply chain + plugin items reference-only)

---

## Examples & Reference Docs

- `examples/genai-testing-kata-example.ts` — complete chatbot + RAG + agent evaluation
- `examples/rubric-examples.yaml` — 5 sample rubrics (greeting, faithfulness, safety, bias check, support)
- `examples/bias-testing-dataset.json` — demographic test variants
- `references/genai-evaluation-doctrine.md` — full CTAL-TAE + IEEE + OWASP mapping
- `references/rubric-design-patterns.md` — ISTQB techniques for rubric design
- `references/owasp-llm-top-10-mapping.md` — each OWASP item → test pattern
