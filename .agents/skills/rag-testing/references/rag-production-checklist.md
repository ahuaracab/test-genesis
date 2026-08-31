# RAG Production Checklist — Deployment & Monitoring

## Overview

You've tested your RAG system across all 5 layers (chunking, embeddings, retrieval, ranking, generation). Now: what does production-ready actually mean?

This reference is a checklist for shipping RAG to prod and monitoring it afterward.

---

## Pre-Deployment: Layer-by-Layer Verification

### Layer 1: Chunking ✅

- [ ] Chunk coherence score > 75%
- [ ] Boundary correctness > 60% (chunks end at sentence/paragraph breaks)
- [ ] Average chunk size: 200-500 words (or 200-800 tokens)
- [ ] No "orphan" chunks (very short, semantically empty)
- [ ] Tested on 100% of knowledge base
- [ ] Strategy documented (why size-based? why structure-based?)

### Layer 2: Embeddings ✅

- [ ] Chosen embedding model documented (VoyageAI? OpenAI? Ollama?)
- [ ] Semantic similarity test: related docs have cosine > 0.8
- [ ] Semantic distance test: unrelated docs have cosine < 0.3
- [ ] Cost calculated ($/1M tokens, total monthly estimate)
- [ ] Latency acceptable (<100ms per embedding request)
- [ ] Fallback plan if embedding service goes down

### Layer 3: Retrieval ✅

- [ ] Precision@5 ≥ 60% on sample queries
- [ ] Recall@5 ≥ 80% on sample queries
- [ ] MRR ≥ 0.7 across test set
- [ ] Tested on 50+ representative queries (real user questions)
- [ ] Edge cases tested: empty query, very long query, typos, synonyms
- [ ] Retrieval latency < 500ms

### Layer 4: Hybrid Ranking ✅

- [ ] RRF (semantic + BM25) implemented
- [ ] Hybrid recall > semantic-only recall on test set
- [ ] RRF parameter tuning documented (k value chosen, why)
- [ ] BM25 fallback tested (what if embeddings fail?)
- [ ] Ranking latency acceptable

### Layer 5: Generation & Grading ✅

- [ ] Answer rubric defined (what makes a good answer?)
- [ ] Tested on 50+ query-doc pairs
- [ ] Hallucination detection working (flags answers with novel facts)
- [ ] LLM latency acceptable
- [ ] Temperature/top-k settings for determinism documented
- [ ] Token budget for context window confirmed

---

## Multi-Run Evaluation (IEEE 29119-2 Compliance)

Non-deterministic systems (LLM-based RAG) need multiple runs to establish confidence.

### Single Run (Insufficient)

One query generates one answer. But LLM answers vary (even with temp=0, slight variation). You don't know if failure is:
- True bug (system broken)
- Random variation (acceptable noise)

### Multi-Run Evaluation (Production-Ready)

```typescript
test('@atc: Multi-run RAG evaluation — IEEE 29119-2', async () => {
  const query = "How do I return an item?";
  const expectedDocs = ['refund-policy.md', 'return-process.md'];
  
  const NUM_RUNS = 10; // Run 10 times
  const results = [];

  for (let i = 0; i < NUM_RUNS; i++) {
    const answer = await ragPipeline.query(query);
    const gradeResult = await gradeAnswer(answer, expectedDocs);
    results.push(gradeResult.score);
  }

  // Calculate stats
  const mean = results.reduce((a, b) => a + b) / results.length;
  const stdDev = Math.sqrt(
    results.reduce((sum, score) => sum + Math.pow(score - mean, 2), 0) / results.length
  );

  const ci95 = {
    lower: mean - 1.96 * (stdDev / Math.sqrt(NUM_RUNS)),
    upper: mean + 1.96 * (stdDev / Math.sqrt(NUM_RUNS)),
  };

  console.log(`Score: ${mean.toFixed(2)} ± ${stdDev.toFixed(2)}`);
  console.log(`95% CI: [${ci95.lower.toFixed(2)}, ${ci95.upper.toFixed(2)}]`);

  // Pass if mean > 0.75 AND confidence interval doesn't cross failure threshold
  expect(mean).toBeGreaterThan(0.75);
  expect(ci95.lower).toBeGreaterThan(0.65); // Even worst-case is acceptable
});
```

### Interpretation

- **Mean score 0.82, CI [0.78, 0.86]** → Good (consistent, high quality)
- **Mean score 0.75, CI [0.50, 0.95]** → Bad (too variable, unreliable)
- **Mean score 0.60, CI [0.55, 0.65]** → Bad (too low)

### Number of Runs

| Use Case            | Min Runs | Reason                                  |
| ------------------- | -------- | --------------------------------------- |
| Regression tests    | 3        | Quick pass/fail check                   |
| Pre-deployment      | 10       | Confidence interval ± 10%               |
| Production baseline | 50-100   | Stable metric for monitoring drift      |
| Critical queries    | 100+     | Medical, legal, financial use cases     |

---

## Production Deployment

### Pre-Deployment Checks

- [ ] All 5 layers passing at spec
- [ ] Multi-run evaluation complete (10+ runs, results stable)
- [ ] Costs estimated and budget approved
- [ ] Logging/monitoring configured
- [ ] Rollback plan documented
- [ ] Staging environment test complete
- [ ] Load test performed (QPS, latency under load)
- [ ] Security review (no credentials in knowledge base, API keys secure)

### Deployment Steps

1. **Deploy to staging** → Run full test suite, monitor for 24 hours
2. **Canary deployment** → 5% traffic, monitor metrics
3. **Gradual rollout** → 25% → 50% → 100%, monitor at each step
4. **Full deployment** → 100% traffic, continue monitoring
5. **Archive pre-deployment test results** → Baseline for drift detection

### Post-Deployment: First Week

- [ ] Monitor retrieval recall (track metrics per query type)
- [ ] Monitor answer quality (sample answers, manual review)
- [ ] Monitor latency (embedding + retrieval + generation)
- [ ] Monitor costs (actual vs estimated)
- [ ] Collect user feedback (is RAG helpful? any obvious failures?)
- [ ] Log edge cases (queries that returned no results, low-confidence answers)

---

## Production Monitoring (Layer by Layer)

### Layer 1: Chunking

No monitoring needed (static, changes only with doc updates).

When knowledge base is updated:
- [ ] Re-run chunking eval
- [ ] Verify coherence & boundary still > threshold
- [ ] Re-run full retrieval eval (chunks changed, search results may change)

### Layer 2: Embeddings

Monitor:
- [ ] Embedding API latency (< 100ms target)
- [ ] Embedding API error rate (should be < 0.1%)
- [ ] Cost per month (compare to forecast)

Alert if:
- Latency > 500ms (service degrSystemtion)
- Error rate > 1% (API issues)
- Cost spike > 150% of forecast (anomaly)

### Layer 3: Retrieval

Monitor (weekly):
- [ ] Recall@5: sample 20 queries, calculate average
- [ ] Precision@5: sample 20 queries, calculate average
- [ ] MRR: track position of first relevant doc

Alert if:
- Recall drops below 75% (knowledge base quality issue)
- Precision drops below 50% (too much noise)
- Latency > 1 sec (performance issue)

**Example Dashboard Query**:

```sql
SELECT
  query_id,
  num_relevant_docs,
  recall_at_5,
  precision_at_5,
  mrr,
  latency_ms,
  timestamp
FROM retrieval_logs
WHERE timestamp > NOW() - INTERVAL 7 DAY
GROUP BY DATE(timestamp)
ORDER BY timestamp DESC
```

### Layer 4: Hybrid Ranking

Monitor (weekly):
- [ ] RRF score distribution (is it staying stable?)
- [ ] Hybrid vs semantic-only comparison (on same queries)
- [ ] Ranking latency

Alert if:
- BM25 fallback needed > 5% of queries (embedding service unreliable)
- Hybrid score variance spikes (ranking becoming unstable)

### Layer 5: Generation & Hallucination

Monitor (daily):
- [ ] Sample 10 answers per day, manually review
- [ ] Hallucination detection: % of answers flagged
- [ ] LLM latency
- [ ] Token usage (is context window being saturated?)

Alert if:
- Hallucination rate > 5% (model generating false info)
- Latency > 5 sec (user-facing delay)
- Token overrun (context window insufficient for docs)

---

## Drift Detection: When to Re-Test

RAG systems drift over time:

1. **Knowledge base drift** (docs become outdated, new docs added)
   - Trigger: Monthly update of knowledge base
   - Action: Re-run Layer 1 (chunking) + Layer 3 (retrieval)
   - Decision: If metrics drop > 10%, investigate

2. **User behavior drift** (users start asking different questions)
   - Trigger: 100+ new unique queries logged
   - Action: Sample new queries, re-test retrieval recall
   - Decision: If new query type has low recall, add to training set

3. **Model drift** (LLM provider changes model, or you swap embeddings)
   - Trigger: Intentional change (upgrade to new embedding model)
   - Action: Full re-test all 5 layers
   - Decision: Run multi-run evaluation (10+ runs) before deploying

### Monthly Audit

Every month, run:

```typescript
test('@atc: Monthly RAG production audit', async () => {
  // 1. Sample 50 real queries from logs
  const queries = await getRandomQueries(50);

  // 2. Test retrieval quality
  const recalls = queries.map(q => evaluateRetrieval(q));
  const avgRecall = recalls.reduce((a, b) => a + b) / recalls.length;
  expect(avgRecall).toBeGreaterThan(0.75); // baseline 75%

  // 3. Test answer quality (multi-run)
  const qualityScores = [];
  for (let run = 0; run < 10; run++) {
    const answers = queries.map(q => ragPipeline.query(q));
    const scores = answers.map(a => gradeAnswer(a));
    qualityScores.push(scores.reduce((a, b) => a + b) / scores.length);
  }
  const meanQuality = qualityScores.reduce((a, b) => a + b) / qualityScores.length;
  expect(meanQuality).toBeGreaterThan(0.70); // baseline 70%

  // 4. Log results for dashboard
  logAuditResult({
    date: new Date(),
    retrieval_recall: avgRecall,
    answer_quality: meanQuality,
    status: avgRecall > 0.75 && meanQuality > 0.70 ? 'PASS' : 'ALERT',
  });
});
```

---

## Failure Recovery

### If Retrieval Quality Drops

1. **Diagnosis**:
   - Check Layer 1: Did chunking change? Is knowledge base corrupted?
   - Check Layer 2: Is embedding API down or slow?
   - Check Layer 3: Did you get new types of queries?
   - Run retrieval eval on recent failing queries

2. **Recovery**:
   - If Layer 1: Re-chunk knowledge base, re-evaluate
   - If Layer 2: Switch to fallback embedding (Ollama), or wait for API
   - If Layer 3: Add failing queries to test set, improve embedding quality

### If Answer Quality Drops

1. **Diagnosis**:
   - Are retrieval metrics still good? (if no, fix retrieval first)
   - Sample last 10 bad answers: what went wrong?
   - Did LLM model change? Did prompt change?

2. **Recovery**:
   - If retrieval OK but answers bad: tune LLM temperature, or refine prompt
   - If retrieval bad: see "If Retrieval Quality Drops" above

### If System is Down

1. **Immediate**: Disable RAG, fallback to keyword search (BM25 only)
2. **Quick fix** (< 1 hour):
   - Embedding service down? → Switch to Ollama
   - LLM API down? → Use fallback model
   - Knowledge base corrupt? → Restore from backup
3. **Root cause**: Once restored, investigate and fix root cause
4. **Re-test**: Full Layer 1-5 test before re-enabling

---

## Success Metrics (OKRs)

Define these upfront, measure monthly:

- **Retrieval Quality**: Recall@5 ≥ 80%
- **Answer Quality**: Mean quality score ≥ 0.75 (multi-run)
- **Latency**: P99 < 2 seconds (end-to-end)
- **Cost**: ≤ $X/month (your budget)
- **User Satisfaction**: ≥ 4/5 (if surveyed)
- **Hallucination Rate**: < 5%
- **Uptime**: ≥ 99.5%

Track these on a dashboard, review monthly.

---

## Checklist Before Ship

- [ ] All 5 layers passing at spec
- [ ] Multi-run evaluation: 10+ runs, mean ≥ 0.75, CI ≥ 0.65
- [ ] Staging environment: full test suite passing
- [ ] Load test: 100 QPS, P99 < 2 sec
- [ ] Security: no creds in KB, API keys rotated, access logs enabled
- [ ] Monitoring: dashboards set up, alerts configured
- [ ] Fallback: BM25 fallback tested, graceful degrSystemtion documented
- [ ] Cost: budget approved, rate limits configured
- [ ] Documentation: how to debug, escalation path, runbook
- [ ] Training: team knows how to monitor and respond to alerts

---

## References

- **IEEE 29119-2**: Non-deterministic Testing standard
- **ISTQB CTAL-TAE**: Test Automation Engineer specification
- **Production ML**: https://mlops.community/ (DevOps principles for ML)
- **Monitoring**: https://www.datadoghq.com/blog/ (ML monitoring best practices)

---

## Rule

**Test in layers, deploy holistically.** You can test each layer independently, but production deployment requires all layers passing together. Multi-run evaluation (IEEE 29119-2) is non-negotiable for non-deterministic systems like RAG.
