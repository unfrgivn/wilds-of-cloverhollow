#!/usr/bin/env bun
// Records the bus to Pinecone Pass (Milestone 20): the bay run
// (tests/sim/scripts/bay/bay.json), then west along the road into town, the
// plaza's stop to the pass, a look at the pass's sign, the lodge's porch,
// and the bus home.
//
//   bun tools/sim/record-bus.ts > tests/sim/scripts/bay/bus.json
import { readFileSync } from "node:fs";
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";
import { createRecorder } from "./recorder";

const { world, fixtures } = loadContent();
const fixture = fixtures.bay;
if (fixture === undefined) throw new Error("bay fixture missing");
const play = createRecorder(world, createState(world, fixture));
const path = "tests/sim/scripts/bay/bay.json";
for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path))
  for (let count = 0; count < segment.ticks; count += 1) play.tick(segment.frame);
// Up Cliffside Trail to Pinecone Pass (unlocks the pass Star Bus), then bus
// home to Cloverhollow, back up to the pass (rode_bus), and home again.
// First finish Bubblegum Bay's story beats (Ms. Coral + Starlight Island shells)
// so bay_trail_open unlocks Cliffside Trail, then calm Lookout Gull on the trail
// so gull_calmed opens Pinecone Pass.
const spawnOf = (area: string, name: string): { x: number; y: number } => {
  const spawn = world.areas[area]?.spawns[name];
  if (spawn === undefined) throw new Error(`no ${area}.${name} spawn`);
  return spawn;
};
const door = (area: string, spawn: string, to: string): void => {
  play.navigate(spawnOf(area, spawn), 8);
  play.through(to);
};
const shooNear = (radius = 1600): void => {
  for (let i = 0; i < 6; i += 1) {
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
const waitFade = (): void => {
  for (let count = 0; count < 90 && play.state().transition !== null; count += 1) play.idle(1);
  if (play.state().transition !== null) throw new Error("transition never finished");
};
play.approach("picnic");
play.talk("picnic");
play.meet("lifeguard");
play.battle(["cast", "soothe"]);
play.approach("critter:lifeguard");
play.talk("critter:lifeguard");
play.clear();
play.approach("dock-end");
play.talk("dock-end", [0]);
play.approach("palms");
play.talk("palms", [0]);
door("bay", "kelp-cove", "kelp-cove");
shooNear();
play.meet("harbor-master");
play.battle(["cast", "soothe"]);
play.approach("critter:harbor-master");
play.talk("critter:harbor-master");
shooNear();
door("kelp-cove", "bay", "bay");
shooNear();
play.navigate({ x: 1350, y: 690 }, 10);
play.face("up");
play.talk("bay-boats", [1]);
waitFade();
play.navigate({ x: 545, y: 520 }, 8);
play.face("up");
play.talk("island-shells", [0]);
play.navigate({ x: 255, y: 485 }, 10);
play.leave({ x: 0, y: -1 }, "grotto-entry");
play.navigate({ x: 430, y: 720 }, 8);
play.face("up");
play.press();
play.navigate({ x: 430, y: 805 }, 8);
play.face("up");
play.press();
play.navigate({ x: 1085, y: 750 }, 8);
play.face("down");
play.press();
play.navigate({ x: 1175, y: 750 }, 8);
play.face("down");
play.press();
play.idle(25);
play.navigate({ x: 752, y: 600 }, 10);
play.through("grotto-vault");
play.navigate({ x: 295, y: 760 }, 4);
play.navigate({ x: 295, y: 690 }, 2);
play.hold({ x: 1, y: 0 }, 15);
play.idle(60);
play.navigate({ x: 350, y: 800 }, 6);
play.navigate({ x: 1065, y: 855 }, 3);
play.hold({ x: 0, y: -1 }, 50);
play.navigate({ x: 1065, y: 855 }, 6);
play.navigate({ x: 1280, y: 855 }, 6);
play.navigate({ x: 1280, y: 815 }, 2);
play.hold({ x: -1, y: 0 }, 15);
play.idle(60);
play.navigate({ x: 1200, y: 750 }, 6);
play.navigate({ x: 750, y: 750 }, 6);
play.navigate({ x: 750, y: 695 }, 6);
play.face("up");
play.playBell(["up", "right", "down", "left"]);
play.navigate({ x: 750, y: 525 }, 10);
play.through("grotto-heart");
play.meet("glass-sculptor");
play.battle(["cast", "soothe"]);
play.approach("critter:glass-sculptor");
play.talk("critter:glass-sculptor");
play.approach("sea-glass-chorus-pearl");
play.talk("sea-glass-chorus-pearl");
door("grotto-heart", "grotto-vault", "grotto-vault");
door("grotto-vault", "grotto-entry", "grotto-entry");
door("grotto-entry", "island", "island");
play.navigate({ x: 405, y: 810 }, 8);
play.face("left");
play.talk("island-boat", [0]);
waitFade();
play.navigate({ x: 850, y: 1000 });
play.leave({ x: 0, y: 1 }, "trail");
play.navigate({ x: 1265, y: 560 });
play.idle(30);
for (let count = 0; count < 100 && play.state().battle === null; count += 1)
  play.hold({ x: 1, y: 0 }, 1);
if (play.state().battle?.critterId !== "gull") throw new Error("the gull didn't meet Fae");
play.battle(["cast"]);
play.navigate({ x: 150, y: 200 });
play.leave({ x: -1, y: 0 }, "pass");
if (play.state().area !== "pass") throw new Error("didn't reach the pass");
play.approach("pass-sign");
play.talk("pass-sign");
// Along to the lodge's porch, then down to the stop and home to town.
play.navigate({ x: 1180, y: 556 });
play.approach("pass-bus-stop");
play.talk("pass-bus-stop", [0]);
play.idle(60);
if (play.state().area !== "plaza") throw new Error("the bus didn't go home");
play.approach("npc:bus-stop");
play.talk("npc:bus-stop", [0]);
play.idle(60);
if (play.state().area !== "pass") throw new Error("the bus didn't go up to the pass");
play.approach("pass-bus-stop");
play.talk("pass-bus-stop", [0]);
play.idle(60);
const end = play.state();
if (end.area !== "plaza" || end.player.x !== 878 || end.player.y !== 985)
  throw new Error(`the bus didn't bring Fae home: ${end.area} ${JSON.stringify(end.player)}`);
console.error(`bus: ${end.tick} ticks, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
