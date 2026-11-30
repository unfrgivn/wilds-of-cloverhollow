import type { KeepsakeId } from "./journal";

export const MERIT_RIBBON_IDS = [
  "first-friend",
  "party-reunited",
  "star-line-explorer",
  "gem-scholar",
  "master-angler",
  "arcade-champion",
  "taco-fiesta",
  "sanctuary-guardian",
  "neighborhood-hearts",
  "alpine-stargazer",
  "starlight-keeper",
  "heart-collector",
  "encore-star",
  "cozy-decorator",
  "puzzle-solver",
  "mill-restorer",
  "grotto-harmonist",
  "cavern-trailblazer",
  "canopy-dreamweaver",
  "valley-legend",
] as const;

export type MeritRibbonId = (typeof MERIT_RIBBON_IDS)[number];

export type MeritRibbonCategory = "story" | "explore" | "arcade" | "mastery";

export type MeritRibbonEntry = {
  id: MeritRibbonId;
  title: string;
  category: MeritRibbonCategory;
  color: string;
  description: string;
  progressText: string;
  earned: boolean;
};

export type MeritRibbonSummary = {
  earned: number;
  total: number;
  complete: boolean;
  ribbons: MeritRibbonEntry[];
};

export type ExpansionMasteryFacts = {
  act1: number;
  act2: number;
  act3: number;
  act4: boolean;
};

export type MeritRibbonFacts = {
  stickersOwned: number;
  hasSue: boolean;
  hasJordan: boolean;
  gemsFound: number;
  gemsTotal: number;
  fishCaught: number;
  fishTotal: number;
  prizesOwned: number;
  prizesTotal: number;
  tacoScore: number;
  ownedKeepsakes: ReadonlySet<string>;
  heartToHeartsCompleted: number;
  encoreTrophies: number;
  decorCount: number;
  puzzlesSolved: number;
  expansionMastery: ExpansionMasteryFacts;
  valleyComplete: boolean;
  collectiblesOwned: number;
  collectiblesTotal: number;
};

export type MeritRibbonSpec = {
  id: MeritRibbonId;
  title: string;
  category: MeritRibbonCategory;
  color: string;
  description: string;
  evaluate: (facts: MeritRibbonFacts) => { earned: boolean; progressText: string };
};

export const EARNED_TEXT = "★ Earned";

export function binaryProgress(earned: boolean): { earned: boolean; progressText: string } {
  return { earned, progressText: earned ? EARNED_TEXT : "0/1" };
}

export function countProgress(
  owned: number,
  target: number,
  earnedOverride?: boolean,
): { earned: boolean; progressText: string } {
  const earned = earnedOverride ?? (target > 0 && owned >= target);
  if (earned) return { earned: true, progressText: EARNED_TEXT };
  const clamped = Math.max(0, Math.min(owned, target));
  return { earned: false, progressText: `${clamped}/${target}` };
}

export function keepsakeProgress(
  facts: MeritRibbonFacts,
  id: KeepsakeId,
): { earned: boolean; progressText: string } {
  return binaryProgress(facts.ownedKeepsakes.has(id));
}
