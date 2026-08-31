# Text Embeddings — Layer 2 of RAG

## Overview

Embeddings convert text into vectors that capture semantic meaning. Two chunks with high cosine similarity (near the same vector) have related meanings. This reference covers embeddings for RAG and how to test them.

**Rule of thumb**: The embedding model quality directly affects retrieval quality. Better embeddings → better semantic search.

---

## What Are Embeddings?

An embedding is a list of numbers (typically 384-1536 dimensions) that represents the semantic meaning of text.

### Example

```
Query: "How do I return an item?"
Embedding: [0.12, -0.34, 0.89, ..., 0.45]  (1024 dimensions)

Doc 1: "Return items within 30 days"
Embedding: [0.11, -0.32, 0.91, ..., 0.43]  (very similar)

Doc 2: "Payment methods: Visa, Mastercard"
Embedding: [0.67, 0.12, -0.45, ..., -0.78]  (very different)
```

Cosine similarity between query and Doc 1: **0.99** (similar meaning)
Cosine similarity between query and Doc 2: **0.12** (unrelated)

### Why It Matters for RAG

Without embeddings, you can only do keyword search (BM25). With embeddings, you can do semantic search: "find chunks with meaning similar to the query, even if words don't match."

Example:
- Query: "Can I return stuff?"
- Keyword search: No results (no exact "return" + "stuff" together)
- Semantic search: Finds "Return items within 30 days" (similar meaning)

---

## Popular Embedding Models

### 1. VoyageAI (Recommended)

**Model Name**: `voyage-large-2`

**Pros**:
- ✅ Highest quality (MTEB benchmark)
- ✅ Purpose-built for RAG
- ✅ Good balance of performance and cost
- ✅ Free tier available

**Cons**:
- ❌ API-based (needs internet + API key)
- ❌ Costs money at scale

**Dimensions**: 1024

**Latency**: ~100ms per 1000 tokens

**Cost**: ~$0.10 per 1M input tokens

**Integration**:

```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  apiKey: process.env.VOYAGE_API_KEY,
});

const embedding = await client.embeddings.create({
  model: "voyage-large-2",
  input: "How do I return an item?",
});

console.log(embedding.data[0].embedding); // [0.12, -0.34, ...]
```

**Test Focus**:

```typescript
test('@atc: VoyageAI embeddings — similarity correctness', async () => {
  const query = "How do I return an item?";
  const relevant = "Return items within 30 days";
  const irrelevant = "Payment methods: Visa, Mastercard";

  const queryEmb = await voyage.embed(query);
  const relevantEmb = await voyage.embed(relevant);
  const irrelevantEmb = await voyage.embed(irrelevant);

  const relevantSimilarity = cosineSimilarity(queryEmb, relevantEmb);
  const irrelevantSimilarity = cosineSimilarity(queryEmb, irrelevantEmb);

  expect(relevantSimilarity).toBeGreaterThan(irrelevantSimilarity);
  expect(relevantSimilarity).toBeGreaterThan(0.8); // Should be very similar
});
```

---

### 2. OpenAI text-embedding-3

**Model Name**: `text-embedding-3-small` or `text-embedding-3-large`

**Pros**:
- ✅ High quality (MTEB competitive)
- ✅ Mature, widely used
- ✅ Large model option available
- ✅ Easy integration

**Cons**:
- ❌ API-based (needs internet + API key)
- ❌ Costs money
- ❌ Rate limits on free tier

**Dimensions**: 
- `3-small`: 512
- `3-large`: 1536

**Latency**: ~50ms per 1000 tokens

**Cost**: ~$0.02 per 1M input tokens (small), ~$0.13 (large)

**Integration**:

```typescript
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const embedding = await openai.embeddings.create({
  model: "text-embedding-3-small",
  input: "How do I return an item?",
});

console.log(embedding.data[0].embedding); // [0.12, -0.34, ...]
```

**Test Focus**:

```typescript
test('@atc: OpenAI embeddings — cost vs quality', async () => {
  const text = "Return items within 30 days";

  const smallEmb = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });

  const largeEmb = await openai.embeddings.create({
    model: "text-embedding-3-large",
    input: text,
  });

  // Large should outperform small on downstream retrieval
  expect(largeEmb.data[0].embedding.length).toBe(1536);
  expect(smallEmb.data[0].embedding.length).toBe(512);
});
```

---

### 3. Ollama (Local, Free)

**Model Name**: `nomic-embed-text` (recommended), `mxbai-embed-large`, `all-minilm`

**Pros**:
- ✅ Free (runs locally)
- ✅ No API key needed
- ✅ No latency from network calls
- ✅ No rate limits
- ✅ Private (no data sent to third parties)

**Cons**:
- ❌ Lower quality than VoyageAI/OpenAI
- ❌ Requires Ollama server running locally
- ❌ Slower (GPU needed for speed)

**Dimensions**: 384 (nomic), 1024 (mxbai)

**Latency**: 50-500ms (depends on GPU)

**Cost**: $0 (just your hardware)

**Setup**:

```bash
# Install Ollama from https://ollama.ai
ollama pull nomic-embed-text
ollama serve  # Starts server on http://localhost:11434
```

**Integration**:

```typescript
const ollama = new Ollama({ baseUrl: "http://localhost:11434" });

const embedding = await ollama.embeddings({
  model: "nomic-embed-text",
  prompt: "How do I return an item?",
});

console.log(embedding.embedding); // [0.12, -0.34, ...]
```

**Test Focus**:

```typescript
test('@atc: Local embeddings (Ollama) — quality vs cost', async () => {
  const query = "How do I return an item?";
  const docs = knowledgeBase;

  const results = await semanticSearch(
    query,
    docs,
    embeddingModel: 'nomic-embed-text'
  );

  const recall = await RetrievalEvaluator.recallAtK(results, expectedDocIds, k: 5);
  expect(recall).toBeGreaterThan(0.7); // Should still be decent quality
});
```

---

## Embedding Quality Metrics

### Layer 2 Test: Embedding Quality

How do you know if your embeddings are good? Test on:

1. **Semantic similarity** — related texts should have high cosine similarity

```typescript
test('@atc: Embeddings — semantic similarity', async () => {
  const pairs = [
    {
      a: "How do I return an item?",
      b: "Return items within 30 days",
      expectedSimilarity: 0.8,
    },
    {
      a: "What payment methods do you accept?",
      b: "We accept Visa and Mastercard",
      expectedSimilarity: 0.85,
    },
  ];

  for (const pair of pairs) {
    const embA = await embed(pair.a);
    const embB = await embed(pair.b);
    const similarity = cosineSimilarity(embA, embB);

    expect(similarity).toBeGreaterThan(pair.expectedSimilarity);
  }
});
```

2. **Semantic distance** — unrelated texts should have low cosine similarity

```typescript
test('@atc: Embeddings — semantic distance', async () => {
  const unrelatedPairs = [
    ["How do I return an item?", "What time is it?"],
    ["Payment methods", "Shipping address"],
  ];

  for (const [a, b] of unrelatedPairs) {
    const embA = await embed(a);
    const embB = await embed(b);
    const similarity = cosineSimilarity(embA, embB);

    expect(similarity).toBeLessThan(0.3); // Very different
  }
});
```

3. **Downstream retrieval quality** — better embeddings should improve recall

```typescript
test('@atc: Embeddings — downstream retrieval impact', async () => {
  // Compare two embedding models
  const voyageResults = await semanticSearch(query, docs, embeddingModel: 'voyage-large-2');
  const ollamaResults = await semanticSearch(query, docs, embeddingModel: 'nomic-embed-text');

  const voyageRecall = await RetrievalEvaluator.recallAtK(voyageResults, goldDocIds, k: 5);
  const ollamaRecall = await RetrievalEvaluator.recallAtK(ollamaResults, goldDocIds, k: 5);

  // VoyageAI should generally outperform Ollama
  expect(voyageRecall).toBeGreaterThanOrEqual(ollamaRecall);
});
```

---

## Embedding Model Comparison

| Model              | Quality | Cost  | Speed | Privacy | Dimensions | Best For         |
| ------------------ | ------- | ----- | ----- | ------- | ---------- | ---------------- |
| VoyageAI-large     | ⭐⭐⭐⭐ | $$    | Fast  | ❌      | 1024       | Production RAG   |
| OpenAI-3-large     | ⭐⭐⭐⭐ | $$    | Fast  | ❌      | 1536       | Proven quality   |
| OpenAI-3-small     | ⭐⭐⭐   | $     | Fast  | ❌      | 512        | Budget RAG       |
| Ollama nomic       | ⭐⭐⭐   | $0    | Slow  | ✅      | 384        | Local dev/test   |
| Ollama mxbai       | ⭐⭐⭐⭐ | $0    | Slow  | ✅      | 1024       | Local production |

---

## Choosing Your Embedding Model

### Decision Tree

1. **Are you building a demo or production?**
   - Demo → **Ollama nomic** (free, good enough)
   - Production → Continue

2. **Do you need the highest quality?**
   - YES → **VoyageAI-large** (best overall)
   - NO → **OpenAI-3-small** (balanced)

3. **Do you have privacy constraints?**
   - YES → **Ollama mxbai** (local, highest quality)
   - NO → **VoyageAI** or **OpenAI**

### System Example

System retrieves from API docs + policy docs:
- Docs are well-structured (semantic chunking is optimal)
- Needs high quality (accuracy matters for vehicle creation, discounts)
- No privacy constraint (SaaS platform)
- **Choice**: VoyageAI-large (best quality for critical retrieval)

---

## Testing Your Embeddings

### Full Layer 2 Test Suite

```typescript
describe('Layer 2 — Embeddings Evaluation', () => {
  test('@atc: Embedding semantic similarity', async () => {
    // Test 1: Semantic similarity on known-similar pairs
  });

  test('@atc: Embedding semantic distance', async () => {
    // Test 2: Unrelated pairs should have low similarity
  });

  test('@atc: Embedding downstream recall impact', async () => {
    // Test 3: Better embeddings → better retrieval
  });

  test('@atc: Embedding cost vs quality', async () => {
    // Test 4: Compare VoyageAI vs OpenAI vs Ollama on same queries
  });

  test('@atc: Embedding stability', async () => {
    // Test 5: Same input → same embedding (determinism check)
  });
});
```

---

## References

- **MTEB Benchmark**: https://huggingface.co/spaces/mteb/leaderboard (embedding model rankings)
- **Voyage AI**: https://www.voyageai.com/
- **OpenAI Embeddings**: https://platform.openai.com/docs/guides/embeddings
- **Ollama**: https://ollama.ai/
- **Cosine Similarity**: Math reference: `similarity(A, B) = (A·B) / (|A| × |B|)`

---

## Rule

**Embeddings are Layer 2, but Layer 3 (retrieval) quality depends on them completely.** Test embeddings independently on semantic similarity before testing retrieval. Poor embeddings can't be fixed by better retrieval ranking — they fail in Layer 2, not Layer 4.
