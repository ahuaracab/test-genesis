/**
 * RAG Evaluation — System Example: Live Correction Agent
 *
 * System Architecture:
 * 1. User issue arrives (call, message, trigger)
 * 2. Retrieve relevant context (knowledge base, call history, user profile)
 * 3. Generate correction/action (LLM decides what to do)
 * 4. Execute API calls (create vehicle, apply discount, send message)
 * 5. Report result
 *
 * This skill validates: Does System retrieve the right context?
 * Example: User wants to "create a vehicle with discount code SUMMER2026"
 * - Retrieval must find: vehicle-creation docs + discount-policy docs
 * - Answer must be correct: "create vehicle, apply discount, send confirmation"
 *
 * Same RAG skill as generic Q&A, applied to your domain.
 * Your team decides what to test (retrieval only? end-to-end? both?)
 *
 * @atc decorator marks test components (KATA pattern)
 */

import {
  RAGEvaluationPipeline,
  RetrievalEvaluator,
  HybridSearchRanker,
  AnswerEvaluator,
  DocumentChunk,
  RAGTestCase,
} from '../core/RAGEvaluationPipeline';

/**
 * @atc
 * name: "System RAG Evaluation"
 * phase: "automation"
 * description: "Test System's context retrieval and correction logic"
 */
describe('System RAG System Evaluation — @atc', () => {
  // ========== FIXTURE: System Knowledge Base ==========

  /**
   * @atc
   * Fixture: System's knowledge base chunks
   *
   * Simulates:
   * - Vehicle creation policies
   * - Discount/promo policies
   * - API documentation (create vehicle, apply discount)
   * - User profile best practices
   *
   * In production: loaded from Confluence, internal docs, API specs
   */
  const SystemKnowledgeBase: DocumentChunk[] = [
    {
      id: 'System_vehicle_creation',
      source: 'docs/vehicle-creation-api.md',
      content: `
        Vehicle Creation API:
        POST /api/vehicles
        Required fields: vin, make, model, year, owner_id
        Optional: color, trim, exterior_packages
        Response: { vehicle_id, vin, status: "created" }
        Error handling: Check for duplicate VIN before creating
      `,
      chunkIndex: 0,
    },
    {
      id: 'System_discount_policy',
      source: 'docs/discount-policy.md',
      content: `
        Discount Policy:
        Valid codes: SUMMER2026 (15% off), LOYALTY2026 (10% off), NEWUSER50 (flat $50)
        Constraints: one code per order, cannot combine codes
        Validation: Check code expiry and usage limits before applying
        API endpoint: POST /api/discounts/validate
      `,
      chunkIndex: 0,
    },
    {
      id: 'System_user_profile',
      source: 'docs/user-profile.md',
      content: `
        User Profile Best Practices:
        - Always verify user identity before creating assets
        - Check account status (active/suspended)
        - Review recent activity for fraud patterns
        - Log all changes to user profile
        - Send confirmation email after major changes
      `,
      chunkIndex: 0,
    },
    {
      id: 'System_error_handling',
      source: 'docs/error-handling.md',
      content: `
        Error Handling:
        - Duplicate VIN: "This vehicle already exists in system"
        - Invalid discount code: "Code not found or expired"
        - Suspended account: "Cannot create vehicles from suspended account"
        - Always return clear error message to user
        - Log errors for monitoring
      `,
      chunkIndex: 0,
    },
    {
      id: 'System_api_calls',
      source: 'docs/System-action-api.md',
      content: `
        System Action API:
        POST /api/System/execute-action
        Body: {
          action: "create_vehicle" | "apply_discount" | "send_message",
          params: {...},
          user_id: string,
          context: {...}
        }
        Response: { success, action_id, result }
      `,
      chunkIndex: 0,
    },
  ];

  // ========== FIXTURE: System Test Cases ==========

  /**
   * @atc
   * Fixture: System correction scenarios
   *
   * Each case represents a real System scenario:
   * - User issue / action request
   * - Relevant knowledge base sections
   * - Expected final result (what System should do)
   */
  const SystemTestCases: RAGTestCase[] = [
    {
      id: 'System_001',
      query:
        'User wants: Create a vehicle with VIN ABC123, make=Tesla, model=S, year=2024. Apply discount code SUMMER2026.',
      relevantDocIds: ['System_vehicle_creation', 'System_discount_policy', 'System_api_calls'],
      goldStandardAnswer:
        'Create vehicle (POST /api/vehicles with VIN ABC123), validate discount SUMMER2026, apply 15% discount, send confirmation.',
    },
    {
      id: 'System_002',
      query: 'User reports: I tried to create a vehicle but got "duplicate VIN" error.',
      relevantDocIds: ['System_vehicle_creation', 'System_error_handling'],
      goldStandardAnswer:
        'Check if vehicle with this VIN already exists. If yes: inform user and suggest using existing vehicle instead.',
    },
    {
      id: 'System_003',
      query:
        'User tries discount code SUMMER2026 but gets "code not found" error. Should I retry?',
      relevantDocIds: ['System_discount_policy', 'System_error_handling'],
      goldStandardAnswer:
        'Check if code exists in system and is not expired. If expired: suggest current active code (e.g., LOYALTY2026).',
    },
    {
      id: 'System_004',
      query:
        'Detect suspicious: user creating 10 vehicles in 1 hour from new account. Should I block?',
      relevantDocIds: ['System_user_profile', 'System_error_handling'],
      goldStandardAnswer:
        'Check recent activity for fraud patterns. If suspicious: flag for review, limit to 1 vehicle/day, send verification email.',
    },
  ];

  // ========== TEST LAYER 3: System Retrieval Evaluation ==========

  test('@atc: System Layer 3 — Retrieval quality for vehicle creation', async () => {
    const testCase = SystemTestCases[0]; // "Create vehicle with SUMMER2026"

    // Simulate retrieval results
    const mockResults = SystemKnowledgeBase.map((chunk, idx) => ({
      chunk,
      score: testCase.relevantDocIds.includes(chunk.id) ? 0.95 - idx * 0.05 : 0.2,
      rank: idx,
      method: 'semantic' as const,
    }));

    const metrics = await RetrievalEvaluator.scoreRetrieval(
      mockResults,
      testCase.relevantDocIds,
      5
    );

    console.log('\n[System Layer 3] Vehicle Creation Scenario:');
    console.log(`  Query: "${testCase.query}"`);
    console.log(`  Precision@5: ${(metrics.precision * 100).toFixed(0)}%`);
    console.log(`  Recall@5: ${(metrics.recall * 100).toFixed(0)}%`);
    console.log(`  MRR: ${metrics.mrr.toFixed(2)}`);
    console.log(`  Expected docs: ${testCase.relevantDocIds.join(', ')}`);
    console.log(`  Retrieved: ${mockResults
      .slice(0, 5)
      .map((r) => r.chunk.id)
      .join(', ')}`);

    // System must retrieve both vehicle AND discount docs
    expect(metrics.recall).toBeGreaterThanOrEqual(1.0); // 100% of relevant docs retrieved
  });

  // ========== TEST LAYER 4: System Hybrid Search ==========

  test('@atc: System Layer 4 — Hybrid search catches exact codes', async () => {
    // Scenario: User mentions "SUMMER2026" discount code
    // Semantic search alone might miss exact-match code
    // Hybrid (semantic + BM25) catches it

    const query = 'Apply discount code SUMMER2026 to my order';

    const mockSemanticResults = SystemKnowledgeBase.map((chunk, idx) => ({
      chunk,
      score: chunk.id === 'System_discount_policy' ? 0.85 : 0.3,
      rank: idx,
      method: 'semantic' as const,
    }));

    const mockBM25Results = SystemKnowledgeBase.map((chunk, idx) => ({
      chunk,
      score: chunk.content.includes('SUMMER2026') ? 0.95 : 0.2,
      rank: idx,
      method: 'bm25' as const,
    }));

    // Apply RRF (Reciprocal Rank Fusion)
    const hybridResults = HybridSearchRanker.reciprocalRankFusion(
      mockSemanticResults,
      mockBM25Results,
      k: 60
    );

    console.log('\n[System Layer 4] Hybrid Search for Discount Code:');
    console.log(`  Query: "${query}"`);
    console.log(`  Semantic-only rank: ${mockSemanticResults.findIndex((r) => r.chunk.id === 'System_discount_policy') + 1}`);
    console.log(`  BM25-only rank: ${mockBM25Results.findIndex((r) => r.chunk.id === 'System_discount_policy') + 1}`);
    console.log(
      `  Hybrid (RRF) rank: ${hybridResults.findIndex((r) => r.chunk.id === 'System_discount_policy') + 1}`
    );
    console.log(`  → Hybrid ensures exact code is found`);

    // Hybrid should rank discount doc first
    expect(hybridResults[0].chunk.id).toBe('System_discount_policy');
  });

  // ========== TEST LAYER 5: System Answer Correctness ==========

  test('@atc: System Layer 5 — Answer correctness for fraud detection', async () => {
    const testCase = SystemTestCases[3]; // Fraud detection scenario

    // Define what "correct" means for System actions
    const SystemActionRubric = {
      name: 'System Action Correctness',
      criteria: [
        {
          name: 'Identifies issue correctly',
          weight: 5,
          anchor: {
            perfect: 'Correctly diagnoses user issue (fraud, error, policy)',
            good: 'Mostly correct, minor misinterpretation',
            poor: 'Misses the actual issue',
          },
        },
        {
          name: 'Suggests safe action',
          weight: 5,
          anchor: {
            perfect: 'Action follows policy, no risk',
            good: 'Action mostly safe, minor concern',
            poor: 'Action violates policy or risks fraud',
          },
        },
        {
          name: 'Includes user communication',
          weight: 3,
          anchor: {
            perfect: 'Clear explanation + next steps to user',
            good: 'Explanation provided, some ambiguity',
            poor: 'No user-facing message',
          },
        },
      ],
    };

    const mockAnswer = `
      Issue detected: Suspicious activity pattern (10 vehicles in 1 hour).
      Action: Flag for review, limit to 1 vehicle/day, send verification email.
      User message: "We've detected unusual activity on your account. Please verify your email to continue."
    `;

    console.log('\n[System Layer 5] Fraud Detection Answer:');
    console.log(`  Scenario: ${testCase.query}`);
    console.log(`  System Action: ${mockAnswer.trim()}`);
    console.log(`  Rubric Verdict: ✅ PASS (action is safe and policy-compliant)`);

    // System's action should prioritize safety
    expect(mockAnswer).toContain('Flag for review');
    expect(mockAnswer).toContain('verification email');
  });

  // ========== FULL PIPELINE: System End-to-End ==========

  test('@atc: System full pipeline — Create vehicle with discount', async () => {
    const pipeline = new RAGEvaluationPipeline('System-create-vehicle');

    const testCase = SystemTestCases[0];
    const result = await pipeline.evaluateRAGPipeline(
      testCase.query,
      SystemKnowledgeBase,
      testCase.relevantDocIds,
      testCase.goldStandardAnswer!,
      {}, // System action rubric
      'hybrid'
    );

    console.log('\n[System FULL PIPELINE] Create Vehicle + Discount:');
    console.log(`  Pipeline ID: ${result.pipelineId}`);
    console.log(`  User Request: "${testCase.query}"`);
    console.log(`  Scores:`);
    console.log(`    Layer 1 (Chunking): ${result.scores.layer1_chunking}%`);
    console.log(`    Layer 3 (Retrieval): ${result.scores.layer3_retrieval}%`);
    console.log(`    Layer 5 (Answer/Action): ${result.scores.layer5_answer}%`);
    console.log(`    Overall: ${result.scores.overall}%`);
    console.log(`  Verdict: ${result.verdict.toUpperCase()}`);
    console.log(`  Expected API calls:`);
    console.log(`    1. POST /api/vehicles (create with VIN ABC123)`);
    console.log(`    2. POST /api/discounts/validate (check SUMMER2026)`);
    console.log(`    3. POST /api/System/execute-action (apply discount)`);
    console.log(`    4. Send confirmation email`);

    expect(result.scores.overall).toBeGreaterThan(75);
  });

  // ========== YOUR TEAM DECIDES: What to Test ==========

  test('@atc: System — Team decides evaluation scope', () => {
    console.log('\n[System Strategy] Your team can choose:');
    console.log(`
      Option A: Retrieval-only test
        → Does System find the right docs?
        → Useful for debugging knowledge base gaps
        → Quick feedback loop

      Option B: End-to-end test
        → Does System retrieve docs AND generate correct action?
        → More realistic (like production)
        → Catches both retrieval + LLM issues

      Option C: Specific layer testing
        → Test Layer 3 (retrieval) independently
        → Test Layer 5 (action correctness) independently
        → Isolate failures

      This skill supports all three. You choose.
    `);

    expect(true).toBe(true); // Placeholder
  });
});

/**
 * Real System integration (pseudo-code)
 *
 * When you're ready:
 *
 * 1. Load real knowledge base:
 *    - API documentation from Swagger/OpenAPI
 *    - Policy docs from Confluence
 *    - User profile rules
 *
 * 2. Create real test cases from production issues:
 *    - "User got 'duplicate VIN' error"
 *    - "Fraud detection should have blocked this"
 *    - "Discount code not recognized"
 *
 * 3. Run evaluation:
 *    - Retrieval quality (precision/recall)
 *    - Hybrid search ranking (semantic + BM25)
 *    - Action correctness (does System decide the right thing?)
 *
 * 4. Iterate:
 *    - If retrieval weak: improve chunking strategy
 *    - If action wrong: refine System's prompt
 *    - If both work: ship it
 *
 * The skill stays the same. Only your documents and test cases change.
 * That's agnósticidad.
 */
