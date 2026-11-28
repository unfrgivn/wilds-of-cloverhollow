#!/usr/bin/env bun
// Records the way to Bubblegum Bay after chapter one (Milestone 19): chapter
// one's run (tests/sim/scripts/new-game/chapter-one.json, ending at the tree
// house), then out of Meadow Park, across the safe plaza, and down the east
// road (calming Sunberry Lane's open-world critters on the way), into the bay.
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
const path = "tests/sim/scripts/new-game/chapter-one.json";
for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path))
  for (let count = 0; count < segment.ticks; count += 1) play.tick(segment.frame);
play.navigate({ x: 760, y: 780 });
play.navigate({ x: 300, y: 925 });
play.leave({ x: 0, y: 1 }, "plaza");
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
for (const foe of [...play.state().wild]) {
  if (foe.mood === "chaos" && Math.hypot(foe.x - 140, foe.y - 205) < 900) {
    play.meet(foe.kind);
    play.battle(["run"]);
  }
}
play.navigate({ x: 2430, y: 480 });
play.leave({ x: 1, y: 0 }, "bay");
const end = play.state();
if (end.player.x !== 180 || end.player.y !== 545) throw new Error("not at the bay's road in");
console.error(`east-road: ${end.tick} ticks, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
