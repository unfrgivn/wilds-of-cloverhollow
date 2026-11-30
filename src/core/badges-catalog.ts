import type { State, World } from "./types";

export type BadgeId = string;

export type BadgeCategory =
  | "timing"
  | "defense"
  | "status"
  | "snack"
  | "sparkle"
  | "party"
  | "tool"
  | "explore";

export type BadgeUnlock =
  | { kind: "starter" }
  | { kind: "sticker"; id: string }
  | { kind: "variable"; name: string }
  | {
      kind: "shop";
      price: number;
      shop: string;
      freeVariable?: string;
      freeSticker?: string;
    };

export type BadgeSpec = {
  id: BadgeId;
  name: string;
  frame: string;
  pp: number;
  category: BadgeCategory;
  accent: string;
  summary: string;
  source: string;
  unlock: BadgeUnlock;
};

export type BadgeCatalogue = {
  atlas: string;
  badges: BadgeSpec[];
};

export type BadgeModifiers = {
  greatWindowBonus: number;
  goodWindowBonus: number;
  encoreRibbon: boolean;
  counterBellCalm: number;
  snackExtraEnergy: number;
  snackExtraCalm: number;
  startBubbled: boolean;
  sueCastBubbles: boolean;
  lullabyBell: boolean;
  lassoExtraCalm: number;
  lassoAppliesTangled: boolean;
  lassoFirstStrikeTurns: number;
  coinBonusFraction: number;
  walkSpeedMultiplier: number;
  autoPeekTurn1: boolean;
  startDistracted: boolean;
  buddyExtraCalm: number;
  buddyGreatStatuses: boolean;
  treatSaverChance: number;
  togetherCalmMultiplier: number;
  friendshipGiddy: boolean;
};

export type JournalBadgeEntry = BadgeSpec & {
  owned: boolean;
  equipped: boolean;
  canEquip: boolean;
};

export type JournalBadgesView = {
  level: number;
  maxPp: number;
  usedPp: number;
  ownedCount: number;
  totalCount: number;
  equippedIds: string[];
  entries: JournalBadgeEntry[];
  activeEffects: string[];
};

export const BASE_PIN_POINTS = 4;
export const MAX_PIN_POINTS = 10;

export function maxPinPoints(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.min(MAX_PIN_POINTS, BASE_PIN_POINTS + Math.floor((safeLevel - 1) / 2));
}

export function badgeById(
  world: Pick<World, "badges">,
  id: string,
): BadgeSpec | undefined {
  return world.badges.badges.find((badge) => badge.id === id);
}

export function isBadgeUnlockedByProgress(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "ink" | "stickers">,
  badge: BadgeSpec,
): boolean {
  const unlock = badge.unlock;
  if (unlock.kind === "starter") return true;
  if (unlock.kind === "sticker") return state.stickers.includes(unlock.id);
  if (unlock.kind === "variable") {
    return world.storyVariable(state.ink, unlock.name) === true;
  }
  const freeVar =
    unlock.freeVariable !== undefined &&
    world.storyVariable(state.ink, unlock.freeVariable) === true;
  const freeSticker =
    unlock.freeSticker !== undefined &&
    state.stickers.includes(unlock.freeSticker);
  return freeVar || freeSticker;
}

export function ownedBadgeIds(
  world: Pick<World, "badges" | "storyVariable">,
  state: Pick<State, "ink" | "stickers" | "badges">,
): string[] {
  const explicit = new Set(state.badges ?? []);
  const owned: string[] = [];
  for (const badge of world.badges.badges) {
    if (explicit.has(badge.id) || isBadgeUnlockedByProgress(world, state, badge)) {
      owned.push(badge.id);
    }
  }
  return owned;
}

export function isBadgeOwned(
  world: Pick<World, "badges" | "storyVariable">,
  state: Pick<State, "ink" | "stickers" | "badges">,
  id: string,
): boolean {
  const badge = badgeById(world, id);
  if (badge === undefined) return false;
  return (
    state.badges?.includes(id) === true ||
    isBadgeUnlockedByProgress(world, state, badge)
  );
}

export function equippedBadgeIds(
  world: Pick<World, "badges" | "storyVariable">,
  state: Pick<State, "ink" | "stickers" | "badges" | "equippedBadges">,
): string[] {
  const raw = state.equippedBadges;
  if (raw === undefined || raw.length === 0) return [];
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const id of raw) {
    if (seen.has(id) || !isBadgeOwned(world, state, id)) continue;
    seen.add(id);
    valid.push(id);
  }
  return valid;
}

export function hasEquippedBadge(
  state: Pick<State, "equippedBadges">,
  id: string,
): boolean {
  return state.equippedBadges?.includes(id) === true;
}

export function usedPinPoints(
  world: Pick<World, "badges">,
  equippedIds: readonly string[],
): number {
  const seen = new Set<string>();
  let total = 0;
  for (const id of equippedIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const badge = badgeById(world, id);
    if (badge !== undefined) total += badge.pp;
  }
  return total;
}
