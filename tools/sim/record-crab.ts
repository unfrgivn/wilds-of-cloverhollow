#!/usr/bin/env bun
// Records the crab run (Milestone 69): the golden bay link (Sue joins, the
// bluebird calms), then the picnic calls Ms. Coral out and Fae calms her. With
// Bubblegum Bay safe once its chaos is cleared, Fae steps out onto Salt-Marsh
// Boardwalk (open world) where Snappy Crabs roam, calms one, and talks to it.
//
//   bun tools/sim/record-crab.ts > tests/sim/scripts/new-game/crab.json
import { readFileSync } from "node:fs";
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";
import { createRecorder } from "./recorder";

const { world, fixtures } = loadContent();
const fixture = fixtures["new-game"];
if (fixture === undefined) throw new Error("new-game fixture missing");
const play = createRecorder(world, createState(world, fixture));
const path = "tests/sim/scripts/new-game/golden-bay.json";
for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path))
  for (let count = 0; count < segment.ticks; count += 1) play.tick(segment.frame);
if (play.state().area !== "bay" || !play.state().stickers.includes("bay-bluebird"))
  throw new Error("the golden bay run didn't end calm at the bay");
if (play.state().critters.lifeguard !== "calm") {
  play.approach("picnic");
  play.talk("picnic");
  play.meet("lifeguard");
  play.battle(["cast", "soothe"]);
  play.approach("critter:lifeguard");
  play.talk("critter:lifeguard");
}
if (play.state().critters.lifeguard !== "calm")
  throw new Error("Ms. Coral didn't calm down");
play.navigate({ x: 120, y: 550 });
play.leave({ x: -1, y: 0 }, "boardwalk");
for (let tries = 0; tries < 8 && !play.state().wild.some((c) => c.kind === "crab"); tries += 1) {
  play.navigate({ x: 2430, y: 480 });
  play.leave({ x: 1, y: 0 }, "bay");
  play.navigate({ x: 120, y: 550 });
  play.leave({ x: -1, y: 0 }, "boardwalk");
}
const crab = play.state().wild.find((critter) => critter.kind === "crab");
if (crab === undefined) throw new Error("no crab rolled on Salt-Marsh Boardwalk");
play.meet("crab");
play.battle(["cast"]);
play.approach(`critter:wild:${crab.den}`);
play.talk(`critter:wild:${crab.den}`);
const end = play.state();
if (end.critters.lifeguard !== "calm" || !end.stickers.includes("sandy-crab"))
  throw new Error("the crab run did not finish");
if (end.wild.find((critter) => critter.kind === "crab")?.mood !== "calm")
  throw new Error("the crab is still fizzy");
console.error(`crab: ${end.tick} ticks, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
