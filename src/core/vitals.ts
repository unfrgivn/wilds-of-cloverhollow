import {
  levelForXp,
  statsForCommand,
  statsForLevel,
  vitalCapsForMember,
  type VitalCaps,
} from "./levels";
import { battleParty } from "./party";
import type { MemberVitals, PartyMember, State, TreatItem, VitalTarget, World } from "./types";

export const PLAIN_SNACK_ENERGY = 2;
export const PLAIN_SNACK_STAMINA = 2;

function clampVital(value: number | undefined, max: number): number {
  if (value === undefined) return max;
  return Math.max(0, Math.min(max, Math.floor(value)));
}

export function treatMagicValue(treat: Pick<TreatItem, "magic">): number {
  return treat.magic ?? 1;
}

export function treatStaminaValue(treat: Pick<TreatItem, "energy" | "stamina">): number {
  return treat.stamina ?? Math.max(2, treat.energy);
}

export function battleRosterIds(
  world: Pick<World, "party">,
  state: Pick<State, "party">,
): string[] {
  return ["fae", ...battleParty(world, state.party).map((member) => member.id)];
}

export function memberXp(
  state: Pick<State, "xp" | "party">,
  memberId: string,
): number {
  if (memberId === "fae") return state.xp;
  const member = state.party.find((item) => item.id === memberId);
  return member?.xp ?? state.xp;
}

export function memberLevel(
  world: Pick<World, "levels">,
  state: Pick<State, "xp" | "party">,
  memberId: string,
): number {
  return levelForXp(world.levels, memberXp(state, memberId));
}

export function maxMemberVitals(
  world: Pick<World, "levels">,
  state: Pick<State, "xp" | "party">,
  memberId: string,
): VitalCaps {
  return vitalCapsForMember(world.levels, memberId, memberLevel(world, state, memberId));
}

export function currentMemberVitals(
  world: Pick<World, "levels">,
  state: Pick<State, "xp" | "life" | "energy" | "magic" | "party">,
  memberId: string,
): MemberVitals {
  const caps = maxMemberVitals(world, state, memberId);
  if (memberId === "fae") {
    return {
      life: clampVital(state.life, caps.lifeMax),
      energy: clampVital(state.energy, caps.energyMax),
      magic: clampVital(state.magic, caps.magicMax),
    };
  }
  const member = state.party.find((item) => item.id === memberId);
  return {
    life: clampVital(member?.life, caps.lifeMax),
    energy: clampVital(member?.energy, caps.energyMax),
    magic: clampVital(member?.magic, caps.magicMax),
  };
}

export function maxLife(world: Pick<World, "levels">, state: Pick<State, "xp">): number {
  return vitalCapsForMember(world.levels, "fae", levelForXp(world.levels, state.xp)).lifeMax;
}

export function maxEnergy(world: Pick<World, "levels">, state: Pick<State, "xp">): number {
  return vitalCapsForMember(world.levels, "fae", levelForXp(world.levels, state.xp)).energyMax;
}

export function maxMagic(world: Pick<World, "levels">, state: Pick<State, "xp">): number {
  return vitalCapsForMember(world.levels, "fae", levelForXp(world.levels, state.xp)).magicMax;
}

export function currentLife(
  world: Pick<World, "levels">,
  state: Pick<State, "xp" | "life">,
): number {
  return clampVital(state.life, maxLife(world, state));
}

export function currentEnergy(
  world: Pick<World, "levels">,
  state: Pick<State, "xp" | "energy">,
): number {
  return clampVital(state.energy, maxEnergy(world, state));
}

export function currentMagic(
  world: Pick<World, "levels">,
  state: Pick<State, "xp" | "magic">,
): number {
  return clampVital(state.magic, maxMagic(world, state));
}

export function withVitals(
  world: Pick<World, "levels">,
  state: State,
  patch: Partial<MemberVitals>,
): State {
  const lifeCap = maxLife(world, state);
  const energyCap = maxEnergy(world, state);
  const magicCap = maxMagic(world, state);
  const nextLife = clampVital(
    patch.life === undefined ? currentLife(world, state) : patch.life,
    lifeCap,
  );
  const nextEnergy = clampVital(
    patch.energy === undefined ? currentEnergy(world, state) : patch.energy,
    energyCap,
  );
  const nextMagic = clampVital(
    patch.magic === undefined ? currentMagic(world, state) : patch.magic,
    magicCap,
  );
  const { life: _oldLife, energy: _oldEnergy, magic: _oldMagic, ...rest } = state;
  return {
    ...rest,
    ...(nextLife < lifeCap ? { life: nextLife } : {}),
    ...(nextEnergy < energyCap ? { energy: nextEnergy } : {}),
    ...(nextMagic < magicCap ? { magic: nextMagic } : {}),
  };
}

export function withMemberVitals(
  world: Pick<World, "levels" | "party">,
  state: State,
  memberId: string,
  patch: Partial<MemberVitals>,
): State {
  if (memberId === "fae") return withVitals(world, state, patch);
  const content = world.party[memberId];
  if (content !== undefined && content.command === null) return state;
  const index = state.party.findIndex((item) => item.id === memberId);
  if (index < 0) return state;
  const caps = maxMemberVitals(world, state, memberId);
  const current = currentMemberVitals(world, state, memberId);
  const nextLife = clampVital(patch.life === undefined ? current.life : patch.life, caps.lifeMax);
  const nextEnergy = clampVital(
    patch.energy === undefined ? current.energy : patch.energy,
    caps.energyMax,
  );
  const nextMagic = clampVital(
    patch.magic === undefined ? current.magic : patch.magic,
    caps.magicMax,
  );
  const party = state.party.map((member): PartyMember => {
    if (member.id !== memberId) return member;
    const { life: _oldLife, energy: _oldEnergy, magic: _oldMagic, ...rest } = member;
    return {
      ...rest,
      ...(nextLife < caps.lifeMax ? { life: nextLife } : {}),
      ...(nextEnergy < caps.energyMax ? { energy: nextEnergy } : {}),
      ...(nextMagic < caps.magicMax ? { magic: nextMagic } : {}),
    };
  });
  return { ...state, party };
}

export function withPartyVitals(
  world: Pick<World, "levels" | "party">,
  state: State,
  vitalsByMember: Record<string, Partial<MemberVitals>>,
): State {
  let next = state;
  for (const [memberId, patch] of Object.entries(vitalsByMember)) {
    next = withMemberVitals(world, next, memberId, patch);
  }
  return next;
}

export function partyVitalsSnapshot(
  world: Pick<World, "levels" | "party">,
  state: Pick<State, "xp" | "life" | "energy" | "magic" | "party">,
): Record<string, MemberVitals> {
  const snapshot: Record<string, MemberVitals> = {};
  for (const memberId of battleRosterIds(world, state)) {
    snapshot[memberId] = currentMemberVitals(world, state, memberId);
  }
  return snapshot;
}

function stripMemberVitals(member: PartyMember): PartyMember {
  if (member.life === undefined && member.energy === undefined && member.magic === undefined) {
    return member;
  }
  const { life: _oldLife, energy: _oldEnergy, magic: _oldMagic, ...rest } = member;
  return rest;
}

export function partyRestHealTotals(
  world: Pick<World, "levels" | "party">,
  state: Pick<State, "xp" | "life" | "energy" | "magic" | "party">,
): { needsHeal: boolean; restoredLife: number; restoredMagic: number } {
  let restoredLife = 0;
  let restoredMagic = 0;
  let needsHeal = false;
  for (const id of battleRosterIds(world, state)) {
    const cur = currentMemberVitals(world, state, id);
    const caps = maxMemberVitals(world, state, id);
    if (cur.life < caps.lifeMax || cur.energy < caps.energyMax || cur.magic < caps.magicMax) {
      needsHeal = true;
    }
    restoredLife += caps.lifeMax - cur.life;
    restoredMagic += caps.magicMax - cur.magic;
  }
  return { needsHeal, restoredLife, restoredMagic };
}

export function restoreFullVitals(state: State): State {
  const faeClean =
    state.life === undefined && state.energy === undefined && state.magic === undefined;
  const partyClean = state.party.every(
    (member) =>
      member.life === undefined && member.energy === undefined && member.magic === undefined,
  );
  if (faeClean && partyClean) return state;
  const { life: _oldLife, energy: _oldEnergy, magic: _oldMagic, ...rest } = state;
  return {
    ...rest,
    party: partyClean ? state.party : state.party.map(stripMemberVitals),
  };
}

export function restoreMemberFullVitals(state: State, memberId: string): State {
  if (memberId === "fae") {
    if (state.life === undefined && state.energy === undefined && state.magic === undefined) {
      return state;
    }
    const { life: _oldLife, energy: _oldEnergy, magic: _oldMagic, ...rest } = state;
    return rest;
  }
  const target = state.party.find((member) => member.id === memberId);
  if (
    target === undefined ||
    (target.life === undefined && target.energy === undefined && target.magic === undefined)
  ) {
    return state;
  }
  return {
    ...state,
    party: state.party.map((member) =>
      member.id === memberId ? stripMemberVitals(member) : member),
  };
}

export function recoverHealAmount(
  world: Pick<World, "levels" | "battle">,
  state: Pick<State, "xp">,
): number {
  const magicPower = statsForLevel(world.levels, levelForXp(world.levels, state.xp)).magic;
  return world.battle.commands.recover.energy + Math.max(0, magicPower - 1);
}

export function recoverHealAmountForMember(
  world: Pick<World, "levels" | "battle" | "party">,
  state: Pick<State, "xp" | "party">,
  memberId: string,
): number {
  const commandId = memberId === "fae"
    ? "soothe"
    : (world.party[memberId]?.command?.id ?? "soothe");
  const magicPower = statsForCommand(
    world.levels,
    commandId,
    memberLevel(world, state, memberId),
  ).magic;
  return world.battle.commands.recover.energy + Math.max(0, magicPower - 1);
}

export function recoverMagicCost(world: Pick<World, "battle">): number {
  return world.battle.commands.recover.magicCost;
}

export function recoverAllMagicCost(world: Pick<World, "battle">): number {
  return recoverMagicCost(world) + 1;
}

export function recoverAllHealAmount(singleHeal: number): number {
  return Math.max(1, Math.ceil(singleHeal * 0.65));
}

export function shareAllAmount(amount: number): number {
  return amount <= 0 ? 0 : Math.max(1, Math.ceil(amount * 0.5));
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

function resolveTargetIds(
  world: Pick<World, "party">,
  state: Pick<State, "party">,
  target: VitalTarget,
): string[] | null {
  const roster = battleRosterIds(world, state);
  if (target === "all") return roster;
  return roster.includes(target) ? [target] : null;
}

export function castOverworldRecover(
  world: World,
  state: State,
  target: VitalTarget = "fae",
  casterId = "fae",
): {
  state: State;
  healedLife: number;
  spentMagic: number;
  target: VitalTarget;
  affectedCount: number;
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
    if (cur.life >= caps.lifeMax) continue;
    const nextLife = Math.min(caps.lifeMax, cur.life + healEach);
    const gained = nextLife - cur.life;
    if (gained > 0) {
      healedLife += gained;
      affectedCount += 1;
      patches[id] = { life: nextLife };
    }
  }
  if (affectedCount === 0) return null;
  patches[casterId] = {
    ...(patches[casterId] ?? {}),
    magic: casterVitals.magic - cost,
  };
  return {
    state: withPartyVitals(world, state, patches),
    healedLife,
    spentMagic: cost,
    target,
    affectedCount,
  };
}

export function useOverworldSnack(
  world: World,
  state: State,
  target: VitalTarget = "fae",
): {
  state: State;
  healedLife: number;
  restoredEnergy: number;
  restoredMagic: number;
  target: VitalTarget;
  affectedCount: number;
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
    healedLife,
    restoredEnergy,
    restoredMagic,
    target,
    affectedCount,
  };
}

export function useOverworldTreat(
  world: World,
  state: State,
  treatId: string,
  target: VitalTarget = "fae",
): {
  state: State;
  healedLife: number;
  restoredEnergy: number;
  restoredMagic: number;
  treatName: string;
  target: VitalTarget;
  affectedCount: number;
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
  const patches: Record<string, Partial<MemberVitals>> = {};
  for (const id of targets) {
    const cur = currentMemberVitals(world, state, id);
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
    healedLife,
    restoredEnergy,
    restoredMagic,
    treatName: treat.name,
    target,
    affectedCount,
  };
}
