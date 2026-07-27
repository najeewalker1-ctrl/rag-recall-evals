import { denseOnlyScore, hybridScore, type ScoreFn } from "../retrieval/score";
import { scenarios, TOP_K } from "./scenarios";
import { runRecallEval } from "./runEval";

function printTable(title: string, scoreFn: ScoreFn) {
  console.log(`\n${title}`);
  console.log("-".repeat(title.length));
  for (const s of scenarios) {
    const r = runRecallEval(scoreFn, s.distractorCount, TOP_K, 300, 1, s.label);
    console.log(
      `  ${s.label.padEnd(40)} recall@${TOP_K}: ${(r.recallAtK * 100).toFixed(1).padStart(5)}%  (${r.hits}/${r.trials})`,
    );
  }
}

printTable(`DENSE-ONLY retrieval (top-${TOP_K})`, denseOnlyScore);
printTable(`HYBRID retrieval — dense + exact-match boost (top-${TOP_K})`, hybridScore);
