import { levelForXp, vitalCapsForMember, type VitalCaps } from "./levels";
import { battleParty } from "./party";
import type { MemberVitals, PartyMember, State, TreatItem, World } from "./types";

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

/**
 * A new level brings fresh energy and magic, but only the hearts it adds: lost ones stay lost
 * until somebody rests or eats.
 */
export function levelUpVitals(
  world: Pick<World, "levels" | "party">, state: State, memberId: string, from: number, to: number,
): State {
  const before = vitalCapsForMember(world.levels, memberId, from);
  const after = vitalCapsForMember(world.levels, memberId, to);
  const { life } = currentMemberVitals(world, state, memberId);
  return withMemberVitals(world, state, memberId, {
    life: life + after.lifeMax - before.lifeMax, energy: after.energyMax, magic: after.magicMax,
  });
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
