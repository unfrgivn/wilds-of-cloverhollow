import type {
  Battle,
  BattleFoe,
  Critter,
  FeelingId,
  State,
  World,
} from "./types";
import { activeTargetIndex } from "./battle-formations-data";
import {
  applyFormationStartBadges,
  applyMultiFoeStatuses,
  syncBattleTarget,
  updateTargetFoe,
} from "./battle-formations-rules";
import { feelingFromDraw, feelingsOn, openFeelings, pickFeeling, windUpStarts } from "./feelings";
import { nextRandom } from "./random";
import { decayBattleStatuses, filterStatusesByTarget } from "./statuses";

export * from "./battle-formations-data";
export {
  applyMultiFoeReward,
  creditBattlePartyXp,
  resolveDualComboCheck,
} from "./battle-formations-combo";
export {
  applyFormationStartBadges,
  applyMultiFoeStatuses,
  syncBattleTarget,
  updateTargetFoe,
};

function drawFoeFeelings(
  world: World,
  state: State,
  critter: Critter,
  count: number,
): [(FeelingId | null)[], State] {
  let rolled = state;
  const drawn: (FeelingId | null)[] = [];
  for (let index = 0; index < count; index += 1) {
    const [value, after] = nextRandom(rolled);
    drawn.push(feelingFromDraw(world, rolled, critter, value));
    rolled = after;
  }
  return [drawn, rolled];
}

function drawFoeWindUp(
  world: World,
  state: State,
  critter: Critter,
  count: number,
): [FeelingId[], State] {
  let open = openFeelings(world, state, critter);
  let rolled = state;
  const drawn: FeelingId[] = [];
  while (drawn.length < count && open.length > 0) {
    const [value, after] = nextRandom(rolled);
    const feeling = pickFeeling(open, value);
    if (feeling === null) break;
    drawn.push(feeling);
    open = open.filter((item) => item !== feeling);
    rolled = after;
  }
  return [drawn, rolled];
}

export function initMultiFoeFeelings(
  world: World,
  state: State,
  battle: Battle,
): [Battle, State] {
  if (battle.foes === undefined) return [battle, state];
  let rolled = state;
  const enabled = feelingsOn(world, state);
  const foes = battle.foes.map((foe): BattleFoe => {
    const entry = world.critters[foe.critterId];
    if (!enabled || entry === undefined || foe.soothed) return { ...foe, feelings: [] };
    const [drawn, after] = drawFoeFeelings(world, rolled, entry, 3);
    rolled = after;
    return { ...foe, feelings: drawn };
  });
  return [syncBattleTarget(battle, foes, activeTargetIndex(battle, foes)), rolled];
}

export function advanceMultiFoeTurn(
  world: World,
  state: State,
  battle: Battle,
  turn: number,
): { battle: Battle; state: State; message: string } {
  const foes = battle.foes ?? [];
  const targetIdx = activeTargetIndex(battle, foes);
  let rolled = state;
  let message = world.critters[foes[targetIdx]?.critterId ?? battle.critterId]?.lines.command ?? "";
  const updatedFoes = foes.map((foe, index): BattleFoe => {
    const { statuses: currentStatuses, ...cleanFoe } = foe;
    if (foe.soothed) return { ...cleanFoe, windUp: null };
    const decayed = decayBattleStatuses(filterStatusesByTarget(currentStatuses, "critter"));
    const withStatuses: BattleFoe =
      decayed === undefined ? cleanFoe : { ...cleanFoe, statuses: decayed };
    const entry = world.critters[foe.critterId];
    if (entry === undefined) return withStatuses;
    if (foe.windUp !== null && foe.windUp.left > 1) {
      if (index === targetIdx) {
        message = entry.windUp?.lines.puffing ?? entry.lines.command;
      }
      return { ...withStatuses, windUp: { ...foe.windUp, left: foe.windUp.left - 1 } };
    }
    if (entry.windUp !== null && windUpStarts(entry.windUp, turn)) {
      const [bubbles, after] = drawFoeWindUp(world, rolled, entry, entry.windUp.bubbles);
      rolled = after;
      if (bubbles.length > 0) {
        if (index === targetIdx) message = entry.windUp.lines.start;
        return {
          ...withStatuses,
          windUp: { feelings: bubbles, popped: bubbles.map(() => false), left: bubbles.length },
        };
      }
    }
    const [drawn, after] = foe.feelings.length === 0
      ? [[], rolled]
      : drawFoeFeelings(world, rolled, entry, 1);
    rolled = after;
    return {
      ...withStatuses,
      windUp: null,
      feelings: [...foe.feelings.slice(1), ...drawn],
    };
  });
  const synced = syncBattleTarget(battle, updatedFoes, targetIdx);
  return { battle: synced, state: rolled, message };
}
