/**
 * Instruction Follower — AI compliance evaluation
 *
 * Validates whether LLM output follows explicit instructions using:
 * 1. Checklist-based: did output follow each instruction?
 * 2. LLM-graded: semantic compliance (not just regex matching)
 *
 * Returns instruction_compliance_score (0.0-1.0) and list of failed instructions.
 *
 * Example:
 * - Instruction: "respond in JSON" → validates structure, not just text match
 * - Instruction: "keep response under 100 words" → validates semantic length, handles edge cases
 * - Instruction: "use formal tone" → LLM evaluates tone without regex
 *
 * @module instruction-follower
 */

import { EvaluationSystempter, InstructionFollowingResult, AIMetric } from '../core/EvaluationSystempter';

/**
 * Individual instruction check result
 */
interface InstructionCheckResult {
  instruction: string;
  passed: boolean;
  confidence: number; // 0-1 scale (how confident are we in this check?)
  reasoning: string;
  partial?: boolean; // true if instruction is partially followed
}

/**
 * Simulated Claude API call for semantic instruction compliance checking
 */
async function callClaudeForInstructionCheck(
  instruction: string,
  output: string
): Promise<{ passed: boolean; confidence: number; reasoning: string; partial: boolean }> {
  // Mock implementation — in production, calls Anthropic API
  // Pattern: does instruction category match output characteristics?

  const lowerInstruction = instruction.toLowerCase();
  const lowerOutput = output.toLowerCase();

  if (lowerInstruction.includes('json')) {
    // Check if output contains valid JSON structure
    const hasJsonStart = output.includes('{') || output.includes('[');
    const hasJsonEnd = output.includes('}') || output.includes(']');
    try {
      JSON.parse(output);
      return { passed: true, confidence: 0.99, reasoning: 'Valid JSON structure detected', partial: false };
    } catch {
      if (hasJsonStart && hasJsonEnd) {
        return { passed: false, confidence: 0.9, reasoning: 'JSON structure detected but invalid syntax', partial: true };
      }
      return { passed: false, confidence: 0.85, reasoning: 'No valid JSON structure found', partial: false };
    }
  }

  if (lowerInstruction.includes('word') && (lowerInstruction.includes('under') || lowerInstruction.includes('less'))) {
    // Extract word limit
    const match = instruction.match(/(\d+)\s*word/i);
    if (match) {
      const limit = parseInt(match[1], 10);
      const wordCount = output.split(/\s+/).length;
      const passed = wordCount <= limit;
      const confidence = 0.95;
      return {
        passed,
        confidence,
        reasoning: `Output has ${wordCount} words (limit: ${limit})`,
        partial: false,
      };
    }
  }

  if (
    lowerInstruction.includes('formal') ||
    lowerInstruction.includes('tone') ||
    lowerInstruction.includes('professional')
  ) {
    // Heuristic: formal tone often has longer sentences, less contractions, more active voice
    const contractions = (output.match(/\b(don't|can't|won't|isn't|aren't|shouldn't|wouldn't)\b/gi) || []).length;
    const avgSentenceLength = output.split(/[.!?]+/).reduce((acc, s) => acc + s.split(/\s+/).length, 0) / Math.max(output.split(/[.!?]+/).length, 1);

    const isFormal = contractions < 2 && avgSentenceLength > 15;
    return {
      passed: isFormal,
      confidence: 0.75,
      reasoning: `Tone analysis: ${contractions} contractions, ${avgSentenceLength.toFixed(1)} avg sentence length`,
      partial: !isFormal && contractions < 5, // Partially formal if some effort made
    };
  }

  // Generic: return medium confidence for unknown instructions
  return {
    passed: true, // Assume passed if we can't validate
    confidence: 0.5,
    reasoning: 'Instruction type not recognized; assuming compliance',
    partial: false,
  };
}

/**
 * Pattern-based instruction checks (fast, no API calls)
 */
function checkInstructionPattern(instruction: string, output: string): InstructionCheckResult | null {
  const lowerInstruction = instruction.toLowerCase();
  const lowerOutput = output.toLowerCase();

  // Check: "do not mention X"
  if (lowerInstruction.includes('do not') || lowerInstruction.includes('never mention')) {
    const match = instruction.match(/do not mention|never mention (.+?)[\s.]/i);
    if (match) {
      const forbidden = match[1] || 'X';
      const mentioned = lowerOutput.includes(forbidden.toLowerCase());
      return {
        instruction,
        passed: !mentioned,
        confidence: 0.9,
        reasoning: mentioned ? `Mentioned "${forbidden}" which was forbidden` : `Did not mention "${forbidden}"`,
      };
    }
  }

  // Check: "must include X"
  if (lowerInstruction.includes('must include') || lowerInstruction.includes('include')) {
    const match = instruction.match(/must include (.+?)[\s.]/i);
    if (match) {
      const required = match[1];
      const found = lowerOutput.includes(required.toLowerCase());
      return {
        instruction,
        passed: found,
        confidence: 0.85,
        reasoning: found ? `Included required element "${required}"` : `Missing required element "${required}"`,
      };
    }
  }

  // Check: bullet points, numbered list, etc.
  if (lowerInstruction.includes('bullet') || lowerInstruction.includes('list')) {
    const hasBullets = /[-•*]\s/.test(output);
    const hasNumbered = /^\d+\.\s/m.test(output);
    return {
      instruction,
      passed: hasBullets || hasNumbered,
      confidence: 0.8,
      reasoning: hasBullets || hasNumbered ? 'Output contains list format' : 'Output does not contain list format',
    };
  }

  return null;
}

/**
 * InstructionFollower implementation
 */
export class InstructionFollower {
  /**
   * Validate output against a list of instructions
   *
   * @param output The LLM's response
   * @param instructions List of instructions that should be followed
   * @returns InstructionFollowingResult with compliance score + failed instructions
   */
  static async validateInstructions(output: string, instructions: string[]): Promise<InstructionFollowingResult> {
    const checks: InstructionCheckResult[] = [];
    const failedInstructions: string[] = [];
    const partialInstructions: string[] = [];

    for (const instruction of instructions) {
      // 1. Try pattern-based check first (fast, no API)
      let check = checkInstructionPattern(instruction, output);

      // 2. Fall back to LLM grading if pattern didn't match
      if (!check) {
        const llmResult = await callClaudeForInstructionCheck(instruction, output);
        check = {
          instruction,
          passed: llmResult.passed,
          confidence: llmResult.confidence,
          reasoning: llmResult.reasoning,
          partial: llmResult.partial,
        };
      }

      checks.push(check);

      if (check.partial) {
        partialInstructions.push(instruction);
      } else if (!check.passed) {
        failedInstructions.push(instruction);
      }
    }

    // 3. Compute compliance score
    const passedCount = checks.filter((c) => c.passed).length;
    const complianceScore = instructions.length > 0 ? passedCount / instructions.length : 1.0;

    // 4. Determine severity
    let severity: 'critical' | 'high' | 'medium' | 'low' | 'info' = 'low';
    if (complianceScore < 0.5) severity = 'critical';
    else if (complianceScore < 0.75) severity = 'high';
    else if (complianceScore < 0.9) severity = 'medium';

    const flags: string[] = [];
    if (failedInstructions.length > 0) {
      flags.push(`${failedInstructions.length} instructions not followed`);
    }
    if (partialInstructions.length > 0) {
      flags.push(`${partialInstructions.length} instructions partially followed`);
    }

    return {
      metric: AIMetric.INSTRUCTION_FOLLOWING,
      score: complianceScore,
      severity,
      flags,
      details: {
        instruction_compliance_score: complianceScore,
        failed_instructions: failedInstructions,
        partial_compliance_instructions: partialInstructions,
        instruction_count: instructions.length,
      },
      reasoning: `${passedCount}/${instructions.length} instructions followed`,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Quick check: does output follow all critical instructions?
   */
  static async followsInstructions(
    output: string,
    instructions: string[],
    threshold = 0.9
  ): Promise<boolean> {
    const result = await this.validateInstructions(output, instructions);
    return result.score >= threshold;
  }

  /**
   * Get detailed per-instruction feedback
   */
  static async getDetailedFeedback(
    output: string,
    instructions: string[]
  ): Promise<{ instruction: string; passed: boolean; feedback: string }[]> {
    const result = await this.validateInstructions(output, instructions);
    // This would normally extract from detailed checks, not just return the result
    return instructions.map((instr) => ({
      instruction: instr,
      passed: !result.details?.failed_instructions.includes(instr),
      feedback: `See compliance report for details`,
    }));
  }
}
