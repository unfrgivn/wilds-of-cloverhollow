import type {
  Battle, BattleAmbush, BattleFoe, CheckSpec, CommandTargetScope, Critter, Grade, Point,
  State, World,
} from "./types";
import { initBattlePartyVitals, nextStandingActorIndex } from "./battle-vitals";
import { calmExperience } from "./levels";
import { isSkillCommand, skillById } from "./skills";
import { currentLife, maxLife } from "./vitals";

export function battleFoes(world: World, battle: Battle): BattleFoe[] {
  if (battle.foes !== undefined && battle.foes.length > 0) return battle.foes;
  const critter = world.critters[battle.critterId];
  const calmMax = critter?.calmMax ?? 100;
  return [{
    critterId: battle.critterId, calm: battle.calm, calmMax,
    soothed: battle.calm >= calmMax, feelings: battle.feelings, windUp: battle.windUp,
  }];
}

export function activeFoeIndices(foes: readonly BattleFoe[]): number[] {
  const indices: number[] = [];
  for (let index = 0; index < foes.length; index += 1) {
    if (foes[index]?.soothed === false) indices.push(index);
  }
  return indices;
}

export function activeTargetIndex(battle: Battle, foes: readonly BattleFoe[]): number {
  const chosen = battle.targetIndex;
  if (chosen !== undefined && chosen >= 0 && chosen < foes.length &&
    foes[chosen]?.soothed === false) return chosen;
  return activeFoeIndices(foes)[0] ?? 0;
}

export function cycleTargetIndex(
  foes: readonly BattleFoe[], current: number, delta: number,
): number {
  const active = activeFoeIndices(foes);
  if (active.length <= 1) return active[0] ?? current;
  const pos = active.indexOf(current);
  if (pos < 0) return active[0] ?? 0;
  return active[(pos + delta + active.length) % active.length] ?? current;
}

export function allFoesSoothed(foes: readonly BattleFoe[]): boolean {
  return foes.length > 0 && foes.every((foe) => foe.soothed);
}

export function commandTargetScope(
  commandId: string, world?: Partial<Pick<World, "skills">>,
): CommandTargetScope {
  if (isSkillCommand(commandId)) {
    const skill = skillById(world ?? {}, commandId);
    if (skill !== null && skill.role === "offense") return skill.targetScope;
    return "single";
  }
  if (commandId === "cast") return "splash";
  if (commandId === "juggle") return "ricochet";
  if (
    commandId === "together" || commandId === "combo:bubblegum-lasso-spin" ||
    commandId === "combo:rainbow-splash-juggle" || commandId === "combo:cloverhollow-harmony"
  ) return "all";
  return "single";
}

export function foeCalmLimit(world: World, foe: BattleFoe): number {
  const critter = world.critters[foe.critterId];
  return critter !== undefined && critter.talk !== null ? critter.calmMax - 1 : foe.calmMax;
}

export function applySkillToFoes(
  world: World, foes: readonly BattleFoe[], targetIndex: number,
  commandId: string, primaryCalm: number, grade: Grade,
): { foes: BattleFoe[]; deltas: number[] } {
  const deltas = foes.map(() => 0);
  if (primaryCalm <= 0 || foes.length === 0)
    return { foes: foes.map((foe) => ({ ...foe })), deltas };
  const scope = commandTargetScope(commandId, world);
  const safeTarget =
    targetIndex >= 0 && targetIndex < foes.length && foes[targetIndex]?.soothed === false
      ? targetIndex
      : (activeFoeIndices(foes)[0] ?? 0);
  if (foes[safeTarget]?.soothed === false) deltas[safeTarget] = primaryCalm;
  if (scope === "splash") {
    const splash = Math.max(1, Math.round(primaryCalm * 0.5));
    for (let index = 0; index < foes.length; index += 1) {
      if (foes[index]?.soothed === false && Math.abs(index - safeTarget) === 1) {
        deltas[index] = splash;
      }
    }
  } else if (scope === "ricochet") {
    const others: number[] = [];
    for (let offset = 1; offset < foes.length; offset += 1) {
      const idx = (safeTarget + offset) % foes.length;
      if (foes[idx]?.soothed === false) others.push(idx);
    }
    if (grade === "great") {
      if (others[0] !== undefined) deltas[others[0]] = Math.max(1, Math.round(primaryCalm * 0.65));
      if (others[1] !== undefined) deltas[others[1]] = Math.max(1, Math.round(primaryCalm * 0.4));
    } else if (grade === "good") {
      if (others[0] !== undefined) deltas[others[0]] = Math.max(1, Math.round(primaryCalm * 0.45));
    }
  } else if (scope === "all") {
    const full = commandId === "together" || commandId === "combo:cloverhollow-harmony";
    const secondary = full ? primaryCalm : Math.max(1, Math.round(primaryCalm * 0.85));
    for (let index = 0; index < foes.length; index += 1) {
      if (index !== safeTarget && foes[index]?.soothed === false) deltas[index] = secondary;
    }
  }
  const updated = foes.map((foe, index): BattleFoe => {
    const gain = deltas[index] ?? 0;
    if (gain <= 0 || foe.soothed) return { ...foe };
    const calm = Math.min(foeCalmLimit(world, foe), foe.calm + gain);
    const soothed = calm >= foe.calmMax;
    if (soothed && foe.statuses !== undefined) {
      const { statuses: _dropped, ...cleanFoe } = foe;
      return { ...cleanFoe, calm, soothed };
    }
    return { ...foe, calm, soothed };
  });
  return { foes: updated, deltas };
}

export function applyFluteChorusToFoes(
  world: World, foes: readonly BattleFoe[], calmGain: number,
): BattleFoe[] {
  if (calmGain <= 0) return foes.map((foe) => ({ ...foe }));
  return foes.map((foe): BattleFoe => {
    if (foe.soothed) return { ...foe };
    const calm = Math.min(foeCalmLimit(world, foe), foe.calm + calmGain);
    const soothed = calm >= foe.calmMax;
    if (soothed && foe.statuses !== undefined) {
      const { statuses: _dropped, ...cleanFoe } = foe;
      return { ...cleanFoe, calm, soothed };
    }
    return { ...foe, calm, soothed };
  });
}

export type FormationRewardSummary = {
  coins: number; xp: number; newStickers: string[];
  primaryStickerName: string | null; calmIncrements: Record<string, number>;
};

export function formationRewards(
  world: World, state: State, foes: readonly BattleFoe[],
): FormationRewardSummary {
  let coins = 0; let xp = 0; const newStickers: string[] = [];
  let primaryStickerName: string | null = null;
  const calmIncrements: Record<string, number> = {};
  for (const foe of foes) {
    const critter = world.critters[foe.critterId];
    if (critter === undefined) continue;
    coins += critter.coins;
    xp += calmExperience(
      world.levels, critter.id, critter.windUp !== null, critter.id === "hooded-kid",
    );
    calmIncrements[critter.species] = (calmIncrements[critter.species] ?? 0) + 1;
    if (!state.stickers.includes(critter.sticker.id) && !newStickers.includes(critter.sticker.id)) {
      newStickers.push(critter.sticker.id);
      if (primaryStickerName === null) primaryStickerName = critter.sticker.name;
    }
  }
  return { coins, xp, newStickers, primaryStickerName, calmIncrements };
}

export function battleEnergyMax(world: Pick<World, "levels">, state: Pick<State, "xp">): number {
  return maxLife(world, state);
}

export type FormationBattleOptions = {
  den?: number | null; entry?: Point; formationId?: string; title?: string;
  signatureBurst?: CheckSpec; bigSignatureBurst?: CheckSpec; surpriseCalm?: number;
  turn?: number; ambush?: BattleAmbush; introMessage?: string; instantText?: boolean;
};

export function buildFormationBattle(
  world: World, state: State, critterIds: readonly string[], options: FormationBattleOptions = {},
): Battle {
  if (critterIds.length === 0) throw new Error("Formation battle requires at least one critter");
  const critters: Critter[] = critterIds.map((id) => {
    const entry = world.critters[id];
    if (entry === undefined) throw new Error(`Unknown formation critter: ${id}`);
    return entry;
  });
  const lead = critters[0];
  if (lead === undefined) throw new Error("Formation battle missing lead critter");
  const foes: BattleFoe[] = critters.map((critter, index) => {
    const calm = index === 0 && options.surpriseCalm !== undefined
      ? Math.min(critter.calmMax - 1, Math.max(0, options.surpriseCalm)) : 0;
    return {
      critterId: critter.id, calm, calmMax: critter.calmMax,
      soothed: false, feelings: [], windUp: null,
    };
  });
  const names = critters.map((item) => item.name).join(" & ");
  const message = options.introMessage ?? (options.title !== undefined
    ? `${options.title}! ${names} bounce into view!`
    : critters.length === 1 ? lead.lines.intro : `${names} bounce into view together!`);
  const partyVitals = initBattlePartyVitals(world, state);
  const energy = partyVitals.fae?.life ?? Math.max(1, currentLife(world, state));
  const actorIndex = nextStandingActorIndex(world, state, { energy, partyVitals }, 0);
  return {
    critterId: lead.id, den: options.den ?? null,
    entry: options.entry !== undefined ? { ...options.entry } : { ...state.player },
    phase: "intro", message, revealed: options.instantText === true ? message.length : 0,
    selected: 0, command: null, energy, partyVitals, calm: foes[0]?.calm ?? 0, rest: {},
    check: null, lastGrade: null, feelings: [], answered: false, lanternPeek: false,
    turn: options.turn ?? 1, actorIndex, windUp: null, talkMode: false, talk: null, talkTurns: 0,
    rewardSticker: null, phaseTicks: 0, foes, targetIndex: 0,
    ...(options.ambush === undefined ? {} : { ambush: options.ambush }),
    ...(options.formationId === undefined ? {} : { formationId: options.formationId }),
    ...(options.signatureBurst === undefined ? {} : { signatureBurst: options.signatureBurst }),
    ...(options.bigSignatureBurst === undefined
      ? {}
      : { bigSignatureBurst: options.bigSignatureBurst }),
  };
}
