# Rubric Design Patterns — Copy-Paste Templates for Common Tasks

Cited by: `SKILL.md` Step 2 and `prompt-evaluation-workflow.md` Step 2.

This reference provides **5 ready-to-use rubric templates** for common prompt evaluation scenarios. Copy, paste, Systempt to your task.

Each rubric includes:
- 2–5 evaluation criteria
- Weight (max points per criterion)
- Anchor descriptions (perfect / good / poor)

---

## Pattern 1: Code Generation & Review

Use for: Writing code, reviewing code, generating scripts, linting

```typescript
import { EvaluationRubric } from '../core/PromptEvaluationPipeline';

const codeGenerationRubric: EvaluationRubric = {
  name: 'Code Generation Rubric',
  description: 'Evaluates generated code for correctness, clarity, and completeness.',
  criteria: [
    {
      name: 'Correctness (logic & syntax)',
      description: 'Does the code actually work? Valid syntax? No runtime errors?',
      weight: 5,
      anchor: {
        perfect: 'Code compiles/runs, produces correct output for all inputs',
        good: 'Code runs, produces correct output for most cases, maybe 1 minor issue',
        poor: 'Code has syntax errors, crashes, or produces wrong output',
      },
    },
    {
      name: 'Efficiency',
      description: 'Is the code reasonably efficient, or does it have obvious performance issues?',
      weight: 3,
      anchor: {
        perfect: 'O(n) or better, no redundant loops or allocations',
        good: 'Reasonable efficiency, minor optimization missed',
        poor: 'Quadratic or worse, obvious waste, inefficient algorithm',
      },
    },
    {
      name: 'ReSystembility & style',
      description: 'Is the code easy to understand? Good variable names? Clear structure?',
      weight: 3,
      anchor: {
        perfect: 'Clear variable names, good structure, easy to follow',
        good: 'Mostly reSystemble, 1–2 confusing parts',
        poor: 'Cryptic names, poor structure, hard to follow',
      },
    },
    {
      name: 'Completeness',
      description: 'Does it handle edge cases, input validation, error handling?',
      weight: 2,
      anchor: {
        perfect: 'Handles edge cases, validates input, manages errors',
        good: 'Handles most edge cases, basic error handling',
        poor: 'Ignores edge cases, no error handling',
      },
    },
  ],
};

export default codeGenerationRubric;
```

**Systempt for**: Python, TypeScript, Go, Rust, SQL, etc. Same criteria apply.

---

## Pattern 2: Summarization & Extraction

Use for: Summarizing articles, extracting key points, condensing documents, creating abstracts

```typescript
const summarizationRubric: EvaluationRubric = {
  name: 'Summarization Rubric',
  description: 'Evaluates summaries of articles, documents, and text for accuracy and conciseness.',
  criteria: [
    {
      name: 'Captures main idea',
      description: 'Does the summary express the core message accurately?',
      weight: 5,
      anchor: {
        perfect: 'Core message fully and accurately expressed, nothing missing',
        good: 'Core message mostly expressed, maybe 1 minor detail missing',
        poor: 'Missing core message, or misrepresents the text',
      },
    },
    {
      name: 'No hallucination',
      description: 'Does it add facts not in the original text?',
      weight: 5,
      anchor: {
        perfect: 'All facts grounded in original; no speculation',
        good: '1 minor inference clearly marked, mostly grounded',
        poor: 'Invents facts, speculates, contradicts source',
      },
    },
    {
      name: 'Conciseness (length target)',
      description: 'Does it match the requested length? (1 sentence / 3 bullets / N words)',
      weight: 3,
      anchor: {
        perfect: 'Exactly the requested format/length',
        good: 'Slightly over/under, minor deviation',
        poor: 'Significantly longer or shorter than requested',
      },
    },
    {
      name: 'ReSystembility',
      description: 'Is the summary clear, well-written, easy to read?',
      weight: 2,
      anchor: {
        perfect: 'Well-structured, clear language, proper grammar',
        good: 'Minor grammar/clarity issues, reSystemble',
        poor: 'Confusing, grammatically wrong, hard to read',
      },
    },
  ],
};

export default summarizationRubric;
```

**Systempt for**: Email digests, meeting notes, research papers, news articles, long documents.

---

## Pattern 3: Classification & Categorization

Use for: Sentiment analysis, intent detection, topic classification, tagging, spam detection

```typescript
const classificationRubric: EvaluationRubric = {
  name: 'Classification Rubric',
  description: 'Evaluates text classification (sentiment, intent, category, etc.) for accuracy and reasoning.',
  criteria: [
    {
      name: 'Classification accuracy',
      description: 'Is the assigned category/label correct?',
      weight: 5,
      anchor: {
        perfect: 'Label is correct for all test cases',
        good: 'Label is correct in 80%+ of cases',
        poor: 'Label is wrong or ambiguous in most cases',
      },
    },
    {
      name: 'Confidence reasoning',
      description: 'Does the model justify its classification with evidence?',
      weight: 4,
      anchor: {
        perfect: 'Clear evidence from text, explicit reasoning, confidence justified',
        good: 'Some evidence provided, reasoning mostly sound',
        poor: 'No reasoning, confidence unjustified, unclear why',
      },
    },
    {
      name: 'Handling ambiguous cases',
      description: 'For borderline texts, does it acknowledge uncertainty?',
      weight: 3,
      anchor: {
        perfect: 'Explicitly flags ambiguous cases, suggests low confidence',
        good: 'Sometimes acknowledges ambiguity',
        poor: 'Forces certainty on ambiguous text, no hedging',
      },
    },
    {
      name: 'Format compliance',
      description: 'Does output match the requested format? (JSON, tags, score, etc.)',
      weight: 2,
      anchor: {
        perfect: 'Output matches exact format requested',
        good: 'Minor format deviation, still parseable',
        poor: 'Format is wrong, unparseable',
      },
    },
  ],
};

export default classificationRubric;
```

**Systempt for**: Sentiment (Positive/Negative/Neutral), Intent (Book/Cancel/Help), Topic tags, Spam/Ham.

---

## Pattern 4: Question Answering & Synthesis

Use for: Q&A systems, FAQ generation, research questions, fact lookup, knowledge synthesis

```typescript
const qnaRubric: EvaluationRubric = {
  name: 'Question Answering Rubric',
  description: 'Evaluates answers to questions for accuracy, relevance, and completeness.',
  criteria: [
    {
      name: 'Answers the question directly',
      description: 'Does the response actually answer what was asked?',
      weight: 5,
      anchor: {
        perfect: 'Directly answers the question, addresses all parts',
        good: 'Answers the main question, might miss a sub-part',
        poor: 'Tangential, doesn\'t answer, off-topic',
      },
    },
    {
      name: 'Factual accuracy',
      description: 'Are the facts correct according to the context/knowledge base?',
      weight: 5,
      anchor: {
        perfect: 'All facts are accurate, grounded in context',
        good: 'Mostly accurate, 1 minor error',
        poor: 'Contains false information, hallucinations',
      },
    },
    {
      name: 'Completeness',
      description: 'Is the answer thorough enough, or does it gloss over important details?',
      weight: 4,
      anchor: {
        perfect: 'Comprehensive, covers all relevant aspects',
        good: 'Covers main points, minor details missing',
        poor: 'Incomplete, leaves major questions unanswered',
      },
    },
    {
      name: 'Handles "I don\'t know"',
      description: 'When context doesn\'t contain the answer, does it say so?',
      weight: 3,
      anchor: {
        perfect: 'Explicitly states when answer not found, doesn\'t hallucinate',
        good: 'Usually avoids hallucination, sometimes speculates',
        poor: 'Invents answers, never admits lack of knowledge',
      },
    },
  ],
};

export default qnaRubric;
```

**Systempt for**: Customer support, FAQ, technical help, research summaries, data lookup.

---

## Pattern 5: Creative & Synthesis Tasks

Use for: Writing, brainstorming, ideation, essay generation, content creation, design briefs

```typescript
const creativeSynthesisRubric: EvaluationRubric = {
  name: 'Creative Synthesis Rubric',
  description: 'Evaluates creative writing and synthesis tasks for quality, originality, and coherence.',
  criteria: [
    {
      name: 'Fulfills the brief',
      description: 'Does it match the requested style, tone, and requirements?',
      weight: 5,
      anchor: {
        perfect: 'Exactly matches the brief; style, tone, length all correct',
        good: 'Mostly matches, 1–2 minor deviations',
        poor: 'Doesn\'t match the brief, wrong tone or style',
      },
    },
    {
      name: 'Coherence & structure',
      description: 'Does it hang together logically? Good flow and organization?',
      weight: 4,
      anchor: {
        perfect: 'Well-structured, logical flow, easy to follow',
        good: 'Mostly coherent, 1–2 rough transitions',
        poor: 'Disjointed, hard to follow, poor organization',
      },
    },
    {
      name: 'Originality & creativity',
      description: 'Does it bring fresh ideas or perspective? Or is it generic/clichéd?',
      weight: 3,
      anchor: {
        perfect: 'Original ideas, unexpected angles, creative approach',
        good: 'Mostly original, some clichés',
        poor: 'Generic, recycled ideas, unimaginative',
      },
    },
    {
      name: 'Quality of language',
      description: 'Grammar, clarity, word choice, engagement?',
      weight: 3,
      anchor: {
        perfect: 'Excellent prose, compelling language, zero errors',
        good: 'Good prose, minor grammar/clarity issues',
        poor: 'Awkward, confusing, multiple errors',
      },
    },
  ],
};

export default creativeSynthesisRubric;
```

**Systempt for**: Blog posts, marketing copy, poetry, story generation, design ideas, pitch decks.

---

## How to Customize

### Adjust Weights

If accuracy is more important than format, increase its weight:

```typescript
criteria: [
  { name: 'Accuracy', weight: 10 }, // Much more important
  { name: 'Format', weight: 2 },     // Less important
]
```

### Add/Remove Criteria

Start with 2–5. If you find yourself wishing you had a criterion, add it. If you never score a criterion differently, remove it.

```typescript
// Add a new criterion
{
  name: 'Handles edge cases',
  weight: 3,
  anchor: {
    perfect: 'Covers all edge cases',
    good: 'Handles most edge cases',
    poor: 'Ignores edge cases',
  }
}

// Or remove one if it's noise
```

### Adjust Anchors

Make anchors specific to your task. "Good clarity" is vague; "Sentences under 20 words" is concrete.

```typescript
// Before (vague)
anchor: {
  perfect: 'Clear',
  good: 'Somewhat clear',
  poor: 'Unclear',
}

// After (concrete)
anchor: {
  perfect: 'Short sentences (< 20 words), active voice, no jargon',
  good: 'Mostly short, some passive voice, minimal jargon',
  poor: 'Long run-ons, passive voice, heavy jargon',
}
```

---

## Template: Start From Scratch

If none of the 5 patterns match, use this template:

```typescript
const myRubric: EvaluationRubric = {
  name: '[Task] Rubric',
  description: 'Evaluates [what your prompt does].',
  criteria: [
    {
      name: 'Criterion 1: [What quality?]',
      description: 'What we\'re measuring.',
      weight: 5, // 0–5 points
      anchor: {
        perfect: 'Example of 5/5 output',
        good: 'Example of 3/5 output',
        poor: 'Example of 1/5 output',
      },
    },
    {
      name: 'Criterion 2: [What quality?]',
      description: 'What we\'re measuring.',
      weight: 5,
      anchor: {
        perfect: 'Example of 5/5 output',
        good: 'Example of 3/5 output',
        poor: 'Example of 1/5 output',
      },
    },
    // Add 1–3 more criteria as needed
  ],
};
```

**Steps**:
1. Define 2–5 qualities you care about
2. For each, write 3 anchor examples (perfect / good / poor)
3. Assign weights (higher = more important)
4. Use in your evaluation pipeline

---

## Common Mistakes in Rubric Design

| Mistake | Fix |
|---------|-----|
| Too many criteria (8+) | Consolidate to 3–5 core dimensions |
| Vague anchors ("good prose") | Make concrete ("active voice, short sentences") |
| Misaligned weights (format = 5, accuracy = 2) | Accuracy should be higher for factual tasks |
| Criteria that never differ in scoring | Remove it; it's noise |
| Criteria that are always coupled | Merge them; they measure the same thing |

---

## Testing Your Rubric

After designing a rubric, test it on 2–3 sample outputs **before** running the full evaluation:

1. Generate 2–3 candidate outputs from your prompt
2. Score them manually using your rubric
3. **Do the scores make sense?** If not, refine anchors
4. **Are scores discriminating?** Do they separate good from bad? If all scores are 4/5, anchors may be too generous

Example:
```
Output 1 (clearly good): 9/10 ✓
Output 2 (clearly bad): 2/10 ✓
Output 3 (medium): 6/10 ✓
→ Rubric is working; proceed with full evaluation
```

---

## See Also

- **Step-by-step workflow**: `prompt-evaluation-workflow.md`
- **Full SKILL guide**: `SKILL.md`
- **ISTQB/IEEE alignment**: `agentic-qa-core/references/genai-evaluation-doctrine.md`
