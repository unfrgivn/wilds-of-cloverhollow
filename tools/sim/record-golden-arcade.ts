#!/usr/bin/env bun
// Records the golden path's arcade link (Act 1): chapter one's run
// (tests/sim/scripts/new-game/chapter-one.json, ending at the tree house with
// club_open and the note pointing straight to Cloverhollow Arcade), then out of
// Meadow Park across the safe plaza to the arcade door (now open on club_open),
// and Mr. Pip, the arcade keeper, under the chaos spell: calmed with Fae and
// Maddie, then a talk.
//
//   bun tools/sim/record-golden-arcade.ts > tests/sim/scripts/new-game/golden-arcade.json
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
if (world.storyVariable(play.state().ink, "club_open") !== true)
  throw new Error("chapter one didn't open the tree house");
// Out of Meadow Park back to the safe plaza, then up to the arcade door.
play.navigate({ x: 760, y: 780 });
play.navigate({ x: 300, y: 925 });
play.leave({ x: 0, y: 1 }, "plaza");
play.navigate({ x: 1412, y: 515 });
play.leave({ x: 0, y: -1 }, "arcade");
// Mr. Pip, under the spell: Fae + Maddie (Play + Soothe).
play.meet("arcade-keeper");
play.battle(["play"]);
play.approach("critter:arcade-keeper");
play.talk("critter:arcade-keeper");
const end = play.state();
if (end.critters["arcade-keeper"] !== "calm" || !end.stickers.includes("arcade-keeper"))
  throw new Error("Mr. Pip isn't calm");
console.error(`golden-arcade: ${end.tick} ticks, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
