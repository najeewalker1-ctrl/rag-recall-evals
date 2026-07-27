import { mulberry32 } from "./rng";

const TOPIC_VOCAB = [
  "invoice",
  "payment",
  "vendor",
  "terms",
  "fees",
  "schedule",
  "contract",
  "billing",
  "account",
  "quarter",
  "balance",
  "service",
];

export interface Chunk {
  id: string;
  topicWords: Set<string>;
  /** Present only on the one chunk that actually answers the query, e.g. an invoice number. */
  exactToken: string | null;
}

export interface Query {
  topicWords: Set<string>;
  exactToken: string;
}

export interface CorpusScenario {
  distractors: Chunk[];
  needle: Chunk;
  query: Query;
}

function sampleWords(rand: () => number, pool: string[], count: number): Set<string> {
  const shuffled = [...pool].sort(() => rand() - 0.5);
  return new Set(shuffled.slice(0, count));
}

/**
 * Builds a corpus of `distractorCount` chunks that are all topically similar
 * to the query (same domain vocabulary — they're all "about invoices and
 * billing") but don't contain the exact token the query is actually looking
 * for, plus one needle chunk that does. Models a document where many
 * sections discuss the same general topic but only one contains the
 * specific invoice number, clause number, account number, etc. being asked
 * about.
 */
export function buildScenario(seed: number, distractorCount: number): CorpusScenario {
  const rand = mulberry32(seed);
  const exactToken = `INV-${Math.floor(rand() * 90000 + 10000)}-Q${Math.floor(rand() * 4) + 1}`;

  const queryTopicWords = sampleWords(rand, TOPIC_VOCAB, 5);
  const needle: Chunk = {
    id: "needle",
    topicWords: sampleWords(rand, TOPIC_VOCAB, 5),
    exactToken,
  };

  const distractors: Chunk[] = Array.from({ length: distractorCount }, (_, i) => ({
    id: `distractor_${i}`,
    topicWords: sampleWords(rand, TOPIC_VOCAB, 5),
    exactToken: null,
  }));

  return { distractors, needle, query: { topicWords: queryTopicWords, exactToken } };
}
