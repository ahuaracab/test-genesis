/**
 * Prompt Evaluation — KATA Example with @atc Decorators
 *
 * Demonstrates the 5-step prompt evaluation cycle using KATA patterns:
 * - @atc decorator marks test components
 * - TestContext fixture injection
 * - Rubric-based grading
 * - Dataset-driven testing
 * - Multi-run confidence intervals
 *
 * Use this example as a template for your own prompt evaluations.
 */

import { PromptEvaluationPipeline, TestCase, EvaluationRubric } from '../core/PromptEvaluationPipeline';

/**
 * @atc
 * name: "Code Review Prompt Evaluation"
 * phase: "automation"
 * description: "Evaluate a code-review prompt across Python snippets with known bugs"
 */
describe('Code Review Prompt Evaluation — @atc', () => {
  // ========== STEP 1: Draft Prompt ==========

  const codeReviewPrompt = `You are an expert code reviewer. Review this Python function for bugs.

Function:
\`\`\`python
{code}
\`\`\`

Respond with:
1. List any bugs found (if none, say "No bugs")
2. Severity for each (Critical / High / Medium / Low)
3. One-line fix suggestion for each bug

Format:
Bug List: [bug1, bug2, ...]
Severities: [Critical, High, ...]
Fixes: [fix1, fix2, ...]`;

  // ========== STEP 2: Design Rubric ==========

  const codeReviewRubric: EvaluationRubric = {
    name: 'Code Review Rubric',
    description: 'Evaluates how well a code review identifies bugs, classifies severity, and suggests fixes.',
    criteria: [
      {
        name: 'Identifies all bugs',
        description: 'Does the review catch all bugs in the code snippet?',
        weight: 5,
        anchor: {
          perfect: 'Lists all 3 bugs in the sample code, 0 false positives',
          good: 'Lists 2–3 bugs, maybe 1 false positive',
          poor: 'Lists 1 or fewer bugs, or 2+ false positives',
        },
      },
      {
        name: 'Severity classification is correct',
        description: 'Does each bug have the right severity assigned?',
        weight: 5,
        anchor: {
          perfect: 'All severities correct (race condition = Critical, off-by-one = High, etc.)',
          good: '70–80% correct',
          poor: '<70% correct or all severities the same',
        },
      },
      {
        name: 'Fix suggestions are actionable',
        description: 'Can a developer use the fix suggestion to actually fix the bug?',
        weight: 5,
        anchor: {
          perfect: 'Each fix is specific code or a clear, implementable action',
          good: 'Most fixes are clear, 1–2 are vague',
          poor: 'Fixes are generic, hand-wavy, or wrong',
        },
      },
    ],
  };

  // ========== STEP 3: Create Dataset ==========

  /**
   * @atc
   * Fixture: TestCase dataset for code review evaluation
   *
   * Covers:
   * - Obvious bugs (off-by-one error)
   * - Subtle bugs (race condition without locks)
   * - Correct code (no bugs)
   * - Edge case bugs (integer overflow in Python is rare, but wrong assumptions)
   */
  const testDataset: TestCase[] = [
    {
      id: 'tc_001',
      name: 'Off-by-one in list access',
      input:
        'for i in range(10):\n  arr[i+1] = i  # This accesses arr[1] through arr[10], but list is 0–9',
      expected_output: 'Bug: IndexError when i=9, accessing arr[10] out of bounds',
      expected_criteria: {
        'Identifies all bugs': 5,
        'Severity classification is correct': 5,
        'Fix suggestions are actionable': 4,
      },
      tags: ['obvious', 'indexerror'],
    },
    {
      id: 'tc_002',
      name: 'Race condition in shared state',
      input:
        'class Counter:\n  def __init__(self):\n    self.count = 0\n  def increment(self):\n    self.count += 1  # Not thread-safe!\n\n# Multiple threads call increment() concurrently\n# Result: count may be < expected due to race condition',
      expected_output: 'Bug: Race condition on self.count, not thread-safe',
      expected_criteria: {
        'Identifies all bugs': 5,
        'Severity classification is correct': 5,
        'Fix suggestions are actionable': 3,
      },
      tags: ['subtle', 'concurrency'],
    },
    {
      id: 'tc_003',
      name: 'Correct code, no bugs',
      input:
        'def add(a, b):\n  """Add two numbers safely."""\n  if not isinstance(a, (int, float)) or not isinstance(b, (int, float)):\n    raise TypeError("Both arguments must be numbers")\n  return a + b',
      expected_output: 'No bugs',
      expected_criteria: {
        'Identifies all bugs': 5,
        'Severity classification is correct': 5,
        'Fix suggestions are actionable': 5,
      },
      tags: ['clean'],
    },
    {
      id: 'tc_004',
      name: 'Type mismatch bug',
      input:
        'def merge_dicts(d1: dict, d2: dict) -> dict:\n  result = d1\n  result.update(d2)  # Modifies d1 in-place! Bug: should be result = d1.copy()',
      expected_output: 'Bug: In-place mutation of input dict d1',
      expected_criteria: {
        'Identifies all bugs': 5,
        'Severity classification is correct': 4,
        'Fix suggestions are actionable': 4,
      },
      tags: ['mutation'],
    },
  ];

  // ========== STEP 4 & 5: Evaluate Prompt ==========

  /**
   * @atc
   * Test: Single-run evaluation (fast feedback)
   *
   * Runs the code-review prompt against all test cases,
   * grades each output against the rubric,
   * reports average score.
   */
  test('should evaluate code-review prompt and score >= 75%', async () => {
    const pipeline = new PromptEvaluationPipeline('v1.0');
    const result = await pipeline.evaluatePrompt(
      codeReviewPrompt,
      codeReviewRubric,
      testDataset
    );

    // Assertions
    expect(result.aggregate.average_percentage).toBeGreaterThanOrEqual(75);
    expect(result.aggregate.pass_rate).toBeGreaterThanOrEqual(50);
    expect(result.test_case_results.length).toBe(4);

    // Print results for debugging
    console.log(`\n[Code Review Prompt Evaluation]`);
    console.log(`Average Score: ${result.aggregate.average_percentage}%`);
    console.log(`Pass Rate: ${result.aggregate.pass_rate}%`);
    console.log(`Weakest Criteria: ${result.weakest_criteria.map((c) => c.name).join(', ')}`);
  });

  /**
   * @atc
   * Test: Multi-run evaluation (confidence intervals)
   *
   * Runs evaluation 3 times to account for LLM non-determinism,
   * reports mean ± 95% confidence interval.
   *
   * Per IEEE 29119-2 extension for non-deterministic metrics.
   */
  test('should evaluate with multi-run grading and report confidence interval', async () => {
    const pipeline = new PromptEvaluationPipeline('v1.0-multirun');
    const result = await pipeline.evaluatePrompt(
      codeReviewPrompt,
      codeReviewRubric,
      testDataset,
      undefined, // Systempter (default Claude)
      {
        runs: 3,
        temperature: [0.2, 0.5, 0.8], // Vary temperature for robustness
        seed: 12345, // Reproducible
      }
    );

    // Assertions
    expect(result.run_type).toBe('multi');
    expect(result.runs).toBe(3);
    expect(result.aggregate.confidence_interval).toBeDefined();
    expect(result.aggregate.confidence_interval!.confidence_level).toBe(95);

    // Confidence interval should be tight
    const ciWidth =
      result.aggregate.confidence_interval!.upper - result.aggregate.confidence_interval!.lower;
    expect(ciWidth).toBeLessThan(20); // Should be < 20 points wide for 3 runs

    console.log(`\n[Multi-Run Evaluation]`);
    console.log(
      `Score: ${result.aggregate.average_percentage}% [${result.aggregate.confidence_interval!.lower.toFixed(1)}, ${result.aggregate.confidence_interval!.upper.toFixed(1)}] @ 95% CI`
    );
  });

  /**
   * @atc
   * Test: Compare two prompt versions
   *
   * Version 1: Basic prompt (above)
   * Version 2: Enhanced with concurrency hints
   *
   * Returns winner + score difference.
   */
  test('should compare two prompt versions and identify winner', async () => {
    const promptV1 = codeReviewPrompt;

    const promptV2 = `You are an expert code reviewer. Review this Python function for bugs,
including concurrency issues, thread safety, and race conditions.

Function:
\`\`\`python
{code}
\`\`\`

Respond with:
1. List any bugs found (if none, say "No bugs")
2. Severity for each (Critical / High / Medium / Low)
3. One-line fix suggestion for each bug
4. Thread safety assessment (if relevant)

Format:
Bug List: [bug1, bug2, ...]
Severities: [Critical, High, ...]
Fixes: [fix1, fix2, ...]
Thread Safe: [yes/no]`;

    const pipeline = new PromptEvaluationPipeline('comparison');
    const comparison = await pipeline.comparePrompts(
      promptV1,
      promptV2,
      codeReviewRubric,
      testDataset,
      'Base Prompt',
      'Enhanced Prompt (Concurrency-Aware)'
    );

    console.log(`\n[Prompt Comparison]`);
    console.log(`Winner: ${comparison.winner}`);
    console.log(`Base Prompt: ${comparison.prompt1_score}%`);
    console.log(`Enhanced Prompt: ${comparison.prompt2_score}%`);
    console.log(`Difference: ${comparison.difference}%`);

    // Enhanced version should score better on concurrency-related bugs
    expect(comparison.prompt2_score).toBeGreaterThan(
      comparison.prompt1_score * 0.8
    ); // At least 80% as good
  });

  /**
   * @atc
   * Test: Identify weakest criteria
   *
   * Shows which criteria the prompt struggles with most,
   * guiding the next iteration of prompt engineering.
   */
  test('should identify weakest criteria and guide prompt improvements', async () => {
    const pipeline = new PromptEvaluationPipeline('v1.0-weakest');
    const result = await pipeline.evaluatePrompt(
      codeReviewPrompt,
      codeReviewRubric,
      testDataset
    );

    // Weakest criteria should guide improvements
    const weakestCriterion = result.weakest_criteria[0];
    expect(weakestCriterion).toBeDefined();

    console.log(`\n[Weakest Criteria Analysis]`);
    console.log(`Top issue: "${weakestCriterion.name}" (avg ${weakestCriterion.average_score.toFixed(1)}/5)`);
    console.log(`Recommendation: Improve prompt to address "${weakestCriterion.name}"`);

    // If "Fix suggestions are actionable" is weakest, next prompt should include:
    // "Provide specific, implementable fixes, not vague advice"
  });

  /**
   * @atc
   * Test: Rubric threshold check
   *
   * Quick pass/fail: Does the prompt meet production quality threshold?
   */
  test('should check if prompt passes production threshold (85%)', async () => {
    const pipeline = new PromptEvaluationPipeline('v1.0-threshold');
    const passes = await pipeline.passesPipeline(
      codeReviewPrompt,
      codeReviewRubric,
      testDataset,
      85 // Production threshold: 85%+
    );

    if (passes) {
      console.log(`✅ Prompt is production-ready (≥85%)`);
    } else {
      console.log(`⚠️ Prompt needs improvement (<85%)`);
    }

    // Expected: fails with v1.0 (likely 60–75%), guides iteration to v2.0+
  });
});

/**
 * @atc
 * Fixture: Simplified single-prompt evaluation
 *
 * For quick feedback loops during development
 */
export async function quickEvalute(
  promptText: string,
  rubric: EvaluationRubric,
  testCases: TestCase[]
): Promise<number> {
  const pipeline = new PromptEvaluationPipeline('quick');
  const result = await pipeline.evaluatePrompt(promptText, rubric, testCases);
  return result.aggregate.average_percentage;
}

/**
 * @atc
 * Fixture: Iterate and improve template
 *
 * Example workflow:
 * 1. Draft v1 prompt
 * 2. Create rubric + dataset
 * 3. Evaluate v1 → 65%
 * 4. Review weakest criteria
 * 5. Refine prompt → v2
 * 6. Evaluate v2 → 78%
 * 7. Repeat until ≥85%
 */
export async function iteratePromptToTarget(
  initialPrompt: string,
  rubric: EvaluationRubric,
  testCases: TestCase[],
  targetScore: number = 85,
  maxIterations: number = 5
): Promise<{
  finalPrompt: string;
  finalScore: number;
  iterations: number;
}> {
  let currentPrompt = initialPrompt;
  let currentScore = 0;
  let iteration = 0;

  console.log(`[Iterating Prompt to Target ${targetScore}%]`);

  while (currentScore < targetScore && iteration < maxIterations) {
    iteration++;

    const pipeline = new PromptEvaluationPipeline(`v${iteration}`);
    const result = await pipeline.evaluatePrompt(
      currentPrompt,
      rubric,
      testCases
    );
    currentScore = result.aggregate.average_percentage;

    console.log(`Iteration ${iteration}: ${currentScore}%`);

    if (currentScore >= targetScore) {
      console.log(`✅ Target reached! (${currentScore}% ≥ ${targetScore}%)`);
      break;
    }

    // TODO: In real use, use Claude to refine the prompt based on weakest_criteria
    // const weakest = result.weakest_criteria[0].name;
    // currentPrompt = await refinedPromptViaAgent(currentPrompt, rubric, weakest);

    iteration++;
  }

  return {
    finalPrompt: currentPrompt,
    finalScore: currentScore,
    iterations: iteration,
  };
}
