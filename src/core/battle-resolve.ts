import type {
  ActionFrame, Area, Battle, BattleAmbush, Critter, Direction, Event, FirstStrikeTool, Grade,
  Point, State, Wild, World,
} from "./types";
import { badgeModifiers, battleRewardCoins } from "./badges";
import { battleMessage } from "./battle-commands";
import {
  applyFormationStartBadges, applyMultiFoeReward, buildFormationBattle, creditBattlePartyXp,
  formationById, formationRewards, resolveBiomeFormation, updateTargetFoe,
} from "./battle-formations";
import { battleCalmXp, resolveBurstDefense, type TextSpeed } from "./battle-view";
import {
  applyBattleVitals, battleMemberVitals, burstTargetInfo, initBattlePartyVitals,
  nextStandingActorIndex, persistBattleVitalsToState,
} from "./battle-vitals";
import { activeBlessingEffects, effectiveRoamTunables } from "./blessings";
import { findFirstStrikeTarget, firstStrikeOpening, firstTouch, oldFriend } from "./encounter";
import { encoreExitState, encoreSoothedBattle, encoreVictoryState } from "./encore";
import { runInk, storyHasKnot } from "./ink";
import { burstDamage } from "./levels";
import { haltedParty } from "./party";
import { inkFacts, sendHome } from "./roam";
import { applyBattleStatus } from "./statuses";
import { currentLife, restoreFullVitals } from "./vitals";
import type { CozyWeatherMode } from "./weather";
import { gardenDewBonusForWeather } from "./weather-effects";

/*
 * The story hears about every calm (spec 7): after a battle ends in a calm,
 * the core runs the story's `on_calm` knot, if it has one, with the facts as
 * they are now. The knot only updates variables (the clubhouse garden counts
 * calms); one that prints a line or offers a choice changes nothing.
 */
export const CALM_HOOK = "on_calm";

export function afterCalm(
  world: World,
  state: State,
  weatherMode: CozyWeatherMode = "clear",
): State {
  if (!storyHasKnot(world.story, CALM_HOOK)) return state;
  const runOnce = (current: State): State => {
    const result = runInk(
      world.story,
      current.ink,
      { type: "start", knot: CALM_HOOK },
      inkFacts(world, current),
    );
    return result.line === null && result.choices.length === 0 && result.ended
      ? { ...current, ink: result.ink }
      : current;
  };
  let next = runOnce(state);
  const boost =
    activeBlessingEffects(world, next).gardenGrowthBoost +
    gardenDewBonusForWeather(next.tick, weatherMode);
  for (let extra = 0; extra < boost; extra += 1) {
    if (
      world.storyVariable(next.ink, "garden_planted") === true &&
      world.storyVariable(next.ink, "garden_ripe") !== true
    ) {
      next = runOnce(next);
    }
  }
  return next;
}

export function startFormationBattle(
  world: World,
  state: State,
  formationIdOrCritterIds: string | readonly string[],
  textSpeed?: TextSpeed,
): Battle {
  if (typeof formationIdOrCritterIds === "string") {
    const formation = formationById(formationIdOrCritterIds);
    if (formation === null) {
      throw new Error(`Unknown battle formation: ${formationIdOrCritterIds}`);
    }
    return applyFormationStartBadges(
      world,
      state,
      buildFormationBattle(world, state, formation.critterIds, {
        formationId: formation.id,
        title: formation.title,
        signatureBurst: formation.signatureBurst,
        bigSignatureBurst: formation.bigSignatureBurst,
        instantText: textSpeed === "instant",
      }),
    );
  }
  return applyFormationStartBadges(
    world,
    state,
    buildFormationBattle(world, state, formationIdOrCritterIds, {
      instantText: textSpeed === "instant",
    }),
  );
}

export function startBattle(
  world: World, state: State, critter: Critter, wildTouch?: Wild,
  player: Point = state.player, textSpeed?: TextSpeed, firstStrike?: FirstStrikeTool,
): Battle {
  const mods = badgeModifiers(world, state);
  const friend = wildTouch !== undefined && oldFriend(world, state, critter);
  const jump = wildTouch === undefined
    ? "even"
    : firstTouch(wildTouch, effectiveRoamTunables(world, state), state.player, player,
        state.facing);
  const ambush: BattleAmbush | undefined = !friend && firstStrike === undefined
    ? (jump === "sneak" ? "player" : jump === "ambushed" ? "enemy" : undefined) : undefined;
  const named = (line: string): string => line.replace("{name}", critter.name);
  const { firstTouch: touchContent, oldFriends } = world.battle;
  const formation = friend || firstStrike !== undefined
    ? null : resolveBiomeFormation(world, state, critter, wildTouch);
  if (formation !== null) {
    const ordered = [critter.id, ...formation.critterIds.filter((id) => id !== critter.id)];
    const built = buildFormationBattle(world, state, ordered, {
      den: wildTouch?.den ?? null, entry: state.player, formationId: formation.id,
      title: formation.title, signatureBurst: formation.signatureBurst,
      bigSignatureBurst: formation.bigSignatureBurst,
      surpriseCalm: jump === "sneak"
        ? touchContent.sneak : jump === "surprised" ? touchContent.surprise : undefined,
      turn: jump === "caught" || jump === "ambushed" ? 0 : 1,
      ...(ambush === undefined ? {} : { ambush }),
      ...(jump === "sneak" || jump === "ambushed"
        ? { introMessage: named(touchContent.lines[jump]) } : {}),
      instantText: textSpeed === "instant",
    });
    return applyFormationStartBadges(world, state, built);
  }
  const strike = firstStrike === undefined
    ? undefined : firstStrikeOpening(firstStrike, critter, friend, mods.lassoFirstStrikeTurns);
  const soothed = strike !== undefined ? strike.soothed : friend;
  const message = strike !== undefined ? strike.message
    : friend ? named(oldFriends.line)
    : jump === "even" ? critter.lines.intro : named(touchContent.lines[jump]);
  const calm = strike !== undefined ? strike.calm
    : friend ? critter.calmMax
    : jump === "sneak" ? Math.min(critter.calmMax - 1, touchContent.sneak)
    : jump === "surprised" ? Math.min(critter.calmMax - 1, touchContent.surprise) : 0;
  let statuses = strike?.statuses;
  let lanternPeek = strike?.lanternPeek ?? false;
  if (!soothed) {
    if (mods.startBubbled) statuses = applyBattleStatus(statuses, "bubbled", 2);
    if (mods.autoPeekTurn1) lanternPeek = true;
    if (mods.startDistracted) statuses = applyBattleStatus(statuses, "distracted", 1);
  }
  const partyVitals = initBattlePartyVitals(world, state);
  const energy = partyVitals.fae?.life ?? Math.max(1, currentLife(world, state));
  const actorIndex = nextStandingActorIndex(world, state, { energy, partyVitals }, 0);
  return {
    critterId: critter.id, den: wildTouch?.den ?? null, entry: { ...state.player },
    phase: soothed ? "soothed" : "intro", message,
    revealed: textSpeed === "instant" ? message.length : 0,
    selected: 0, command: null, energy, partyVitals, calm, rest: {}, check: null,
    lastGrade: null, feelings: [], answered: false, lanternPeek,
    turn: strike === undefined && !friend && (jump === "caught" || jump === "ambushed") ? 0 : 1,
    actorIndex, windUp: null, talkMode: false, talk: null, talkTurns: 0,
    rewardSticker: null, phaseTicks: 0,
    ...(firstStrike === undefined ? {} : { firstStrike }),
    ...(ambush === undefined ? {} : { ambush }),
    ...(statuses === undefined ? {} : { statuses }),
  };
}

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
