import type { Chunk, Query } from "../corpus/corpus";

export type ScoreFn = (chunk: Chunk, query: Query, rand: () => number) => number;

function jaccard(a: Set<string>, b: Set<string>): number {
  const intersection = [...a].filter((w) => b.has(w)).length;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Stand-in for a dense embedding similarity score: topical/semantic overlap
 * plus small noise, with the exact token contributing nothing. This models a
 * well-documented property of dense embeddings — rare, out-of-distribution
 * alphanumeric tokens (invoice numbers, clause numbers, account IDs) are
 * weakly represented, so two chunks about the same topic land close together
 * in embedding space regardless of which one actually contains the exact
 * string being searched for.
 */
export const denseOnlyScore: ScoreFn = (chunk, query, rand) => {
  const noise = (rand() - 0.5) * 0.05;
  return jaccard(chunk.topicWords, query.topicWords) + noise;
};

const EXACT_MATCH_BOOST = 10;

/**
 * Hybrid score: dense similarity plus a large boost when the chunk literally
 * contains the query's exact token. Mirrors fusing a keyword/BM25 signal
 * with a vector score — the fix for the dense-only blind spot above. The
 * boost dwarfs any possible dense-similarity spread, so the one chunk with
 * an exact match always wins regardless of how many topically similar
 * distractors surround it.
 */
export const hybridScore: ScoreFn = (chunk, query, rand) => {
  const dense = denseOnlyScore(chunk, query, rand);
  const exactMatch = chunk.exactToken === query.exactToken ? EXACT_MATCH_BOOST : 0;
  return dense + exactMatch;
};

export function rankChunks(scoreFn: ScoreFn, chunks: Chunk[], query: Query, rand: () => number): Chunk[] {
  return [...chunks]
    .map((chunk) => ({ chunk, score: scoreFn(chunk, query, rand) }))
    .sort((a, b) => b.score - a.score)
    .map((r) => r.chunk);
}
