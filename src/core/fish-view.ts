import { catchById, type FishCatalogSlot, type FishGame, type FishView } from "./fish-math";
import type { State, World } from "./types";
import type { CozyWeatherMode } from "./weather";
import { fishWeatherBonus } from "./weather-effects";

export const GENTLE_ZONE_BONUS = 0.08;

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
