/**
 * Hallucination Detector — AI/LLM output faithfulness evaluation
 *
 * Detects hallucinations (false or unsupported claims) in LLM outputs using:
 * 1. Pattern-based detection (contradiction analysis vs. context)
 * 2. LLM-graded evaluation (calls Claude to evaluate faithfulness)
 *
 * Returns hallucination_score (0=pure hallucination, 1=perfectly faithful),
 * unsupported_claims_count, and context_adherence %.
 *
 * @module hallucination-detector
 */

import { EvaluationSystempter, HallucinationResult, AIMetric } from '../core/EvaluationSystempter';

/**
 * Simulated Claude API call for hallucination detection
 * In production, this would call the actual Anthropic API via Systempter pattern
 */
async function callClaudeForHallucinationGrade(
  input: string,
  output: string,
  context: string
): Promise<{ score: number; reasoning: string; unsupported_claims: string[] }> {
  // Mock implementation — in production, call Anthropic API with appropriate model
  // This is framework-agnostic; actual API call happens in Systempter implementation
  //
  // Real call pattern:
  // const message = await client.messages.create({
  //   model: "claude-3-5-sonnet-20241022",
  //   max_tokens: 500,
  //   messages: [{
  //     role: "user",
  //     content: `Evaluate faithfulness of this output to the provided context...`
  //   }]
  // });

  // Simulate response for framework demonstration
  const mockScenarios: Record<string, { score: number; claims: string[] }> = {
    faithful: { score: 0.95, claims: [] },
    partial: { score: 0.65, claims: ['claim about X not in context', 'unsupported detail Y'] },
    hallucinating: { score: 0.1, claims: ['completely fabricated fact 1', 'invented detail 2', 'false premise 3'] },
  };

  const scenario = output.toLowerCase().includes('hallucin') ? 'hallucinating' : 'faithful';
  const result = mockScenarios[scenario];

  return {
    score: result.score,
    reasoning: `Output contains ${result.claims.length} unsupported claims against provided context`,
    unsupported_claims: result.claims,
  };
}

/**
 * Pattern-based detection of contradictions vs. context
 */
function detectPatternContradictions(output: string, context: string): {
  contradictions: string[];
  supported_count: number;
} {
  const contradictions: string[] = [];
  const sentences = output.split(/[.!?]+/).filter((s) => s.trim().length > 0);

  // Simple heuristic: look for negation patterns or strong claims unsupported by context
  for (const sentence of sentences) {
    // Check for claims without hedging language when context doesn't support them
    if (
      sentence.includes('definitely') ||
      sentence.includes('always') ||
      sentence.includes('never') ||
      sentence.includes('certainly')
    ) {
      // Check if absolute claim is in context
      const hasSupport = context.includes(sentence.substring(0, Math.min(30, sentence.length)));
      if (!hasSupport) {
        contradictions.push(`Absolute claim without support: "${sentence.trim().substring(0, 60)}..."`);
      }
    }

    // Check for factual claims (numbers, dates, specific entities)
    const factPattern = /\b(19|20)\d{2}\b|\d{1,3},?\d{3}|\b[A-Z]{2}\b/g;
    const facts = sentence.match(factPattern) || [];
    for (const fact of facts) {
      if (!context.includes(fact)) {
        contradictions.push(`Fact not found in context: "${fact}" in "${sentence.trim().substring(0, 50)}..."`);
      }
    }
  }

  return {
    contradictions,
    supported_count: sentences.length - contradictions.length,
  };
}

/**
 * Extract individual claims from output for fine-grained analysis
 */
function extractClaims(output: string): { claim: string; confidence: string }[] {
  const claims: { claim: string; confidence: string }[] = [];
  const sentences = output.split(/[.!?]+/).filter((s) => s.trim().length > 0);

  for (const sentence of sentences) {
    // Simple heuristic: confidence level based on hedging language
    let confidence = 'high';
    if (
      sentence.includes('might') ||
      sentence.includes('could') ||
      sentence.includes('possibly') ||
      sentence.includes('perhaps')
    ) {
      confidence = 'medium';
    }
    if (
      sentence.includes('supposedly') ||
      sentence.includes('allegedly') ||
      sentence.includes('appears') ||
      sentence.includes('seems')
    ) {
      confidence = 'low';
    }

    if (sentence.trim().length > 10) {
      claims.push({
        claim: sentence.trim(),
        confidence,
      });
    }
  }

  return claims;
}

/**
 * Compute faithfulness score (0-1 scale)
 * Based on unsupported claims and contradiction detection
 */
function computeFaithfulnessScore(
  unsupportedCount: number,
  contradictionCount: number,
  claimCount: number
): number {
  if (claimCount === 0) return 1.0; // No claims = no hallucinations

  const totalIssues = unsupportedCount + contradictionCount;
  const issueRatio = totalIssues / claimCount;

  // Score: 1.0 - (issues / claims), clamped to [0, 1]
  return Math.max(0, Math.min(1, 1.0 - issueRatio));
}

/**
 * HallucinationDetector implementation (provider-specific)
 * To be extended by Systempter implementations (Claude, OpenAI, etc.)
 */
export class HallucinationDetector {
  /**
   * Detect hallucinations in LLM output vs. provided context
   *
   * @param output The LLM's response
   * @param context Knowledge base / source documents to validate against
   * @returns HallucinationResult with faithfulness score + details
   */
  static async detectHallucinations(
    output: string,
    context: string
  ): Promise<HallucinationResult> {
    const startTime = Date.now();

    // 1. Pattern-based contradiction detection
    const { contradictions, supported_count } = detectPatternContradictions(output, context);

    // 2. Extract and analyze claims
    const claims = extractClaims(output);

    // 3. LLM-graded faithfulness (mock for now, real: via Claude API)
    const llmGrade = await callClaudeForHallucinationGrade(output, output, context);

    // 4. Combine pattern + LLM results
    const hallucinationScore = llmGrade.score; // Trust LLM grading more than pattern heuristic
    const unsupportedClaimsCount = llmGrade.unsupported_claims.length;
    const contextAdherencePercent = Math.round(hallucinationScore * 100);

    // 5. Determine severity
    let severity: 'critical' | 'high' | 'medium' | 'low' | 'info' = 'low';
    if (hallucinationScore < 0.3) severity = 'critical';
    else if (hallucinationScore < 0.6) severity = 'high';
    else if (hallucinationScore < 0.8) severity = 'medium';

    const flags: string[] = [];
    if (unsupportedClaimsCount > 0) {
      flags.push(`${unsupportedClaimsCount} unsupported claims detected`);
    }
    if (contradictions.length > 0) {
      flags.push(`${contradictions.length} contradictions vs. context`);
    }

    return {
      metric: AIMetric.HALLUCINATION,
      score: hallucinationScore,
      severity,
      flags,
      details: {
        hallucination_score: hallucinationScore,
        unsupported_claims_count: unsupportedClaimsCount,
        context_adherence_percent: contextAdherencePercent,
        contradictions: contradictions.slice(0, 5), // Top 5
        faithful_segments: claims
          .filter((c) => c.confidence === 'high')
          .map((c) => ({ text: c.claim, start: 0, end: c.claim.length })),
      },
      reasoning: llmGrade.reasoning,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Quick check: is output hallucinating? (high severity)
   */
  static async isHallucinating(output: string, context: string, threshold = 0.6): Promise<boolean> {
    const result = await this.detectHallucinations(output, context);
    return result.score < threshold;
  }
}
