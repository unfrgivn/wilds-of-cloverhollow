#!/usr/bin/env bun
// Records the golden path's woods link (Act 3): the lantern golden run
// (tests/sim/scripts/new-game/golden-lantern.json, with found_old_trail set
// and the lantern off), then the lantern on, along the old trail into the
// Whispering Woods, into the fizzy owl (calmed with Soothe), and the clubhouse
// with the lantern still on (its wall's invisible ink), which Fae and friends
// claim (clubhouse_claimed).
//
//   bun tools/sim/record-golden-woods.ts > tests/sim/scripts/new-game/golden-woods.json
import { readFileSync } from "node:fs";
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";
import { createRecorder } from "./recorder";

const { world, fixtures } = loadContent();
const fixture = fixtures["new-game"];
if (fixture === undefined) throw new Error("new-game fixture missing");
const play = createRecorder(world, createState(world, fixture));
const path = "tests/sim/scripts/new-game/golden-lantern.json";
for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path))
  for (let count = 0; count < segment.ticks; count += 1) play.tick(segment.frame);
if (world.storyVariable(play.state().ink, "found_old_trail") !== true)
  throw new Error("lantern golden run didn't find the old trail");
play.lantern();
const blocking = play.state().wild.find(
  (critter) => critter.mood === "chaos" && Math.hypot(critter.x - 465, critter.y - 600) < 260,
);
if (blocking !== undefined) {
  play.meet(blocking.kind);
  play.battle(["run"]);
}
play.navigate({ x: 465, y: 600 });
play.leave({ x: 0, y: 1 }, "woods");
play.meet("owl");
play.battle([]);
for (let i = 0; i < 4; i += 1) {
  const inWay = play.state().wild.find((c) => c.mood === "chaos" && c.cooldownTicks === 0);
  if (inWay === undefined) break;
  play.meet(inWay.kind);
  play.battle(["run"]);
}
play.approach("clubhouse");
play.talk("clubhouse");
// Act 3 Whispering Woods Boss: summon & calm Starey Owl (moon-owl) at moon-perch.
for (let i = 0; i < 4; i += 1) {
  const inWay = play.state().wild.find((c) => c.mood === "chaos" && c.cooldownTicks === 0);
  if (inWay === undefined) break;
  play.meet(inWay.kind);
  play.battle(["run"]);
}
play.approach("moon-perch", "down");
play.talk("moon-perch");
if (world.storyVariable(play.state().ink, "moon_owl_out") !== true)
  throw new Error("Starey Owl wasn't summoned");
play.meet("moon-owl");
play.battle(["soothe", "play", "cast", "juggle"]);
if (!play.state().stickers.includes("starry-owl"))
  throw new Error("Starry Owl sticker wasn't awarded");
const nearOwl = play.state().wild.find(
  (critter) => critter.mood === "chaos" && Math.hypot(critter.x - 1470, critter.y - 725) < 220,
);
if (nearOwl !== undefined) {
  play.meet(nearOwl.kind);
  play.battle(["run"]);
}
play.approach("critter:moon-owl", "down");
play.talk("critter:moon-owl");
const end = play.state();
if (end.area !== "woods" || !end.lantern ||
  world.storyVariable(end.ink, "clubhouse_claimed") !== true ||
  end.critters["moon-owl"] !== "calm")
  throw new Error("the golden woods run didn't claim the clubhouse and calm Starey Owl");
console.error(`golden-woods: ${end.tick} ticks, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
