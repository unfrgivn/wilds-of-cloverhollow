#!/usr/bin/env bun
// Records the golden path's bay link (Act 2): chains from east-road.json,
// recruits Sue (sue_joined), calms Bay Bluebird and Ms. Coral (lifeguard),
// completes the coastal pirate treasure hunt (treasure_found), enters
// Whispering Kelp Cove and calms Captain Anchor (harbor-master), rows to
// Starlight Island for the 4-note seashell harmony (island_shells_solved),
// descends through the 3-room Sunken Sea-Glass Grotto (grotto-entry ->
// grotto-vault -> grotto-heart) to calm Sculptor Marina (glass-sculptor,
// flipping bay_trail_open = true), and rows cleanly back to Bubblegum Bay.
//
//   bun tools/sim/record-golden-bay.ts > tests/sim/scripts/new-game/golden-bay.json
import { readFileSync } from "node:fs";
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseScript } from "../../src/content/script";
import { createRecorder } from "./recorder";

const { world, fixtures } = loadContent();
const fixture = fixtures["new-game"];
if (fixture === undefined) throw new Error("new-game fixture missing");
const play = createRecorder(world, createState(world, fixture));
const path = "tests/sim/scripts/new-game/east-road.json";
for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path))
  for (let count = 0; count < segment.ticks; count += 1) play.tick(segment.frame);

const spawnOf = (area: string, name: string): { x: number; y: number } => {
  const spawn = world.areas[area]?.spawns[name];
  if (spawn === undefined) throw new Error(`no ${area}.${name} spawn`);
  return spawn;
};
const door = (area: string, spawn: string, to: string): void => {
  play.navigate(spawnOf(area, spawn), 8);
  play.through(to);
};
const shooNear = (radius = 450): void => {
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

play.approach("npc:sue");
play.talk("npc:sue", [0]);
for (let i = 0; i < 4; i += 1) {
  const blocker = play.state().wild.find(
    (c) =>
      c.kind !== "bluebird" &&
      c.mood === "chaos" &&
      c.cooldownTicks === 0 &&
      c.x > 1000 &&
      c.y < 600,
  );
  if (blocker === undefined) break;
  play.meet(blocker.kind);
  play.battle(["run"]);
}
play.meet("bluebird");
play.battle(["cast"]);
// Inspect the beach picnic to bring out Ms. Coral (lifeguard) and calm her.
play.approach("picnic");
play.talk("picnic");
play.meet("lifeguard");
play.battle(["cast", "soothe"]);
play.approach("critter:lifeguard");
play.talk("critter:lifeguard");
// Act 2 Coastal Pirate Treasure Hunt: lasso dock bottle -> dig between palms.
play.clear();
play.approach("dock-end");
play.talk("dock-end", [0]);
if (world.storyVariable(play.state().ink, "has_map") !== true)
  throw new Error("dock bottle did not give treasure map");
play.approach("palms");
play.talk("palms", [0]);
if (world.storyVariable(play.state().ink, "treasure_found") !== true)
  throw new Error("beach pirate treasure wasn't dug up");

// Act 2 Mandatory Boss: Captain Anchor in Whispering Kelp Cove.
door("bay", "kelp-cove", "kelp-cove");
if (play.state().area !== "kelp-cove") throw new Error("didn't enter kelp-cove");
shooNear(1600);
play.meet("harbor-master");
play.battle(["cast", "soothe"]);
if (play.state().critters["harbor-master"] !== "calm")
  throw new Error("Captain Anchor not calmed");
play.approach("critter:harbor-master");
play.talk("critter:harbor-master");
shooNear(1600);
door("kelp-cove", "bay", "bay");
shooNear(1600);

// Row out to Starlight Island, solve the 4-note seashell harmony.
play.navigate({ x: 1350, y: 690 }, 10);
play.face("up");
play.talk("bay-boats", [1]);
waitFade();
if (play.state().area !== "island") throw new Error("rowboat didn't carry Fae to island");
play.navigate({ x: 545, y: 520 }, 8);
play.face("up");
play.talk("island-shells", [0]);
if (world.storyVariable(play.state().ink, "island_shells_solved") !== true)
  throw new Error("Starlight Island seashell chime wasn't solved");

// Act 2 Mandatory 3-Room Dungeon: Sunken Sea-Glass Grotto -> calm Sculptor Marina.
play.navigate({ x: 255, y: 485 }, 10);
play.leave({ x: 0, y: -1 }, "grotto-entry");
if (play.state().area !== "grotto-entry") throw new Error("didn't enter grotto-entry");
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
if (world.storyVariable(play.state().ink, "grotto_entry_solved") !== true)
  throw new Error("grotto-entry gate did not unlock");
play.navigate({ x: 752, y: 600 }, 10);
play.through("grotto-vault");
if (play.state().area !== "grotto-vault") throw new Error("didn't enter grotto-vault");

// Slide west pearl boulder east onto vault-plate-west (560, 690).
play.navigate({ x: 295, y: 760 }, 4);
play.navigate({ x: 295, y: 690 }, 2);
play.hold({ x: 1, y: 0 }, 15);
play.idle(60);
// Push driftwood crate north out of east slide lane, then slide east pearl west.
play.navigate({ x: 350, y: 800 }, 6);
play.navigate({ x: 1065, y: 855 }, 3);
play.hold({ x: 0, y: -1 }, 50);
play.navigate({ x: 1065, y: 855 }, 6);
play.navigate({ x: 1280, y: 855 }, 6);
play.navigate({ x: 1280, y: 815 }, 2);
play.hold({ x: -1, y: 0 }, 15);
play.idle(60);
// Play 4-note seashell bell (Up, Right, Down, Left) at grotto-chime-bell.
play.navigate({ x: 1200, y: 750 }, 6);
play.navigate({ x: 750, y: 750 }, 6);
play.navigate({ x: 750, y: 695 }, 6);
play.face("up");
play.playBell(["up", "right", "down", "left"]);
if (world.storyVariable(play.state().ink, "grotto_vault_solved") !== true)
  throw new Error("grotto-vault did not unlock");
play.navigate({ x: 750, y: 525 }, 10);
play.through("grotto-heart");
if (play.state().area !== "grotto-heart") throw new Error("didn't enter grotto-heart");

play.meet("glass-sculptor");
play.battle(["cast", "soothe"]);
if (play.state().critters["glass-sculptor"] !== "calm")
  throw new Error("Sculptor Marina not calmed");
play.approach("critter:glass-sculptor");
play.talk("critter:glass-sculptor");
play.approach("sea-glass-chorus-pearl");
play.talk("sea-glass-chorus-pearl");
if (world.storyVariable(play.state().ink, "sea_glass_pearl") !== true)
  throw new Error("sea_glass_pearl not collected");

// Return through grotto -> Starlight Island -> row back to Bubblegum Bay.
door("grotto-heart", "grotto-vault", "grotto-vault");
door("grotto-vault", "grotto-entry", "grotto-entry");
door("grotto-entry", "island", "island");
play.navigate({ x: 405, y: 810 }, 8);
play.face("left");
play.talk("island-boat", [0]);
waitFade();

const end = play.state();
if (end.area !== "bay" ||
  end.party.map((member) => member.id).join(",") !== "sue,maddie" ||
  world.storyVariable(end.ink, "sue_joined") !== true ||
  !end.stickers.includes("bay-bluebird") ||
  end.critters.lifeguard !== "calm" ||
  end.critters["harbor-master"] !== "calm" ||
  end.critters["glass-sculptor"] !== "calm" ||
  world.storyVariable(end.ink, "treasure_found") !== true ||
  world.storyVariable(end.ink, "island_shells_solved") !== true ||
  world.storyVariable(end.ink, "bay_trail_open") !== true)
  throw new Error("the golden bay run didn't complete Bubblegum Bay and unlock Cliffside Trail");
console.error(`golden-bay: ${end.tick} ticks, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
