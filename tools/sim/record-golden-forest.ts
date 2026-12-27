#!/usr/bin/env bun
// Records the golden path's forest link (Act 4): chains from golden-mist.json
// (ends in mist with seal_open = true), enters mist.root-arch into the 3-room
// Root Labyrinth & Enchanted Canopy dungeon (root-entry -> root_labyrinth_solved
// -> canopy-bridges -> canopy_lock_solved -> starlight-nexus -> calm Dreamweaver
// Stag setting starlight_nexus_cleared = true), steps through enchanted-arch
// into the Enchanted Forest, hears the lavender fairy's lore, inspects the
// fizzing Mystic Pond, and approaches the Ancient Tree (heard_wish = true).
//
//   bun tools/sim/record-golden-forest.ts > tests/sim/scripts/new-game/golden-forest.json
import { readFileSync } from "node:fs";
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";
import { createRecorder } from "./recorder";

const { world, fixtures } = loadContent();
const fixture = fixtures["new-game"];
if (fixture === undefined) throw new Error("new-game fixture missing");
const play = createRecorder(world, createState(world, fixture));
const path = "tests/sim/scripts/new-game/golden-mist.json";
for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path))
  for (let count = 0; count < segment.ticks; count += 1) play.tick(segment.frame);
if (play.state().area !== "mist" || world.storyVariable(play.state().ink, "seal_open") !== true)
  throw new Error("mist run did not leave the seal open");

// Act 4 Mandatory 3-Room Pre-Finale Dungeon: mist.root-arch -> root-entry ->
// canopy-bridges -> starlight-nexus (Dreamweaver Stag) -> enchanted!
play.navigate({ x: 1295, y: 770 }, 10);
play.leave({ x: 1, y: 0 }, "root-entry");
if (play.state().area !== "root-entry") throw new Error("didn't enter root-entry");

// Room 1: Woven Root Labyrinth (Lantern stones, Lasso boulder & mirrors, 4-note bell).
if (!play.state().lantern) play.lantern();
play.navigate({ x: 595, y: 665 }, 8);
play.navigate({ x: 785, y: 715 }, 6);
play.face("up");
play.lasso();
play.navigate({ x: 845, y: 785 }, 8);
play.navigate({ x: 760, y: 620 }, 6);
play.face("right");
play.lasso();
play.navigate({ x: 840, y: 855 }, 6);
play.face("right");
play.lasso();
play.navigate({ x: 965, y: 700 }, 6);
play.face("up");
play.playBell(["up", "right", "down", "left"]);
if (world.storyVariable(play.state().ink, "root_labyrinth_solved") !== true)
  throw new Error("root-entry labyrinth did not solve");
play.lantern();
play.navigate({ x: 1260, y: 400 }, 10);
play.leave({ x: 0, y: -1 }, "canopy-bridges");
if (play.state().area !== "canopy-bridges") throw new Error("didn't enter canopy-bridges");

// Room 2: Starlight Canopy Walk (Lasso swings, bridge lever, 4-party companion lock).
const shooMoths = (): void => {
  for (let i = 0; i < 6; i += 1) {
    const p = play.state().player;
    const foe = play.state().wild.find(
      (c) =>
        c.mood === "chaos" && c.cooldownTicks === 0 && Math.hypot(c.x - p.x, c.y - p.y) < 420,
    );
    if (foe === undefined) break;
    play.meet(foe.kind);
    play.battle(["run"]);
  }
};
play.navigate({ x: 430, y: 565 }, 6);
play.face("right");
play.lasso();
shooMoths();
play.navigate({ x: 1055, y: 710 }, 6);
play.face("right");
play.lasso();
shooMoths();
play.navigate({ x: 1350, y: 925 }, 8);
play.face("right");
play.lasso();
if (play.state().puzzles?.["canopy-bridge-lowered"] !== true)
  throw new Error("canopy bridge lever did not lower bridge");
shooMoths();
play.navigate({ x: 1055, y: 710 }, 10);
shooMoths();
play.navigate({ x: 755, y: 545 }, 6);
play.press(); // Sprout [maddie]
play.navigate({ x: 965, y: 545 }, 6);
play.press(); // Tide [sue]
play.navigate({ x: 755, y: 675 }, 6);
play.press(); // Pine [jordan]
shooMoths();
play.navigate({ x: 860, y: 610 }, 6);
play.idle(35); // Starlight [fae]
if (world.storyVariable(play.state().ink, "canopy_lock_solved") !== true)
  throw new Error("canopy-bridges four-seasons lock did not solve");
shooMoths();
play.navigate({ x: 1280, y: 340 }, 10);
play.leave({ x: 0, y: -1 }, "starlight-nexus");
if (play.state().area !== "starlight-nexus") throw new Error("didn't enter starlight-nexus");

// Room 3: Heartwood Sanctuary Gate -> calm Dreamweaver Stag (starlight_nexus_cleared).
play.meet("dream-stag");
play.battle(["juggle", "cast", "soothe"]);
if (play.state().critters["dream-stag"] !== "calm")
  throw new Error("Dreamweaver Stag not calmed");
play.approach("critter:dream-stag");
play.talk("critter:dream-stag");
if (world.storyVariable(play.state().ink, "starlight_nexus_cleared") !== true)
  throw new Error("starlight_nexus_cleared not set");
play.navigate({ x: 1185, y: 340 }, 10);
play.leave({ x: 0, y: -1 }, "enchanted");
if (play.state().area !== "enchanted") throw new Error("didn't enter Enchanted Forest");

// Enchanted Forest finale approach: lavender fairy -> Mystic Pond -> Ancient Tree.
play.approach("npc:fairy-lavender");
play.talk("npc:fairy-lavender");
play.approach("mystic-pond");
play.talk("mystic-pond");
play.approach("ancient-tree");
play.talk("ancient-tree");

const end = play.state();
if (end.area !== "enchanted" || end.dialogue !== null)
  throw new Error("forest run did not end in the forest with dialogue closed");
if (world.storyVariable(end.ink, "heard_wish") !== true)
  throw new Error("forest story did not advance");
console.error(`golden-forest: ${end.tick} ticks, ${play.script.length} segments, in ${end.area}`);
console.log(JSON.stringify(play.script, null, 2));
