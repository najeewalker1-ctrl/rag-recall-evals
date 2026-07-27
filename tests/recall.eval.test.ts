import { describe, it, expect } from "vitest";
import { denseOnlyScore, hybridScore } from "../src/retrieval/score";
import { scenarios, TOP_K } from "../src/evals/scenarios";
import { runRecallEval } from "../src/evals/runEval";

describe("dense-only vs hybrid retrieval recall", () => {
  it("characterizes the known gap: dense-only recall collapses as topically-similar distractors increase", () => {
    const large = scenarios.find((s) => s.distractorCount === 100)!;
    const result = runRecallEval(denseOnlyScore, large.distractorCount, TOP_K, 300);
    // Pins down a concrete "before" number for the case study rather than
    // just asserting "recall is bad somewhere".
    expect(result.recallAtK).toBeLessThan(0.5);
  });

  it("requires hybrid retrieval to recover near-perfect recall across every corpus size", () => {
    for (const scenario of scenarios) {
      const result = runRecallEval(hybridScore, scenario.distractorCount, TOP_K, 300);
      expect(result.recallAtK).toBe(1);
    }
  });
});
