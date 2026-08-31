---
name: rag-testing
phase: "automation (quality assurance for retrieval-augmented generation systems)"
description: "Systematic evaluation of RAG (Retrieval-Augmented Generation) systems: validate document chunking strategies, embedding quality, retrieval relevance, and end-to-end answer correctness. Designed for chatbots, knowledge bases, and AI agents that retrieve context before generating responses. Maps to ISTQB Test Design, IEEE 29119-2 (multi-run metrics), and OWASP Top 10 for LLM (data exposure, hallucination). Complements prompt-evaluation for systems that depend on external knowledge."
license: MIT
compatibility: [claude-code, copilot, cursor, codex, opencode]
complementary_categories: [genai-testing, prompt-evaluation, quality-metrics]
---

# RAG Testing — Systematic Evaluation of Retrieval-Augmented Systems

This skill operationalizes Claude Academy "Introducing RAG" through "A Multi-Index RAG Pipeline" (Lessons 32–38) into a repeatable, measurable evaluation workflow. Unlike prompt-evaluation (which tests standalone prompts), RAG testing validates the full pipeline: document chunking → embedding generation → semantic/lexical search → downstream LLM answer generation.

RAG systems introduce two new failure modes:
1. **Retrieval failure**: Wrong documents retrieved, even if the LLM could answer correctly
2. **Context-answer mismatch**: Correct documents retrieved, but LLM doesn't use them properly

This skill detects both.

---

## Compact Rules

- **RAG = Chunking + Retrieval + Generation.** Test each layer independently first, then the full chain. A failure in chunking cascades to retrieval; a failure in retrieval cascades to generation. Isolate the layer.
- **Retrieval quality is measurable.** Use precision, recall, and mean reciprocal rank (MRR) to score "did we get the right documents?" independently of whether the final answer is correct.
- **Multi-strategy retrieval beats single-strategy.** Semantic search alone misses exact-match queries; lexical search (BM25) alone misses conceptual queries. Always implement hybrid search (semantic + BM25 + reciprocal rank fusion).
- **Non-determinism compounds at each layer.** LLM text generation varies by temperature; embedding models vary by input preprocessing; search ranking varies by tie-breaking. Use multi-run evaluation at production gates (3–5 runs, report confidence intervals per IEEE 29119-2).
- **Dataset construction mirrors production queries.** Hand-curate 3–5 "golden" queries where you already know the right documents and the right final answer. Then ask Claude to generate 10–15 variants (paraphrases, related questions, edge cases) so you test robustness, not just happy-path retrieval.
- **Distinguish retrieval metrics from answer metrics.** A query where you retrieve the perfect documents but the LLM still hallucinates is an LLM problem, not a retrieval problem. Document both scores separately so you know which part to fix.

**Read full SKILL.md when**: designing a retrieval strategy for a new knowledge base, establishing SLAs for retrieval precision/recall, or setting up CI/CD gates that block deployments when retrieval quality degrades.

---

## Workflow — 5 Layers of Validation

```
Layer 1: Chunking Strategy    Layer 2: Embeddings     Layer 3: Retrieval     Layer 4: Ranking     Layer 5: Answer
(Split docs)              →   (Vectorize)        →   (Find candidates) →   (Rerank hybrid)  →   (LLM generates)
  ↓                            ↓                        ↓                      ↓                    ↓
Size/structure/semantic        Quality/coverage        Semantic sim.          BM25 + RRF       Correctness
Chunk size, overlap            Model accuracy          Vector DB search       Score fusion     Downstream grading
```

Each layer is independently testable. Each layer has its own scoring function.

---

### Layer 1: Chunking Strategy

**What to test**: Do chunks preserve semantic coherence and context boundaries?

**Metrics**:
- **Coherence score** (0–1): Does each chunk make sense as a standalone unit?
- **Boundary correctness** (0–1): Are chunks split at semantic boundaries, not mid-sentence?
- **Context retention** (0–1): Does the chunk keep enough context to answer questions about it?

**Strategies to compare**:
- **Size-based**: Fixed character/token length (simple, scalable, but crude)
- **Structure-based**: Split by Markdown headings, sections (best for well-formatted docs)
- **Semantic-based**: Group sentences by similarity (expensive but highest quality)
- **Sentence-based**: Split by `.!?` then group N sentences (middle ground)

**Example test**:
```typescript
const chunksV1 = chunkBySize(doc, 300);    // size-based
const chunksV2 = chunkByStructure(doc);    // structure-based

const coherenceV1 = await scoreChunkCoherence(chunksV1);  // 0.73
const coherenceV2 = await scoreChunkCoherence(chunksV2);  // 0.91

// V2 is better; use it for retrieval
```

---

### Layer 2: Embeddings

**What to test**: Do embeddings accurately represent semantic meaning? Do they generalize?

**Metrics**:
- **Embedding quality** (cosine similarity, 0–1): Are semantically similar texts close in vector space?
- **Consistency** (correlation, 0–1): Do different runs (with/without temperature) produce similar rankings?
- **Coverage** (dimensionality check): Do embeddings use their full capacity, or collapse to a subspace?

**Providers to support**:
- VoyageAI (recommended, best balance of cost/quality)
- OpenAI (expensive but very good)
- Ollama (free local, variable quality)

**Example test**:
```typescript
const embeddingVoyage = generateEmbedding(text, "voyage-3-large");
const embeddingOllama = generateEmbedding(text, "ollama:llama2");

const quality_voyage = await scoreEmbeddingSimilarity(embeddingVoyage, goldStandard);
const quality_ollama = await scoreEmbeddingSimilarity(embeddingOllama, goldStandard);

// voyageai: 0.89, ollama: 0.61 → choose Voyage for production
```

---

### Layer 3: Retrieval (Semantic Search)

**What to test**: Given a user query, does semantic search return the right documents?

**Metrics**:
- **Precision@k** (0–1): Of the top-k results, how many are relevant?
- **Recall@k** (0–1): Of all relevant documents, how many appear in top-k?
- **Mean Reciprocal Rank (MRR)** (0–1): At what rank does the first relevant document appear? (1/rank averaged)

**Test structure**:
```typescript
const query = "How do I optimize vehicle fuel consumption?";
const goldStandard = ["doc_45.md", "doc_89.md"];  // You know these are right

const results = semanticSearch(query, allDocs);  // Returns top-10

const precision = calculatePrecision(results, goldStandard, k=5);
const recall = calculateRecall(results, goldStandard, k=10);
const mrr = calculateMRR(results, goldStandard);
```

---

### Layer 4: Ranking (Hybrid Search)

**What to test**: Does combining semantic + lexical (BM25) search beat semantic alone?

**The problem**: Semantic search misses exact-match queries ("INC-2023-Q4-011"). BM25 alone misses conceptual queries ("vehicle optimization").

**Solution**: Hybrid search with Reciprocal Rank Fusion (RRF).

```
RRF_score(doc) = Σ( 1 / (k + rank_i(doc)) )
```

Where k=60 (tunable), and rank_i is the rank in the i-th method.

**Example**:
```
Query: "What happened with incident INC-2023-Q4-011?"

Semantic search ranks:  [doc_section2, doc_section7, doc_section6]  (conceptually close)
BM25 ranks:           [doc_section6, doc_section2, doc_section7]   (contains "INC-2023-Q4-011")

RRF combines them:    [doc_section2 (0.833), doc_section6 (0.75), doc_section7 (0.583)]
```

**Metrics**:
- **RRF precision@k**: Does hybrid outperform semantic-only?
- **Coverage improvement**: Queries where hybrid finds relevant docs but semantic alone doesn't

---

### Layer 5: Answer Correctness (End-to-End)

**What to test**: Given retrieved documents, does the LLM generate a correct final answer?

**Metrics**:
- **Answer correctness** (0–1): Rubric-based grading (uses genai-testing/RubricGrader)
- **Citation accuracy** (0–1): Do cited documents actually support the answer?
- **Hallucination rate** (0–1): Does the LLM invent facts not in the retrieved documents?

**Test structure**:
```typescript
const query = "How do I optimize vehicle fuel consumption?";
const retrieval = semanticSearch(query, docs);

const answer = generateAnswer(query, retrieval.documents);

const correctness = await gradeAnswer(answer, goldStandardAnswer);
const hallucination = await scoreHallucination(answer, retrieval.documents);
```

---

## Complete Example: System Knowledge Base Testing

For a system like System (AI doing live corrections, executing APIs, creating vehicles), RAG failure is critical:

**Scenario**: "Create a vehicle with VIN ABC123 and apply discount code SUMMER2026."

**Layers to test**:

1. **Chunking**: Vehicle creation docs split cleanly from discount policy docs
2. **Embeddings**: "VIN", "discount code", "vehicle" are distinct in vector space
3. **Retrieval**: Query retrieves BOTH vehicle-creation AND discount-policy docs
4. **Ranking**: Hybrid search catches rare "SUMMER2026" code via BM25
5. **Answer**: LLM generates correct API calls: `createVehicle(vin, discount)`

---

## Integration with Other Skills

**`genai-testing`**: Provides RubricGrader for Layer 5 (answer grading).

**`prompt-evaluation`**: Tests the downstream LLM prompt used in Layer 5. You can iterate on the prompt independently (prompt-evaluation) while keeping retrieval fixed (rag-testing).

**`regression-testing`**: RAG evaluation can feed into CI/CD gates: "Deploy only if retrieval precision ≥ 0.85 AND hallucination rate ≤ 0.05."

---

## Do NOT use for

- **Evaluating standalone LLM answers that don't use retrieval.** Use `prompt-evaluation` instead.
- **Tuning embedding model hyperparameters** (temperature, seed, etc.). That's an embedding-provider-specific task, not RAG testing.
- **Stress-testing retrieval at 1M documents without profiling.** Profile latency separately; RAG testing focuses on quality, not performance.

---

## Which reference to read

- **Chunking: all strategies, pros/cons, code examples** → `references/text-chunking-strategies.md`
- **Embeddings: models, quality metrics, VoyageAI integration** → `references/text-embeddings.md`
- **Retrieval: semantic search, BM25, RRF fusion** → `references/retrieval-quality-metrics.md`
- **End-to-end example: System knowledge base RAG validation** → `examples/rag-eval-System-example.ts`
- **Production setup: multi-run grading, CI/CD gates** → `references/rag-production-checklist.md`
