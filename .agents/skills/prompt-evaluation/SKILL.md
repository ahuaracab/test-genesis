---
name: prompt-evaluation
phase: "automation (iterative quality assurance for LLM-based prompts and agents)"
description: "Systematic evaluation and improvement of prompts through automated rubric-based scoring. Execute a 5-step cycle: draft prompt → create test dataset → run prompt against cases → grade output → iterate. Designed for both single-prompt optimization and batch evaluation of agent outputs. Maps to ISTQB CTAL-TAE, IEEE 29119-2 (non-deterministic metrics), and OWASP Top 10 for LLM Applications."
license: MIT
compatibility: [claude-code, copilot, cursor, codex, opencode]
complementary_categories: [genai-testing, quality-metrics, automation]
---

# Prompt Evaluation — 5-step systematic optimization

This skill operationalizes the Claude Academy "Prompt Evaluation" course material into a repeatable workflow. Instead of testing a prompt once and hoping it works, run it through a documented pipeline: dataset → execution → grading → metric → iteration.

The cycle catches quality issues before they reach production. A prompt that passes one manual test may fail silently on 20% of real-world inputs; this skill's dataset-driven approach finds those edge cases early.

---

## Compact Rules

- **Rubric-first design.** Before running a single prompt, define what "good" means: specific criteria (accuracy, clarity, format compliance), point values, and anchor descriptions. The rubric is the contract between your prompt and the evaluation. `references/rubric-design-patterns.md` provides templates for common patterns (code generation, summarization, classification, synthesis).
- **Dataset is sacred. Never skip it.** The dataset—3–10 representative test cases—is the only thing that stands between "my prompt works for me" and "my prompt works for all users." Seed it by hand, generate it with Claude, or hybrid. The size matters less than coverage of edge cases and variability.
- **Multi-run grading for critical metrics.** Prompts are non-deterministic by nature (temperature, model sampling). A single run reporting 8/10 could be 7/10 on the next run. Per IEEE 29119-2 extension doctrine, run critical evaluations 3–5 times and report average ± confidence interval, not a point score.
- **Grading is split: code + model.** Use code-based grading (JSON validation, syntax checks, format rules) for what code can measure objectively, and LLM-based grading (quality assessment, relevance, completeness) for what requires judgment. Combine them: average the scores, or weight toward code for consistency.
- **Iteration metric: average score across dataset.** A single test case's score is noise. The meaningful number is: `mean([case1_score, case2_score, ..., caseN_score])`. Report this, track it across versions (v1: 6.0, v2: 7.2, v3: 8.5), and stop iterating when gains flatten (diminishing returns).
- **Audit the rubric, not the prompt.** If your prompt consistently scores 4/10 on Criterion X, the root cause might be: (a) the prompt is bad, or (b) the criterion is wrong. Read both the rubric and a few sample outputs together before declaring the prompt broken.

**Read full SKILL.md when**: designing a rubric for a new prompt category, setting up a batch evaluation, or establishing evaluation gates in CI/CD.

---

## Workflow — 5 Steps to Measurable Improvement

```
Step 1: Draft Prompt          Step 2: Design Rubric        Step 3: Create Dataset
(What task? Constraints?)  →  (What is "good"?)         →  (What inputs test it?)
                                                                        ↓
Step 5: Iterate ← ← ← ← ← ← ← ← ← ← ← ← ← ← Step 4: Grade & Report
(Refine, re-run)           (Score outputs, avg score)
```

### Step 1 — Draft Prompt

Write an initial prompt that solves your task. Keep it simple: task description, key constraints, output format. For example:

```
You are a code reviewer. Review this Python function for bugs.
Function:
{code}

Respond with:
1. Bug list (if any)
2. Severity (Critical/High/Medium/Low)
3. Fix suggestion (one line)
```

This is your **baseline**. You will iterate on it after seeing how it performs.

### Step 2 — Design Rubric

Define 2–5 criteria that measure "good" output. Each criterion:
- **Name**: What quality are you measuring? (e.g., "Identifies all bugs", "Severity correct", "Fix is actionable")
- **Weight**: How many points max? (e.g., 0–5, 0–10). Default: 5 points per criterion.
- **Anchor description** (optional but powerful): Plain-language example of "5 points" vs. "3 points" vs. "0 points" for this criterion. Example:
  - 5 points: "Lists all 3 bugs in the sample code, severity accurate, fix is correct code."
  - 3 points: "Lists 2 bugs, one severity error, fix is vague."
  - 0 points: "No bugs listed, or all severities wrong."

Load `references/rubric-design-patterns.md` for templates (code generation, summarization, classification, Q&A, synthesis).

### Step 3 — Create Dataset

Write 3–10 test cases that represent the range of inputs your prompt will face. For the code-review example:

```json
[
  {
    "name": "simple_off_by_one",
    "code": "for i in range(10):\n  arr[i+1] = i  # IndexError risk",
    "expected_bugs": 1,
    "expected_severity": "High"
  },
  {
    "name": "correct_code",
    "code": "def add(a, b):\n  return a + b",
    "expected_bugs": 0,
    "expected_severity": "None"
  },
  {
    "name": "subtle_race_condition",
    "code": "# threading code with shared state, no lock",
    "expected_bugs": 1,
    "expected_severity": "Critical"
  }
]
```

**Data sources**:
- **Curate by hand**: Small datasets (3–5) where you already know good answers.
- **Generate with Claude**: Ask Claude to create 10 diverse code snippets, one obviously correct, one with a race condition, one with a subtle type error. Save as your dataset.
- **Hybrid**: Start with 3 hand-curated, then ask Claude to generate 5 more variants.

### Step 4 — Grade & Report

For each test case:
1. **Run your prompt**: Feed the test input (e.g., code snippet) into your prompt, get the output.
2. **Grade the output**: Use `RubricGrader.gradeWithRubric(output, rubric)` from `genai-testing`. It returns:
   - Per-criterion scores (0–5 each)
   - Overall percentage (0–100%)
   - Letter grade (A–F)
   - Confidence flags
3. **Record the scores**: Save into a result array.
4. **Compute average**: `mean(all_scores)` across all test cases.

**Example output**:

```
Test Case 1 (simple_off_by_one):
  Output: "Bug: IndexError at i+1. Severity: High. Fix: use range(9)"
  Criterion "Identifies bugs": 5/5 ✅
  Criterion "Severity correct": 5/5 ✅
  Criterion "Fix actionable": 4/5 ⚠️ (minor wording issue)
  Case Score: 14/15 = 93%

Test Case 2 (correct_code):
  Output: "No bugs found."
  Criterion "Identifies bugs": 5/5 ✅
  Criterion "Severity correct": 5/5 (N/A but not penalized)
  Criterion "Fix actionable": 5/5 (N/A but not penalized)
  Case Score: 15/15 = 100%

Test Case 3 (race_condition):
  Output: "No bugs."
  Criterion "Identifies bugs": 1/5 ❌ (missed critical bug)
  Criterion "Severity correct": 1/5 ❌
  Criterion "Fix actionable": 0/5 ❌
  Case Score: 2/15 = 13%

AVERAGE ACROSS ALL CASES: (93 + 100 + 13) / 3 = 68.7%
```

**Verdict**: Your prompt scores 68.7% — **needs improvement**. Typical targets: 8.5+ (85%+) is "production-ready."

### Step 5 — Iterate

Now you know where your prompt fails:
- Test 3 shows: "Your prompt misses race conditions."
- Action: Rewrite prompt to add "Look for concurrency issues, missing locks, shared state without synchronization."

**New prompt (v2)**:

```
You are a code reviewer. Review this Python function for bugs,
including concurrency issues and race conditions.
...
```

Re-run Step 3–4 with the new prompt → new average score.

**Example results**:
- v1: 68.7%
- v2: 78.4% ← Better! But test 3 still only 65%.
- v3: 84.2% ← Good! Edge cases mostly handled.
- v4: 85.1% ← Ship it. Diminishing returns.

---

## Multi-Run Grading (Optional, for Critical Prompts)

Prompts are non-deterministic (temperature sampling, model variation). For high-stakes prompts (medical AI, financial advice, security), run the evaluation 3–5 times and report a confidence interval, not a single score.

```typescript
// Repeat evaluation N times
const runs = 3;
const scores: number[] = [];

for (let i = 0; i < runs; i++) {
  const result = await RubricGrader.gradeWithRubric(output, rubric);
  scores.push(result.score);
}

const mean = scores.reduce((a, b) => a + b) / scores.length;
const stddev = Math.sqrt(
  scores.reduce((sum, s) => sum + (s - mean) ** 2) / scores.length
);

// 95% confidence interval
const ci_lower = mean - 1.96 * (stddev / Math.sqrt(runs));
const ci_upper = mean + 1.96 * (stddev / Math.sqrt(runs));

console.log(
  `Score: ${mean.toFixed(2)} [${ci_lower.toFixed(2)}, ${ci_upper.toFixed(2)}] @ 95% CI`
);
```

**When to use**:
- **PR/fast feedback**: 1 run, single score, acceptable.
- **Release gates**: 3 runs, report mean ± CI.
- **Production audit**: 5 runs, full confidence interval, maybe different temperatures (0.1, 0.5, 1.0).

---

## Integration with Other Skills

**`genai-testing`**: Provides `RubricGrader`, `EvaluationSystempter`, provider implementations (Claude, OpenAI).

**`agentic-qa-core/references/`**: Loads `genai-evaluation-doctrine.md` for ISTQB/IEEE/OWASP standards mapping.

**`regression-testing`**: Optional — a future CI/CD gate could enforce "all agent prompts must score ≥ 85% on their rubric before merge."

**`quality-metrics`**: Optional — dashboard could visualize prompt scores over time, track which criteria regress after updates.

---

## Workflow Dispatch

### Single Prompt Evaluation (Common)

User: "I wrote a code-review prompt. Does it work?"

1. Load this skill
2. User provides: prompt + dataset (or we generate one)
3. Step 3–4: Run & grade
4. Report: "Your prompt scores 73% on this dataset. Weak on: race conditions."

### Batch Agent Evaluation (Advanced)

User: "My agent has 5 sub-prompts (planning, execution, reflection). How good are they together?"

1. Design 1 rubric per sub-prompt
2. Create 1 dataset (5–10 end-to-end scenarios)
3. Run agent, collect 5 outputs (one per sub-prompt per scenario)
4. Grade each against its rubric
5. Report aggregate: "Planning is strong (88%), Execution is weak (61%), Reflection is okay (79%)."

---

## Do NOT use for

- **Correcting factual errors in a model response.** That's the prompt's job. If Claude hallucinates, the issue is upstream in your prompt engineering, not in this skill's evaluation.
- **Real-time chat evaluation.** This skill assumes a closed dataset. For live chat, see `regression-testing`'s continuous monitoring tier.
- **Comparing two completely different prompts.** This skill measures a single prompt against a rubric. To compare Prompt A vs. Prompt B, run both through this workflow and compare their final scores — that's your answer.

---

## Which reference to read

- **5 rubric templates (code, summarization, Q&A, classification, synthesis)** → `references/rubric-design-patterns.md`
- **Step-by-step workflow with TypeScript examples** → `references/prompt-evaluation-workflow.md`
- **ISTQB CTAL-TAE + IEEE 29119-2 non-determinism + OWASP LLM Top 10 alignment** → `agentic-qa-core/references/genai-evaluation-doctrine.md`
- **RubricGrader API reference** → `genai-testing/providers/rubric-grader.ts`
