# rag-recall-evals

**Evals quantifying how badly dense-only vector retrieval misses exact-match
("needle") queries, and how much a keyword-boosted hybrid fix recovers.**

## The gap

I noticed this in a personal RAG document Q&A app I built: retrieval was
pure vector cosine similarity over chunk embeddings, top-K, nothing else. No
keyword layer, no reranker. That's a completely reasonable default and works
fine for "what does this document say about X" style questions. It quietly
falls over for a specific, common class of query: one that hinges on an
exact token — an invoice number, a contract clause number, an account ID, a
rare proper noun — sitting in a document with many other sections about the
same general topic.

The reason is structural, not a tuning problem. Dense embeddings represent
*meaning*. A rare alphanumeric string like `INV-88231-Q4` is out-of-distribution
for the embedding model — it contributes almost nothing to the vector,
because the model has no semantic content to attach to it. So a chunk that
contains the exact ID and a chunk that's simply about the same topic land in
nearly the same region of embedding space. As soon as more than a handful of
chunks share that topic, dense similarity alone can no longer tell them
apart, and the chunk that actually answers the question stops making it into
the top-K.

This repo is a minimal, from-scratch reproduction of that gap (no proprietary
code — see [Scope](#scope)), plus the eval harness I'd use to catch it,
quantify it, and guard against it regressing.

## The pattern, generalised

1. A document has many chunks that share the same topic vocabulary.
2. Exactly one of them contains the specific token the query is actually
   looking for.
3. Dense similarity ranks by topical overlap, which the exact-match chunk
   has no particular advantage in — it's just one of many chunks about that
   topic.
4. As the number of topically-similar chunks grows, the exact-match chunk
   gets crowded further and further down the ranking, and eventually falls
   out of top-K entirely.

The fix is not "use a better embedding model" — the same blind spot exists
across embedding models in general, because it's inherent to what dense
similarity measures. The fix is structural: fuse a keyword/exact-match
signal (a BM25 score, or in the simplest case a literal substring check)
into the ranking, so the one chunk that actually contains the queried token
always wins regardless of how many topical neighbors surround it.

## What's in this repo

- `src/corpus/corpus.ts` — builds a synthetic corpus per trial: N
  topically-similar "distractor" chunks plus one "needle" chunk that
  contains the query's exact token, and the query itself.
- `src/retrieval/score.ts` — two scoring functions: `denseOnlyScore`
  (topic-word Jaccard overlap + small noise, exact token ignored — a
  deterministic stand-in for dense embedding similarity) and `hybridScore`
  (dense score plus a large boost when the chunk literally contains the
  query's exact token).
- `src/evals/scenarios.ts` — four corpus sizes (5, 20, 50, 100 topically
  similar chunks).
- `src/evals/runEval.ts` — the harness: runs N trials per scenario and
  measures **recall@K** — how often the needle chunk makes it into the
  top-K retrieved results.
- `tests/recall.eval.test.ts` — the eval written TDD-style: a
  characterization test pinning down how bad dense-only recall gets at
  scale, followed by a regression test requiring 100% recall from hybrid
  scoring across every corpus size, which fails against dense-only alone.

## Results

```
DENSE-ONLY retrieval (top-8)
----------------------------
  small corpus (5 similar chunks)          recall@8: 100.0%  (300/300)
  medium corpus (20 similar chunks)        recall@8:  39.7%  (119/300)
  large corpus (50 similar chunks)         recall@8:  16.3%  (49/300)
  very large corpus (100 similar chunks)   recall@8:   8.0%  (24/300)

HYBRID retrieval — dense + exact-match boost (top-8)
----------------------------------------------------
  small corpus (5 similar chunks)          recall@8: 100.0%  (300/300)
  medium corpus (20 similar chunks)        recall@8: 100.0%  (300/300)
  large corpus (50 similar chunks)         recall@8: 100.0%  (300/300)
  very large corpus (100 similar chunks)   recall@8: 100.0%  (300/300)
```

Dense-only recall is perfect when there's no competition (5 similar chunks)
and collapses to 8% once the document has 100 chunks on the same topic —
which is a completely ordinary document size, not a stress-test edge case.
Hybrid scoring holds 100% recall at every scale, because exact-match ranking
doesn't degrade with corpus size the way topical similarity does.

## Running it

```bash
npm install
npm test        # the eval suite (TDD red/green as described above)
npm run report  # the full recall@K table across all four corpus sizes
```

## Extending to real embeddings

`score.ts` exposes a narrow `ScoreFn` interface — `(chunk, query, rand) ->
number` — specifically so the simulated dense score can be swapped for a
real embedding model's cosine similarity without touching the eval harness
or the recall@K metric. A live variant would embed the corpus and query with
a real model, keep the exact-match boost term as-is, and read recall@K off
real retrieved chunk IDs instead of simulated ones. That's a fast follow, not
shipped here — it needs a real embedding backend to run, and the
deterministic harness is intentionally the artifact: the recall-collapse
pattern it demonstrates doesn't depend on which embedding model sits behind
it, only on the fact that rare exact tokens are inherently underrepresented
in dense vector space.

## Scope

The real gap this repo is modelled on lives in a private, personal codebase
and is not reproduced here. Everything in this repo — the corpus generator,
the scoring functions, the scenarios — is a clean, generic re-implementation
of the *pattern*, written from scratch for this repo, with no application
code, document content, or integration-specific details carried over.

## License

MIT
