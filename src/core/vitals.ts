import type { MemberVitals, State, VitalTarget, World } from "./types";
import {
  recoverAllHealAmount, recoverAllMagicCost, recoverHealAmountForMember, recoverMagicCost,
  resolveTargetIds, shareAllAmount, spendTreat,
} from "./vitals-math";
import {
  battleRosterIds, currentMemberVitals, maxMemberVitals, PLAIN_SNACK_ENERGY,
  PLAIN_SNACK_STAMINA, treatMagicValue, treatStaminaValue, withPartyVitals,
} from "./vitals-party";

export * from "./vitals-party";
export {
  recoverAllHealAmount, recoverAllMagicCost, recoverHealAmount, recoverHealAmountForMember,
  recoverMagicCost, restoreFullVitals, restoreMemberFullVitals, shareAllAmount,
} from "./vitals-math";

export function castOverworldRecover(
  world: World, state: State, target: VitalTarget = "fae", casterId = "fae",
): {
  state: State; healedLife: number; spentMagic: number;
  target: VitalTarget; affectedCount: number;
} | null {
  if (state.battle !== null) return null;
  const roster = battleRosterIds(world, state);
  if (!roster.includes(casterId)) return null;
  const targets = resolveTargetIds(world, state, target);
  if (targets === null) return null;
  const cost = target === "all" ? recoverAllMagicCost(world) : recoverMagicCost(world);
  const casterVitals = currentMemberVitals(world, state, casterId);
  if (casterVitals.magic < cost) return null;
  const singleHeal = recoverHealAmountForMember(world, state, casterId);
  const healEach = target === "all" ? recoverAllHealAmount(singleHeal) : singleHeal;
  let healedLife = 0;
  let affectedCount = 0;
  const patches: Record<string, Partial<MemberVitals>> = {};
  for (const id of targets) {
    const cur = currentMemberVitals(world, state, id);
    const caps = maxMemberVitals(world, state, id);
    if (cur.life <= 0 || cur.life >= caps.lifeMax) continue;
    const nextLife = Math.min(caps.lifeMax, cur.life + healEach);
    const gained = nextLife - cur.life;
    if (gained > 0) {
      healedLife += gained;
      affectedCount += 1;
      patches[id] = { life: nextLife };
    }
  }
  if (affectedCount === 0) return null;
  patches[casterId] = { ...(patches[casterId] ?? {}), magic: casterVitals.magic - cost };
  return {
    state: withPartyVitals(world, state, patches),
    healedLife, spentMagic: cost, target, affectedCount,
  };
}

export function useOverworldSnack(
  world: World, state: State, target: VitalTarget = "fae",
): {
  state: State; healedLife: number; restoredEnergy: number; restoredMagic: number;
  target: VitalTarget; affectedCount: number;
} | null {
  if (state.battle !== null || state.snacks <= 0) return null;
  const targets = resolveTargetIds(world, state, target);
  if (targets === null) return null;
  const lifeGain = target === "all" ? shareAllAmount(PLAIN_SNACK_ENERGY) : PLAIN_SNACK_ENERGY;
  const energyGain = target === "all" ? shareAllAmount(PLAIN_SNACK_STAMINA) : PLAIN_SNACK_STAMINA;
  const magicBase = world.battle.commands.snack.magic;
  const magicGain = target === "all" ? shareAllAmount(magicBase) : magicBase;
  let healedLife = 0;
  let restoredEnergy = 0;
  let restoredMagic = 0;
  let affectedCount = 0;
  const patches: Record<string, Partial<MemberVitals>> = {};
  for (const id of targets) {
    const cur = currentMemberVitals(world, state, id);
    if (cur.life <= 0) continue;
    const caps = maxMemberVitals(world, state, id);
    const nextLife = Math.min(caps.lifeMax, cur.life + lifeGain);
    const nextEnergy = Math.min(caps.energyMax, cur.energy + energyGain);
    const nextMagic = Math.min(caps.magicMax, cur.magic + magicGain);
    const dLife = nextLife - cur.life;
    const dEnergy = nextEnergy - cur.energy;
    const dMagic = nextMagic - cur.magic;
    if (dLife > 0 || dEnergy > 0 || dMagic > 0) {
      healedLife += dLife;
      restoredEnergy += dEnergy;
      restoredMagic += dMagic;
      affectedCount += 1;
      patches[id] = { life: nextLife, energy: nextEnergy, magic: nextMagic };
    }
  }
  if (affectedCount === 0) return null;
  return {
    state: withPartyVitals(world, { ...state, snacks: state.snacks - 1 }, patches),
    healedLife, restoredEnergy, restoredMagic, target, affectedCount,
  };
}

export function useOverworldTreat(
  world: World, state: State, treatId: string, target: VitalTarget = "fae",
): {
  state: State; healedLife: number; restoredEnergy: number; restoredMagic: number;
  treatName: string; target: VitalTarget; affectedCount: number;
} | null {
  if (state.battle !== null) return null;
  if ((state.treats?.[treatId] ?? 0) <= 0) return null;
  const treat =
    world.treats.find((item) => item.id === treatId) ??
    world.garden?.snacks.find((item) => item.id === treatId);
  if (treat === undefined) return null;
  const targets = resolveTargetIds(world, state, target);
  if (targets === null) return null;
  const lifeGain = target === "all" ? shareAllAmount(treat.energy) : treat.energy;
  const staminaBase = treatStaminaValue(treat);
  const energyGain = target === "all" ? shareAllAmount(staminaBase) : staminaBase;
  const magicBase = treatMagicValue(treat);
  const magicGain = target === "all" ? shareAllAmount(magicBase) : magicBase;
  let healedLife = 0;
  let restoredEnergy = 0;
  let restoredMagic = 0;
  let affectedCount = 0;
  const allowRevive = treat.revives === true;
  const patches: Record<string, Partial<MemberVitals>> = {};
  for (const id of targets) {
    const cur = currentMemberVitals(world, state, id);
    if (!allowRevive && cur.life <= 0) continue;
    const caps = maxMemberVitals(world, state, id);
    const nextLife = Math.min(caps.lifeMax, cur.life + lifeGain);
    const nextEnergy = Math.min(caps.energyMax, cur.energy + energyGain);
    const nextMagic = Math.min(caps.magicMax, cur.magic + magicGain);
    const dLife = nextLife - cur.life;
    const dEnergy = nextEnergy - cur.energy;
    const dMagic = nextMagic - cur.magic;
    if (dLife > 0 || dEnergy > 0 || dMagic > 0) {
      healedLife += dLife;
      restoredEnergy += dEnergy;
      restoredMagic += dMagic;
      affectedCount += 1;
      patches[id] = { life: nextLife, energy: nextEnergy, magic: nextMagic };
    }
  }
  if (affectedCount === 0) return null;
  return {
    state: withPartyVitals(world, spendTreat(state, treatId), patches),
    healedLife, restoredEnergy, restoredMagic, treatName: treat.name, target, affectedCount,
  };
}
