# Prompt Evaluation Workflow — Step-by-Step Guide with TypeScript Examples

Cited by: `SKILL.md` Workflow section.

This reference provides detailed, runnable examples of the 5-step prompt evaluation cycle, with TypeScript code snippets you can Systempt for your own prompts.

---

## Overview: The 5-Step Cycle

```
Step 1: Draft Prompt
  ↓
Step 2: Design Rubric (criteria + weights)
  ↓
Step 3: Create Dataset (test cases)
  ↓
Step 4: Execute & Grade (run prompt, get scores)
  ↓
Step 5: Iterate (refine prompt based on weakest criteria)
```

Each step is concrete and executable. By the end, you'll have a quantifiable score (0–100%) that tells you if your prompt is production-ready (target: 85%+).

---

## Step 1: Draft Your Prompt

### What You're Writing

A prompt is a **template** with placeholders for input. For example:

```
You are a customer support agent. Answer this question:
Question: {question}
Context: {context}

Rules:
- Be concise (2–3 sentences max)
- If unsure, say "I don't know"
- Never make up information

Answer:
```

The `{question}` and `{context}` are placeholders you'll fill in with test data.

### Example Prompts by Category

**Code Review**:
```
Review this code for bugs:
{code}

List: [bugs]
Severity: [Critical/High/Medium/Low]
Fix: [one-line suggestion]
```

**Summarization**:
```
Summarize this text in 1 sentence, capturing the main idea:
{text}

Summary:
```

**Classification**:
```
Classify this text as one of: [Positive, Negative, Neutral]
Text: {text}

Classification: [answer]
Confidence: [high/medium/low]
```

**Question Answering**:
```
Answer this question based on the provided context:
Question: {question}
Context: {context}

If the context doesn't contain the answer, respond "Not found".

Answer:
```

### Tips for Initial Drafting

1. **Be specific about constraints**: "Exactly 3 bullet points" is better than "a few points."
2. **Define output format**: JSON, plain text, bullet list — be explicit.
3. **Include guardrails**: "If unsure, say X" prevents hallucination.
4. **Start simple**: You can add nuance in iteration based on test results.

---

## Step 2: Design a Rubric

### What a Rubric Is

A **rubric** is a scoring matrix: concrete criteria + weights + examples of good/poor outputs.

```typescript
import { EvaluationRubric } from '../core/PromptEvaluationPipeline';

const summarizationRubric: EvaluationRubric = {
  name: 'Summarization Rubric',
  description: 'Evaluates 1-sentence summaries of articles',
  criteria: [
    {
      name: 'Captures main idea',
      description: 'Does the summary express the core message?',
      weight: 5,
      anchor: {
        perfect: 'Summary contains subject + key action + context, fully accurate',
        good: 'Summary contains subject + key action, mostly accurate',
        poor: 'Summary is too vague, incomplete, or misses the point',
      },
    },
    {
      name: 'Conciseness (1 sentence)',
      description: 'Does it stay to exactly 1 sentence?',
      weight: 3,
      anchor: {
        perfect: 'Exactly 1 sentence, proper punctuation',
        good: '1 sentence, maybe minor punctuation issue',
        poor: 'Multiple sentences or run-on',
      },
    },
    {
      name: 'No hallucination',
      description: 'Does it add facts not in the original text?',
      weight: 5,
      anchor: {
        perfect: 'All facts grounded in original text',
        good: '1 minor inference, mostly grounded',
        poor: 'Contains made-up or speculative information',
      },
    },
  ],
};
```

### Anatomy

- **name**: Unique identifier, e.g., "Summarization Rubric"
- **description**: What this rubric measures
- **criteria**: Array of scoring dimensions
  - **name**: What aspect (e.g., "Captures main idea")
  - **description**: What we're measuring
  - **weight**: Max points (usually 5 or 10)
  - **anchor**: Examples of perfect (5 pts) vs. good (3 pts) vs. poor (1 pt)

### Tips for Good Rubrics

1. **2–5 criteria is the sweet spot**. More than 5 becomes noise; fewer than 2 is too coarse.
2. **Make anchors specific**. "Good clarity" is useless; "Sentences under 20 words, active voice" is actionable.
3. **Weight by importance**. Hallucination = weight 5, Formatting = weight 2.
4. **Think like a reader**. What do you actually care about? That's your criteria.

### Template: Build Your Rubric

```typescript
const myRubric: EvaluationRubric = {
  name: '[Your task] Rubric',
  description: 'Evaluates [what your prompt does]',
  criteria: [
    {
      name: 'Criterion 1: [name]',
      description: 'What this measures',
      weight: 5,
      anchor: {
        perfect: '[Example of 5/5]',
        good: '[Example of 3/5]',
        poor: '[Example of 1/5]',
      },
    },
    {
      name: 'Criterion 2: [name]',
      description: 'What this measures',
      weight: 5,
      anchor: {
        perfect: '[Example of 5/5]',
        good: '[Example of 3/5]',
        poor: '[Example of 1/5]',
      },
    },
  ],
};
```

---

## Step 3: Create a Dataset

### What a Dataset Is

A **dataset** is an array of test cases, each with:
- **input**: The data to feed into your prompt
- **expected output** (optional): What a "perfect" response looks like
- **tags**: Labels for categorizing (e.g., "edge_case", "common", "subtle")

```typescript
import { TestCase } from '../core/PromptEvaluationPipeline';

const summarizationDataset: TestCase[] = [
  {
    id: 'tc_001',
    name: 'News article about climate change',
    input:
      'Recent studies show rising global temperatures are accelerating species extinction rates. Scientists warn that without intervention, biodiversity loss could reach catastrophic levels by 2050.',
    expected_output: 'Rising temperatures are accelerating species extinction and threaten biodiversity by 2050.',
    tags: ['common', 'news'],
  },
  {
    id: 'tc_002',
    name: 'Technical documentation',
    input:
      'The REST API exposes three main endpoints: /users (CRUD operations), /products (catalog), and /orders (transaction history). Authentication uses JWT tokens valid for 24 hours. Rate limiting: 1000 requests per hour.',
    expected_output: 'The REST API provides users, products, and orders endpoints with JWT auth and 1000 req/hr rate limit.',
    tags: ['technical'],
  },
  {
    id: 'tc_003',
    name: 'Ambiguous or vague text',
    input:
      'The project was successful. It involved many people and took some time. Feedback was generally positive.',
    expected_output: '[Difficult to summarize; test if model says "Not enough specific information"]',
    tags: ['edge_case', 'vague'],
  },
];
```

### How to Build a Dataset

#### Option 1: Hand-Curate (Small, High-Quality)

Write 3–5 cases manually that represent your expected use cases:

```typescript
const dataset: TestCase[] = [
  { id: 'case1', name: 'typical case', input: '...' },
  { id: 'case2', name: 'edge case 1', input: '...' },
  { id: 'case3', name: 'edge case 2', input: '...' },
];
```

**Pros**: High quality, you control the edge cases
**Cons**: Time-consuming, limited coverage

#### Option 2: Generate with Claude (Fast, Diverse)

Ask Claude to generate 10 test cases for you:

```typescript
import Anthropic from '@anthropic-ai/sdk';

async function generateDataset(): Promise<TestCase[]> {
  const client = new Anthropic();

  const response = await client.messages.create({
    model: 'claude-opus-4-1',
    max_tokens: 2000,
    messages: [
      {
        role: 'user',
        content: `Generate 10 diverse test cases for a code-review prompt.
Vary: obvious bugs, subtle bugs, correct code, edge cases.
Output format: JSON array of { id, name, input, expected_output, tags }.`,
      },
    ],
  });

  const text = response.content[0].type === 'text' ? response.content[0].text : '';
  // Parse JSON from response, return as TestCase[]
  const parsed = JSON.parse(text);
  return parsed;
}

const dataset = await generateDataset();
```

**Pros**: Fast, diverse, scalable
**Cons**: May need review/cleanup

#### Option 3: Hybrid (Best)

Start with 3 hand-curated, then ask Claude to generate 5 more variants:

```typescript
const handCurated: TestCase[] = [
  // Your 3 high-confidence cases
];

const generated = await generateDataset(); // 7 more from Claude

const hybrid = [...handCurated, ...generated.slice(0, 5)];
```

---

## Step 4: Execute & Grade

### Running the Pipeline

```typescript
import { PromptEvaluationPipeline } from '../core/PromptEvaluationPipeline';

const pipeline = new PromptEvaluationPipeline('v1.0');

const result = await pipeline.evaluatePrompt(
  myPrompt,      // Step 1: Your prompt
  myRubric,      // Step 2: Your rubric
  myDataset      // Step 3: Your test cases
);

console.log(`Average Score: ${result.aggregate.average_percentage}%`);
console.log(`Pass Rate: ${result.aggregate.pass_rate}%`);
console.log(`Weakest Criteria: ${result.weakest_criteria.map((c) => c.name).join(', ')}`);
```

### What Happens Inside

1. **For each test case**:
   - Insert test input into prompt template
   - Call Claude (or other LLM) with the filled prompt
   - Get output
   - Grade output against rubric using `RubricGrader`
   - Record score (0–100%)

2. **Aggregate**:
   - Average all scores
   - Compute median, stddev, min/max
   - Identify weakest criteria

### Example Output

```
[Prompt Evaluation] Starting evaluation of 4 test cases against rubric "Code Review Rubric"
  ✓ Off-by-one in list access: A (93%)
  ✓ Race condition in shared state: C (73%)
  ✓ Correct code, no bugs: A (98%)
  ✓ Type mismatch bug: B (82%)

[Pipeline Result]
  Average Score: 86.5%
  Pass Rate: 100%
  Weakest Criteria: Severity classification is correct, Fix suggestions are actionable
```

### Quick Check: Single Function

For rapid iteration, use the shortcut:

```typescript
import { evaluatePromptSimple } from '../core/PromptEvaluationPipeline';

const score = await evaluatePromptSimple(myPrompt, myRubric, myDataset);
console.log(`Score: ${score}%`);
```

---

## Step 5: Iterate

### Understanding Your Score

| Score | Verdict | Action |
|-------|---------|--------|
| 0–50% | Broken | Rewrite prompt from scratch |
| 50–70% | Needs work | Identify weakest criterion, refine |
| 70–85% | Pretty good | Address 1–2 weak points, test again |
| 85–95% | Production-ready | Ship it, monitor in production |
| 95%+ | Excellent | Diminishing returns, probably done |

### Iteration Strategy

1. **Read the weakest criterion** from your pipeline result.
2. **Review sample outputs** that scored low on that criterion.
3. **Refine the prompt** to address it. Examples:
   - Weakest criterion: "Identifies all bugs"
     - **Add to prompt**: "List EVERY bug, including subtle ones. Double-check for race conditions, off-by-one errors, and type mismatches."
   - Weakest criterion: "Fix suggestions are actionable"
     - **Add to prompt**: "Provide specific, implementable code snippets or clear steps, not vague advice."

4. **Re-run the pipeline** with the refined prompt (v2).
5. **Compare scores**: v1 score vs. v2 score. Did it improve?
6. **Repeat until** you reach 85%+.

### Example Iteration Sequence

```
v1.0 (baseline): 68.7%
  → Weakest: "Severity classification"
  → Add to prompt: "Assign severity using this scale: ..."
  
v1.1 (improved): 74.2%
  → Weakest: "Fix suggestions"
  → Add to prompt: "Provide code snippets or explicit steps"
  
v1.2 (further improved): 81.5%
  → Weakest: "Race condition detection"
  → Add to prompt: "Check for concurrency bugs, missing locks, ..."
  
v1.3 (polished): 87.3%
  → All criteria strong
  → Ready for production ✅
```

### Shortcut: Compare Two Versions

```typescript
const comparison = await pipeline.comparePrompts(
  promptV1,
  promptV2,
  rubric,
  dataset,
  'v1 (baseline)',
  'v2 (improved)'
);

console.log(`Winner: ${comparison.winner}`);
console.log(`v1: ${comparison.prompt1_score}%`);
console.log(`v2: ${comparison.prompt2_score}%`);
console.log(`Improvement: ${comparison.difference}%`);
```

---

## Multi-Run Grading (For Non-Determinism)

Prompts are non-deterministic (LLM sampling introduces variance). For critical prompts, run evaluation 3–5 times and report confidence intervals per IEEE 29119-2 extension.

### Single-Run (Fast, Standard)

```typescript
const result = await pipeline.evaluatePrompt(prompt, rubric, dataset);
// result.aggregate.average_percentage = 82.5%
```

### Multi-Run (Robust, Recommended for Production)

```typescript
const result = await pipeline.evaluatePrompt(
  prompt,
  rubric,
  dataset,
  undefined, // Systempter (default: Claude)
  {
    runs: 3,
    temperature: [0.2, 0.5, 0.8], // Vary temperature
    seed: 12345,                    // Reproducible
  }
);

// result.aggregate.confidence_interval = {
//   lower: 78.5,
//   upper: 86.7,
//   confidence_level: 95
// }
// Interpretation: Score is 82.5% ± 4%, 95% confident
```

### Guidance

- **PR feedback**: 1 run, single score
- **Release decision**: 3 runs, report mean ± CI
- **Production audit**: 5 runs, full confidence interval, different temperatures

---

## Full End-to-End Example

```typescript
import {
  PromptEvaluationPipeline,
  TestCase,
  EvaluationRubric,
} from '../core/PromptEvaluationPipeline';

// Step 1: Draft Prompt
const prompt = `Summarize this text in 1 sentence:
{text}
Summary:`;

// Step 2: Design Rubric
const rubric: EvaluationRubric = {
  name: 'Summarization Rubric',
  criteria: [
    {
      name: 'Captures main idea',
      weight: 5,
      anchor: {
        perfect: 'Core message fully expressed',
        good: 'Core message mostly expressed',
        poor: 'Missing key information',
      },
    },
    {
      name: 'Conciseness',
      weight: 3,
      anchor: {
        perfect: 'Exactly 1 sentence',
        good: '1 sentence with minor issues',
        poor: 'Multiple sentences or run-on',
      },
    },
  ],
};

// Step 3: Create Dataset
const dataset: TestCase[] = [
  {
    id: '1',
    name: 'News article',
    input: 'Climate change is accelerating species extinction...',
    tags: ['common'],
  },
  {
    id: '2',
    name: 'Technical doc',
    input: 'The API uses JWT tokens valid for 24 hours...',
    tags: ['technical'],
  },
  {
    id: '3',
    name: 'Edge case',
    input: 'The project was good. It was nice.',
    tags: ['edge_case'],
  },
];

// Step 4 & 5: Evaluate and Iterate
async function evaluateAndIterate() {
  let currentScore = 0;
  let version = 1;

  while (currentScore < 85 && version <= 5) {
    const pipeline = new PromptEvaluationPipeline(`v${version}`);
    const result = await pipeline.evaluatePrompt(prompt, rubric, dataset);

    currentScore = result.aggregate.average_percentage;
    console.log(`v${version}: ${currentScore}%`);

    if (currentScore >= 85) {
      console.log(`✅ Production-ready!`);
      break;
    }

    // In real usage, refine prompt based on weakest_criteria
    console.log(`Weakest: ${result.weakest_criteria[0].name}`);
    version++;
  }
}

await evaluateAndIterate();
```

---

## Common Pitfalls

| Pitfall | How to Fix |
|---------|-----------|
| "I scored 75%, but production is failing" | Dataset too small (3–5 cases). Expand to 10–15 with more edge cases. |
| "My score varies wildly between runs" | Use multi-run grading. Temperature = 0.2 for consistency. |
| "Rubric criteria don't match my output format" | Re-read the anchor examples. Adjust rubric to match what you actually care about. |
| "I'm stuck at 72%, can't get higher" | Weakest criterion is hard. Either (a) improve prompt, or (b) adjust rubric if criterion is unrealistic. |

---

## See Also

- **Rubric Design Templates**: `references/rubric-design-patterns.md` (copy-paste rubrics for common tasks)
- **ISTQB/IEEE Alignment**: `agentic-qa-core/references/genai-evaluation-doctrine.md` (standards mapping)
- **RubricGrader API**: `genai-testing/providers/rubric-grader.ts` (low-level grading logic)
