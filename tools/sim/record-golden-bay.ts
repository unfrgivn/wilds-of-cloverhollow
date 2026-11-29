#!/usr/bin/env bun
// Records the golden path's bay link (Act 2): the east road run
// (tests/sim/scripts/new-game/east-road.json, ending at the bay's road in),
// then down the dock to Sue (sue_joined), calming the fizzy bluebird with her
// Cast, inspecting the beach picnic and calming Ms. Coral (lifeguard), rowing
// out from bay-boats to Starlight Island to play the 4-note seashell harmony
// (island_shells_solved + bay_trail_open), and rowing cleanly back to the bay.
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
// Row out to Starlight Island, solve the 4-note seashell harmony, and row back.
play.navigate({ x: 1350, y: 690 }, 10);
play.face("up");
play.talk("bay-boats", [1]);
waitFade();
if (play.state().area !== "island") throw new Error("rowboat didn't carry Fae to island");
play.navigate({ x: 545, y: 520 }, 8);
play.face("up");
play.talk("island-shells", [0]);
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
  world.storyVariable(end.ink, "treasure_found") !== true ||
  world.storyVariable(end.ink, "island_shells_solved") !== true ||
  world.storyVariable(end.ink, "bay_trail_open") !== true)
  throw new Error("the golden bay run didn't complete Bubblegum Bay and unlock Cliffside Trail");
console.error(`golden-bay: ${end.tick} ticks, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
