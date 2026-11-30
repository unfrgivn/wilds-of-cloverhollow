import { addTreat } from "./battle-view";
import {
  availableStarScraps, bloomCount, emptyGardenBeds, isBloomId, withGarden,
  type CraftedSnackSpec, type GardenContent, type ToolId, type ToolUpgradeSpec,
} from "./garden";
import type { State, TreatItem, World } from "./types";
import { toolTierOf, withToolTiers } from "./workbench-tiers";

export {
  fluteTierBonuses,
  isToolId,
  isToolTier,
  lanternTierBonuses,
  lassoTierBonuses,
  normalizeToolTiers,
  TOOL_IDS,
  toolTierOf,
  validToolTiers,
  withToolTiers,
  type FluteTierBonuses,
  type LanternTierBonuses,
  type LassoTierBonuses,
} from "./workbench-tiers";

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
