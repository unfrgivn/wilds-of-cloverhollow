import { levelForXp, statsForCommand, statsForLevel } from "./levels";
import type { PartyMember, State, VitalTarget, World } from "./types";
import { battleRosterIds, memberLevel } from "./vitals-party";

function stripMemberVitals(member: PartyMember): PartyMember {
  if (member.life === undefined && member.energy === undefined && member.magic === undefined) {
    return member;
  }
  const { life: _oldLife, energy: _oldEnergy, magic: _oldMagic, ...rest } = member;
  return rest;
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

export function spendTreat(state: State, treatId: string): State {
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

export function resolveTargetIds(
  world: Pick<World, "party">,
  state: Pick<State, "party">,
  target: VitalTarget,
): string[] | null {
  const roster = battleRosterIds(world, state);
  if (target === "all") return roster;
  return roster.includes(target) ? [target] : null;
}
