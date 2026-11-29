#!/usr/bin/env bun
// Records the golden path's woods link (Act 3): chains from golden-lantern.json
// (found_old_trail set, lantern off), enters Whispering Woods, calms Whispering Owl,
// claims the secret clubhouse (clubhouse_claimed), summons & calms Starey Owl
// (moon-owl), enters The Ancient Hollow west of Whispering Woods to awaken the
// Heartwood Crest (hollow_crest_awakened), and returns to Whispering Woods.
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
const shooWoods = (): void => {
  for (let i = 0; i < 6; i += 1) {
    const inWay = play.state().wild.find((c) => c.mood === "chaos" && c.cooldownTicks === 0);
    if (inWay === undefined) break;
    play.meet(inWay.kind);
    play.battle(["run"]);
  }
};
shooWoods();
play.approach("clubhouse");
play.talk("clubhouse");
// Act 3 Whispering Woods Boss: summon & calm Starey Owl (moon-owl) at moon-perch.
shooWoods();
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

// Act 3 Mandatory Dungeon: The Ancient Hollow -> awaken Heartwood Crest (hollow_crest_awakened).
shooWoods();
play.navigate({ x: 300, y: 505 }, 8);
play.leave({ x: 0, y: -1 }, "ancient-hollow");
if (play.state().area !== "ancient-hollow") throw new Error("didn't enter ancient-hollow");
if (!play.state().lantern) play.lantern();
play.navigate({ x: 825, y: 485 }, 8); // hollow-mire-spiral
play.navigate({ x: 825, y: 650 }, 6);
play.press(); // Jordan plate
play.navigate({ x: 650, y: 690 }, 6);
play.press(); // Sue plate
play.navigate({ x: 1000, y: 690 }, 6);
play.press(); // Maddie plate
play.idle(35);
play.navigate({ x: 540, y: 580 }, 8);
play.face("up");
play.playBell(["left", "up", "right", "up"]);
play.navigate({ x: 1110, y: 580 }, 8);
play.face("up");
play.playBell(["right", "down", "left", "up"]);
if (world.storyVariable(play.state().ink, "hollow_crest_awakened") !== true)
  throw new Error("Heartwood Crest did not awaken in ancient-hollow");
play.navigate({ x: 1450, y: 520 }, 10);
play.leave({ x: 1, y: 0 }, "woods");
if (play.state().area !== "woods") throw new Error("didn't return to woods from ancient-hollow");

const end = play.state();
if (end.area !== "woods" || !end.lantern ||
  world.storyVariable(end.ink, "clubhouse_claimed") !== true ||
  world.storyVariable(end.ink, "hollow_crest_awakened") !== true ||
  end.critters["moon-owl"] !== "calm")
  throw new Error("the golden woods run didn't complete Woods & Ancient Hollow");
console.error(`golden-woods: ${end.tick} ticks, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
