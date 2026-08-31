# Retrieval Quality Metrics — Layer 3 of RAG

## Overview

Layer 3 is where documents are retrieved from the knowledge base. Success means: the right documents appear in top-k results.

This reference covers the three key metrics for measuring retrieval quality, when to use each, and how to test for production readiness.

**Rule of thumb**: Multi-layer retrieval (hybrid search) beats single-layer (semantic-only) in production. Test both.

---

## Metric 1: Precision@K

**Question**: Of the top-k results, how many are relevant?

**Formula**: `Precision@k = (relevant docs in top-k) / k`

**Range**: 0 to 1 (or 0% to 100%)

### Example

Query: "How do I return an item?"

Gold docs: ["refund-policy.md", "return-process.md"]

Retrieval results (top-5):
1. `refund-policy.md` ✅ relevant
2. `shipping-policy.md` ❌ irrelevant
3. `return-process.md` ✅ relevant
4. `payment-methods.md` ❌ irrelevant
5. `warranty.md` ❌ irrelevant

Precision@5 = 2/5 = **40%** (2 out of 5 are relevant)

### Interpretation

- **High precision (>80%)**: Most results are relevant; low noise
- **Low precision (<50%)**: Results are mostly noise; retrieval is poor

### When to Use

- When you want to minimize noise
- User-facing search (every result should be relevant)
- High-cost operations (you only want to process relevant docs)

### Testing

```typescript
test('@atc: Layer 3 — Precision@k', async () => {
  const goldDocIds = ['refund-policy.md', 'return-process.md'];
  const results = await semanticSearch(query, knowledgeBase);

  const precision5 = RetrievalEvaluator.precisionAtK(results, goldDocIds, k: 5);
  expect(precision5).toBeGreaterThan(0.6); // 60% of top-5 are relevant
});
```

---

## Metric 2: Recall@K

**Question**: Of all relevant documents, how many appear in top-k?

**Formula**: `Recall@k = (relevant docs in top-k) / (total relevant docs)`

**Range**: 0 to 1 (or 0% to 100%)

### Example

Query: "How do I return an item?"

Gold docs: ["refund-policy.md", "return-process.md", "faq-returns.md"] (3 total)

Retrieval results (top-5):
1. `refund-policy.md` ✅
2. `shipping-policy.md`
3. `return-process.md` ✅
4. `payment-methods.md`
5. `warranty.md`

Recall@5 = 2/3 = **67%** (2 out of 3 relevant docs were found)

### Interpretation

- **High recall (>80%)**: Most relevant docs are in top-k; comprehensive
- **Low recall (<50%)**: Many relevant docs are missing; incomplete coverage

### When to Use

- When you can't afford to miss any relevant info
- RAG answer generation (need all context for accurate answers)
- Knowledge base evaluation (are we missing important docs?)

### Testing

```typescript
test('@atc: Layer 3 — Recall@k', async () => {
  const goldDocIds = ['refund-policy.md', 'return-process.md', 'faq-returns.md'];
  const results = await semanticSearch(query, knowledgeBase);

  const recall5 = RetrievalEvaluator.recallAtK(results, goldDocIds, k: 5);
  expect(recall5).toBeGreaterThanOrEqual(0.8); // 80% of relevant docs retrieved
});
```

---

## Metric 3: Mean Reciprocal Rank (MRR)

**Question**: How quickly does the first relevant document appear?

**Formula**: `MRR = average(1 / rank_of_first_relevant_doc)`

**Range**: 0 to 1

### Example

Query 1: "How do I return an item?"

Results:
1. `refund-policy.md` ✅ relevant (rank 1)

MRR₁ = 1 / 1 = **1.0** (perfect — first result is relevant)

---

Query 2: "What's your return policy?"

Results:
1. `shipping-policy.md` ❌
2. `payment-methods.md` ❌
3. `refund-policy.md` ✅ relevant (rank 3)

MRR₂ = 1 / 3 = **0.33** (good but not perfect — first relevant at position 3)

---

Query 3: "Tell me a joke"

Results: (no relevant docs found)

MRR₃ = **0** (no relevant doc in results)

---

Average MRR = (1.0 + 0.33 + 0) / 3 = **0.44**

### Interpretation

- **High MRR (>0.8)**: Relevant docs appear early; efficient ranking
- **Low MRR (<0.3)**: Relevant docs buried deep; poor ranking

### When to Use

- When ranking quality matters
- Evaluating search relevance (are relevant docs ranked first?)
- Iterating on retrieval ranking (hybrid search improvements)

### Testing

```typescript
test('@atc: Layer 3 — Mean Reciprocal Rank', async () => {
  const queries = [
    { query: "How do I return an item?", goldDocIds: ['refund-policy.md'] },
    { query: "What's your return policy?", goldDocIds: ['refund-policy.md'] },
    { query: "How long for refund?", goldDocIds: ['refund-policy.md', 'faq.md'] },
  ];

  const mmrScores = queries.map(async (q) => {
    const results = await semanticSearch(q.query, knowledgeBase);
    return RetrievalEvaluator.meanReciprocalRank(results, q.goldDocIds);
  });

  const avgMRR = (await Promise.all(mmrScores)).reduce((a, b) => a + b) / mmrScores.length;
  expect(avgMRR).toBeGreaterThan(0.7); // MRR > 0.7 is good
});
```

---

## When to Optimize Each Metric

### Precision vs Recall Trade-off

You can't have both at 100% (usually). Choose based on your use case:

```
High Precision, Lower Recall:
  ✅ Use when: False positives are expensive (wrong answer is bad)
  ❌ Trade-off: May miss some relevant docs
  Example: Medical diagnosis (wrong answer = harm)

High Recall, Lower Precision:
  ✅ Use when: False negatives are expensive (missing docs is bad)
  ❌ Trade-off: More noise to filter
  Example: Legal discovery (missing relevant doc = lawsuit)

Balanced (typical):
  ✅ Use when: Both matter equally
  Example: RAG for customer Q&A
```

### For RAG Answer Generation

You typically want:
- **Recall > 80%** — Don't miss important context
- **Precision > 60%** — Limit noise in context window
- **MRR > 0.7** — Relevant docs should rank high

---

## Layer 4: Hybrid Search (Semantic + Lexical)

Semantic search (Layer 3) alone can miss exact matches. Hybrid search combines:

1. **Semantic search** (embeddings): "Does the meaning match?"
2. **Lexical search** (BM25): "Do the words match?"

### Example

Query: "SUMMER2026 discount code"

Semantic search alone:
- `discount-policy.md` (rank 1) — talks about discounts, matches meaning
- `shipping-policy.md` (rank 2) — talks about costs
- `faq.md` (rank 3) — mentions "SUMMER2026" code

Problem: Exact code "SUMMER2026" is in faq.md, but ranks 3rd.

BM25 (lexical) search:
- `faq.md` (rank 1) — contains exact string "SUMMER2026"
- `discount-policy.md` (rank 2) — mentions discount codes generally
- `shipping-policy.md` (rank 3)

Hybrid (RRF) fusion:
- `discount-policy.md` (rank 1) — balanced semantic + lexical
- `faq.md` (rank 2) — strong lexical match, weak semantic
- `shipping-policy.md` (rank 3)

✅ **Result**: Hybrid catches both semantic relevance AND exact code match

### Testing Hybrid vs Semantic

```typescript
test('@atc: Layer 4 — Hybrid > Semantic-only', async () => {
  const query = "SUMMER2026 discount";
  const goldDocIds = ['discount-policy.md', 'faq.md'];

  // Semantic-only
  const semanticResults = await semanticSearch(query, knowledgeBase);
  const semanticRecall = RetrievalEvaluator.recallAtK(semanticResults, goldDocIds, k: 5);

  // BM25 lexical
  const bm25Results = await bm25Search(query, knowledgeBase);

  // Hybrid (RRF fusion)
  const hybridResults = HybridSearchRanker.reciprocalRankFusion(
    semanticResults,
    bm25Results,
    k: 60
  );
  const hybridRecall = RetrievalEvaluator.recallAtK(hybridResults, goldDocIds, k: 5);

  // Hybrid should outperform semantic-only
  expect(hybridRecall).toBeGreaterThanOrEqual(semanticRecall);
  expect(hybridRecall).toBeGreaterThan(0.8); // Should find both docs
});
```

---

## Reciprocal Rank Fusion (RRF)

RRF combines two ranking systems (semantic + BM25) into one score.

**Formula**: `RRF_score = Σ (1 / (k + rank_i))`

where:
- k = constant (typically 60)
- rank_i = position in semantic or lexical ranking

### Example

Query: "SUMMER2026 discount"

Semantic ranking:
1. discount-policy.md (rank 1)
2. shipping-policy.md (rank 2)
3. faq.md (rank 3)

BM25 ranking:
1. faq.md (rank 1)
2. discount-policy.md (rank 2)
3. shipping-policy.md (rank 3)

RRF calculation (k=60):
- discount-policy.md: 1/(60+1) + 1/(60+2) = 0.0164 + 0.0159 = 0.0323 (top)
- faq.md: 1/(60+3) + 1/(60+1) = 0.0156 + 0.0164 = 0.0320 (second)
- shipping-policy.md: 1/(60+2) + 1/(60+3) = 0.0159 + 0.0156 = 0.0315 (third)

✅ **Result**: discount-policy.md (strong in both) ranks first

---

## Layer 3 Test Suite

```typescript
describe('Layer 3 — Retrieval Quality', () => {
  test('@atc: Precision@k', async () => {
    // How many results are relevant?
  });

  test('@atc: Recall@k', async () => {
    // How many relevant docs did we find?
  });

  test('@atc: Mean Reciprocal Rank', async () => {
    // How quickly do relevant docs appear?
  });

  test('@atc: Hybrid > Semantic', async () => {
    // Does hybrid search beat semantic-only?
  });

  test('@atc: RRF ranking quality', async () => {
    // Does RRF properly fuse semantic + lexical?
  });

  test('@atc: Retrieval consistency', async () => {
    // Same query → same ranking?
  });
});
```

---

## Production Readiness Checklist

For production RAG:

- [ ] Precision@5 ≥ 60%
- [ ] Recall@5 ≥ 80%
- [ ] MRR ≥ 0.7
- [ ] Hybrid (RRF) retrieval implemented
- [ ] Tested on 50+ real queries
- [ ] Fallback to BM25 if semantic fails
- [ ] Monitoring: track recall/precision over time

---

## References

- **Precision/Recall trade-off**: https://en.wikipedia.org/wiki/Precision_and_recall
- **MRR metric**: https://en.wikipedia.org/wiki/Mean_reciprocal_rank
- **BM25**: https://en.wikipedia.org/wiki/Okapi_BM25 (lexical ranking algorithm)
- **RRF**: https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf
- **BEIR benchmark**: Benchmark dataset for evaluating retrieval (https://github.com/beir-cellar/beir)

---

## Rule

**Semantic + lexical > semantic alone.** Production RAG should use hybrid search (RRF) to combine semantic embeddings with exact-match BM25. Test Layer 3 independently: retrieval failures here cascade to bad answers in Layer 5.
