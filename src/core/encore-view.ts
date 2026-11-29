import type { Battle, Critter, State, World } from "./types";

export const ENCORE_MODIFIER_IDS = [
  "brisk-breeze",
  "windup-surge",
  "pure-heart",
] as const;

export type EncoreModifierId = (typeof ENCORE_MODIFIER_IDS)[number];

export type EncoreModifierSpec = {
  id: EncoreModifierId;
  name: string;
  shortLabel: string;
  description: string;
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

function bossCalmed(
  world: Pick<World, "critters">,
  state: Pick<State, "critters" | "stickers">,
  critterId: string,
): boolean {
  if (state.critters[critterId] === "calm") return true;
  const target = world.critters[critterId];
  if (target === undefined) return false;
  return state.stickers.includes(target.sticker.id);
}

/** Whether the Ancient Tree finale has been calmed (unlocking the full Dream Memory roster). */
export function isEncoreFinaleUnlocked(
  world: Pick<World, "critters" | "storyVariable">,
  state: Pick<State, "critters" | "stickers" | "ink">,
): boolean {
  return (
    world.storyVariable(state.ink, "milo_revealed") === true ||
    bossCalmed(world, state, "hooded-kid")
  );
}

/** Whether a specific boss memory is unlocked for replay at the Dream Memory Shrine. */
export function isEncoreBossUnlocked(
  world: Pick<World, "critters" | "storyVariable">,
  state: Pick<State, "critters" | "stickers" | "ink">,
  boss: Pick<EncoreBossSpec, "critterId" | "isFinale">,
): boolean {
  if (isEncoreFinaleUnlocked(world, state)) return true;
  if (boss.isFinale) return false;
  return bossCalmed(world, state, boss.critterId);
}

/** Whether the Sanctuary Dream Memory Shrine is active (1+ boss calmed or post-finale). */
export function isEncoreShrineUnlocked(
  world: Pick<World, "critters" | "storyVariable" | "encore">,
  state: Pick<State, "critters" | "stickers" | "ink">,
): boolean {
  if (isEncoreFinaleUnlocked(world, state)) return true;
  const bosses = world.encore?.bosses ?? [];
  return bosses.some((boss) => isEncoreBossUnlocked(world, state, boss));
}

/** Projects the full Dream Memory Shrine roster, star counts, and trophy progress. */
export function buildEncoreShrineView(
  world: Pick<World, "critters" | "storyVariable" | "encore">,
  state: Pick<State, "critters" | "stickers" | "ink" | "encore">,
): EncoreShrineView {
  const content = world.encore;
  const finaleUnlocked = isEncoreFinaleUnlocked(world, state);
  const record = state.encore;
  const trophySet = new Set<string>(record?.trophies ?? []);
  const bosses: EncoreBossView[] = (content?.bosses ?? []).map((boss) => {
    const unlocked = isEncoreBossUnlocked(world, state, boss);
    const progress = record?.bosses[boss.critterId];
    const critter: Critter | undefined = world.critters[boss.critterId];
    const modifiersCleared = progress === undefined
      ? []
      : normalizeEncoreModifiers(progress.modifiersCleared);
    return {
      critterId: boss.critterId,
      title: unlocked ? boss.title : boss.isFinale ? "Ancient Tree Finale" : "Locked Memory",
      region: boss.region,
      blurb: unlocked
        ? boss.blurb
        : boss.isFinale
          ? "Calm the mystery beneath the Enchanted Forest's Ancient Tree to unlock."
          : `Calm this fizzy troublemaker in ${boss.region} to unlock their dream memory.`,
      trophyId: boss.trophyId,
      trophyName: boss.trophyName,
      stickerFrame: critter?.sticker.frame ?? "calm_idle_01",
      isFinale: boss.isFinale,
      unlocked,
      clears: progress?.clears ?? 0,
      stars: modifiersCleared.length,
      bestStars: progress?.bestStars ?? 0,
      modifiersCleared,
      trophyEarned: trophySet.has(boss.trophyId),
    };
  });
  const unlockedBosses = bosses.filter((item) => item.unlocked).length;
  const starsEarned = bosses.reduce((sum, item) => sum + item.stars, 0);
  const trophiesEarned = bosses.filter((item) => item.trophyEarned).length;
  return {
    unlocked: finaleUnlocked || unlockedBosses > 0,
    finaleUnlocked,
    unlockedBosses,
    totalBosses: bosses.length,
    starsEarned,
    starsTotal: bosses.length * ENCORE_MODIFIER_IDS.length,
    trophiesEarned,
    trophiesTotal: bosses.length,
    modifiers: content?.modifiers ?? [],
    bosses,
    baseCoins: content?.baseCoins ?? 15,
    coinsPerStar: content?.coinsPerStar ?? 10,
  };
}

/** Compact summary for badges, Shrine header, and optional Journal integration. */
export function encoreSummary(
  world: Pick<World, "critters" | "storyVariable" | "encore">,
  state: Pick<State, "critters" | "stickers" | "ink" | "encore">,
): EncoreSummary {
  const full = buildEncoreShrineView(world, state);
  return {
    unlocked: full.unlocked,
    finaleUnlocked: full.finaleUnlocked,
    unlockedBosses: full.unlockedBosses,
    totalBosses: full.totalBosses,
    starsEarned: full.starsEarned,
    starsTotal: full.starsTotal,
    trophiesEarned: full.trophiesEarned,
    trophiesTotal: full.trophiesTotal,
  };
}

/**
 * Pure Journal Trophy Case projection across all 9 canonical Encore bosses.
 * Stays hidden (`unlocked: false`) pre-finale when 0 trophies are earned so no
 * Milo/finale spoilers leak early and early-game Field Treasures stays clean.
 */
export function encoreJournalSummary(
  world: Pick<World, "storyVariable" | "encore">,
  state: Pick<State, "ink" | "encore">,
): JournalEncoreSummary {
  const bosses = world.encore?.bosses ?? [];
  const record = state.encore;
  const trophySet = new Set<string>(record?.trophies ?? []);
  const maxStars = ENCORE_MODIFIER_IDS.length;
  const entries: JournalEncoreEntry[] = bosses.map((boss) => {
    const progress = record?.bosses[boss.critterId];
    const clearedCount =
      progress === undefined ? 0 : normalizeEncoreModifiers(progress.modifiersCleared).length;
    const stars = Math.min(maxStars, Math.max(progress?.bestStars ?? 0, clearedCount));
    return {
      id: boss.critterId,
      name: boss.calmTitle,
      title: boss.title,
      region: boss.region,
      trophyName: boss.trophyName,
      won: trophySet.has(boss.trophyId),
      stars,
      maxStars,
    };
  });
  const earned = entries.filter((entry) => entry.won).length;
  const unlocked = world.storyVariable(state.ink, "milo_revealed") === true || earned > 0;
  return {
    unlocked,
    earned,
    total: entries.length,
    entries,
  };
}
