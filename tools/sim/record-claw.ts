#!/usr/bin/env bun
// Records the claw machine (Milestone 44): from the arcade fixture, Mr. Pip is
// calmed, then two plays of the claw (3 tries per play, exiting on a win)
// cover every outcome:
//   Play 1 (2 coins): Try 1 stuck on the buried raccoon (stays open, 2 tries
//     left), Try 2 empty in the back corner (stays open, 1 try left), Try 3
//     wins the pup on top (exits with prize).
//   Play 2 (2 coins): Try 1 wins the cat (exits immediately with prize).
// Then the machine is looked at again, and Fae says not now.
//
//   bun tools/sim/record-claw.ts > tests/sim/scripts/arcade/claw.json
import { blankInput, createState, type ActionFrame, type HeapPlush } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { createRecorder } from "./recorder";

const { world, fixtures } = loadContent();
const fixture = fixtures.arcade;
if (fixture === undefined) throw new Error("arcade fixture missing");
const play = createRecorder(world, createState(world, fixture));
const claw = world.arcade.claw;
const held: ActionFrame = { ...blankInput(), confirm: true };
// Ticks spent reading a hint or a result before pressing on.
const reading = 30;
const plush = (prize: string): HeapPlush => {
  const found = claw.heap.find((item) => item.prize === prize);
  if (found === undefined) throw new Error(`the heap has no ${prize}`);
  return found;
};

play.meet("arcade-keeper");
play.battle(["juggle", "cast"]);
if (play.state().critters["arcade-keeper"] !== "calm") throw new Error("Mr. Pip isn't calm");

const openMachine = (): void => {
  play.approach("claw-machine");
  play.talk("claw-machine", [0]);
  const arcade = play.state().arcade;
  if (arcade?.game !== "claw" || arcade.phase !== "ready" || arcade.triesLeft !== claw.tries) {
    throw new Error("the claw machine didn't open with full tries");
  }
};

// One try, played like a reader: read the hint, then the first hold; read the
// next hint, then the second. The press that starts each hold doesn't move the
// claw; each tick held after it moves it one speed; the tick it's let go
// doesn't. Then wait for the result to type out, read it, and dismiss it.
const attempt = (
  target: { x: number; z: number },
  expected: string,
  remainingAfter: number | null,
): void => {
  const start = play.state().arcade;
  if (start?.game !== "claw" || start.phase !== "ready") {
    throw new Error("the claw machine isn't ready");
  }
  const slide = Math.ceil((target.x - claw.railLeft) / claw.speed);
  const push = Math.ceil((target.z - claw.depthFront) / claw.speed);
  play.idle(reading);
  for (let count = 0; count <= slide; count += 1) play.tick(held);
  play.idle(reading);
  for (let count = 0; count <= push; count += 1) play.tick(held);
  const typed = (): boolean => {
    const arcade = play.state().arcade;
    return arcade?.phase === "result" && arcade.revealed >= arcade.message.length;
  };
  for (let count = 0; count < 900 && !typed(); count += 1) play.idle(1);
  const result = play.state().arcade;
  if (result === null || !typed()) throw new Error("the claw never came back");
  if (result.message !== expected) throw new Error(`"${result.message}", not "${expected}"`);
  play.idle(reading);
  play.press();
  const after = play.state().arcade;
  if (remainingAfter === null) {
    if (after !== null) throw new Error("the result didn't close");
  } else {
    if (after?.game !== "claw" || after.phase !== "ready" || after.triesLeft !== remainingAfter) {
      throw new Error(
        `expected ready with ${remainingAfter} tries left, got ${after?.phase ?? "closed"}`,
      );
    }
  }
};

const name = (prize: string): string =>
  world.arcade.prizes.find((item) => item.id === prize)?.name ?? prize;
const won = (prize: string): string => claw.lines.won.replace("{prize}", name(prize));

// Play 1 (2 coins): Try 1 stuck on raccoon (2 left), Try 2 miss at back corner (1 left),
// Try 3 win pup.
openMachine();
attempt(plush("raccoon-plush"), claw.lines.stuck, 2);
attempt({ x: claw.railRight, z: claw.depthBack }, claw.lines.missed, 1);
attempt(plush("pup-plush"), won("pup-plush"), null);

// Play 2 (2 coins): Try 1 win cat (exits immediately).
openMachine();
attempt(plush("cat-plush"), won("cat-plush"), null);

play.approach("claw-machine");
play.talk("claw-machine", [1]);

const end = play.state();
if (JSON.stringify(end.prizes) !== JSON.stringify(["pup-plush", "cat-plush"]))
  throw new Error(`the prizes are ${JSON.stringify(end.prizes)}`);
if (end.arcade !== null || end.dialogue !== null) throw new Error("the run didn't end free");
console.error(`claw: ${end.tick} ticks, ${end.coins} coins, ${play.script.length} segments`);
console.log(JSON.stringify(play.script, null, 2));
