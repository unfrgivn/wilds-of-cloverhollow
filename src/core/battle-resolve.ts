import type {
  ActionFrame, Area, Battle, Critter, Direction, Event, FirstStrikeTool, Grade,
  State, Wild, World,
} from "./types";
import { battleRewardCoins } from "./badges";
import { battleMessage } from "./battle-commands";
import {
  applyMultiFoeReward, creditBattlePartyXp, formationRewards, updateTargetFoe,
} from "./battle-formations";
import { afterCalm, CALM_HOOK, startBattle, startFormationBattle } from "./battle-start";
import { battleCalmXp, resolveBurstDefense, type TextSpeed } from "./battle-view";
import {
  applyBattleVitals, battleMemberVitals, burstTargetInfo, persistBattleVitalsToState,
} from "./battle-vitals";
import { activeBlessingEffects } from "./blessings";
import { findFirstStrikeTarget } from "./encounter";
import { encoreExitState, encoreSoothedBattle, encoreVictoryState } from "./encore";
import { burstDamage } from "./levels";
import { haltedParty } from "./party";
import { sendHome } from "./roam";
import { restoreFullVitals } from "./vitals";
import type { CozyWeatherMode } from "./weather";

export { afterCalm, CALM_HOOK, startBattle, startFormationBattle };

function calmRewardLine(
  world: World,
  state: State,
  baseCoins: number,
  xp: number,
  fresh: boolean,
  stickerName: string,
): string {
  const coinsReward = battleRewardCoins(world, state, baseCoins) +
    activeBlessingEffects(world, state).jubileeCoinBonus;
  const rawLine = (fresh ? world.battle.rewards.sticker : world.battle.rewards.coins)
    .replace("{sticker}", stickerName)
    .replace("{coins}", String(coinsReward));
  return `${rawLine.replace(/[.!]$/, "")}, +${xp} XP!`;
}

export function resolveSoothedPhase(
  world: World, state: State, next: Battle, critter: Critter,
): Battle {
  const encoreNext = encoreSoothedBattle(state, next);
  if (encoreNext !== null) return encoreNext;
  if (next.foes !== undefined) {
    const rewards = formationRewards(world, state, next.foes);
    const line = calmRewardLine(
      world, state, rewards.coins, rewards.xp, rewards.primaryStickerName !== null,
      rewards.primaryStickerName ?? critter.sticker.name,
    );
    return {
      ...battleMessage(next, line, "reward"),
      rewardSticker: rewards.newStickers[0] ?? null,
    };
  }
  const fresh = !state.stickers.includes(critter.sticker.id);
  const line = calmRewardLine(
    world, state, critter.coins, battleCalmXp(world, critter), fresh, critter.sticker.name,
  );
  return {
    ...battleMessage(next, line, "reward"),
    rewardSticker: fresh ? critter.sticker.id : null,
  };
}

export function resolveRewardPhase(
  world: World, state: State, nextBase: State, next: Battle, critter: Critter,
  weatherMode: CozyWeatherMode,
): State {
  const encoreWon = encoreVictoryState(nextBase, state, next);
  if (encoreWon !== null) return encoreWon;
  if (next.foes !== undefined) {
    return persistBattleVitalsToState(
      world,
      afterCalm(world, applyMultiFoeReward(world, state, nextBase, next), weatherMode),
      next,
    );
  }
  const den = next.den;
  const xp = battleCalmXp(world, critter);
  const coinsReward = battleRewardCoins(world, state, critter.coins) +
    activeBlessingEffects(world, state).jubileeCoinBonus;
  const rewarded = afterCalm(world, {
    ...nextBase,
    ...(den === null
      ? { critters: { ...state.critters, [next.critterId]: "calm" } }
      : { wild: state.wild.map((item) =>
          item.den === den ? { ...item, mood: "calm" } : item) }),
    coins: state.coins + coinsReward,
    xp: state.xp + xp,
    party: creditBattlePartyXp(world, state, next.command, xp),
    calms: { ...state.calms, [critter.species]: (state.calms[critter.species] ?? 0) + 1 },
    stickers: next.rewardSticker === null
      ? state.stickers
      : [...state.stickers, next.rewardSticker],
    battle: null,
  }, weatherMode);
  return persistBattleVitalsToState(world, rewarded, next);
}

export function resolveRunPhase(world: World, state: State, nextBase: State, next: Battle): State {
  const encoreExit = encoreExitState(nextBase, next);
  if (encoreExit !== null) return encoreExit;
  const den = next.den;
  const area = world.areas[state.area];
  const away: Record<Direction, Direction> =
    { up: "down", down: "up", left: "right", right: "left" };
  return persistBattleVitalsToState(world, {
    ...nextBase,
    player: { ...next.entry },
    facing: away[state.facing],
    battle: null,
    ...(den === null || area === undefined
      ? {}
      : { wild: state.wild.map((item) =>
          item.den === den ? sendHome(world, area, item, true) : item) }),
  }, next);
}

export function resolveRestPhase(state: State, nextBase: State, next: Battle): State {
  const encoreExit = encoreExitState(nextBase, next);
  if (encoreExit !== null) return encoreExit;
  return {
    ...restoreFullVitals(nextBase),
    battle: null,
    transition: { target: state.safeSpot, phase: "out", elapsed: 0, tone: "dark" },
  };
}

export function resolveBurstCheckDefense(
  world: World, state: State, nextBase: State, next: Battle, ended: Battle,
  critter: Critter, checkBig: boolean, result: Grade,
): State {
  const { targetId, guard } = burstTargetInfo(world, state, next);
  const baseDamage = burstDamage(world.levels, critter.id, result, checkBig, guard);
  const def = resolveBurstDefense(world, state, next, critter, baseDamage, result);
  const {
    sparkle: _oldSparkle, burstSoften: _oldSoften,
    statuses: _oldStatuses, greatStreak: _oldStreak, ...withoutExtras
  } = ended;
  const targetVitals = battleMemberVitals(world, state, next, targetId);
  const damaged = applyBattleVitals(world, nextBase, {
    ...withoutExtras,
    ...(def.sparkle === undefined ? {} : { sparkle: def.sparkle }),
    ...(def.statuses === undefined ? {} : { statuses: def.statuses }),
    ...(def.greatStreak === undefined ? {} : { greatStreak: def.greatStreak }),
    ...(!def.softened && next.burstSoften !== undefined ? { burstSoften: next.burstSoften } : {}),
    calm: def.calm,
    lastGrade: result,
  }, { [targetId]: { life: Math.max(0, targetVitals.life - def.damage) } });
  const defended = damaged.battle.foes !== undefined && def.calm !== next.calm
    ? updateTargetFoe(damaged.battle, { calm: def.calm }) : damaged.battle;
  return { ...damaged.state, battle: battleMessage(defended, def.message, "burstResult") };
}

export function tryToolFirstStrike(
  world: World, state: State, area: Area, input: ActionFrame, tool: FirstStrikeTool,
  textSpeed: TextSpeed | undefined,
): { state: State; events: Event[] } | undefined {
  const hit = findFirstStrikeTarget(world, state, tool);
  return hit === undefined
    ? undefined
    : startFirstStrike(world, state, area, input, hit, tool, textSpeed);
}

export function startFirstStrike(
  world: World, state: State, area: Area, input: ActionFrame,
  hit: { critter: Critter; wildTouch: Wild }, tool: FirstStrikeTool,
  textSpeed: TextSpeed | undefined,
): { state: State; events: Event[] } {
  const battle = startBattle(
    world, state, hit.critter, hit.wildTouch, state.player, textSpeed, tool,
  );
  return {
    state: {
      ...state,
      tick: state.tick + 1,
      previousInput: { ...input },
      wild: state.wild.map((item) =>
        item === hit.wildTouch ? sendHome(world, area, item, false) : item),
      battle,
      motion: { ...state.motion, moving: false },
      party: haltedParty(state.party),
    },
    events: [],
  };
}
