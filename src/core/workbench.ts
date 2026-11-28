import { addTreat } from "./battle-view";
import {
  availableStarScraps,
  bloomCount,
  emptyGardenBeds,
  isBloomId,
  withGarden,
  type CraftedSnackSpec,
  type GardenContent,
  type ToolId,
  type ToolTier,
  type ToolTiers,
  type ToolUpgradeSpec,
} from "./garden";
import type { State, TreatItem, World } from "./types";

export const TOOL_IDS: readonly ToolId[] = ["lantern", "lasso", "flute"];
const TOOL_SET: ReadonlySet<string> = new Set<string>(TOOL_IDS);

export type LanternTierBonuses = {
  tier: ToolTier;
  rangeScale: number;
  spotlightWidth: number;
  spotlightHeight: number;
  spotlightTint: number;
  spotlightAlphaBoost: number;
  shimmerPulse: number;
  glowRevealBonus: number;
  beamHitBonus: number;
  beamWidthScale: number;
};

export type LassoTierBonuses = {
  tier: ToolTier;
  reachScale: number;
  corridorHalf: number;
  yankDistance: number;
  battleCalmBonus: number;
  battleSparkleBonus: number;
  overworldSnagCoins: number;
  swingTicks: number;
  actionTicks: number;
  missTicks: number;
};

export type FluteTierBonuses = {
  tier: ToolTier;
  maxBattleUses: number;
  battleCalmBonus: number;
  battleEnergyBonus: number;
  battleSparkleBonus: number;
  bellRadiusScale: number;
  wheelWrongTicks: number;
  wheelForgiveness: number;
  echoTimingBonus: number;
};

function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isToolId(value: unknown): value is ToolId {
  return typeof value === "string" && TOOL_SET.has(value);
}

export function isToolTier(value: unknown): value is ToolTier {
  return value === 1 || value === 2 || value === 3;
}

export function toolTierOf(
  state: Pick<State, "toolTiers">,
  tool: ToolId,
): ToolTier {
  const tier = state.toolTiers?.[tool];
  return isToolTier(tier) ? tier : 1;
}

/** Strips default Tier-1 entries back to `undefined` for hash-safe v10 saves. */
export function normalizeToolTiers(
  tiers: ToolTiers | undefined,
): ToolTiers | undefined {
  if (tiers === undefined) return undefined;
  const next: ToolTiers = {};
  if (tiers.lantern === 2 || tiers.lantern === 3) next.lantern = tiers.lantern;
  if (tiers.lasso === 2 || tiers.lasso === 3) next.lasso = tiers.lasso;
  if (tiers.flute === 2 || tiers.flute === 3) next.flute = tiers.flute;
  return Object.keys(next).length === 0 ? undefined : next;
}

export function withToolTiers(
  state: State,
  tiers: ToolTiers | undefined,
): State {
  const normalized = normalizeToolTiers(tiers);
  if (normalized === undefined) {
    if (state.toolTiers === undefined) return state;
    const { toolTiers: _removed, ...rest } = state;
    return rest;
  }
  return { ...state, toolTiers: normalized };
}

export function validToolTiers(value: unknown): boolean {
  if (value === undefined) return true;
  if (!isObj(value)) return false;
  for (const [key, tier] of Object.entries(value)) {
    if (!isToolId(key)) return false;
    if (tier !== 2 && tier !== 3) return false;
  }
  return true;
}

/** All specialty treats usable in battles & journal (store treats + crafted workbench snacks). */
export function allSpecialtyTreats(world: Pick<World, "treats" | "garden">): TreatItem[] {
  return [...world.treats, ...world.garden.snacks];
}

export function findSpecialtyTreat(
  world: Pick<World, "treats" | "garden">,
  id: string,
): TreatItem | undefined {
  return (
    world.treats.find((item) => item.id === id) ??
    world.garden.snacks.find((item) => item.id === id)
  );
}

function hasIngredients(
  state: Pick<State, "coins" | "calms" | "caughtFish" | "stickers" | "garden">,
  coins: number,
  scraps: number,
  blooms: Record<string, number>,
): boolean {
  if (state.coins < coins) return false;
  if (availableStarScraps(state) < scraps) return false;
  for (const [bloomId, needed] of Object.entries(blooms)) {
    if (!isBloomId(bloomId) || bloomCount(state, bloomId) < needed) return false;
  }
  return true;
}

function spendIngredients(
  state: State,
  coins: number,
  scraps: number,
  blooms: Record<string, number>,
): State {
  const currentGarden = state.garden ?? { beds: emptyGardenBeds() };
  const nextBlooms: Record<string, number> = { ...(currentGarden.blooms ?? {}) };
  for (const [bloomId, needed] of Object.entries(blooms)) {
    if (!isBloomId(bloomId)) continue;
    const remaining = (nextBlooms[bloomId] ?? 0) - needed;
    if (remaining > 0) nextBlooms[bloomId] = remaining;
    else delete nextBlooms[bloomId];
  }
  const paidCoins: State = { ...state, coins: state.coins - coins };
  return withGarden(paidCoins, {
    ...currentGarden,
    blooms: nextBlooms,
    scrapsSpent: (currentGarden.scrapsSpent ?? 0) + scraps,
  });
}

export function snackSpecFor(
  garden: GardenContent,
  snackId: string,
): CraftedSnackSpec | undefined {
  return garden.snacks.find((item) => item.id === snackId);
}

export function canCraftSnack(
  garden: GardenContent,
  state: Pick<State, "coins" | "calms" | "caughtFish" | "stickers" | "garden" | "treats">,
  snackId: string,
): boolean {
  const spec = snackSpecFor(garden, snackId);
  if (spec === undefined) return false;
  if ((state.treats?.[spec.id] ?? 0) >= 99) return false;
  return hasIngredients(state, spec.coins, spec.scraps, spec.blooms);
}

export function craftSnack(
  garden: GardenContent,
  state: State,
  snackId: string,
): State {
  const spec = snackSpecFor(garden, snackId);
  if (spec === undefined || !canCraftSnack(garden, state, snackId)) return state;
  const spent = spendIngredients(state, spec.coins, spec.scraps, spec.blooms);
  return addTreat(spent, spec.id, 1);
}

export function toolUpgradeSpecFor(
  garden: GardenContent,
  upgradeId: string,
): ToolUpgradeSpec | undefined {
  return garden.upgrades.find((item) => item.id === upgradeId);
}

export function nextToolUpgrade(
  garden: GardenContent,
  state: Pick<State, "toolTiers">,
  tool: ToolId,
): ToolUpgradeSpec | null {
  const current = toolTierOf(state, tool);
  if (current >= 3) return null;
  const targetTier: 2 | 3 = current === 1 ? 2 : 3;
  return (
    garden.upgrades.find((item) => item.tool === tool && item.tier === targetTier) ??
    null
  );
}

export function canUpgradeTool(
  garden: GardenContent,
  state: Pick<State, "coins" | "calms" | "caughtFish" | "stickers" | "garden" | "toolTiers">,
  tool: ToolId,
): boolean {
  const spec = nextToolUpgrade(garden, state, tool);
  if (spec === null) return false;
  return hasIngredients(state, spec.coins, spec.scraps, spec.blooms);
}

export function upgradeTool(
  garden: GardenContent,
  state: State,
  tool: ToolId,
): State {
  const spec = nextToolUpgrade(garden, state, tool);
  if (spec === null || !canUpgradeTool(garden, state, tool)) return state;
  const spent = spendIngredients(state, spec.coins, spec.scraps, spec.blooms);
  return withToolTiers(spent, {
    ...(spent.toolTiers ?? {}),
    [tool]: spec.tier,
  });
}

/** Pure Prism Lantern tier bonuses (exact baseline at Tier 1 for zero drift). */
export function lanternTierBonuses(
  state: Pick<State, "toolTiers">,
): LanternTierBonuses {
  const tier = toolTierOf(state, "lantern");
  if (tier === 2) {
    return {
      tier: 2,
      rangeScale: 1.35,
      spotlightWidth: 700,
      spotlightHeight: 610,
      spotlightTint: 0xd9b8ff,
      spotlightAlphaBoost: 0.08,
      shimmerPulse: 0.35,
      glowRevealBonus: 120,
      beamHitBonus: 4,
      beamWidthScale: 1.25,
    };
  }
  if (tier === 3) {
    return {
      tier: 3,
      rangeScale: 1.75,
      spotlightWidth: 860,
      spotlightHeight: 740,
      spotlightTint: 0xf0ccff,
      spotlightAlphaBoost: 0.14,
      shimmerPulse: 1,
      glowRevealBonus: 260,
      beamHitBonus: 8,
      beamWidthScale: 1.5,
    };
  }
  return {
    tier: 1,
    rangeScale: 1,
    spotlightWidth: 540,
    spotlightHeight: 480,
    spotlightTint: 0xb98eff,
    spotlightAlphaBoost: 0,
    shimmerPulse: 0,
    glowRevealBonus: 0,
    beamHitBonus: 0,
    beamWidthScale: 1,
  };
}

/** Pure Star-Weave Lasso tier bonuses (exact baseline at Tier 1 for zero drift). */
export function lassoTierBonuses(
  state: Pick<State, "toolTiers">,
): LassoTierBonuses {
  const tier = toolTierOf(state, "lasso");
  if (tier === 2) {
    return {
      tier: 2,
      reachScale: 1.35,
      corridorHalf: 72,
      yankDistance: 68,
      battleCalmBonus: 8,
      battleSparkleBonus: 0,
      overworldSnagCoins: 0,
      swingTicks: 13,
      actionTicks: 9,
      missTicks: 9,
    };
  }
  if (tier === 3) {
    return {
      tier: 3,
      reachScale: 1.65,
      corridorHalf: 84,
      yankDistance: 76,
      battleCalmBonus: 15,
      battleSparkleBonus: 1,
      overworldSnagCoins: 2,
      swingTicks: 11,
      actionTicks: 7,
      missTicks: 7,
    };
  }
  return {
    tier: 1,
    reachScale: 1,
    corridorHalf: 56,
    yankDistance: 52,
    battleCalmBonus: 0,
    battleSparkleBonus: 0,
    overworldSnagCoins: 0,
    swingTicks: 16,
    actionTicks: 12,
    missTicks: 12,
  };
}

/** Pure Harmony Flute tier bonuses (exact baseline at Tier 1 for zero drift). */
export function fluteTierBonuses(
  state: Pick<State, "toolTiers">,
): FluteTierBonuses {
  const tier = toolTierOf(state, "flute");
  if (tier === 2) {
    return {
      tier: 2,
      maxBattleUses: 1,
      battleCalmBonus: 12,
      battleEnergyBonus: 1,
      battleSparkleBonus: 1,
      bellRadiusScale: 1.35,
      wheelWrongTicks: 14,
      wheelForgiveness: 1,
      echoTimingBonus: 0.08,
    };
  }
  if (tier === 3) {
    return {
      tier: 3,
      maxBattleUses: 2,
      battleCalmBonus: 20,
      battleEnergyBonus: 2,
      battleSparkleBonus: 1,
      bellRadiusScale: 1.6,
      wheelWrongTicks: 10,
      wheelForgiveness: 2,
      echoTimingBonus: 0.15,
    };
  }
  return {
    tier: 1,
    maxBattleUses: 1,
    battleCalmBonus: 0,
    battleEnergyBonus: 0,
    battleSparkleBonus: 0,
    bellRadiusScale: 1,
    wheelWrongTicks: 24,
    wheelForgiveness: 0,
    echoTimingBonus: 0,
  };
}
