#!/usr/bin/env bun
// Records the way to Bubblegum Bay after Act 1 (Act 2): chains from golden-art.json
// (Ms. Rowan calmed, art_open = true), calms Caretaker Bramble in School Basement
// (custodian), solves Old Cloverhollow Mill (mill-yard -> mill-gearhouse -> mill-loft,
// calming Millkeeper Bram), calms Chef Mateo in Clover Hills (taco-chef, flipping
// bay_road_open = true with all 4 late-Act-1 bosses calmed), then walks down the
// east road (Sunberry Lane -> Willowbrook Crossing -> Salt-Marsh Boardwalk) into
// Bubblegum Bay.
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
const shooNear = (radius = 350, minY = 0): void => {
  for (let i = 0; i < 4; i += 1) {
    const p = play.state().player;
    const foe = play.state().wild.find(
      (c) =>
        c.mood === "chaos" &&
        c.cooldownTicks === 0 &&
        c.y >= minY &&
        Math.hypot(c.x - p.x, c.y - p.y) < radius,
    );
    if (foe === undefined) break;
    play.meet(foe.kind);
    play.battle(["run"]);
  }
};

door("art-room", "door", "east-hall");

// Act 1 Mandatory Dungeon #1: School Basement -> calm Caretaker Bramble (custodian).
door("east-hall", "school-basement", "school-basement");
if (play.state().area !== "school-basement") throw new Error("didn't enter school-basement");
play.meet("custodian");
play.battle(["soothe", "play"]);
if (play.state().critters.custodian !== "calm") throw new Error("Caretaker Bramble not calmed");
play.approach("critter:custodian");
play.talk("critter:custodian");
door("school-basement", "door", "east-hall");

// Act 1 Mandatory Dungeon #2: Old Cloverhollow Mill -> calm Millkeeper Bram (mill-keeper).
door("east-hall", "gym-doors", "gym");
door("gym", "back-door", "field");
play.navigate(spawnOf("field", "mill-yard"), 10);
play.through("mill-yard");
if (play.state().area !== "mill-yard") throw new Error("didn't enter mill-yard");
shooNear(650, 520);
play.navigate({ x: 1102, y: 710 }, 8);
play.face("up");
play.lasso();
if (play.state().player.y > 350) throw new Error("mill-yard lasso swing north failed");
play.navigate({ x: 1100, y: 270 }, 10);
play.through("mill-gearhouse");
if (play.state().area !== "mill-gearhouse") throw new Error("didn't enter mill-gearhouse");
play.navigate({ x: 475, y: 790 }, 8);
play.face("up");
play.playBell(["left", "up", "right", "down"]);
play.navigate({ x: 745, y: 775 }, 8);
play.press();
play.idle(25);
play.navigate({ x: 920, y: 785 }, 8);
play.face("right");
play.lasso();
if (world.storyVariable(play.state().ink, "mill_gears_solved") !== true)
  throw new Error("mill_gears_solved did not trigger");
play.navigate({ x: 1020, y: 555 }, 10);
play.through("mill-loft");
if (play.state().area !== "mill-loft") throw new Error("didn't enter mill-loft");
play.meet("mill-keeper");
play.battle(["soothe", "play"]);
if (play.state().critters["mill-keeper"] !== "calm") throw new Error("Millkeeper Bram not calmed");
play.approach("critter:mill-keeper");
play.talk("critter:mill-keeper");
play.approach("mill-brass-bell");
play.talk("mill-brass-bell");
if (world.storyVariable(play.state().ink, "mill_bell_keepsake") !== true)
  throw new Error("mill_bell_keepsake not collected");

// Return from Old Mill -> field -> gym -> east-hall -> school -> plaza.
door("mill-loft", "door", "mill-gearhouse");
door("mill-gearhouse", "door", "mill-yard");
play.navigate({ x: 1102, y: 290 }, 8);
play.face("down");
play.lasso();
if (play.state().player.y < 600) throw new Error("mill-yard lasso swing south failed");
shooNear(500);
door("mill-yard", "field", "field");
door("field", "gym", "gym");
door("gym", "door", "east-hall");
door("east-hall", "west", "school");
door("school", "front-doors", "plaza");

// Act 1 Final Boss: Chef Mateo in Clover Hills (with Rowan, Bramble & Bram -> bay_road_open).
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
shooNear(450);
play.approach("critter:taco-chef", "left");
play.talk("critter:taco-chef", [2]);
if (world.storyVariable(play.state().ink, "bay_road_open") !== true)
  throw new Error("calming all 4 Act 1 bosses did not open bay_road_open");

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
