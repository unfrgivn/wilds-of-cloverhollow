#!/usr/bin/env bun
// Records the golden path's lantern link (Act 3): chains from golden-lodge.json
// (Mrs. Flurry calmed, lodge open), exits to Pinecone Pass, explores Crystal
// Cavern (lights the glowing mural -> cavern_bridge_lit, lassos the golden star
// chime -> cavern_chime_rung), returns to Pinecone Pass, turns the lantern on,
// reads the lift-tower doodle, follows the paw prints to the old pine trail
// marker (now unlocked on calmed("lodge-keeper") and cavern_bridge_lit ->
// found_old_trail), and turns the lantern off.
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
  for (let i = 0; i < 4; i += 1) {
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

// Return to Pinecone Pass and read the glowing lift note + old pine trail marker.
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
