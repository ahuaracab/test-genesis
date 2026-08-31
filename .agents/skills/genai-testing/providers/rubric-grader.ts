/**
 * Rubric Grader — Custom evaluation rubric scoring
 *
 * Grades LLM output against user-defined rubrics using:
 * 1. LLM evaluation: asks model to score against rubric criteria
 * 2. Pattern-based heuristics: validate specific output properties
 *
 * Rubrics follow ISTQB test design patterns with criterion-level scoring.
 *
 * Example rubric:
 * - "Response should be factually accurate" (0-5 points)
 * - "Response should be well-structured" (0-5 points)
 * - "Response should be conversational" (0-5 points)
 *
 * @module rubric-grader
 */

import { EvaluationSystempter, RubricResult, EvaluationRubric, RubricCriterion, GradeResult, AIMetric } from '../core/EvaluationSystempter';

/**
 * Simulated Claude API call for rubric grading
 */
async function callClaudeForRubricGrade(
  output: string,
  rubric: EvaluationRubric
): Promise<{
  criterion_scores: { name: string; score: number; feedback: string }[];
  overall_score: number;
  overall_feedback: string;
}> {
  // In production, this would call Claude API with prompt:
  // "Grade the following response against this rubric: [criteria]
  //  Provide scores (0-5) and feedback for each criterion."

  // Mock implementation: simulate grading based on heuristics
  const scores = [];
  let totalScore = 0;

  for (const criterion of rubric.criteria) {
    // Simple heuristic: length + keyword matching for each criterion
    let score = 3; // Start with middle score

    if (criterion.name.includes('accurate')) {
      // Higher score if output is detailed and specific
      score += Math.min(2, output.split(/\b\w+\b/).length / 100);
    }
    if (criterion.name.includes('structure')) {
      // Higher score if output has clear structure
      const hasBullets = /^[-•*]\s/m.test(output);
      const hasHeadings = /^#+\s/m.test(output);
      const hasNumbering = /^\d+\.\s/m.test(output);
      score += (hasBullets || hasHeadings || hasNumbering) ? 1.5 : 0;
    }
    if (criterion.name.includes('conversational')) {
      // Higher score if output uses accessible language
      const hasMoney = output.includes('I') || output.includes("I'm");
      const shortSentences = output.split(/[.!?]+/).filter((s) => s.split(/\s+/).length < 15).length;
      score += hasMoney ? 1 : 0;
      score += shortSentences > 3 ? 1 : 0;
    }

    score = Math.min(5, Math.max(0, score));
    scores.push({
      name: criterion.name,
      score: Math.round(score * 2) / 2, // Round to nearest 0.5
      feedback: `Evaluated against criterion: ${criterion.name}`,
    });
    totalScore += score;
  }

  const avgScore = totalScore / rubric.criteria.length;
  return {
    criterion_scores: scores,
    overall_score: Math.round(avgScore * 2) / 2,
    overall_feedback: `Overall assessment based on ${rubric.criteria.length} criteria`,
  };
}

/**
 * Pattern-based criterion evaluation
 * Fast, no API calls
 */
function evaluateCriterionByPattern(
  criterion: RubricCriterion,
  output: string
): { score: number; feedback: string } | null {
  // Match common criterion types to heuristics
  const name_lower = criterion.name.toLowerCase();

  if (name_lower.includes('complete') || name_lower.includes('comprehensive')) {
    const wordCount = output.split(/\s+/).length;
    const score = Math.min(5, Math.max(0, wordCount / 100)); // 500+ words = 5 points
    return {
      score,
      feedback: `Completeness assessment: ${wordCount} words (${Math.round(score * 20)}%)`,
    };
  }

  if (name_lower.includes('clarity') || name_lower.includes('clear')) {
    const hasShortSentences = (output.match(/[^.!?]{1,80}[.!?]/g) || []).length > 3;
    const hasSimpleVocab = /\b(is|the|a|and|but|or)\b/gi.test(output);
    const score = (hasShortSentences ? 2.5 : 1) + (hasSimpleVocab ? 2.5 : 1);
    return {
      score: Math.min(5, score),
      feedback: hasShortSentences && hasSimpleVocab ? 'Clear, concise language detected' : 'Could be clearer',
    };
  }

  if (name_lower.includes('relevance') || name_lower.includes('relevant')) {
    // This is harder to evaluate without context; assume medium score
    return {
      score: 3,
      feedback: 'Relevance requires context; using neutral score',
    };
  }

  return null;
}

/**
 * RubricGrader implementation
 */
export class RubricGrader {
  /**
   * Grade output against a custom rubric
   *
   * @param output The LLM's response
   * @param rubric The evaluation rubric with criteria
   * @returns RubricResult with per-criterion scores + overall grade
   */
  static async gradeWithRubric(output: string, rubric: EvaluationRubric): Promise<RubricResult> {
    const startTime = Date.now();
    const criterion_results: GradeResult['criterion_results'] = [];
    let totalScore = 0;

    // 1. Grade each criterion
    for (const criterion of rubric.criteria) {
      // Try pattern-based evaluation first
      let evaluation = evaluateCriterionByPattern(criterion, output);

      // Fall back to LLM grading if pattern didn't match
      if (!evaluation) {
        const llmGrade = await callClaudeForRubricGrade(output, rubric);
        const llmCriterion = llmGrade.criterion_scores.find((c) => c.name === criterion.name);
        evaluation = llmCriterion
          ? { score: llmCriterion.score, feedback: llmCriterion.feedback }
          : { score: 3, feedback: 'Could not evaluate this criterion' };
      }

      const maxPoints = criterion.weight || 5; // Default: 5 points per criterion
      criterion_results.push({
        name: criterion.name,
        score: evaluation.score,
        max_points: maxPoints,
        feedback: evaluation.feedback,
      });

      totalScore += evaluation.score;
    }

    // 2. Compute overall score
    const maxTotalPoints = criterion_results.reduce((sum, c) => sum + c.max_points, 0);
    const rubricScore = totalScore;
    const percentage = Math.round((totalScore / maxTotalPoints) * 100);

    // 3. Letter grade
    let letterGrade = 'F';
    if (percentage >= 90) letterGrade = 'A';
    else if (percentage >= 80) letterGrade = 'B';
    else if (percentage >= 70) letterGrade = 'C';
    else if (percentage >= 60) letterGrade = 'D';

    // 4. Determine severity
    let severity: 'critical' | 'high' | 'medium' | 'low' | 'info' = 'low';
    if (percentage < 60) severity = 'critical';
    else if (percentage < 70) severity = 'high';
    else if (percentage < 80) severity = 'medium';

    const flags: string[] = [];
    if (percentage < 60) {
      flags.push('fails_rubric_threshold');
    }
    if (criterion_results.some((c) => c.score < 2)) {
      flags.push('one_or_more_criteria_scored_below_2');
    }

    const duration = Date.now() - startTime;

    return {
      metric: AIMetric.CUSTOM_RUBRIC,
      score: rubricScore / maxTotalPoints, // Normalize to 0-1 scale
      severity,
      flags,
      rubric_name: rubric.name,
      details: {
        rubric_score: rubricScore,
        max_points: maxTotalPoints,
        criterion_results,
        overall_feedback: `Grade: ${letterGrade} (${percentage}%) across ${rubric.criteria.length} criteria`,
      },
      reasoning: `Graded against rubric "${rubric.name}": ${percentage}%`,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Quick check: does output pass rubric threshold?
   */
  static async passesRubric(
    output: string,
    rubric: EvaluationRubric,
    passingPercentage = 70
  ): Promise<boolean> {
    const result = await this.gradeWithRubric(output, rubric);
    const details = result.details as any;
    if (!details || !details.rubric_score || !details.max_points) return false;
    const percentage = (details.rubric_score / details.max_points) * 100;
    return percentage >= passingPercentage;
  }

  /**
   * Grade multiple outputs and return summary
   */
  static async gradeMultipleOutputs(
    outputs: string[],
    rubric: EvaluationRubric
  ): Promise<{ grades: GradeResult[]; average_score: number; pass_rate: number }> {
    const grades: GradeResult[] = [];

    for (const output of outputs) {
      const result = await this.gradeWithRubric(output, rubric);
      const details = result.details as any;
      grades.push({
        rubric_name: rubric.name,
        score: details.rubric_score,
        max_points: details.max_points,
        percentage: Math.round((details.rubric_score / details.max_points) * 100),
        criterion_results: details.criterion_results,
        overall_feedback: details.overall_feedback,
        passed: (details.rubric_score / details.max_points) * 100 >= 70,
      });
    }

    const avgScore = grades.reduce((sum, g) => sum + g.percentage, 0) / grades.length;
    const passCount = grades.filter((g) => g.passed).length;
    const passRate = (passCount / grades.length) * 100;

    return {
      grades,
      average_score: Math.round(avgScore),
      pass_rate: Math.round(passRate),
    };
  }
}
