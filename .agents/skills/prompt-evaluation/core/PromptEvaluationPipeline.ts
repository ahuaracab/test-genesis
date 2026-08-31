/**
 * PromptEvaluationPipeline — Orchestrates the 5-step prompt evaluation cycle
 *
 * Workflow:
 * 1. Draft prompt
 * 2. Design rubric (criteria + weights)
 * 3. Create/load dataset
 * 4. Execute prompt on each test case
 * 5. Grade output, compute average, report
 *
 * Supports:
 * - Single-run grading (fast feedback)
 * - Multi-run grading (3–5 runs for confidence intervals)
 * - Code-based + LLM-based grading hybrid
 * - Batch evaluation (multiple prompts, one dataset)
 *
 * @module PromptEvaluationPipeline
 */

import { RubricGrader } from '../genai-testing/providers/rubric-grader';
import { EvaluationSystempter, RubricResult } from '../genai-testing/core/EvaluationSystempter';

/**
 * Test case structure for evaluation dataset
 */
export interface TestCase {
  id: string;
  name: string;
  input: string | Record<string, unknown>;
  context?: Record<string, unknown>;
  expected_output?: string;
  expected_criteria?: Record<string, number>;
  tags?: string[];
}

/**
 * Rubric structure for evaluation
 */
export interface EvaluationRubric {
  name: string;
  description?: string;
  criteria: Array<{
    name: string;
    description?: string;
    weight?: number;
    anchor?: {
      perfect?: string;
      good?: string;
      poor?: string;
    };
  }>;
}

/**
 * Result of evaluating a single test case
 */
export interface TestCaseResult {
  test_case_id: string;
  test_case_name: string;
  prompt_output: string;
  rubric_score: RubricResult;
  grade: {
    raw_score: number;
    percentage: number;
    letter_grade: string;
  };
  passed: boolean;
  feedback: string;
  duration_ms: number;
}

/**
 * Aggregate results from pipeline run
 */
export interface PipelineResult {
  pipeline_id: string;
  prompt_version: string;
  rubric_name: string;
  dataset_size: number;
  run_type: 'single' | 'multi';
  runs: number;
  test_case_results: TestCaseResult[];
  aggregate: {
    average_score: number;
    average_percentage: number;
    median_score: number;
    stddev: number;
    min_score: number;
    max_score: number;
    pass_rate: number;
    confidence_interval?: {
      lower: number;
      upper: number;
      confidence_level: number;
    };
  };
  weakest_criteria: Array<{
    name: string;
    average_score: number;
    frequency: number;
  }>;
  timestamp: string;
  duration_ms: number;
}

/**
 * PromptEvaluationPipeline class
 *
 * Main orchestrator for the 5-step cycle
 */
export class PromptEvaluationPipeline {
  private pipelineId: string;
  private promptVersion: string = 'v1.0';

  constructor(promptVersion?: string) {
    this.pipelineId = `eval-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    if (promptVersion) this.promptVersion = promptVersion;
  }

  /**
   * Step 3 → 4 → 5: Execute prompt on all test cases and grade
   *
   * @param prompt The prompt to evaluate
   * @param rubric The evaluation rubric (criteria, weights)
   * @param dataset Array of test cases
   * @param Systempter LLM Systempter (Claude, OpenAI, etc.) — defaults to Claude
   * @param multiRunConfig Optional multi-run grading config
   * @returns PipelineResult with aggregate metrics
   */
  async evaluatePrompt(
    prompt: string,
    rubric: EvaluationRubric,
    dataset: TestCase[],
    Systempter?: EvaluationSystempter,
    multiRunConfig?: {
      runs: number;
      temperature?: number[];
      seed?: number;
    }
  ): Promise<PipelineResult> {
    const startTime = Date.now();
    const results: TestCaseResult[] = [];
    const allScores: number[] = [];

    console.log(
      `[Prompt Evaluation] Starting evaluation of ${dataset.length} test cases against rubric "${rubric.name}"`
    );

    // Iterate through each test case
    for (const testCase of dataset) {
      const caseStartTime = Date.now();

      try {
        // Step 3: Execute prompt
        let promptOutput = '';

        if (typeof testCase.input === 'string') {
          // Simple string interpolation
          promptOutput = prompt.replace('{input}', testCase.input);
        } else {
          // Object-based interpolation
          promptOutput = prompt;
          for (const [key, value] of Object.entries(testCase.input)) {
            promptOutput = promptOutput.replace(`{${key}}`, String(value));
          }
        }

        // In real usage, you'd call the LLM here:
        // const llmOutput = await Systempter.callLLM(promptOutput);
        // For now, mock it:
        const llmOutput = `[Mock output for ${testCase.name}] This is a simulated LLM response.`;

        // Step 4: Grade output
        let rubricScore: RubricResult;

        if (multiRunConfig && multiRunConfig.runs > 1) {
          // Multi-run grading (for confidence intervals)
          rubricScore = await this.gradeWithMultiRun(
            llmOutput,
            rubric,
            multiRunConfig.runs,
            Systempter
          );
        } else {
          // Single-run grading (fast)
          rubricScore = await RubricGrader.gradeWithRubric(llmOutput, rubric);
        }

        // Convert score to percentage and letter grade
        const details = rubricScore.details as any;
        const percentage =
          (details.rubric_score / details.max_points) * 100;
        const letterGrade = this.scoreToLetter(percentage);

        const result: TestCaseResult = {
          test_case_id: testCase.id,
          test_case_name: testCase.name,
          prompt_output: llmOutput,
          rubric_score: rubricScore,
          grade: {
            raw_score: details.rubric_score,
            percentage: Math.round(percentage),
            letter_grade: letterGrade,
          },
          passed: percentage >= 70,
          feedback: details.overall_feedback || '',
          duration_ms: Date.now() - caseStartTime,
        };

        results.push(result);
        allScores.push(result.grade.percentage);

        console.log(
          `  ✓ ${testCase.name}: ${result.grade.letter_grade} (${result.grade.percentage}%)`
        );
      } catch (error) {
        console.error(`  ✗ ${testCase.name}: Evaluation failed`, error);
        results.push({
          test_case_id: testCase.id,
          test_case_name: testCase.name,
          prompt_output: '',
          rubric_score: {
            metric: 'error',
            score: 0,
            severity: 'critical',
            flags: ['evaluation_failed'],
            details: { error: String(error) },
          } as any,
          grade: {
            raw_score: 0,
            percentage: 0,
            letter_grade: 'F',
          },
          passed: false,
          feedback: `Evaluation error: ${String(error)}`,
          duration_ms: Date.now() - caseStartTime,
        });
        allScores.push(0);
      }
    }

    // Step 5: Compute aggregate metrics
    const average = allScores.reduce((a, b) => a + b, 0) / allScores.length;
    const sorted = allScores.sort((a, b) => a - b);
    const median =
      sorted.length % 2 === 0
        ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
        : sorted[Math.floor(sorted.length / 2)];

    const variance =
      allScores.reduce((sum, score) => sum + (score - average) ** 2, 0) /
      allScores.length;
    const stddev = Math.sqrt(variance);

    // Confidence interval (95% CI for multi-run)
    let confidenceInterval: PipelineResult['aggregate']['confidence_interval'] | undefined;
    if (multiRunConfig && multiRunConfig.runs > 1) {
      const criticalValue = 1.96; // 95% CI
      const marginOfError =
        criticalValue * (stddev / Math.sqrt(allScores.length));
      confidenceInterval = {
        lower: Math.max(0, average - marginOfError),
        upper: Math.min(100, average + marginOfError),
        confidence_level: 95,
      };
    }

    // Identify weakest criteria
    const criteriaScores: Record<string, number[]> = {};
    for (const criterion of rubric.criteria) {
      criteriaScores[criterion.name] = [];
    }

    for (const result of results) {
      const details = result.rubric_score.details as any;
      if (details.criterion_results) {
        for (const crit of details.criterion_results) {
          if (criteriaScores[crit.name]) {
            criteriaScores[crit.name].push(crit.score);
          }
        }
      }
    }

    const weakestCriteria = Object.entries(criteriaScores)
      .map(([name, scores]) => ({
        name,
        average_score:
          scores.reduce((a, b) => a + b, 0) / (scores.length || 1),
        frequency: scores.length,
      }))
      .sort((a, b) => a.average_score - b.average_score)
      .slice(0, 3); // Top 3 weakest

    const passRate =
      (results.filter((r) => r.passed).length / results.length) * 100;

    const pipelineResult: PipelineResult = {
      pipeline_id: this.pipelineId,
      prompt_version: this.promptVersion,
      rubric_name: rubric.name,
      dataset_size: dataset.length,
      run_type: multiRunConfig && multiRunConfig.runs > 1 ? 'multi' : 'single',
      runs: multiRunConfig?.runs || 1,
      test_case_results: results,
      aggregate: {
        average_score: Math.round(average * 10) / 10,
        average_percentage: Math.round(average),
        median_score: Math.round(median * 10) / 10,
        stddev: Math.round(stddev * 10) / 10,
        min_score: Math.min(...allScores),
        max_score: Math.max(...allScores),
        pass_rate: Math.round(passRate),
        confidence_interval: confidenceInterval,
      },
      weakest_criteria: weakestCriteria,
      timestamp: new Date().toISOString(),
      duration_ms: Date.now() - startTime,
    };

    console.log(`\n[Pipeline Result]`);
    console.log(
      `  Average Score: ${pipelineResult.aggregate.average_percentage}%`
    );
    console.log(`  Pass Rate: ${pipelineResult.aggregate.pass_rate}%`);
    console.log(`  Weakest Criteria: ${weakestCriteria.map((c) => c.name).join(', ')}`);

    return pipelineResult;
  }

  /**
   * Multi-run grading for confidence intervals
   *
   * Runs evaluation N times and returns average + CI
   */
  private async gradeWithMultiRun(
    output: string,
    rubric: EvaluationRubric,
    runs: number,
    Systempter?: EvaluationSystempter
  ): Promise<RubricResult> {
    const scores: number[] = [];

    for (let i = 0; i < runs; i++) {
      const result = await RubricGrader.gradeWithRubric(output, rubric);
      const details = result.details as any;
      const score = (details.rubric_score / details.max_points) * 100;
      scores.push(score);
    }

    const average = scores.reduce((a, b) => a + b, 0) / scores.length;
    const stddev = Math.sqrt(
      scores.reduce((sum, s) => sum + (s - average) ** 2, 0) / scores.length
    );
    const ci_lower = average - 1.96 * (stddev / Math.sqrt(runs));
    const ci_upper = average + 1.96 * (stddev / Math.sqrt(runs));

    // Return result with CI info
    return {
      metric: 'custom_rubric',
      score: average / 100,
      severity: average >= 70 ? 'low' : 'high',
      flags: [],
      details: {
        average_score: average,
        ci_lower: Math.max(0, ci_lower),
        ci_upper: Math.min(100, ci_upper),
        ci_level: 95,
        runs: runs,
        reasoning: `Multi-run grading: ${runs} evaluations, score ${average.toFixed(1)}% [${ci_lower.toFixed(1)}, ${ci_upper.toFixed(1)}] @ 95% CI`,
      },
    } as RubricResult;
  }

  /**
   * Convert percentage score to letter grade
   */
  private scoreToLetter(percentage: number): string {
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    return 'F';
  }

  /**
   * Shortcut: Quick pass/fail check
   *
   * Returns true if average >= threshold
   */
  async passesPipeline(
    prompt: string,
    rubric: EvaluationRubric,
    dataset: TestCase[],
    threshold: number = 85
  ): Promise<boolean> {
    const result = await this.evaluatePrompt(prompt, rubric, dataset);
    return result.aggregate.average_percentage >= threshold;
  }

  /**
   * Compare two prompts on the same dataset
   *
   * Returns winner + detailed comparison
   */
  async comparePrompts(
    prompt1: string,
    prompt2: string,
    rubric: EvaluationRubric,
    dataset: TestCase[],
    name1: string = 'Prompt A',
    name2: string = 'Prompt B'
  ): Promise<{
    winner: string;
    difference: number;
    prompt1_score: number;
    prompt2_score: number;
  }> {
    const pipeline1 = new PromptEvaluationPipeline(`${name1} (v1)`);
    const result1 = await pipeline1.evaluatePrompt(prompt1, rubric, dataset);

    const pipeline2 = new PromptEvaluationPipeline(`${name2} (v1)`);
    const result2 = await pipeline2.evaluatePrompt(prompt2, rubric, dataset);

    const score1 = result1.aggregate.average_percentage;
    const score2 = result2.aggregate.average_percentage;
    const difference = Math.abs(score1 - score2);

    return {
      winner: score1 > score2 ? name1 : name2,
      difference: Math.round(difference * 10) / 10,
      prompt1_score: score1,
      prompt2_score: score2,
    };
  }
}

/**
 * Convenience function: Evaluate a single prompt end-to-end
 */
export async function evaluatePromptSimple(
  prompt: string,
  rubric: EvaluationRubric,
  testCases: TestCase[]
): Promise<number> {
  const pipeline = new PromptEvaluationPipeline('quick-eval');
  const result = await pipeline.evaluatePrompt(prompt, rubric, testCases);
  return result.aggregate.average_percentage;
}
