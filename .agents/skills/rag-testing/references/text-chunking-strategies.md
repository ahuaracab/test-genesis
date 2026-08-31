# Text Chunking Strategies — Layer 1 of RAG

## Overview

Chunking is how you split a document into testable pieces. Poor chunking breaks semantic continuity, cascading failures through retrieval and generation. This reference covers four proven strategies.

**Rule of thumb**: Use the strategy that matches your document type, not what's easiest to code.

---

## Strategy 1: Size-Based Chunking

### What It Is

Split document into fixed-size chunks (e.g., 512 tokens, 500 characters).

### Pros

- ✅ Deterministic: same input → same chunks every time
- ✅ Simple to implement
- ✅ Predictable costs (tokens per chunk)

### Cons

- ❌ Breaks mid-sentence
- ❌ Splits related concepts across chunks
- ❌ Loses semantic boundaries

### Example

```
Original doc: "The refund policy allows returns within 30 days. Items must be in original condition. 
Processing takes 5-10 business days."

Chunk 1 (50 chars): "The refund policy allows returns within 30 days"
Chunk 2 (50 chars): ". Items must be in original condition. Process"
Chunk 3 (50 chars): "ing takes 5-10 business days."
```

❌ **Problem**: Chunk 2 is incomplete; "30 days" and "condition" are not coherent together.

### When to Use

- Large homogeneous documents (logs, CSV data)
- When semantic structure is weak or non-existent
- Quick prototyping (not production)

### Testing Focus

**Layer 1 test**: Measure coherence penalty for size-based chunks vs. semantic chunks.

```typescript
const sizeBasedCoherence = await ChunkingEvaluator.scoreChunkCoherence(sizeBasedChunks);
const semanticCoherence = await ChunkingEvaluator.scoreChunkCoherence(semanticChunks);

expect(semanticCoherence.avgScore).toBeGreaterThan(sizeBasedCoherence.avgScore);
```

---

## Strategy 2: Structure-Based Chunking

### What It Is

Use document structure (headings, paragraphs, list items) as chunk boundaries.

### Pros

- ✅ Respects semantic structure
- ✅ Chunks are naturally coherent
- ✅ Easy to maintain parent-child relationships

### Cons

- ❌ Chunk size varies widely
- ❌ Requires parsing document structure (Markdown, HTML, PDF)
- ❌ Fails on poorly formatted docs

### Example

```markdown
# Refund Policy

The refund policy allows returns within 30 days.

## Conditions

Items must be in original condition.

## Processing Time

Processing takes 5-10 business days.
```

After structure-based chunking:

```
Chunk 1: "# Refund Policy\nThe refund policy allows returns within 30 days."
Chunk 2: "## Conditions\nItems must be in original condition."
Chunk 3: "## Processing Time\nProcessing takes 5-10 business days."
```

✅ **Better**: Each chunk is a complete thought.

### When to Use

- Markdown docs (FAQs, policies, guides)
- HTML / XML structured docs
- Knowledge bases with clear headings

### Testing Focus

**Layer 1 test**: Measure boundary correctness (do chunks break at sentence/paragraph boundaries?).

```typescript
const boundaryResult = await ChunkingEvaluator.scoreBoundaryCorrectness(structureBasedChunks);
expect(boundaryResult.avgScore).toBeGreaterThan(0.8); // 80% of chunks end at punctuation
```

---

## Strategy 3: Semantic-Based Chunking

### What It Is

Use embeddings to identify semantic breaks: split when embedding distance between consecutive sentences exceeds a threshold.

### Pros

- ✅ Optimal chunking: respects meaning, not just structure
- ✅ Works on any document type (structured or not)
- ✅ Most expensive but best quality

### Cons

- ❌ Requires embedding model (cost + latency)
- ❌ Non-deterministic: different models → different chunks
- ❌ Complex to implement and test

### Algorithm

```
1. Split doc into sentences
2. Embed each sentence
3. Calculate distance between consecutive embeddings
4. Where distance > threshold, insert chunk boundary
5. Group sentences between boundaries into chunks
```

### Example

Query: "How do I return an item?"

```
Sentence 1 (emb1): "The refund policy allows returns within 30 days."
  ↓ (similarity: 0.92)
Sentence 2 (emb2): "Items must be in original condition."
  ↓ (similarity: 0.45) ← BREAK HERE
Sentence 3 (emb3): "Processing takes 5-10 business days."
  ↓ (similarity: 0.88)
Sentence 4 (emb4): "You can request a refund through the returns portal."
```

Result:

```
Chunk 1: "The refund policy allows returns within 30 days. Items must be in original condition."
Chunk 2: "Processing takes 5-10 business days. You can request a refund through the returns portal."
```

✅ **Best**: Chunks are semantically cohesive.

### Embeddings to Consider

- **VoyageAI** (recommended for this skill)
- **OpenAI text-embedding-3-small**
- **Ollama** (local, free)

See `text-embeddings.md` for comparison.

### Testing Focus

**Layer 1 test**: Compare semantic-based chunks vs. structure-based (both should have high coherence).

```typescript
const semanticChunks = await semanticChunkingPipeline(doc);
const structureChunks = await structureChunkingPipeline(doc);

const semanticCoherence = await ChunkingEvaluator.scoreChunkCoherence(semanticChunks);
const structureCoherence = await ChunkingEvaluator.scoreChunkCoherence(structureChunks);

// Both strategies should produce coherent chunks
expect(semanticCoherence.avgScore).toBeGreaterThan(0.7);
expect(structureCoherence.avgScore).toBeGreaterThan(0.7);
```

---

## Strategy 4: Sentence-Based Chunking

### What It Is

Split on sentence boundaries (`. ` or `! ` or `? `), then group consecutive sentences into chunks of N sentences.

### Pros

- ✅ Simple but semantic-aware
- ✅ Deterministic
- ✅ No embedding cost
- ✅ Good middle ground between size-based and semantic

### Cons

- ❌ Fixed sentence count may not match natural topics
- ❌ Requires robust sentence splitter (handles "Dr." abbreviations, URLs, etc.)
- ❌ Less optimal than semantic chunking

### Example

```
N = 3 sentences per chunk

Sentence 1: "The refund policy allows returns within 30 days."
Sentence 2: "Items must be in original condition."
Sentence 3: "Processing takes 5-10 business days."
→ Chunk 1: [sent 1-3]

Sentence 4: "You can request a refund through the returns portal."
Sentence 5: "Refunds are processed within 5-10 business days after return approval."
Sentence 6: "Rejected returns will be returned to sender at no cost."
→ Chunk 2: [sent 4-6]
```

✅ **Good**: Coherent chunks, no embedding cost.

### When to Use

- Documentation and guides (most stable results)
- When cost is a constraint (no embeddings)
- When you have good sentence-splitting logic

### Testing Focus

**Layer 1 test**: Tune N (sentences per chunk) to maximize coherence.

```typescript
const chunksN3 = sentenceBasedChunking(doc, sentencesPerChunk: 3);
const chunksN5 = sentenceBasedChunking(doc, sentencesPerChunk: 5);
const chunksN7 = sentenceBasedChunking(doc, sentencesPerChunk: 7);

const score3 = await ChunkingEvaluator.scoreChunkCoherence(chunksN3);
const score5 = await ChunkingEvaluator.scoreChunkCoherence(chunksN5);
const score7 = await ChunkingEvaluator.scoreChunkCoherence(chunksN7);

// Find the N that maximizes coherence
const optimal = Math.max(score3, score5, score7);
console.log(`Optimal N: ${[3, 5, 7][optimalIndex]}`);
```

---

## Strategy Comparison Matrix

| Strategy       | Coherence | Cost | Deterministic | Structure-Aware | Best For             |
| -------------- | --------- | ---- | ------------- | --------------- | -------------------- |
| Size-based     | ⭐        | $    | ✅            | ❌              | Large unstructured   |
| Structure      | ⭐⭐⭐    | $    | ✅            | ✅              | Docs with headings   |
| Semantic       | ⭐⭐⭐⭐  | $$   | ❌            | ✅              | Any doc (production) |
| Sentence       | ⭐⭐⭐    | $    | ✅            | ✅              | General purpose      |

---

## Choosing Your Strategy

### Decision Tree

1. **Do you have document structure (headings, sections)?**
   - YES → Use **Structure-based**
   - NO → Continue

2. **Do you have an embedding budget?**
   - YES → Use **Semantic-based** (best quality)
   - NO → Use **Sentence-based** (good quality, no cost)

3. **Is the document highly unstructured (logs, CSV)?**
   - YES → Use **Size-based** or **Sentence-based**
   - NO → You answered YES to #1, use Structure-based

### System Example

System knowledge base has:
- API docs (structured: headings, code blocks) → **Structure-based**
- Policy docs (structured: sections) → **Structure-based**
- Error messages (unstructured) → **Sentence-based**

Result: **Hybrid chunking strategy** — detect doc type, apply appropriate strategy.

---

## Testing Your Chunking Strategy

### Layer 1 Test: Coherence & Boundary Correctness

```typescript
test('@atc: Chunking quality — coherence + boundary', async () => {
  const chunks = await yourChunkingStrategy(knowledgeBase);

  const coherenceScore = await ChunkingEvaluator.scoreChunkCoherence(chunks);
  expect(coherenceScore.avgScore).toBeGreaterThan(0.75); // 75% avg coherence

  const boundaryScore = await ChunkingEvaluator.scoreBoundaryCorrectness(chunks);
  expect(boundaryScore.avgScore).toBeGreaterThan(0.6); // 60% of chunks end at punctuation
});
```

### Layer 3 Impact: Retrieval Recall

A weak chunking strategy cascades to retrieval failures. Test it:

```typescript
test('@atc: Chunking impact on retrieval', async () => {
  const poorelyChunked = sizeBasedChunking(knowledgeBase, chunkSize: 100);
  const wellChunked = structureBasedChunking(knowledgeBase);

  const poorRecall = await RetrievalEvaluator.scoreRetrieval(
    semanticSearch(query, poorelyChunked),
    expectedDocIds,
    k: 5
  );

  const goodRecall = await RetrievalEvaluator.scoreRetrieval(
    semanticSearch(query, wellChunked),
    expectedDocIds,
    k: 5
  );

  expect(goodRecall.recall).toBeGreaterThan(poorRecall.recall);
});
```

---

## References

- **Semantic chunking**: Anthropic's "Contextual Chunking" / Pinecone's semantic splitting guide
- **Structure-based**: Langchain's document loaders (Markdown, HTML)
- **Sentence-based**: NLTK tokenizer or Sentence Transformers
- **Size-based**: Simple but discouraged for production RAG

---

## Rule

**Multi-strategy is better than single-strategy** — Use the chunking strategy that matches your document's structure, not what's easiest to code. Test Layer 1 (chunking) independently from Layer 3 (retrieval) to isolate failures.
