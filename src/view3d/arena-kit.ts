import { badgeModifiers } from "../core/badges";
import { applyPlainSnack, applySpecialtyTreat } from "../core/battle-items";
import { fluteAssistFriends, fluteAssistKind } from "../core/battle-view";
import { activeBlessingEffects, applyCalmSparkleBonus } from "../core/blessings";
import { encoreFeelingBonus, hasEncoreModifier } from "../core/encore";
import { battleParty } from "../core/party";
import { actorLevelInState, learnedSkillsForActor } from "../core/skills";
import type { Battle, Critter, State, World } from "../core/types";
import { battleWeatherResonance } from "../core/weather-effects";
import type { CozyWeatherMode } from "../core/weather";
import { allSpecialtyTreats, fluteTierBonuses, lassoTierBonuses } from "../core/workbench";
import { LASSO } from "../scene/combat.js";
import type { ArenaEffect } from "../scene/story-arena.js";
import type { DeckKit, Friend, Snack } from "./arena-deck";
import { baseMove, faeSong, friendMove, starChorus } from "./arena-moves";

/** The core's calm numbers are for its own panel; the arena takes this share of them. */
const ASSIST_SHARE = 0.3;
/** The lasso is once a fight, so it keeps more of its calm than a helper. */
const LASSO_SHARE = 0.6;
const SNACK_SHARE = 0.25;
const CHORUS_CALM = 12;
/** A song spends a whole turn as well as its stars, so it lands harder than its base numbers. */
const SONG_POWER = 1.7;
const TOGETHER_CALM = 22;
const GIDDY_SECONDS = 8;
const FULL_HEARTS = 99;

/** What Fae brings to this fight: decided by the same ownership checks the core uses. */
export function arenaKit(
  world: World, state: State, battle: Battle, critter: Critter,
  weather: CozyWeatherMode = "clear",
): DeckKit {
  const mods = badgeModifiers(world, state);
  const blessing = activeBlessingEffects(world, state);
  const sparkly = (effect: ArenaEffect): ArenaEffect => effect.calm === undefined ? effect
    : { ...effect, calm: applyCalmSparkleBonus(effect.calm, blessing.calmSparkleBonus) };
  const friends: Friend[] = battleParty(world, state.party).flatMap((member) => {
    const content = world.party[member.id];
    const command = content?.command;
    if (content === undefined || command === null || command === undefined) return [];
    const authored = critter.commands.friends[command.id]?.calm ?? critter.commands.soothe.calm;
    const level = actorLevelInState(world, state, member.id);
    const base = baseMove(command, authored);
    // Bubble Charm: Sue's Cast blows Fae a fresh bubble.
    if (mods.sueCastBubbles && command.id === "cast") base.effect.bubble = 1;
    const moves = [base, ...learnedSkillsForActor(world, member.id, level).map(friendMove)]
      .map((move) => ({ ...move, effect: sparkly(mods.buddyExtraCalm > 0
        ? { ...move.effect,
          calm: (move.effect.calm ?? 0) + Math.round(mods.buddyExtraCalm * ASSIST_SHARE) }
        : move.effect) }));
    return [{ id: member.id, name: content.name, moves }];
  });
  const faeLevel = actorLevelInState(world, state, "fae");
  const songs = [
    starChorus(CHORUS_CALM, 1),
    ...learnedSkillsForActor(world, "fae", faeLevel).map(faeSong),
  ].map((song) => {
    const effect = sparkly(song.effect);
    return { ...song, effect: { ...effect, calm: Math.round((effect.calm ?? 0) * SONG_POWER) } };
  });

  const assist = world.battle.fluteAssist;
  const summoned = fluteAssistFriends(world, state);
  const tune = fluteTierBonuses(state);
  const squirrel = summoned?.hasSquirrel === true;
  const flute = summoned === null ? null : {
    label: fluteLabel(summoned.hasPup, squirrel, summoned.hasBunny),
    uses: tune.maxBattleUses,
    effect: sparkly({
      calm: Math.round(((summoned.hasPup ? assist.pupCalm : 0) +
        (summoned.hasBunny ? assist.bunnyCalm : 0) + tune.battleCalmBonus +
        blessing.fluteAssistCalmBonus) * ASSIST_SHARE),
      heal: Math.min(2, (squirrel ? assist.squirrelEnergy : 0) + tune.battleEnergyBonus),
      soften: squirrel ? assist.squirrelSoften : 0,
      sparkle: friends.length === 0 ? 0
        : (summoned.hasBunny ? assist.bunnyTogether : 0) + tune.battleSparkleBonus,
    }),
  };

  const rope = lassoTierBonuses(state);
  const lasso = world.storyVariable(state.ink, "has_lasso") !== true ? null : {
    coins: world.battle.lassoAssist.coins + rope.overworldSnagCoins,
    effect: sparkly({
      pop: 1,
      held: LASSO.hold,
      calm: Math.round((world.battle.lassoAssist.calm + rope.battleCalmBonus +
        mods.lassoExtraCalm) * LASSO_SHARE),
      tangled: mods.lassoAppliesTangled ? 1 : 0,
      sparkle: friends.length === 0 ? 0 : rope.battleSparkleBonus,
    }),
  };

  // Feelings and Together! wait until she has calmed one critter: one thing at a time.
  const seasoned = state.stickers.length > 0 && friends.length > 0;
  const feelings = !seasoned ? [] : critter.feelings.flatMap((id) => {
    const spec = world.battle.feelings[id];
    const open = spec.answer === "soothe" || spec.answer === "snack" ||
      friends.some((friend) => friend.moves[0]?.id === spec.answer);
    return open ? [{ id, label: spec.label, answer: spec.answer }] : [];
  });
  const giddy = mods.friendshipGiddy ? GIDDY_SECONDS : 0;
  const answered = feelings.length === 0 ? 0 : encoreFeelingBonus(world, battle) +
    battleWeatherResonance(state.area, state.tick, weather, feelings[0]?.id ?? null)
      .feelingBonus;
  return {
    friends, songs, flute, lasso, feelings,
    feelingEffect: sparkly({ calm: Math.round(answered * 0.5), sparkle: 1, giddy }),
    together: friends.length === 0 ? null : sparkly({
      calm: Math.round(TOGETHER_CALM * mods.togetherCalmMultiplier), heal: 1, giddy,
    }),
    seed: state.stickers.length + critter.id.length,
    foes: battle.foes?.length ?? 1,
  };
}

function fluteLabel(pup: boolean, squirrel: boolean, bunny: boolean): string {
  switch (fluteAssistKind(pup, squirrel, bunny)) {
    case "pup": return "Pond Pup";
    case "squirrel": return "Acorn Squirrel";
    case "bunny": return "Ribbon Bunny";
    default: return "Flute Friends";
  }
}

/** The snacks in her basket, as this critter would take them. */
export function arenaSnacks(
  world: World, state: State, battle: Battle, critter: Critter,
): Snack[] {
  if (hasEncoreModifier(battle, "pure-heart")) return [];
  const mods = badgeModifiers(world, state);
  const extraEnergy = mods.snackExtraEnergy + activeBlessingEffects(world, state).snackHealBonus;
  const hearts = (energy: number): number =>
    energy >= FULL_HEARTS ? FULL_HEARTS : Math.ceil((energy + extraEnergy) / 2);
  const calm = (value: number): number =>
    Math.round((value + mods.snackExtraCalm) * SNACK_SHARE);
  const plain: Snack[] = state.snacks <= 0 ? [] : [{
    id: "snack", name: "Plain Snack", count: state.snacks, favourite: false, revives: false,
    effect: {
      heal: hearts(critter.commands.snack.energy), calm: calm(critter.commands.snack.calm),
      stars: 0.5,
    },
  }];
  return [...plain, ...allSpecialtyTreats(world).flatMap((treat) => {
    const count = state.treats?.[treat.id] ?? 0;
    if (count <= 0) return [];
    const favourite = treat.favourites.includes(critter.species);
    const sparkle = treat.sparkleBonus ?? 0;
    return [{
      id: treat.id, name: treat.name, count, favourite, revives: treat.revives === true,
      effect: {
        heal: hearts(treat.energy), calm: calm(favourite ? treat.favouriteCalm : treat.calm),
        stars: sparkle > 0 ? sparkle : (treat.magic ?? 0) >= 2 ? 1 : 0.5,
        sparkle: state.stickers.length > 0 && battleParty(world, state.party).length > 0
          ? sparkle : 0,
      },
    }];
  })];
}

/**
 * Takes a snack out of the basket with the core's own battle helpers, so counts, the Treat Saver
 * pin and Fae's leaves come out as they would in a turn. Only those parts of the result are
 * kept: the arena has its own calm.
 */
export function eatSnack(
  world: World, state: State, battle: Battle, critter: Critter, id: string,
): State {
  const ate = id === "snack"
    ? applyPlainSnack(world, state, state, battle, critter, false, battle.windUp)
    : applySpecialtyTreat(world, state, state, battle, critter, id, false, battle.windUp);
  const after = ate.battle;
  if (after === null) return state;
  return {
    ...ate,
    battle: {
      ...battle, energy: after.energy,
      ...(after.partyVitals === undefined ? {} : { partyVitals: after.partyVitals }),
    },
  };
}
