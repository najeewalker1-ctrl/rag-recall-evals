import { buildScenario } from "../corpus/corpus";
import { mulberry32 } from "../corpus/rng";
import { rankChunks, type ScoreFn } from "../retrieval/score";

export interface RecallResult {
  label: string;
  distractorCount: number;
  trials: number;
  hits: number;
  recallAtK: number;
}

/**
 * Runs many independent (corpus, query) trials and measures recall@K: how
 * often the one chunk that actually contains the queried exact token makes
 * it into the top-K retrieved results.
 */
export function runRecallEval(
  scoreFn: ScoreFn,
  distractorCount: number,
  k: number,
  trials = 200,
  baseSeed = 1,
  label = `${distractorCount} distractors`,
): RecallResult {
  let hits = 0;
  for (let i = 0; i < trials; i++) {
    const seed = baseSeed + i;
    const { distractors, needle, query } = buildScenario(seed, distractorCount);
    const rand = mulberry32(seed * 7919 + 1); // independent noise stream from corpus generation
    const ranked = rankChunks(scoreFn, [needle, ...distractors], query, rand);
    const topK = ranked.slice(0, k).map((c) => c.id);
    if (topK.includes(needle.id)) hits++;
  }
  return { label, distractorCount, trials, hits, recallAtK: hits / trials };
}
