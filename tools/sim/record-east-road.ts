#!/usr/bin/env bun
// Records the way to Bubblegum Bay after Act 1 (Act 2): the art room golden
// run (tests/sim/scripts/new-game/golden-art.json, ending in the art room with
// art_open), then out through east-hall, school, plaza, Meadow Park, and Clover
// Hills to read the taco flyer and calm Chef Mateo (taco-chef, flipping
// bay_road_open = true alongside Ms. Rowan), then back to plaza and down the
// east road (Sunberry Lane -> Willowbrook Crossing -> Salt-Marsh Boardwalk)
// into Bubblegum Bay.
//
//   bun tools/sim/record-east-road.ts > tests/sim/scripts/new-game/east-road.json
import { readFileSync } from "node:fs";
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";
import { createRecorder } from "./recorder";

const { world, fixtures } = loadContent();
const fixture = fixtures["new-game"];
if (fixture === undefined) throw new Error("new-game fixture missing");
const play = createRecorder(world, createState(world, fixture));
const path = "tests/sim/scripts/new-game/golden-art.json";
for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path))
  for (let count = 0; count < segment.ticks; count += 1) play.tick(segment.frame);
if (world.storyVariable(play.state().ink, "art_open") !== true)
  throw new Error("golden-art did not open art_open");

const spawnOf = (area: string, name: string): { x: number; y: number } => {
  const spawn = world.areas[area]?.spawns[name];
  if (spawn === undefined) throw new Error(`no ${area}.${name} spawn`);
  return spawn;
};
const door = (area: string, spawn: string, to: string): void => {
  play.navigate(spawnOf(area, spawn), 6);
  play.through(to);
};
const shooNear = (radius = 350): void => {
  for (let i = 0; i < 4; i += 1) {
    const p = play.state().player;
    const foe = play.state().wild.find(
      (c) =>
        c.mood === "chaos" && c.cooldownTicks === 0 && Math.hypot(c.x - p.x, c.y - p.y) < radius,
    );
    if (foe === undefined) break;
    play.meet(foe.kind);
    play.battle(["run"]);
  }
};

door("art-room", "door", "east-hall");
door("east-hall", "west", "school");
door("school", "front-doors", "plaza");

// Act 1 Boss #4: Chef Mateo in Clover Hills (required with Ms. Rowan for bay_road_open).
door("plaza", "park-path", "park");
shooNear(450);
door("park", "hills", "hills");
if (play.state().area !== "hills") throw new Error("didn't reach Clover Hills");
shooNear(450);
play.approach("taco-flyer", "left");
play.talk("taco-flyer");
if (world.storyVariable(play.state().ink, "taco_chef_out") !== true)
  throw new Error("Chef Mateo wasn't summoned");
play.meet("taco-chef");
play.battle(["soothe", "play"], undefined, [0, 0, 0]);
if (!play.state().stickers.includes("taco-chef"))
  throw new Error("Chef Mateo sticker wasn't awarded");
play.approach("critter:taco-chef", "left");
play.talk("critter:taco-chef", [2]);
if (world.storyVariable(play.state().ink, "bay_road_open") !== true)
  throw new Error("calming Ms. Rowan + Chef Mateo did not open bay_road_open");

// Back through Meadow Park -> Town Plaza -> East Road -> Bubblegum Bay.
shooNear(450);
door("hills", "park", "park");
shooNear(450);
door("park", "plaza-path", "plaza");
play.navigate({ x: 1585, y: 555 });
play.leave({ x: 1, y: 0 }, "lane");
const laneFoe = play.state().wild.find((critter) => critter.mood === "chaos");
if (laneFoe !== undefined) {
  play.meet(laneFoe.kind);
  play.battle([]);
}
play.navigate({ x: 2430, y: 575 });
play.leave({ x: 1, y: 0 }, "crossing");
play.navigate({ x: 2430, y: 595 });
play.leave({ x: 1, y: 0 }, "boardwalk");
for (let i = 0; i < 6; i += 1) {
  const foe = play.state().wild.find((c) => c.mood === "chaos" && c.cooldownTicks === 0);
  if (foe === undefined) break;
  play.meet(foe.kind);
  play.battle(["run"]);
}
play.navigate({ x: 2430, y: 480 });
play.leave({ x: 1, y: 0 }, "bay");
const end = play.state();
if (end.player.x !== 180 || end.player.y !== 545) throw new Error("not at the bay's road in");
console.error(`east-road: ${end.tick} ticks, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
