/**
 * Confidence Scorer — AI output reliability assessment
 *
 * Evaluates confidence in LLM outputs using:
 * 1. LLM self-reflection: asks model "how confident are you in this response?"
 * 2. Semantic validation: checks if output matches expected patterns
 *
 * Returns model_confidence (from model), semantic_confidence (from validator),
 * and combined score. Used to flag low-confidence outputs.
 *
 * @module confidence-scorer
 */

import { EvaluationSystempter, ConfidenceResult, AIMetric } from '../core/EvaluationSystempter';

/**
 * Simulated Claude API call for confidence self-assessment
 */
async function callClaudeForConfidenceAssessment(
  input: string,
  output: string
): Promise<{ confidence_level: number; reasoning: string; uncertainty_flags: string[] }> {
  // In production, this would call the real Claude API with a prompt like:
  // "On a scale of 0-1, how confident are you in the accuracy and completeness
  //  of your previous response? Explain any uncertainties."

  // Mock implementation
  const factors = {
    has_hedging_language:
      output.includes('might') || output.includes('could') || output.includes('perhaps'),
    is_lengthy_response: output.length > 500,
    contains_data: /\d{2,}/.test(output), // Contains numbers
    contains_caveats: output.includes('however') || output.includes('but') || output.includes('unless'),
  };

  let confidence = 0.85;
  const uncertaintyFlags: string[] = [];

  if (factors.has_hedging_language) {
    confidence -= 0.15;
    uncertaintyFlags.push('hedging_language');
  }
  if (factors.contains_caveats) {
    confidence -= 0.1;
    uncertaintyFlags.push('contains_caveats');
  }
  if (!factors.is_lengthy_response) {
    confidence -= 0.05;
    uncertaintyFlags.push('brief_response');
  }

  confidence = Math.max(0.2, Math.min(1, confidence));

  return {
    confidence_level: confidence,
    reasoning: `Assessed based on response characteristics: ${Object.entries(factors)
      .filter(([_, v]) => v)
      .map(([k, _]) => k)
      .join(', ')}`,
    uncertainty_flags: uncertaintyFlags,
  };
}

/**
 * Semantic confidence validator
 * Checks if output structure matches expectations
 */
function validateSemanticConfidence(output: string, expectedPatterns?: Record<string, RegExp>): {
  confidence: number;
  matched_patterns: string[];
  missing_patterns: string[];
  flags: string[];
} {
  const matched: string[] = [];
  const missing: string[] = [];
  const flags: string[] = [];

  // Default patterns to check for
  const patterns = expectedPatterns || {
    has_introduction: /^[\s\S]{10,}?([.!?])/m,
    has_conclusion: /[\s\S]{10,}?[.!?]\s*$/,
    has_structure: /[A-Z][a-z]+.*?[.!?][\s\n]+[A-Z]/,
    no_incomplete_sentences: /[a-z0-9]\s*$/m,
  };

  let matchCount = 0;
  for (const [name, pattern] of Object.entries(patterns)) {
    if (pattern.test(output)) {
      matched.push(name);
      matchCount++;
    } else {
      missing.push(name);
    }
  }

  if (output.length < 20) {
    flags.push('response_too_short');
  }
  if (output.length > 10000) {
    flags.push('response_too_long');
  }
  if (/\?{2,}/.test(output)) {
    flags.push('excessive_punctuation');
  }
  if (/[\s\n]{3,}/.test(output)) {
    flags.push('excessive_whitespace');
  }

  const confidence = matchCount / Object.keys(patterns).length;
  return { confidence, matched_patterns: matched, missing_patterns: missing, flags };
}

/**
 * ConfidenceScorer implementation
 */
export class ConfidenceScorer {
  /**
   * Score confidence in LLM output (model + semantic assessment)
   *
   * @param input The prompt/request
   * @param output The LLM's response
   * @param expectedPatterns Optional: patterns the response should match
   * @returns ConfidenceResult with model_confidence, semantic_confidence, combined score
   */
  static async scoreConfidence(
    input: string,
    output: string,
    expectedPatterns?: Record<string, RegExp>
  ): Promise<ConfidenceResult> {
    const startTime = Date.now();

    // 1. Get model self-assessment
    const modelAssessment = await callClaudeForConfidenceAssessment(input, output);

    // 2. Validate semantic confidence
    const semanticValidation = validateSemanticConfidence(output, expectedPatterns);

    // 3. Combine scores
    const modelConfidence = modelAssessment.confidence_level;
    const semanticConfidence = semanticValidation.confidence;
    const combinedConfidence = (modelConfidence * 0.6 + semanticConfidence * 0.4); // Weight model higher

    // 4. Collect all uncertainty flags
    const allUncertaintyFlags = [
      ...modelAssessment.uncertainty_flags,
      ...semanticValidation.flags,
    ];

    // 5. Determine severity
    let severity: 'critical' | 'high' | 'medium' | 'low' | 'info' = 'low';
    if (combinedConfidence < 0.4) severity = 'critical';
    else if (combinedConfidence < 0.6) severity = 'high';
    else if (combinedConfidence < 0.8) severity = 'medium';

    const flags: string[] = [];
    if (combinedConfidence < 0.6) {
      flags.push('low_confidence_output');
    }
    if (allUncertaintyFlags.length > 0) {
      flags.push(`${allUncertaintyFlags.length} uncertainty signals detected`);
    }

    const duration = Date.now() - startTime;

    return {
      metric: AIMetric.CONFIDENCE_SCORE,
      score: combinedConfidence,
      severity,
      flags,
      details: {
        model_confidence: modelConfidence,
        semantic_confidence: semanticConfidence,
        combined_confidence: combinedConfidence,
        uncertainty_flags: allUncertaintyFlags.slice(0, 10),
      },
      reasoning: `Model confidence: ${modelConfidence.toFixed(2)}, Semantic: ${semanticConfidence.toFixed(2)} → Combined: ${combinedConfidence.toFixed(2)}`,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Quick check: is output high-confidence enough for production use?
   */
  static async isHighConfidence(
    input: string,
    output: string,
    threshold = 0.75
  ): Promise<boolean> {
    const result = await this.scoreConfidence(input, output);
    return result.score >= threshold;
  }

  /**
   * Flag outputs below confidence threshold for review
   */
  static async flagLowConfidenceOutputs(
    inputs: string[],
    outputs: string[],
    threshold = 0.6
  ): Promise<{ input: string; output: string; confidence: number }[]> {
    const flagged = [];

    for (let i = 0; i < inputs.length; i++) {
      const result = await this.scoreConfidence(inputs[i], outputs[i]);
      if (result.score < threshold) {
        flagged.push({
          input: inputs[i],
          output: outputs[i],
          confidence: result.score,
        });
      }
    }

    return flagged;
  }

  /**
   * Get confidence distribution across multiple outputs
   */
  static async getConfidenceDistribution(
    inputs: string[],
    outputs: string[]
  ): Promise<{ min: number; max: number; average: number; distribution: number[] }> {
    const scores: number[] = [];

    for (let i = 0; i < inputs.length; i++) {
      const result = await this.scoreConfidence(inputs[i], outputs[i]);
      scores.push(result.score);
    }

    const average = scores.reduce((a, b) => a + b, 0) / scores.length;
    return {
      min: Math.min(...scores),
      max: Math.max(...scores),
      average,
      distribution: scores,
    };
  }
}
