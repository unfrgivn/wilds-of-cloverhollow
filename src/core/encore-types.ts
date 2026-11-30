import type { Battle } from "./types";

export const ENCORE_MODIFIER_IDS = ["brisk-breeze", "windup-surge", "pure-heart"] as const;

export type EncoreModifierId = (typeof ENCORE_MODIFIER_IDS)[number];

export type EncoreModifierSpec = {
  id: EncoreModifierId; name: string; shortLabel: string; description: string;
};

export type EncoreBossSpec = {
  critterId: string;
  title: string;
  calmTitle: string;
  region: string;
  blurb: string;
  encoreIntro: string;
  trophyId: string;
  trophyName: string;
  isFinale: boolean;
};

export type EncoreContent = {
  baseCoins: number;
  coinsPerStar: number;
  pureHeartFeelingBonus: number;
  modifiers: EncoreModifierSpec[];
  bosses: EncoreBossSpec[];
};

export type EncoreBossProgress = {
  clears: number;
  bestStars: number;
  modifiersCleared: EncoreModifierId[];
};

export type EncoreRecord = {
  bosses: Record<string, EncoreBossProgress>;
  trophies: string[];
};

export type BattleEncore = {
  bossId: string;
  modifiers: EncoreModifierId[];
  trophyId: string;
  trophyName: string;
  bonusCoins: number;
  talkInk?: string;
  wonTrophy?: boolean;
};

export type EncoreBossView = {
  critterId: string;
  title: string;
  region: string;
  blurb: string;
  trophyId: string;
  trophyName: string;
  stickerFrame: string;
  isFinale: boolean;
  unlocked: boolean;
  clears: number;
  stars: number;
  bestStars: number;
  modifiersCleared: EncoreModifierId[];
  trophyEarned: boolean;
};

export type EncoreSummary = {
  unlocked: boolean;
  finaleUnlocked: boolean;
  unlockedBosses: number;
  totalBosses: number;
  starsEarned: number;
  starsTotal: number;
  trophiesEarned: number;
  trophiesTotal: number;
};

export type JournalEncoreEntry = {
  id: string;
  name: string;
  title: string;
  region: string;
  trophyName: string;
  won: boolean;
  stars: number;
  maxStars: number;
};

export type JournalEncoreSummary = {
  unlocked: boolean;
  earned: number;
  total: number;
  entries: JournalEncoreEntry[];
};

export type EncoreShrineView = EncoreSummary & {
  modifiers: EncoreModifierSpec[];
  bosses: EncoreBossView[];
  baseCoins: number;
  coinsPerStar: number;
};

export function isEncoreModifierId(value: unknown): value is EncoreModifierId {
  return value === "brisk-breeze" || value === "windup-surge" || value === "pure-heart";
}

/** Deduplicates and canonically orders Star Challenge modifiers for deterministic state hashes. */
export function normalizeEncoreModifiers(
  modifiers: readonly EncoreModifierId[],
): EncoreModifierId[] {
  const chosen = new Set<EncoreModifierId>(modifiers);
  return ENCORE_MODIFIER_IDS.filter((id) => chosen.has(id));
}

export function hasEncoreModifier(
  battle: Pick<Battle, "encore"> | null | undefined,
  modifier: EncoreModifierId,
): boolean {
  return battle?.encore?.modifiers.includes(modifier) === true;
}

export function encoreBossById(
  encore: EncoreContent | undefined,
  bossId: string,
): EncoreBossSpec | undefined {
  return encore?.bosses.find((boss) => boss.critterId === bossId);
}
