import type {
  Battle, BattleAmbush, Critter, FirstStrikeTool, Point, State, Wild, World,
} from "./types";
import { badgeModifiers } from "./badges";
import {
  applyFormationStartBadges, buildFormationBattle, formationById, resolveBiomeFormation,
} from "./battle-formations";
import type { TextSpeed } from "./battle-view";
import { initBattlePartyVitals, nextStandingActorIndex } from "./battle-vitals";
import { activeBlessingEffects, effectiveRoamTunables } from "./blessings";
import { firstStrikeOpening, firstTouch, oldFriend } from "./encounter";
import { runInk, storyHasKnot } from "./ink";
import { inkFacts } from "./roam";
import { applyBattleStatus } from "./statuses";
import { currentLife } from "./vitals";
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
