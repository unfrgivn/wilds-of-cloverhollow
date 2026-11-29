#!/usr/bin/env bun
// Records the golden path's flute link (post-clubhouse): the woods golden run
// (tests/sim/scripts/new-game/golden-woods.json, with all three tools, full
// party, and clubhouse_claimed), then back via Pinecone Pass's Star Bus to the
// safe plaza and east to Sunberry Lane (open world outside town); a fizzy pup
// calmed, his purple-thread tale, then a pat and a snack, and he's a friend;
// the flute calls him to Fae's side; a battle he sits out; back through the
// safe plaza to Meadow Park, where he swims out into the pond for the old tin;
// and the flute sends him home.
//
//   bun tools/sim/record-golden-flute.ts > tests/sim/scripts/new-game/golden-flute.json
import { readFileSync } from "node:fs";
import { createState, presentCritters } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";
import { createRecorder } from "./recorder";

const { world, fixtures } = loadContent();
const fixture = fixtures["new-game"];
if (fixture === undefined) throw new Error("new-game fixture missing");
const play = createRecorder(world, createState(world, fixture));
const path = "tests/sim/scripts/new-game/golden-woods.json";
for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path))
  for (let count = 0; count < segment.ticks; count += 1) play.tick(segment.frame);
const story = (name: string): unknown => world.storyVariable(play.state().ink, name);
if (story("clubhouse_claimed") !== true || story("has_flute") !== true)
  throw new Error("the woods run didn't end with the clubhouse claimed and the flute");

const spawnOf = (area: string, name: string): { x: number; y: number } => {
  const spawn = world.areas[area]?.spawns[name];
  if (spawn === undefined) throw new Error(`no ${area}.${name} spawn`);
  return spawn;
};
const door = (area: string, spawn: string, to: string): void => {
  play.navigate(spawnOf(area, spawn), 6);
  play.through(to);
};
const party = (): string[] => play.state().party.map((member) => member.id);
const chaos = (): number =>
  presentCritters(world, play.state()).filter((critter) => critter.mood === "chaos").length;

const fizzyPup = (): boolean => presentCritters(world, play.state())
  .some((critter) => critter.kind.id === "pup" && critter.mood === "chaos");

// Lantern off, back west along the old trail to Pinecone Pass, Star Bus home,
// then east onto Sunberry Lane.
if (play.state().lantern) play.lantern();
for (let i = 0; i < 4; i += 1) {
  const inWay = play.state().wild.find(
    (c) => c.mood === "chaos" && c.cooldownTicks === 0 && c.x < 900 && Math.abs(c.y - 560) < 160,
  );
  if (inWay === undefined) break;
  play.meet(inWay.kind);
  play.battle(["run"]);
}
play.navigate({ x: 170, y: 560 });
play.leave({ x: -1, y: 0 }, "pass");
play.approach("pass-bus-stop");
play.talk("pass-bus-stop", [0]);
play.idle(60);
if (play.state().area !== "plaza") throw new Error("the bus didn't go home");
door("plaza", "bay-road", "lane");
for (let tries = 0; tries < 8 && !fizzyPup(); tries += 1) {
  door("lane", "plaza", "plaza");
  door("plaza", "bay-road", "lane");
}
if (!fizzyPup()) throw new Error("no pup on Sunberry Lane");

// The lane's pup: calmed, his tale, then a pat and a snack, from beside him so
// a watcher sees them both.
play.meet("pup");
play.battle([]);
const calmPup = presentCritters(world, play.state())
  .find((critter) => critter.kind.id === "pup" && critter.mood === "calm");
if (calmPup === undefined) throw new Error("no calm pup");
const pupTarget = `critter:${calmPup.key}`;
play.approach(pupTarget, "left");
play.talk(pupTarget);
play.talk(pupTarget, [0, 0]);
if (story("pup_friend") !== true) throw new Error("the pup isn't a friend");

// The flute calls him, and he follows.
play.flute([0]);
if (!party().includes("pond-pup")) throw new Error("the Pond Pup didn't come");

// A battle he sits out: if the lane has no chaos critter left, step out to the
// plaza and back for fresh open-world critters.
if (chaos() === 0) {
  door("lane", "plaza", "plaza");
  door("plaza", "bay-road", "lane");
}
if (!party().includes("pond-pup")) throw new Error("the Pond Pup didn't follow");
const foe = presentCritters(world, play.state()).find((critter) => critter.mood === "chaos");
if (foe === undefined) throw new Error("no open-world critter for battle");
play.meet(foe.kind.id);
play.battle([]);

// Back through the safe plaza to Meadow Park, where he swims out for the tin.
door("lane", "plaza", "plaza");
door("plaza", "park-path", "park");
const coins = play.state().coins;
play.approach("pond");
play.talk("pond", [0]);
if (story("pond_tin") !== true || play.state().coins !== coins + 12)
  throw new Error("no tin from the pond");

// And home again.
play.flute([0]);
if (party().includes("pond-pup")) throw new Error("the Pond Pup didn't go home");
const end = play.state();
console.error(`golden-flute: ${end.tick} ticks, ${play.script.length} segments, ` +
  `coins ${end.coins}, snacks ${end.snacks}, party ${party().join(",")}`);
console.log(JSON.stringify(play.script, null, 2));
