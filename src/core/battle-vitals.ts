import type { Battle, MemberVitals, State, World } from "./types";
import {
  battleRosterIds, currentMemberVitals, maxMemberVitals, partyVitalsSnapshot,
  withMemberVitals, withPartyVitals,
} from "./vitals";
import { resolveBattlePartyVitals } from "./battle-vitals-view";

export {
  activeBattleActor,
  allyTargetItems,
  battlePartyVitalsView,
  battleTurnRoster,
  breatheMessage,
  burstTargetInfo,
  defaultAllyTargetIndex,
  inTalkMode,
  recoverAllMessage,
  recoverAllyMessage,
  recoverMessage,
  resolveBattlePartyVitals,
} from "./battle-vitals-view";

export function initBattlePartyVitals(
  world: Pick<World, "levels" | "party">,
  state: Pick<State, "xp" | "life" | "energy" | "magic" | "party">,
): Record<string, MemberVitals> {
  const snapshot = partyVitalsSnapshot(world, state);
  const anyStanding = Object.values(snapshot).some((entry) => entry.life > 0);
  if (!anyStanding && snapshot.fae !== undefined) {
    snapshot.fae = { ...snapshot.fae, life: 1 };
  }
  return snapshot;
}

export function initFullBattlePartyVitals(
  world: Pick<World, "levels" | "party">,
  state: Pick<State, "xp" | "party">,
): Record<string, MemberVitals> {
  const result: Record<string, MemberVitals> = {};
  for (const id of battleRosterIds(world, state)) {
    const caps = maxMemberVitals(world, state, id);
    result[id] = { life: caps.lifeMax, energy: caps.energyMax, magic: caps.magicMax };
  }
  return result;
}

export function battleMemberVitals(
  world: Pick<World, "levels" | "party">,
  state: Pick<State, "xp" | "life" | "energy" | "magic" | "party">,
  battle: Pick<Battle, "energy" | "partyVitals" | "encore">,
  memberId: string,
): MemberVitals {
  const resolved = resolveBattlePartyVitals(world, state, battle);
  return resolved[memberId] ?? currentMemberVitals(world, state, memberId);
}

export function applyBattleVitals(
  world: Pick<World, "levels" | "party">,
  state: State,
  battle: Battle,
  patches: Record<string, Partial<MemberVitals>>,
): { state: State; battle: Battle } {
  const current = resolveBattlePartyVitals(world, state, battle);
  const nextVitals: Record<string, MemberVitals> = { ...current };
  for (const [id, patch] of Object.entries(patches)) {
    const existing = nextVitals[id];
    if (existing === undefined) continue;
    const caps = maxMemberVitals(world, state, id);
    nextVitals[id] = {
      life: patch.life === undefined
        ? existing.life
        : Math.max(0, Math.min(caps.lifeMax, Math.floor(patch.life))),
      energy: patch.energy === undefined
        ? existing.energy
        : Math.max(0, Math.min(caps.energyMax, Math.floor(patch.energy))),
      magic: patch.magic === undefined
        ? existing.magic
        : Math.max(0, Math.min(caps.magicMax, Math.floor(patch.magic))),
    };
  }
  const faeVitals = nextVitals.fae;
  const nextBattle: Battle = {
    ...battle,
    partyVitals: nextVitals,
    energy: faeVitals?.life ?? battle.energy,
  };
  const nextState =
    battle.encore === undefined && faeVitals !== undefined
      ? withMemberVitals(world, state, "fae", { magic: faeVitals.magic })
      : state;
  return { state: nextState, battle: nextBattle };
}

export function persistBattleVitalsToState(
  world: Pick<World, "levels" | "party">,
  state: State,
  battle: Battle,
): State {
  if (battle.encore !== undefined) return state;
  const vitals = resolveBattlePartyVitals(world, state, battle);
  const patches: Record<string, Partial<MemberVitals>> = {};
  for (const [id, entry] of Object.entries(vitals)) {
    patches[id] = {
      life: Math.max(1, entry.life),
      energy: entry.energy,
      magic: entry.magic,
    };
  }
  return withPartyVitals(world, state, patches);
}

export function allBattlePartyResting(
  world: Pick<World, "levels" | "party">,
  state: Pick<State, "xp" | "life" | "energy" | "magic" | "party">,
  battle: Pick<Battle, "energy" | "partyVitals" | "encore">,
): boolean {
  const vitals = resolveBattlePartyVitals(world, state, battle);
  const entries = Object.values(vitals);
  return entries.length > 0 && entries.every((entry) => entry.life <= 0);
}

export function nextStandingActorIndex(
  world: Pick<World, "levels" | "party">,
  state: Pick<State, "xp" | "life" | "energy" | "magic" | "party">,
  battle: Pick<Battle, "energy" | "partyVitals" | "encore">,
  startIndex: number,
): number {
  const roster = battleRosterIds(world, state);
  if (roster.length === 0) return 0;
  const vitals = resolveBattlePartyVitals(world, state, battle);
  const safeStart = ((startIndex % roster.length) + roster.length) % roster.length;
  for (let offset = 0; offset < roster.length; offset += 1) {
    const idx = (safeStart + offset) % roster.length;
    const id = roster[idx] ?? "fae";
    if ((vitals[id]?.life ?? 0) > 0) return idx;
  }
  return 0;
}
