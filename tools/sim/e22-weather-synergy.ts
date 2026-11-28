#!/usr/bin/env bun
/**
 * Deterministic headless simulation for Track E22: Cross-Track Gameplay Synergy Wiring.
 *
 * Plants a 2-calm Sunberry seed in Fae's Clubhouse -> runs the exact same 60 Hz `step()`
 * calm-down battle under `"clear"` vs `"sunshower"` -> proves `"clear"` leaves Bed 0 at
 * `"sprout"` (`growth === 1`, Atlas `forest.gardenReady === false`) while `"sunshower"`
 * blooms Bed 0 in 1 calm (`growth === 2`, `"blooming"`, Atlas `forest.gardenReady === true`
 * with `"Garden ready · 1 bloom!"`) -> verifies bit-identical `stableHash` across
 * repeated runs.
 */
import {
  bedStage,
  blankInput,
  claimStarterSeeds,
  createState,
  gardenBeds,
  landAtlasSummaries,
  plantSeed,
  stableHash,
  startBattle,
  step,
  type ActionFrame,
  type State,
  type World,
} from "../../src/core";
import type { CozyWeatherMode } from "../../src/core/weather";
import { loadContent } from "../../src/content/load";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function withVisitedWoods(state: State): State {
  const parsed: unknown = JSON.parse(state.ink);
  if (!isRecord(parsed) || !isRecord(parsed.variablesState)) {
    throw new Error("Invalid ink JSON state");
  }
  return {
    ...state,
    ink: JSON.stringify({
      ...parsed,
      variablesState: { ...parsed.variablesState, visited_woods: true },
    }),
  };
}

function runCalmBattle(
  world: World,
  start: State,
  critterId: string,
  weatherMode: CozyWeatherMode,
): State {
  const critter = world.critters[critterId];
  if (critter === undefined) throw new Error(`Unknown critter: ${critterId}`);
  let state: State = {
    ...start,
    battle: startBattle(world, start, critter, undefined, start.player, "instant"),
  };
  const blank = blankInput();
  let ticks = 0;

  while (state.battle !== null && ticks < 2000) {
    const battle = state.battle;
    let frame: ActionFrame = blank;

    if (battle.phase === "check" && battle.check !== null) {
      const check = battle.check;
      if (check.kind === "ring") {
        if (check.tick === check.spec.targetTick - 1) frame = { ...blank, confirm: true };
      } else if (check.kind === "charge") {
        if (check.tick < check.spec.targetTick) frame = { ...blank, confirm: true };
      } else if (check.kind === "chain") {
        if (check.spec.arrivals.some((a) => check.tick === a - 1)) {
          frame = { ...blank, confirm: true };
        }
      } else if (check.kind === "catch") {
        const nextIdx = check.spec.arrivals.findIndex((a) => a >= check.tick);
        const lane = nextIdx >= 0 ? (check.lanes[nextIdx] ?? 1) : 1;
        frame = { ...blank, move: { x: 0, y: lane === 0 ? -1 : lane === 2 ? 1 : 0 } };
      }
    } else {
      frame = ticks % 2 === 0 ? { ...blank, confirm: true } : blank;
    }

    state = step(world, state, frame, { textSpeed: "instant", weatherMode }).state;
    ticks += 1;
  }

  if (state.battle !== null) {
    throw new Error(`Battle ${critterId} did not finish within 2000 ticks`);
  }
  return state;
}

function runScenario(
  world: World,
  fixture: NonNullable<ReturnType<typeof loadContent>["fixtures"][string]>,
): { clearState: State; sunState: State } {
  let planted = withVisitedWoods(createState(world, fixture));
  planted = claimStarterSeeds(world, planted);
  planted = plantSeed(world, planted, 0, "sunberry");

  const startBed = gardenBeds(planted)[0];
  if (startBed === undefined || bedStage(world.garden, startBed) !== "seedling") {
    throw new Error("Expected Bed 0 to start as seedling");
  }

  // 1. Calm 1 critter under "clear": Bed 0 reaches sprout (1/2) & forest.gardenReady is false.
  const clearState = runCalmBattle(world, planted, "frog", "clear");
  const clearBed = gardenBeds(clearState)[0];
  if (
    clearBed === undefined ||
    clearBed.growth !== 1 ||
    bedStage(world.garden, clearBed) !== "sprout"
  ) {
    throw new Error(`Expected clear Bed 0 at sprout (growth 1), got ${clearBed?.growth}`);
  }
  const clearForest = landAtlasSummaries(world, clearState).find((p) => p.landId === "forest");
  if (clearForest === undefined || clearForest.gardenReady !== false) {
    throw new Error("Expected clear Atlas forest.gardenReady === false");
  }

  // 2. Exact same calm under "sunshower": +1 Garden Dew blooms Bed 0 (2/2) & flips Atlas pin!
  const sunState = runCalmBattle(world, planted, "frog", "sunshower");
  const sunBed = gardenBeds(sunState)[0];
  if (
    sunBed === undefined ||
    sunBed.growth !== 2 ||
    bedStage(world.garden, sunBed) !== "blooming"
  ) {
    throw new Error(`Expected sunshower Bed 0 at blooming (growth 2), got ${sunBed?.growth}`);
  }
  const sunForest = landAtlasSummaries(world, sunState).find((p) => p.landId === "forest");
  if (
    sunForest === undefined ||
    sunForest.gardenReady !== true ||
    sunForest.gardenNote !== "Garden ready · 1 bloom!"
  ) {
    throw new Error(
      `Expected sunshower Atlas forest gardenReady with 1 bloom note, got ${sunForest?.gardenNote}`,
    );
  }

  return { clearState, sunState };
}

const content = loadContent();
const fixture = content.fixtures.clubhouse;
if (fixture === undefined) throw new Error("clubhouse fixture missing");

const runA = runScenario(content.world, fixture);
const runB = runScenario(content.world, fixture);

const clearHashA = stableHash(runA.clearState);
const clearHashB = stableHash(runB.clearState);
const sunHashA = stableHash(runA.sunState);
const sunHashB = stableHash(runB.sunState);

if (clearHashA !== clearHashB || sunHashA !== sunHashB) {
  throw new Error(
    `Non-deterministic E22 weather synergy run: clear(${clearHashA} vs ${clearHashB}), ` +
      `sun(${sunHashA} vs ${sunHashB})`,
  );
}

console.log(
  `e22-weather-synergy: clear sprout(1/2) ${clearHashA} vs ` +
    `sunshower blooming(2/2) + Atlas gardenReady ${sunHashA} — deterministic ok`,
);
