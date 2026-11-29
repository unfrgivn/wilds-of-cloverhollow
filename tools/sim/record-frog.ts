#!/usr/bin/env bun
// Records the fountain frog's two battle outcomes from the plaza fixture
// (Milestone 9, re-recorded for RNG battles). Fae walks into the frog, then
// either calms him (`win`), or stalls with snacks/breaths/off-target recovers
// until both Fae and Maddie are tuckered out and rest (`rest`).
//
//   bun tools/sim/record-frog.ts win > tests/sim/scripts/plaza/frog-win.json
//   bun tools/sim/record-frog.ts rest > tests/sim/scripts/plaza/frog-rest.json
import { battleCommands, createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { createRecorder } from "./recorder";

const outcome = Bun.argv[2];
if (outcome !== "win" && outcome !== "rest") throw new Error("usage: record-frog.ts win|rest");
const { world, fixtures } = loadContent();
const fixture = fixtures.plaza;
if (fixture === undefined) throw new Error("plaza fixture missing");
const play = createRecorder(world, createState(world, fixture));
play.meet("fountain-frog");
if (outcome === "win") play.battle([]);
else {
  type RestAction = "attack" | "recover-fae" | "recover-mad" | "snack-fae" | "snack-mad";
  const restPlan: readonly RestAction[] = [
    "snack-fae", "recover-mad", "recover-mad", "recover-fae", "recover-mad",
    "recover-fae", "snack-mad", "recover-mad", "recover-fae", "recover-fae",
    "recover-fae", "recover-fae", "attack", "attack", "attack",
  ];
  let stepIndex = 0;
  let pendingTarget = 0;
  for (let count = 0; count < 4000 && play.state().battle !== null; count += 1) {
    const battle = play.state().battle;
    if (battle !== null && battle.phase === "command" && battle.revealed >= battle.message.length) {
      if (battle.allyTarget !== undefined) {
        if (battle.allyTarget.selected !== pendingTarget) {
          play.face("down");
          continue;
        }
        play.press();
        continue;
      }
      const act = restPlan[stepIndex] ?? "attack";
      const cmds = battleCommands(world, play.state());
      const wantId = act === "attack"
        ? (cmds.find((c) => (c.id === "soothe" || c.id === "play") && !c.disabled)?.id ?? "recover")
        : act.startsWith("snack")
          ? "snack"
          : "recover";
      pendingTarget = act.endsWith("-mad") ? 1 : 0;
      const pick = cmds.findIndex((c) => c.id === wantId && !c.disabled);
      if (pick < 0) throw new Error(`frog-rest: missing command ${wantId}`);
      if (battle.selected !== pick) {
        play.face("down");
        continue;
      }
      stepIndex += 1;
      play.press();
    } else {
      play.press();
    }
  }
  while (play.state().transition !== null) play.idle(1);
}
const end = play.state();
const frog = end.critters["fountain-frog"];
if (end.battle !== null || end.area !== "plaza")
  throw new Error("the battle didn't end in the plaza");
if (outcome === "win" && frog !== "calm") throw new Error("the frog isn't calm");
if (outcome === "rest" && (frog !== "chaos" || end.stickers.length > 0))
  throw new Error("Fae didn't rest with the frog still fizzy");
console.error(`frog-${outcome}: ${end.tick} ticks, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
