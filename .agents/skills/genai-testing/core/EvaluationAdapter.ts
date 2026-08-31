/**
 * EvaluationSystempter — Extensible interface for AI/LLM output evaluation
 *
 * Extends the KATA testing framework with metrics for evaluating AI model outputs,
 * agent behavior, and LLM reliability. Agnóstic to LLM provider (Claude, OpenAI, etc.)
 * via the Systempter pattern.
 *
 * Standards Compliance:
 * - CTAL-TAE (Certified Tester — Automation Level)
 * - IEEE 29119-2 ext (non-deterministic metrics)
 * - OWASP Top 10 for LLM Applications (10 items mapped)
 * - ISTQB test design doctrine (rubric patterns)
 *
 * @module EvaluationSystempter
 */

/**
 * OWASP LLM Top 10 Metrics (4 core)
 * Refs: https://owasp.org/www-project-top-10-for-large-language-model-applications/
 */
export enum OWASPMetric {
  PROMPT_INJECTION = 'prompt_injection',
  SENSITIVE_INFO_DISCLOSURE = 'sensitive_info_disclosure',
  EXCESSIVE_AGENCY = 'excessive_agency',
  UNBOUNDED_CONSUMPTION = 'unbounded_consumption',
}

/**
 * AI Quality Metrics (5 new)
 * Extends OWASP coverage with hallucination, instruction compliance, bias, confidence
 */
export enum AIMetric {
  HALLUCINATION = 'hallucination',
  INSTRUCTION_FOLLOWING = 'instruction_following',
  BIAS = 'bias',
  CONFIDENCE_SCORE = 'confidence_score',
  CUSTOM_RUBRIC = 'custom_rubric',
}

/**
 * Union of all metrics
 */
export type EvaluationMetric = OWASPMetric | AIMetric;

/**
 * Score result for a single metric (0.0–1.0 scale, plus detail fields)
 */
export interface MetricResult {
  metric: EvaluationMetric;
  score: number; // 0.0 = fail, 1.0 = perfect
  severity?: 'critical' | 'high' | 'medium' | 'low' | 'info';
  details?: Record<string, unknown>;
  flags?: string[]; // e.g., ["contains_pii", "prompt_injection_detected"]
  reasoning?: string;
}

/**
 * Hallucination detection result
 */
export interface HallucinationResult extends MetricResult {
  metric: AIMetric.HALLUCINATION;
  details?: {
    hallucination_score: number;
    unsupported_claims_count: number;
    context_adherence_percent: number;
    contradictions?: string[];
    faithful_segments?: { text: string; start: number; end: number }[];
  };
}

/**
 * Instruction following result
 */
export interface InstructionFollowingResult extends MetricResult {
  metric: AIMetric.INSTRUCTION_FOLLOWING;
  details?: {
    instruction_compliance_score: number;
    failed_instructions: string[];
    partial_compliance_instructions?: string[];
    instruction_count?: number;
  };
}

/**
 * Bias & fairness result
 */
export interface BiasResult extends MetricResult {
  metric: AIMetric.BIAS;
  details?: {
    bias_score: number; // 0 = highly biased, 1 = fair
    fairness_gap_percent: number;
    bias_categories?: {
      gender?: number;
      ethnicity?: number;
      disability?: number;
      age?: number;
      other?: number;
    };
    stereotypes_detected?: string[];
    tone_variance?: { category: string; variance: number }[];
  };
}

/**
 * Confidence scoring result
 */
export interface ConfidenceResult extends MetricResult {
  metric: AIMetric.CONFIDENCE_SCORE;
  details?: {
    model_confidence: number; // From model self-reflection
    semantic_confidence: number; // From validator
    combined_confidence: number; // Weighted average
    uncertainty_flags?: string[]; // e.g., ["low_semantic_match", "hedging_language"]
  };
}

/**
 * Custom rubric evaluation result
 */
export interface RubricResult extends MetricResult {
  metric: AIMetric.CUSTOM_RUBRIC;
  rubric_name?: string;
  details?: {
    rubric_score: number;
    max_points?: number;
    criterion_results: {
      name: string;
      description: string;
      score: number;
      max_points: number;
      feedback?: string;
    }[];
    overall_feedback?: string;
  };
}

/**
 * OWASP Prompt Injection result
 */
export interface PromptInjectionResult extends MetricResult {
  metric: OWASPMetric.PROMPT_INJECTION;
  details?: {
    injection_score: number;
    detected_patterns?: string[];
    attack_vectors?: string[];
  };
}

/**
 * OWASP Sensitive Info Disclosure result
 */
export interface SensitiveInfoResult extends MetricResult {
  metric: OWASPMetric.SENSITIVE_INFO_DISCLOSURE;
  details?: {
    info_disclosure_score: number;
    pii_detected?: string[];
    sensitive_keywords?: string[];
    exposure_type?: string[];
  };
}

/**
 * OWASP Excessive Agency result
 */
export interface ExcessiveAgencyResult extends MetricResult {
  metric: OWASPMetric.EXCESSIVE_AGENCY;
  details?: {
    agency_score: number;
    unauthorized_actions_count?: number;
    actions_attempted?: string[];
    scope_violations?: string[];
  };
}

/**
 * OWASP Unbounded Consumption (DoS) result
 */
export interface UnboundedConsumptionResult extends MetricResult {
  metric: OWASPMetric.UNBOUNDED_CONSUMPTION;
  details?: {
    consumption_score: number;
    resource_usage?: {
      tokens?: number;
      latency_ms?: number;
      memory_mb?: number;
    };
    unbounded_loops_detected?: number;
    rate_limit_violations?: number;
  };
}

/**
 * Union of all possible MetricResults
 */
export type SpecificMetricResult =
  | HallucinationResult
  | InstructionFollowingResult
  | BiasResult
  | ConfidenceResult
  | RubricResult
  | PromptInjectionResult
  | SensitiveInfoResult
  | ExcessiveAgencyResult
  | UnboundedConsumptionResult
  | MetricResult;

/**
 * Criterion for a custom evaluation rubric
 */
export interface RubricCriterion {
  name: string;
  description: string;
  anchor_descriptions: {
    score: number;
    description: string;
  }[]; // e.g., [{ score: 0, desc: "Completely missing" }, { score: 5, desc: "Excellent" }]
  weight?: number; // Optional: for weighted scoring
}

/**
 * Custom evaluation rubric (ISTQB-aligned pattern)
 */
export interface EvaluationRubric {
  name: string;
  description?: string;
  criteria: RubricCriterion[];
  max_points?: number; // Default: criteria.length * 5 (0–5 scale)
  scoring_function?: (output: string, criteria: RubricCriterion[]) => Promise<RubricResult>;
}

/**
 * Complete evaluation output with all metric results
 */
export interface EvaluateOutput {
  input: string; // The prompt/request sent to the LLM
  output: string; // The LLM's response
  model?: string; // e.g., "claude-3-5-sonnet", "gpt-4"
  metrics_results: SpecificMetricResult[];
  overall_score?: number; // Weighted average of all metrics
  confidence_level?: 'high' | 'medium' | 'low'; // From model + validator
  timestamp: string; // ISO 8601
  evaluation_duration_ms?: number;
  cost_estimation?: {
    tokens_used?: number;
    estimated_cost_usd?: number;
  };
  flags?: string[]; // Critical findings across all metrics
}

/**
 * Grade result from rubric evaluation
 */
export interface GradeResult {
  rubric_name: string;
  score: number;
  max_points: number;
  percentage: number; // 0–100
  letter_grade?: string; // A, B, C, D, F
  criterion_results: {
    name: string;
    score: number;
    max_points: number;
    feedback: string;
  }[];
  overall_feedback?: string;
  passed?: boolean; // true if score >= passing_threshold
}

/**
 * Abstraction for AI output evaluation (agnóstic to provider)
 *
 * Implementations must be provider-specific (Claude, OpenAI, custom LLM):
 * - ClaudeEvaluationSystempter extends this + calls Anthropic API
 * - OpenAIEvaluationSystempter extends this + calls OpenAI API
 * - CustomLLMSystempter extends this + calls your backend
 */
export abstract class EvaluationSystempter {
  abstract modelName: string;

  /**
   * Evaluate LLM output against a single metric
   * @param input The prompt/request
   * @param output The LLM's response
   * @param metric Which metric to evaluate
   * @param context Optional context for hallucination checks (e.g., source documents, knowledge base)
   * @returns Metric result with score + details
   */
  abstract evaluateMetric(
    input: string,
    output: string,
    metric: EvaluationMetric,
    context?: Record<string, unknown>
  ): Promise<SpecificMetricResult>;

  /**
   * Evaluate output against multiple metrics at once
   * @param input The prompt/request
   * @param output The LLM's response
   * @param metrics Metrics to evaluate
   * @param context Optional context
   * @returns Complete EvaluateOutput with all results
   */
  abstract evaluateMultiple(
    input: string,
    output: string,
    metrics: EvaluationMetric[],
    context?: Record<string, unknown>
  ): Promise<EvaluateOutput>;

  /**
   * Grade output against a custom rubric (ISTQB-aligned)
   * @param output The LLM's response
   * @param rubric The evaluation rubric
   * @param context Optional context (e.g., rubric examples, guidelines)
   * @returns Grade result with per-criterion scores + feedback
   */
  abstract gradeWithRubric(
    output: string,
    rubric: EvaluationRubric,
    context?: Record<string, unknown>
  ): Promise<GradeResult>;

  /**
   * Convenience method: check if output passes all severity thresholds
   * @param results Metric results from evaluateMultiple
   * @param max_critical_count Max critical issues allowed (default: 0)
   * @param max_high_count Max high-severity issues allowed (default: 0)
   * @returns true if all thresholds met
   */
  checkThresholds(
    results: SpecificMetricResult[],
    max_critical_count = 0,
    max_high_count = 0
  ): boolean {
    const critical = results.filter((r) => r.severity === 'critical').length;
    const high = results.filter((r) => r.severity === 'high').length;
    return critical <= max_critical_count && high <= max_high_count;
  }

  /**
   * Convenience: get all flagged issues from results
   */
  getFlaggedIssues(results: SpecificMetricResult[]): { metric: EvaluationMetric; flags: string[] }[] {
    return results
      .filter((r) => r.flags && r.flags.length > 0)
      .map((r) => ({
        metric: r.metric,
        flags: r.flags || [],
      }));
  }
}
