#!/usr/bin/env bun
// Records recurring critters (Milestone 28) & town safety: in Meadow Park, Fae
// calms the early-chaos pup (its sticker and 8 coins) and talks with it; she
// steps out to the plaza and back, and both Town Plaza and cleared Meadow Park
// stay safe (no critters respawn). Then she heads out to Clover Hills (open
// world outside town), where recurring critters keep rolling fresh on every
// return: calming 4 of the same open-world species pays coins every time, gives
// its sticker once, and the fourth remembers Fae and calms on touch (Milestone 51).
//
//   bun tools/sim/record-recurring.ts > tests/sim/scripts/park/recurring.json
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { createRecorder } from "./recorder";

const { world, fixtures } = loadContent();
const fixture = fixtures.park;
if (fixture === undefined) throw new Error("park fixture missing");
const play = createRecorder(world, createState(world, fixture));
const findWild = (kind: string): string => {
  const out = play.state().wild.find((critter) => critter.kind === kind);
  if (out === undefined) throw new Error(`no ${kind} out`);
  return `critter:wild:${out.den}`;
};

// 1. Calm Meadow Park's early-chaos pup and verify park stays safe afterward.
play.meet("pup");
play.battle([]);
play.approach(findWild("pup"));
play.talk(findWild("pup"));
play.navigate({ x: 300, y: 925 });
play.leave({ x: 0, y: 1 }, "plaza");
if (play.state().wild.length !== 0) throw new Error("plaza should be safe");
play.idle(1);
play.leave({ x: 0, y: 1 }, "park");
if (play.state().wild.length !== 0) throw new Error("cleared park should stay safe");

// 2. Head into Clover Hills (open world) where critters respawn on every return.
play.navigate({ x: 1300, y: 390 });
play.leave({ x: 0, y: -1 }, "hills");
const targetKind = play.state().wild.find((critter) => critter.den === 1)?.kind ?? "squirrel";

const bounceHills = (): void => {
  for (let tries = 0; tries < 10; tries += 1) {
    play.navigate({ x: 140, y: 620 });
    play.leave({ x: -1, y: 0 }, "park");
    if (play.state().wild.length !== 0) throw new Error("cleared park should remain safe");
    play.navigate({ x: 1300, y: 390 });
    play.leave({ x: 0, y: -1 }, "hills");
    if (play.state().wild.some((c) => c.kind === targetKind && c.mood === "chaos")) return;
  }
  throw new Error(`never rolled another ${targetKind} in hills`);
};

// Calm 4 of targetKind across 4 visits to hills; 4th remembers Fae on touch.
play.meet(targetKind);
play.battle([]);
play.approach(findWild(targetKind));
play.talk(findWild(targetKind));

bounceHills();
play.meet(targetKind);
play.battle([]);
play.approach(findWild(targetKind));
play.talk(findWild(targetKind));

bounceHills();
play.meet(targetKind);
play.battle([]);

bounceHills();
play.meet(targetKind);
if (play.state().battle?.phase !== "soothed")
  throw new Error(`the fourth ${targetKind} didn't know Fae`);
play.battle([]);

const end = play.state();
const targetSticker = world.critters[targetKind]?.sticker.id;
if (targetSticker === undefined) throw new Error(`missing sticker for ${targetKind}`);
if (
  end.calms.pup !== 1 ||
  end.calms[targetKind] !== 4 ||
  !end.stickers.includes("pond-pup") ||
  !end.stickers.includes(targetSticker)
) {
  throw new Error(
    `ended with ${end.coins} coins, stickers ${end.stickers.join(",")}, ` +
      `and calms ${JSON.stringify(end.calms)}`,
  );
}
console.error(
  `recurring (${targetKind}): ${end.tick} ticks, ` +
    `${play.script.length} segments, coins ${end.coins}`,
);
console.log(JSON.stringify(play.script, null, 2));
