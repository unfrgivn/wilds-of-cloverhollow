import { levelForXp, magicPoolForLevel, statsForLevel } from "./levels";
import type { State, TreatItem, World } from "./types";

export const PLAIN_SNACK_ENERGY = 2;

export function maxLife(world: Pick<World, "levels">, state: Pick<State, "xp">): number {
  return statsForLevel(world.levels, levelForXp(world.levels, state.xp)).life;
}

export function maxMagic(world: Pick<World, "levels">, state: Pick<State, "xp">): number {
  return magicPoolForLevel(world.levels, levelForXp(world.levels, state.xp));
}

export function currentLife(
  world: Pick<World, "levels">,
  state: Pick<State, "xp" | "life">,
): number {
  const max = maxLife(world, state);
  if (state.life === undefined) return max;
  return Math.max(0, Math.min(max, Math.floor(state.life)));
}

export function currentMagic(
  world: Pick<World, "levels">,
  state: Pick<State, "xp" | "magic">,
): number {
  const max = maxMagic(world, state);
  if (state.magic === undefined) return max;
  return Math.max(0, Math.min(max, Math.floor(state.magic)));
}

export function withVitals(
  world: Pick<World, "levels">,
  state: State,
  patch: { life?: number; magic?: number },
): State {
  const lifeCap = maxLife(world, state);
  const magicCap = maxMagic(world, state);
  const rawLife = patch.life === undefined ? currentLife(world, state) : patch.life;
  const rawMagic = patch.magic === undefined ? currentMagic(world, state) : patch.magic;
  const nextLife = Math.max(0, Math.min(lifeCap, Math.floor(rawLife)));
  const nextMagic = Math.max(0, Math.min(magicCap, Math.floor(rawMagic)));
  const { life: _oldLife, magic: _oldMagic, ...rest } = state;
  return {
    ...rest,
    ...(nextLife < lifeCap ? { life: nextLife } : {}),
    ...(nextMagic < magicCap ? { magic: nextMagic } : {}),
  };
}

export function restoreFullVitals(state: State): State {
  if (state.life === undefined && state.magic === undefined) return state;
  const { life: _oldLife, magic: _oldMagic, ...rest } = state;
  return rest;
}

export function recoverHealAmount(
  world: Pick<World, "levels" | "battle">,
  state: Pick<State, "xp">,
): number {
  const magicPower = statsForLevel(world.levels, levelForXp(world.levels, state.xp)).magic;
  return world.battle.commands.recover.energy + Math.max(0, magicPower - 1);
}

export function recoverMagicCost(world: Pick<World, "battle">): number {
  return world.battle.commands.recover.magicCost;
}

export function treatMagicValue(treat: Pick<TreatItem, "magic">): number {
  return treat.magic ?? 1;
}

function spendTreat(state: State, treatId: string): State {
  const current = state.treats?.[treatId] ?? 0;
  if (current <= 0) return state;
  const remaining: Record<string, number> = {};
  for (const [key, count] of Object.entries(state.treats ?? {})) {
    const updated = key === treatId ? count - 1 : count;
    if (updated > 0) remaining[key] = updated;
  }
  if (Object.keys(remaining).length === 0) {
    const { treats: _removed, ...rest } = state;
    return rest;
  }
  return { ...state, treats: remaining };
}

export function castOverworldRecover(
  world: World,
  state: State,
): { state: State; healedLife: number; spentMagic: number } | null {
  if (state.battle !== null) return null;
  const lifeBefore = currentLife(world, state);
  const lifeCap = maxLife(world, state);
  const magicBefore = currentMagic(world, state);
  const cost = recoverMagicCost(world);
  if (lifeBefore >= lifeCap || magicBefore < cost) return null;
  const nextLife = Math.min(lifeCap, lifeBefore + recoverHealAmount(world, state));
  const nextMagic = magicBefore - cost;
  return {
    state: withVitals(world, state, { life: nextLife, magic: nextMagic }),
    healedLife: nextLife - lifeBefore,
    spentMagic: cost,
  };
}

export function useOverworldSnack(
  world: World,
  state: State,
): { state: State; healedLife: number; restoredMagic: number } | null {
  if (state.battle !== null || state.snacks <= 0) return null;
  const lifeBefore = currentLife(world, state);
  const lifeCap = maxLife(world, state);
  const magicBefore = currentMagic(world, state);
  const magicCap = maxMagic(world, state);
  if (lifeBefore >= lifeCap && magicBefore >= magicCap) return null;
  const nextLife = Math.min(lifeCap, lifeBefore + PLAIN_SNACK_ENERGY);
  const nextMagic = Math.min(magicCap, magicBefore + world.battle.commands.snack.magic);
  return {
    state: withVitals(world, { ...state, snacks: state.snacks - 1 }, {
      life: nextLife,
      magic: nextMagic,
    }),
    healedLife: nextLife - lifeBefore,
    restoredMagic: nextMagic - magicBefore,
  };
}

export function useOverworldTreat(
  world: World,
  state: State,
  treatId: string,
): { state: State; healedLife: number; restoredMagic: number; treatName: string } | null {
  if (state.battle !== null) return null;
  if ((state.treats?.[treatId] ?? 0) <= 0) return null;
  const treat = world.treats.find((item) => item.id === treatId);
  if (treat === undefined) return null;
  const lifeBefore = currentLife(world, state);
  const lifeCap = maxLife(world, state);
  const magicBefore = currentMagic(world, state);
  const magicCap = maxMagic(world, state);
  if (lifeBefore >= lifeCap && magicBefore >= magicCap) return null;
  const nextLife = Math.min(lifeCap, lifeBefore + treat.energy);
  const nextMagic = Math.min(magicCap, magicBefore + treatMagicValue(treat));
  return {
    state: withVitals(world, spendTreat(state, treatId), {
      life: nextLife,
      magic: nextMagic,
    }),
    healedLife: nextLife - lifeBefore,
    restoredMagic: nextMagic - magicBefore,
    treatName: treat.name,
  };
}
