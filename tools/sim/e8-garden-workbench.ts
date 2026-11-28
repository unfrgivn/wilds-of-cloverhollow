#!/usr/bin/env bun
/**
 * Deterministic headless simulation for Track E8: Fae's Clubhouse Magical Garden
 * & Inventor Workbench.
 *
 * Plants biome seeds -> calms 2 critters through real 60 Hz `step()` battle
 * resolution -> verifies deterministic `seedling -> sprout -> blooming` growth
 * -> harvests blooms & bonus treats -> crafts Starberry Mac & Cheese AND
 * upgrades Prism Lantern to Tier 2 -> verifies deterministic hash repeatability.
 */
import {
  addSeed,
  bedStage,
  blankInput,
  bloomCount,
  claimStarterSeeds,
  craftSnack,
  createState,
  gardenBeds,
  harvestBed,
  plantSeed,
  stableHash,
  startBattle,
  step,
  toolTierOf,
  upgradeTool,
  type ActionFrame,
  type State,
  type World,
} from "../../src/core";
import { loadContent } from "../../src/content/load";

function runCalmBattle(world: World, start: State, critterId: string): State {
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
    } else if (battle.phase === "command") {
      // Confirm active actor's primary calming command (selected 0) on alternating ticks.
      frame = ticks % 2 === 0 ? { ...blank, confirm: true } : blank;
    } else {
      frame = ticks % 2 === 0 ? { ...blank, confirm: true } : blank;
    }

    state = step(world, state, frame, { textSpeed: "instant" }).state;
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
): State {
  let state = createState(world, fixture);
  state = { ...state, coins: 30 };

  // 1. Claim starter Sunberry Seeds + add a Bubblegum Mint Seed and plant both beds.
  state = claimStarterSeeds(world, state);
  state = addSeed(state, "bubblegum-mint", 1);
  state = plantSeed(world, state, 0, "sunberry");
  state = plantSeed(world, state, 1, "bubblegum-mint");

  if (bedStage(world.garden, gardenBeds(state)[0]!) !== "seedling") {
    throw new Error("Expected bed 0 to start as seedling");
  }

  // 2. Calm critter #1 -> beds advance deterministically to `sprout` (1/2 calms).
  state = runCalmBattle(world, state, "frog");
  if (bedStage(world.garden, gardenBeds(state)[0]!) !== "sprout") {
    throw new Error("Expected bed 0 to reach sprout after 1st calm");
  }

  // 3. Calm critter #2 -> both 2-calm beds reach `blooming` (2/2 calms)!
  state = runCalmBattle(world, state, "pup");
  if (
    bedStage(world.garden, gardenBeds(state)[0]!) !== "blooming" ||
    bedStage(world.garden, gardenBeds(state)[1]!) !== "blooming"
  ) {
    throw new Error("Expected beds 0 and 1 to reach blooming after 2nd calm");
  }

  // 4. Harvest both blooming beds (+2 Sunberry, +2 Mint Leaf, +1 Golden Sunberry, +1 Snack).
  const h0 = harvestBed(world.garden, state, 0);
  if (!h0.harvested) throw new Error("Failed harvesting blooming Sunberry bed");
  state = harvestBed(world.garden, h0.state, 1).state;
  if (bloomCount(state, "sunberry") !== 2 || bloomCount(state, "mint-leaf") !== 2) {
    throw new Error("Expected 2 Sunberry and 2 Mint Leaf blooms after harvest");
  }

  // 5. Craft a Tier 2 Tool Upgrade (Prism Lantern: 2 Sunberry + 2 Star Scraps + 20 coins)
  //    and craft Fizzy Mint Cocoa (1 Mint Leaf + 8 coins).
  state = upgradeTool(world.garden, state, "lantern");
  if (toolTierOf(state, "lantern") !== 2) {
    throw new Error("Expected Prism Lantern Tier 2 upgrade");
  }
  state = craftSnack(world.garden, state, "fizzy-mint-cocoa");
  if ((state.treats?.["fizzy-mint-cocoa"] ?? 0) !== 1) {
    throw new Error("Expected Fizzy Mint Cocoa in Fae's treats inventory");
  }
  return state;
}

const content = loadContent();
const fixture = content.fixtures.clubhouse;
if (fixture === undefined) throw new Error("clubhouse fixture missing");

const runA = runScenario(content.world, fixture);
const runB = runScenario(content.world, fixture);
const hashA = stableHash(runA);
const hashB = stableHash(runB);
if (hashA !== hashB) {
  throw new Error(`Non-deterministic E8 garden/workbench run: ${hashA} !== ${hashB}`);
}

console.log(
  `e8-garden-workbench: tick ${runA.tick} ok, 2 calms -> harvest -> ` +
    `Prism Lantern T${toolTierOf(runA, "lantern")} + Fizzy Mint Cocoa, ` +
    `deterministic (${hashA})`,
);
