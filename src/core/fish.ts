import { activeBlessingEffects, fishBiteTicksWithBlessing } from "./blessings";
import {
  catchById, fishAimPower, fishCatalogSummary, fishWavePosition, newFish, pickFishCatch, rollGap,
  type FishCatalogSlot, type FishGame, type FishPhase, type FishView,
} from "./fish-math";
import { nextRandom } from "./random";
import type { ActionFrame, ArcadeStep, State, World } from "./types";
import type { CozyWeatherMode } from "./weather";
import { fishBiteTicksWithWeather, fishWeatherBonus } from "./weather-effects";

export {
  fishAimPower, fishCatalogSummary, fishWavePosition, newFish, pickFishCatch,
  type FishCatalogSlot, type FishGame, type FishPhase, type FishView,
};

const PULSE_TICKS = 28;
const GENTLE_BITE_BONUS = 20;
const GENTLE_ZONE_BONUS = 0.08;

function missFish(game: FishGame, message: string): FishGame {
  return {
    ...game,
    phase: "result",
    phaseTicks: 0,
    caught: null,
    isNew: false,
    message,
    revealed: 0,
  };
}

export function stepFish(
  world: World,
  state: State,
  game: FishGame,
  input: ActionFrame,
  gentleTiming = false,
  weatherMode: CozyWeatherMode = "clear",
): ArcadeStep {
  const fish = world.arcade.fish;
  const weatherBonus = fishWeatherBonus(state.area, state.tick, weatherMode);
  const press = input.confirm && !state.previousInput.confirm;
  const pressCancel = input.cancel && !state.previousInput.cancel;
  const kept = { prizes: state.prizes, tickets: state.tickets, snacks: state.snacks };

  switch (game.phase) {
    case "aim": {
      if (pressCancel) return { arcade: null, ...kept };
      if (press) {
        const [rCastX, s1] = nextRandom(state);
        const [rNibbles, s2] = nextRandom(s1);
        const [rGap, s3] = nextRandom(s2);
        const [rFish, s4] = nextRandom(s3);
        const [rSeed, s5] = nextRandom(s4);
        const picked = pickFishCatch(fish.catches, game.power, rFish, weatherBonus);
        return {
          arcade: {
            ...game,
            phase: "casting",
            phaseTicks: 0,
            castX: 0.24 + rCastX * 0.52,
            castY: 0.78 - game.power * 0.64,
            nibblesLeft: rNibbles < 0.5 ? 1 : 2,
            nextEventTick: rollGap(fish, rGap),
            nibblePulse: 0,
            fishId: picked.id,
            fishSeed: Math.floor(rSeed * 1000),
            caught: null,
            isNew: false,
            message: "",
            revealed: 0,
          },
          ...kept,
          rng: s5.rng,
        };
      }
      const phaseTicks = game.phaseTicks + 1;
      const power = fishAimPower(phaseTicks, fish.aimPeriod);
      return { arcade: { ...game, phaseTicks, power }, ...kept };
    }
    case "casting": {
      const phaseTicks = game.phaseTicks + 1;
      if (phaseTicks >= fish.castTicks) {
        return {
          arcade: { ...game, phase: "waiting", phaseTicks: 0, nibblePulse: 1 },
          ...kept,
        };
      }
      return { arcade: { ...game, phaseTicks }, ...kept };
    }
    case "waiting": {
      if (pressCancel) return { arcade: null, ...kept };
      if (press) return { arcade: missFish(game, fish.lines.early), ...kept };
      const phaseTicks = game.phaseTicks + 1;
      const nibblePulse = game.nibblePulse > 0
        ? (game.nibblePulse >= PULSE_TICKS ? 0 : game.nibblePulse + 1)
        : 0;
      if (phaseTicks >= game.nextEventTick) {
        if (game.nibblesLeft > 0) {
          const [rGap, s1] = nextRandom(state);
          return {
            arcade: {
              ...game,
              phaseTicks,
              nibblesLeft: game.nibblesLeft - 1,
              nextEventTick: phaseTicks + rollGap(fish, rGap),
              nibblePulse: 1,
            },
            ...kept,
            rng: s1.rng,
          };
        }
        return {
          arcade: { ...game, phase: "bite", phaseTicks: 0, nibblePulse: 1 },
          ...kept,
        };
      }
      return { arcade: { ...game, phaseTicks, nibblePulse }, ...kept };
    }
    case "bite": {
      const biteWindow =
        fishBiteTicksWithBlessing(
          fish.biteTicks,
          GENTLE_BITE_BONUS,
          gentleTiming,
          activeBlessingEffects(world, state).fishBiteGrace,
        ) + fishBiteTicksWithWeather(fish.biteTicks, weatherBonus.fishBiteBonus);
      if (press) {
        const spec = catchById(fish, game.fishId);
        return {
          arcade: {
            ...game,
            phase: "reeling",
            phaseTicks: 0,
            reelProgress: fish.reelStart,
            hookPos: 0.5,
            hookVel: 0,
            fishPos: fishWavePosition(spec.fightSpeed, game.fishSeed, 0),
          },
          ...kept,
        };
      }
      const phaseTicks = game.phaseTicks + 1;
      if (phaseTicks >= biteWindow) return { arcade: missFish(game, fish.lines.missed), ...kept };
      const nibblePulse = game.nibblePulse >= PULSE_TICKS ? 1 : game.nibblePulse + 1;
      return { arcade: { ...game, phaseTicks, nibblePulse }, ...kept };
    }
    case "reeling": {
      const spec = catchById(fish, game.fishId);
      const nextTicks = game.phaseTicks + 1;
      const rawVel = game.hookVel + (input.confirm ? fish.hookAccel : -fish.hookGravity);
      let hookVel = Math.max(-fish.hookMaxSpeed, Math.min(fish.hookMaxSpeed, rawVel));
      let hookPos = game.hookPos + hookVel;
      if (hookPos <= 0) {
        hookPos = 0;
        hookVel = hookVel < -0.004 ? -hookVel * 0.35 : 0;
      } else if (hookPos >= 1) {
        hookPos = 1;
        hookVel = hookVel > 0.004 ? -hookVel * 0.35 : 0;
      }
      const fishPos = fishWavePosition(spec.fightSpeed, game.fishSeed, nextTicks);
      const zoneHalf =
        fish.zoneHalf + (gentleTiming ? GENTLE_ZONE_BONUS : 0) + weatherBonus.zoneHalfBonus;
      const drain = gentleTiming ? fish.reelDrain * 0.5 : fish.reelDrain;
      const inside = Math.abs(hookPos - fishPos) <= zoneHalf;
      const reelProgress = inside
        ? Math.min(1, game.reelProgress + fish.reelGain)
        : Math.max(0, game.reelProgress - drain);
      if (reelProgress >= 1) {
        const previousCount = state.caughtFish?.[spec.id] ?? 0;
        const caughtFish = { ...(state.caughtFish ?? {}), [spec.id]: previousCount + 1 };
        return {
          arcade: {
            ...game,
            phase: "result",
            phaseTicks: 0,
            reelProgress: 1,
            hookPos,
            hookVel,
            fishPos,
            caught: spec.id,
            isNew: previousCount === 0,
            message: spec.line,
            revealed: 0,
          },
          ...kept,
          coins: state.coins + spec.coins,
          snacks: state.snacks + spec.snacks,
          caughtFish,
        };
      }
      if (reelProgress <= 0 || nextTicks >= fish.reelMaxTicks) {
        return {
          arcade: missFish({ ...game, reelProgress, hookPos, hookVel, fishPos }, fish.lines.missed),
          ...kept,
        };
      }
      return {
        arcade: {
          ...game,
          phaseTicks: nextTicks,
          reelProgress,
          hookPos,
          hookVel,
          fishPos,
        },
        ...kept,
      };
    }
    case "result": {
      const dismiss = press || pressCancel;
      if (game.revealed < game.message.length) {
        const revealed = dismiss
          ? game.message.length
          : Math.min(game.message.length, game.revealed + world.tunables.interact.revealPerTick);
        return { arcade: { ...game, revealed }, ...kept };
      }
      return { arcade: dismiss ? null : game, ...kept };
    }
  }
}

export function fishView(
  world: World,
  state: State,
  game: FishGame,
  gentleTiming = false,
  weatherMode: CozyWeatherMode = "clear",
): FishView {
  const fish = world.arcade.fish;
  const weatherBonus = fishWeatherBonus(state.area, state.tick, weatherMode);
  const zoneHalf =
    fish.zoneHalf + (gentleTiming ? GENTLE_ZONE_BONUS : 0) + weatherBonus.zoneHalfBonus;
  const catalog: FishCatalogSlot[] = fish.catches.map((item) => {
    const count = state.caughtFish?.[item.id] ?? 0;
    return {
      id: item.id,
      name: item.name,
      frame: item.frame,
      rarity: item.rarity,
      caught: count > 0,
      count,
    };
  });
  const caughtSpec = game.caught === null ? null : catchById(fish, game.caught);
  const hint = game.phase === "aim"
    ? fish.lines.aim
    : game.phase === "casting" || game.phase === "waiting"
      ? fish.lines.wait
      : game.phase === "bite"
        ? fish.lines.bite
        : game.phase === "reeling"
          ? fish.lines.reel
          : "";
  return {
    game: "fish",
    phase: game.phase,
    phaseTicks: game.phaseTicks,
    power: game.power,
    castProgress: game.phase === "aim"
      ? 0
      : game.phase === "casting"
        ? Math.min(1, game.phaseTicks / Math.max(1, fish.castTicks))
        : 1,
    castX: game.castX,
    castY: game.castY,
    nibblePulse: game.nibblePulse,
    reelProgress: game.reelProgress,
    hookPos: game.hookPos,
    zoneHalf,
    fishPos: game.fishPos,
    inZone: game.phase === "reeling" && Math.abs(game.hookPos - game.fishPos) <= zoneHalf,
    holding: state.previousInput.confirm,
    caught: caughtSpec === null
      ? null
      : {
          id: caughtSpec.id,
          name: caughtSpec.name,
          frame: caughtSpec.frame,
          rarity: caughtSpec.rarity,
          coins: caughtSpec.coins,
          snacks: caughtSpec.snacks,
          isNew: game.isNew,
        },
    catalog,
    caughtSpecies: catalog.filter((slot) => slot.caught).length,
    totalSpecies: catalog.length,
    hint,
    canCancel: game.phase === "aim" || game.phase === "waiting",
    message: game.message,
    revealed: game.revealed,
  };
}
