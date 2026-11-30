import type { State, World } from "./types";
import { levelForXp } from "./levels";
import {
  badgeById, equippedBadgeIds, hasEquippedBadge, isBadgeOwned, maxPinPoints, ownedBadgeIds,
  usedPinPoints, type BadgeModifiers, type JournalBadgeEntry, type JournalBadgesView,
} from "./badges-catalog";

export {
  BASE_PIN_POINTS, MAX_PIN_POINTS, badgeById, equippedBadgeIds, hasEquippedBadge, isBadgeOwned,
  isBadgeUnlockedByProgress, maxPinPoints, ownedBadgeIds, usedPinPoints,
  type BadgeCatalogue, type BadgeCategory, type BadgeId, type BadgeModifiers, type BadgeSpec,
  type BadgeUnlock, type JournalBadgeEntry, type JournalBadgesView,
} from "./badges-catalog";

const NEUTRAL_MODIFIERS: BadgeModifiers = {
  greatWindowBonus: 0,
  goodWindowBonus: 0,
  encoreRibbon: false,
  counterBellCalm: 0,
  snackExtraEnergy: 0,
  snackExtraCalm: 0,
  startBubbled: false,
  sueCastBubbles: false,
  lullabyBell: false,
  lassoExtraCalm: 0,
  lassoAppliesTangled: false,
  lassoFirstStrikeTurns: 2,
  coinBonusFraction: 0,
  walkSpeedMultiplier: 1,
  autoPeekTurn1: false,
  startDistracted: false,
  buddyExtraCalm: 0,
  buddyGreatStatuses: false,
  treatSaverChance: 0,
  togetherCalmMultiplier: 1,
  friendshipGiddy: false,
};

export function remainingPinPoints(
  world: Pick<World, "badges" | "levels" | "storyVariable">,
  state: Pick<State, "xp" | "ink" | "stickers" | "badges" | "equippedBadges">,
): number {
  const level = levelForXp(world.levels, state.xp);
  const used = usedPinPoints(world, equippedBadgeIds(world, state));
  return Math.max(0, maxPinPoints(level) - used);
}

export function canEquipBadge(
  world: Pick<World, "badges" | "levels" | "storyVariable">,
  state: Pick<State, "xp" | "ink" | "stickers" | "badges" | "equippedBadges">,
  id: string,
): boolean {
  const badge = badgeById(world, id);
  if (badge === undefined || !isBadgeOwned(world, state, id)) return false;
  const equipped = equippedBadgeIds(world, state);
  if (equipped.includes(id)) return false;
  const level = levelForXp(world.levels, state.xp);
  return usedPinPoints(world, equipped) + badge.pp <= maxPinPoints(level);
}

export function grantBadge(
  world: Pick<World, "badges">,
  state: State,
  id: string,
): State {
  if (badgeById(world, id) === undefined) return state;
  const existing = state.badges ?? [];
  if (existing.includes(id)) return state;
  return { ...state, badges: [...existing, id] };
}

export function purchaseBadge(
  world: Pick<World, "badges" | "storyVariable">,
  state: State,
  id: string,
): State {
  const badge = badgeById(world, id);
  if (badge === undefined || badge.unlock.kind !== "shop") return state;
  if (isBadgeOwned(world, state, id)) return state;
  if (state.coins < badge.unlock.price) return state;
  return grantBadge(world, { ...state, coins: state.coins - badge.unlock.price }, id);
}

export function equipBadge(
  world: Pick<World, "badges" | "levels" | "storyVariable">,
  state: State,
  id: string,
): State {
  if (!canEquipBadge(world, state, id)) return state;
  const withOwned = grantBadge(world, state, id);
  const existing = withOwned.equippedBadges ?? [];
  return { ...withOwned, equippedBadges: [...existing, id] };
}

export function unequipBadge(state: State, id: string): State {
  if (!hasEquippedBadge(state, id)) return state;
  const remaining = (state.equippedBadges ?? []).filter((item) => item !== id);
  if (remaining.length === 0) {
    const { equippedBadges: _removed, ...rest } = state;
    return rest;
  }
  return { ...state, equippedBadges: remaining };
}

export function toggleBadge(
  world: Pick<World, "badges" | "levels" | "storyVariable">,
  state: State,
  id: string,
): State {
  return hasEquippedBadge(state, id)
    ? unequipBadge(state, id)
    : equipBadge(world, state, id);
}

export function badgeModifiers(
  world: Pick<World, "badges" | "storyVariable">,
  state: Pick<State, "ink" | "stickers" | "badges" | "equippedBadges">,
): BadgeModifiers {
  const raw = state.equippedBadges;
  if (raw === undefined || raw.length === 0) return NEUTRAL_MODIFIERS;
  const active = new Set(equippedBadgeIds(world, state));
  if (active.size === 0) return NEUTRAL_MODIFIERS;

  const has = (id: string): boolean => active.has(id);
  const steadyStar = has("steady-star");
  const luckyClover = has("lucky-clover");
  const cozyApron = has("cozy-apron");
  const bubbleCharm = has("bubble-charm");
  const feelingsGlasses = has("feelings-glasses");
  const buddyBeat = has("buddy-beat");
  const lassoLoop = has("lasso-loop");
  const friendshipRibbon = has("friendship-ribbon");

  return {
    greatWindowBonus: (steadyStar ? 0.15 : 0) + (luckyClover ? 0.25 : 0),
    goodWindowBonus: steadyStar ? 0.2 : 0,
    encoreRibbon: has("encore-ribbon"),
    counterBellCalm: has("counter-bell") ? 10 : 0,
    snackExtraEnergy: cozyApron ? 1 : 0,
    snackExtraCalm: cozyApron ? 8 : 0,
    startBubbled: bubbleCharm,
    sueCastBubbles: bubbleCharm,
    lullabyBell: has("lullaby-bell"),
    lassoExtraCalm: lassoLoop ? 10 : 0,
    lassoAppliesTangled: lassoLoop,
    lassoFirstStrikeTurns: lassoLoop ? 3 : 2,
    coinBonusFraction: has("sparkle-magnet") ? 0.25 : 0,
    walkSpeedMultiplier: has("swift-sneakers") ? 1.18 : 1,
    autoPeekTurn1: feelingsGlasses,
    startDistracted: feelingsGlasses,
    buddyExtraCalm: buddyBeat ? 6 : 0,
    buddyGreatStatuses: buddyBeat,
    treatSaverChance: has("treat-saver") ? 0.3 : 0,
    togetherCalmMultiplier: friendshipRibbon ? 1.25 : 1,
    friendshipGiddy: friendshipRibbon,
  };
}

export function battleRewardCoins(
  world: Pick<World, "badges" | "storyVariable">,
  state: Pick<State, "ink" | "stickers" | "badges" | "equippedBadges">,
  baseCoins: number,
): number {
  const fraction = badgeModifiers(world, state).coinBonusFraction;
  if (fraction <= 0) return baseCoins;
  return baseCoins + Math.max(1, Math.ceil(baseCoins * fraction));
}

export function journalBadges(
  world: Pick<World, "badges" | "levels" | "storyVariable">,
  state: Pick<State, "xp" | "ink" | "stickers" | "badges" | "equippedBadges">,
): JournalBadgesView {
  const level = levelForXp(world.levels, state.xp);
  const maxPp = maxPinPoints(level);
  const equippedIds = equippedBadgeIds(world, state);
  const usedPp = usedPinPoints(world, equippedIds);
  const owned = new Set(ownedBadgeIds(world, state));
  const equippedSet = new Set(equippedIds);
  const entries: JournalBadgeEntry[] = world.badges.badges.map((badge) => ({
    ...badge,
    owned: owned.has(badge.id),
    equipped: equippedSet.has(badge.id),
    canEquip: canEquipBadge(world, state, badge.id),
  }));
  const activeEffects = world.badges.badges
    .filter((badge) => equippedSet.has(badge.id))
    .map((badge) => badge.summary);
  return {
    level,
    maxPp,
    usedPp,
    ownedCount: owned.size,
    totalCount: world.badges.badges.length,
    equippedIds,
    entries,
    activeEffects,
  };
}
