#!/usr/bin/env bun
// Records the golden path's lantern link (Act 3): chains from golden-lodge.json
// (Mrs. Flurry calmed, lodge open), exits to Pinecone Pass, explores all 4 rooms
// of Crystal Cavern (cavern mural -> cavern_bridge_lit & star chime ->
// cavern-mirrors -> cavern_mirrors_solved -> cavern-resonance ->
// cavern_resonance_solved -> cavern-heart -> calm Quartz Guardian Stag & warp
// back to cavern), returns to Pinecone Pass, turns the lantern on, reads the
// lift-tower doodle, and inspects old_trail_marker (now unlocked on
// calmed("lodge-keeper") and cavern_bridge_lit and calmed("quartz-guardian") ->
// found_old_trail).
//
//   bun tools/sim/record-golden-lantern.ts > tests/sim/scripts/new-game/golden-lantern.json
import { readFileSync } from "node:fs";
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";
import { createRecorder } from "./recorder";

const { world, fixtures } = loadContent();
const fixture = fixtures["new-game"];
if (fixture === undefined) throw new Error("new-game fixture missing");
const play = createRecorder(world, createState(world, fixture));
const path = "tests/sim/scripts/new-game/golden-lodge.json";
for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path))
  for (let count = 0; count < segment.ticks; count += 1) play.tick(segment.frame);
if (world.storyVariable(play.state().ink, "has_lantern") !== true)
  throw new Error("lodge run didn't end with the lantern");
if (play.state().critters["lodge-keeper"] !== "calm")
  throw new Error("lodge run didn't calm Mrs. Flurry");

const spawnOf = (area: string, name: string): { x: number; y: number } => {
  const spawn = world.areas[area]?.spawns[name];
  if (spawn === undefined) throw new Error(`no ${area}.${name} spawn`);
  return spawn;
};
const shooAll = (): void => {
  for (let i = 0; i < 6; i += 1) {
    const blocker = play.state().wild.find((c) => c.mood === "chaos" && c.cooldownTicks === 0);
    if (blocker === undefined) break;
    play.meet(blocker.kind);
    play.battle(["run"]);
  }
};

// Exit Mountain Lodge back into Pinecone Pass, then enter Crystal Cavern.
play.navigate(spawnOf("lodge", "door"), 6);
play.through("pass");
shooAll();
play.navigate({ x: 830, y: 220 }, 8);
play.leave({ x: 0, y: -1 }, "cavern");
if (play.state().area !== "cavern") throw new Error("didn't enter Crystal Cavern");

// Shoo west bat, shine blacklight lantern on glowing mural -> cavern_bridge_lit.
const westBat = play.state().wild.find((c) => c.kind === "bat" && c.mood === "chaos");
if (westBat !== undefined) {
  play.meet("bat");
  play.battle(["run"]);
}
play.lantern();
play.approach("glow:cavern-mural-glow", "down");
play.talk("glow:cavern-mural-glow");
if (world.storyVariable(play.state().ink, "cavern_bridge_lit") !== true)
  throw new Error("mural didn't light Crystal Cavern stepping stones");
play.lantern();

// Cross stepping stones, shoo east mole if present, lasso golden star chime -> cavern_chime_rung.
play.navigate({ x: 1005, y: 560 }, 10);
const eastMole = play.state().wild.find((c) => c.kind === "crystal-mole" && c.mood === "chaos");
if (eastMole !== undefined) {
  play.meet("crystal-mole");
  play.battle(["run"]);
}
play.approach("star-chime", "down");
play.talk("star-chime", [0]);
if (world.storyVariable(play.state().ink, "cavern_chime_rung") !== true)
  throw new Error("star chime wasn't lassoed");

// Act 3 Mandatory Deep Crystal Cavern: Room 2 (cavern-mirrors) -> Room 3 (cavern-resonance)
// -> Room 4 (cavern-heart, Quartz Guardian Stag) -> crystal warp back to cavern!
play.navigate({ x: 1300, y: 455 }, 10);
play.leave({ x: 1, y: 0 }, "cavern-mirrors");
if (play.state().area !== "cavern-mirrors") throw new Error("didn't enter cavern-mirrors");
shooAll();
play.navigate({ x: 660, y: 470 }, 6);
play.face("down");
play.lasso();
play.navigate({ x: 990, y: 470 }, 6);
play.face("down");
play.lasso();
const rotateMirror = (x: number, y: number, times: number): void => {
  play.navigate({ x, y }, 6);
  play.face("up");
  for (let i = 0; i < times; i += 1) play.press();
};
rotateMirror(560, 595, 1); // west-1: ne -> se
rotateMirror(560, 755, 2); // west-2: sw -> ne
rotateMirror(1090, 595, 3); // east-1: nw -> sw
rotateMirror(1090, 755, 3); // east-2: ne -> nw
shooAll();
play.navigate({ x: 825, y: 560 }, 6);
play.lantern();
play.idle(5);
if (world.storyVariable(play.state().ink, "cavern_mirrors_solved") !== true)
  throw new Error("cavern-mirrors prisms did not solve");
play.lantern();
shooAll();
play.navigate({ x: 1235, y: 440 }, 10);
play.through("cavern-resonance");
if (play.state().area !== "cavern-resonance") throw new Error("didn't enter cavern-resonance");

// Room 3: 4-party companion lock, twin frost-quartz boulders, 5-note shrine bell.
play.navigate({ x: 350, y: 860 }, 6);
play.press();
play.navigate({ x: 430, y: 940 }, 6);
play.press();
play.navigate({ x: 510, y: 860 }, 6);
play.press();
play.navigate({ x: 590, y: 940 }, 6);
play.idle(35);
if (play.state().puzzles?.["cavern-resonance-party"] !== true)
  throw new Error("cavern-resonance 4-party lock did not solve");
play.navigate({ x: 685, y: 890 }, 4);
play.hold({ x: 1, y: 0 }, 15);
play.idle(50);
play.navigate({ x: 685, y: 965 }, 4);
play.hold({ x: 1, y: 0 }, 15);
play.idle(50);
play.navigate({ x: 750, y: 850 }, 8);
play.navigate({ x: 1120, y: 865 }, 6);
play.face("down");
play.playBell(["up", "right", "down", "left", "up"]);
if (world.storyVariable(play.state().ink, "cavern_resonance_solved") !== true)
  throw new Error("cavern-resonance vault did not solve");
play.navigate({ x: 1380, y: 915 }, 8);
play.through("cavern-heart");
if (play.state().area !== "cavern-heart") throw new Error("didn't enter cavern-heart");

// Room 4: Calm Quartz Guardian Stag and take crystal warp back to cavern.
play.meet("quartz-guardian");
play.battle(["juggle", "cast", "soothe"]);
if (play.state().critters["quartz-guardian"] !== "calm")
  throw new Error("Quartz Guardian Stag not calmed");
play.approach("critter:quartz-guardian");
play.talk("critter:quartz-guardian");
if (world.storyVariable(play.state().ink, "cavern_deep_cleared") !== true)
  throw new Error("cavern_deep_cleared not set");
play.approach("prism-tuning-fork");
play.talk("prism-tuning-fork");
if (world.storyVariable(play.state().ink, "prism_tuning_fork") !== true)
  throw new Error("prism_tuning_fork not collected");
play.navigate({ x: 1095, y: 425 }, 10);
play.through("cavern");
if (play.state().area !== "cavern") throw new Error("cavern warp didn't return to cavern");

// Return to Pinecone Pass and read the glowing lift note + old pine trail marker.
shooAll();
play.navigate({ x: 350, y: 810 }, 10);
play.leave({ x: 0, y: 1 }, "pass");
if (play.state().area !== "pass") throw new Error("didn't return to Pinecone Pass");
shooAll();

play.lantern();
play.approach("glow:lift-note");
play.talk("glow:lift-note");
for (const print of [{ x: 660, y: 760 }, { x: 580, y: 785 }, { x: 535, y: 805 }])
  play.navigate(print, 12);
play.approach("glow:old-trail-marker");
play.talk("glow:old-trail-marker");
play.lantern();
const end = play.state();
if (end.lantern || world.storyVariable(end.ink, "found_old_trail") !== true)
  throw new Error("the golden lantern run didn't find the old trail");
console.error(`golden-lantern: ${end.tick} ticks, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
