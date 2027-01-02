#!/usr/bin/env bun
// Records the golden path's mist link (Act 4), on from the clubhouse golden run
// (tests/sim/scripts/new-game/golden-clubhouse.json, where Starey Owl is calm,
// the clubhouse fridge is fixed, the garden is planted, and all three tools are
// together): down the ladder into Whispering Woods, back via Pinecone Pass's
// Star Bus to Cloverhollow Plaza -> school -> east-hall -> gym -> playing
// field's far bank, down the dirt path, and through the lantern's bluebells,
// the lasso's rope bridge, and the flute's bell-flower seal to the warm forest
// glow.
//
//   bun tools/sim/record-golden-mist.ts > tests/sim/scripts/new-game/golden-mist.json
import { readFileSync } from "node:fs";
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";
import { createRecorder } from "./recorder";

const { world, fixtures } = loadContent();
const fixture = fixtures["new-game"];
if (fixture === undefined) throw new Error("new-game fixture missing");
const play = createRecorder(world, createState(world, fixture));
const path = "tests/sim/scripts/new-game/golden-clubhouse.json";
for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path))
  for (let count = 0; count < segment.ticks; count += 1) play.tick(segment.frame);
const story = (name: string): unknown => world.storyVariable(play.state().ink, name);
const must = (name: string, what: string): void => {
  if (story(name) !== true) throw new Error(what);
};
must("clubhouse_claimed", "the clubhouse was not claimed");
must("fridge_fixed", "the clubhouse fridge was not fixed");
must("garden_planted", "the clubhouse garden was not planted");
if (play.state().critters["moon-owl"] !== "calm") throw new Error("Starey Owl not calmed");
must("stash_found", "the stash was not found");
must("bridge_down", "the field bridge is not down");
must("has_lantern", "no lantern");
must("has_lasso", "no lasso");
must("has_flute", "no flute");

const spawnOf = (area: string, name: string): { x: number; y: number } => {
  const spawn = world.areas[area]?.spawns[name];
  if (spawn === undefined) throw new Error(`no ${area}.${name} spawn`);
  return spawn;
};
const door = (area: string, spawn: string, to: string): void => {
  play.navigate(spawnOf(area, spawn), 6);
  play.through(to);
};

// Climb down from clubhouse into Whispering Woods, then back west to Pinecone Pass.
if (play.state().area === "clubhouse") door("clubhouse", "ladder", "woods");
if (play.state().lantern) play.lantern();
for (let i = 0; i < 4; i += 1) {
  const inWay = play.state().wild.find(
    (c) => c.mood === "chaos" && c.cooldownTicks === 0 && c.x < 900,
  );
  if (inWay === undefined) break;
  play.meet(inWay.kind);
  play.battle(["run"]);
}
play.navigate({ x: 170, y: 560 });
play.leave({ x: -1, y: 0 }, "pass");
play.approach("pass-bus-stop");
play.talk("pass-bus-stop", [0]);
play.arrive();
if (play.state().area !== "plaza") throw new Error("the bus didn't go home");

// Across Cloverhollow Plaza -> school -> east-hall -> gym -> playing field -> mist.
play.navigate({ x: 290, y: 965 });
play.leave({ x: 0, y: 1 }, "school");
door("school", "east-hall", "east-hall");
door("east-hall", "gym-doors", "gym");
door("gym", "back-door", "field");
play.hold({ x: 1, y: 0 }, 240);
play.hold({ x: 0, y: 1 }, 240);
play.hold({ x: 1, y: 0 }, 180);
play.through("mist");
play.lantern();
play.approach("glow:mist-flower-4");
play.talk("glow:mist-flower-4");
play.idle(10);
play.arrive();
play.idle(240); // Hopping over the stones.
play.lantern();
play.approach("gully-posts");
play.talk("gully-posts");
play.arrive();
play.navigate({ x: 900, y: 580 });
play.approach("seal");
 play.approach("seal");
play.talk("seal", [0, 2, 0, 0]);
play.approach("seal");
play.talk("seal", [0, 1, 3, 0]);
const end = play.state();
if (end.area !== "mist" || story("seal_open") !== true)
  throw new Error("mist run did not open the seal");
console.error(`golden-mist: ${end.tick} ticks, ${play.script.length} segments, in ${end.area}`);
console.log(JSON.stringify(play.script, null, 2));
