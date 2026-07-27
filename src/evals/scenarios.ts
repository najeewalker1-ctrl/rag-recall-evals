export interface Scenario {
  label: string;
  distractorCount: number;
}

export const TOP_K = 8;

export const scenarios: Scenario[] = [
  { label: "small corpus (5 similar chunks)", distractorCount: 5 },
  { label: "medium corpus (20 similar chunks)", distractorCount: 20 },
  { label: "large corpus (50 similar chunks)", distractorCount: 50 },
  { label: "very large corpus (100 similar chunks)", distractorCount: 100 },
];
