import { badgeModifiers, battleRewardCoins } from "./badges";
import { initFullBattlePartyVitals } from "./battle-vitals";
import { createInkState } from "./ink";
import { applyBattleStatus, type BattleStatuses } from "./statuses";
import { maxLife } from "./vitals";
import type { Battle, State, World } from "./types";
import type { TextSpeed } from "./battle-view";
import { computeEncoreCoins } from "./encore-outcomes";
import {
  ENCORE_MODIFIER_IDS,
  encoreBossById,
  isEncoreBossUnlocked,
  isEncoreModifierId,
  normalizeEncoreModifiers,
  type BattleEncore,
  type EncoreModifierId,
} from "./encore-view";

export * from "./encore-view";
export { applyEncoreCheckSpec } from "./encore-checks";
export {
  computeEncoreCoins,
  encoreExitState,
  encoreFeelingBonus,
  encoreSoothedBattle,
  encoreVictoryState,
  encoreWindUpSpec,
  formatEncoreRewardLine,
  recordEncoreVictory,
  withEncoreTalkInk,
} from "./encore-outcomes";

/**
 * Launches a non-destructive Dream Memory Shrine boss rematch from any calm
 * overworld state. Never mutates story flags, set pieces, wild critters, or calms.
 */
export function startEncoreBattle(
  world: World,
  state: State,
  bossId: string,
  modifiers: readonly EncoreModifierId[] = [],
  textSpeed?: TextSpeed,
): State {
  if (
    state.battle !== null ||
    state.arcade !== null ||
    state.dialogue !== null ||
    state.transition !== null ||
    state.finale !== null ||
    state.cutscene !== undefined
  ) {
    return state;
  }
  const encoreContent = world.encore;
  if (encoreContent === undefined) return state;
  const boss = encoreBossById(encoreContent, bossId);
  if (boss === undefined || !isEncoreBossUnlocked(world, state, boss)) return state;
  const critter = world.critters[boss.critterId];
  if (critter === undefined) return state;
  const normalized = normalizeEncoreModifiers(modifiers);
  const mods = badgeModifiers(world, state);
  const bonusCoins = battleRewardCoins(
    world,
    state,
    computeEncoreCoins(encoreContent, normalized),
  );
  const message = boss.encoreIntro;
  const talkInk = critter.talk !== null
    ? createInkState(world.story, state.rng === 0 ? 1 : state.rng)
    : undefined;
  let statuses: BattleStatuses | undefined;
  if (mods.startBubbled) statuses = applyBattleStatus(statuses, "bubbled", 2);
  if (mods.startDistracted) statuses = applyBattleStatus(statuses, "distracted", 1);
  const encore: BattleEncore = {
    bossId: boss.critterId,
    modifiers: normalized,
    trophyId: boss.trophyId,
    trophyName: boss.trophyName,
    bonusCoins,
    ...(talkInk === undefined ? {} : { talkInk }),
  };
  const battle: Battle = {
    critterId: critter.id,
    den: null,
    entry: { ...state.player },
    phase: "intro",
    message,
    revealed: textSpeed === "instant" ? message.length : 0,
    selected: 0,
    command: null,
    energy: maxLife(world, state),
    partyVitals: initFullBattlePartyVitals(world, state),
    calm: 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: [],
    answered: false,
    lanternPeek: mods.autoPeekTurn1,
    turn: 1,
    actorIndex: 0,
    windUp: null,
    talkMode: false,
    talk: null,
    talkTurns: 0,
    rewardSticker: null,
    phaseTicks: 0,
    encore,
    ...(statuses === undefined ? {} : { statuses }),
  };
  return {
    ...state,
    journalOpen: false,
    motion: { ...state.motion, moving: false },
    battle,
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validates optional `state.encore` in `parseSave` without bumping save version 10. */
export function validEncoreRecord(value: unknown): boolean {
  if (value === undefined) return true;
  if (!isPlainRecord(value)) return false;
  const { bosses, trophies } = value;
  if (!isPlainRecord(bosses) || !Array.isArray(trophies)) {
    return false;
  }
  const trophiesValid = trophies.every(
    (id) => typeof id === "string" && /^[a-z][a-z0-9-]*$/.test(id),
  );
  if (!trophiesValid) return false;
  return Object.entries(bosses).every(([bossId, entry]) => {
    if (!/^[a-z][a-z0-9-]*$/.test(bossId)) return false;
    if (!isPlainRecord(entry)) return false;
    const { clears, bestStars, modifiersCleared } = entry;
    return (
      typeof clears === "number" &&
      Number.isInteger(clears) &&
      clears >= 0 &&
      clears <= 999 &&
      typeof bestStars === "number" &&
      Number.isInteger(bestStars) &&
      bestStars >= 0 &&
      bestStars <= ENCORE_MODIFIER_IDS.length &&
      Array.isArray(modifiersCleared) &&
      modifiersCleared.every((mod) => isEncoreModifierId(mod))
    );
  });
}
