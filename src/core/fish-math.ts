import type { FishCatchSpec, FishContent, FishRarity, State, World } from "./types";
import { effectiveFishCatchWeight, type FishWeatherBonus } from "./weather-effects";

// Bubblegum Bay fishing (spec 8.2): cast out from Sue's dock, watch the bobber
// ripple through one or two nibbles until the big splash, then keep the bobber
// band over the darting catch to reel it in.
//
//   aim ──confirm──▶ casting ──castTicks──▶ waiting ──nibbles──▶ bite
//   bite ──confirm──▶ reeling ──progress=1──▶ result (caught!) ──press, press──▶ closed
//   aim/waiting ──cancel──▶ closed; waiting+confirm / bite timeout / reel=0 ──▶ result (miss)
export type FishPhase = "aim" | "casting" | "waiting" | "bite" | "reeling" | "result";

export type FishGame = {
  game: "fish";
  phase: FishPhase;
  phaseTicks: number;
  power: number;
  castX: number;
  castY: number;
  nibblesLeft: number;
  nextEventTick: number;
  nibblePulse: number;
  fishId: string;
  fishSeed: number;
  reelProgress: number;
  hookPos: number;
  hookVel: number;
  fishPos: number;
  caught: string | null;
  isNew: boolean;
  message: string;
  revealed: number;
};

export type FishCatalogSlot = {
  id: string;
  name: string;
  frame: string;
  rarity: FishRarity;
  caught: boolean;
  count: number;
};

export type FishView = {
  game: "fish";
  phase: FishPhase;
  phaseTicks: number;
  power: number;
  castProgress: number;
  castX: number;
  castY: number;
  nibblePulse: number;
  reelProgress: number;
  hookPos: number;
  zoneHalf: number;
  fishPos: number;
  inZone: boolean;
  holding: boolean;
  caught: {
    id: string;
    name: string;
    frame: string;
    rarity: FishRarity;
    coins: number;
    snacks: number;
    isNew: boolean;
  } | null;
  catalog: FishCatalogSlot[];
  caughtSpecies: number;
  totalSpecies: number;
  hint: string;
  canCancel: boolean;
  message: string;
  revealed: number;
};

export function newFish(fish: FishContent): FishGame {
  return {
    game: "fish",
    phase: "aim",
    phaseTicks: 0,
    power: 0,
    castX: 0.5,
    castY: 0.78,
    nibblesLeft: 0,
    nextEventTick: 0,
    nibblePulse: 0,
    fishId: fish.catches[0]?.id ?? "minnow",
    fishSeed: 0,
    reelProgress: fish.reelStart,
    hookPos: 0.5,
    hookVel: 0,
    fishPos: 0.5,
    caught: null,
    isNew: false,
    message: "",
    revealed: 0,
  };
}

// Weighted deterministic pick among catches unlocked at `power`.
export function pickFishCatch(
  catches: FishCatchSpec[],
  power: number,
  roll: number,
  weatherBonus?: FishWeatherBonus,
): FishCatchSpec {
  const pool = catches.filter((item) => item.minPower <= power);
  const eligible = pool.length > 0 ? pool : catches;
  const first = eligible[0];
  if (first === undefined) throw new Error("Fishing catch table is empty");
  const weightOf = (item: FishCatchSpec): number =>
    weatherBonus === undefined ? item.weight : effectiveFishCatchWeight(item, weatherBonus);
  const totalWeight = eligible.reduce((sum, item) => sum + weightOf(item), 0);
  let target = Math.max(0, Math.min(0.999999999, roll)) * totalWeight;
  for (const item of eligible) {
    target -= weightOf(item);
    if (target < 0) return item;
  }
  return eligible[eligible.length - 1] ?? first;
}

// Pure C1-smooth sine-like wave in [-1, 1] with period 1, using only basic
// IEEE-754 arithmetic so V8 and JavaScriptCore stay bit-identical.
function smoothWave(turns: number): number {
  const frac = turns - Math.floor(turns);
  if (frac < 0.5) {
    const x = frac * 4 - 1;
    return 1 - x * x;
  }
  const x = (frac - 0.5) * 4 - 1;
  return -(1 - x * x);
}

// Smooth 0 -> 1 -> 0 aim sweep over `period` ticks.
export function fishAimPower(ticks: number, period: number): number {
  const step = ((ticks % period) + period) % period;
  const ratio = step / period;
  const tri = ratio <= 0.5 ? ratio * 2 : (1 - ratio) * 2;
  return tri * tri * (3 - 2 * tri);
}

// Smooth deterministic fish swim position in 0.14..0.86 during reeling.
export function fishWavePosition(fightSpeed: number, seed: number, ticks: number): number {
  const phaseOne = (seed % 360) / 360;
  const phaseTwo = ((seed * 7) % 360) / 360;
  const turns = ticks * fightSpeed;
  const wave = 0.5 + 0.24 * smoothWave(turns * 0.34 + phaseOne) +
    0.12 * smoothWave(turns * 0.59 + phaseTwo);
  return Math.max(0.14, Math.min(0.86, wave));
}

export function fishCatalogSummary(
  world: World,
  state: State,
): { caught: number; total: number; trophy: boolean } {
  const catches = world.arcade.fish.catches;
  const caught = catches.filter((item) => (state.caughtFish?.[item.id] ?? 0) > 0).length;
  const trophy = (state.caughtFish?.starfish ?? 0) > 0;
  return { caught, total: catches.length, trophy };
}

export function catchById(fish: FishContent, id: string): FishCatchSpec {
  const found = fish.catches.find((item) => item.id === id) ?? fish.catches[0];
  if (found === undefined) throw new Error(`Unknown fish catch: ${id}`);
  return found;
}

export function rollGap(fish: FishContent, roll: number): number {
  const span = fish.nibbleGapMax - fish.nibbleGapMin + 1;
  return fish.nibbleGapMin + Math.floor(roll * span);
}
