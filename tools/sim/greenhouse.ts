// Walks the greenhouse chain headless: the vines shut the hive corner, the sun blooms the bed,
// the bed's song wakes the bees, the corner opens, and the honey is paid once.
import {
  blankInput, createState, setInkVariables, step, type ActionFrame, type State,
} from "../../src/core";
import { loadContent } from "../../src/content/load";

const { world } = loadContent();
let state: State = createState(world, { area: "greenhouse", spawn: "door", seed: 1 });
state = { ...state, ink: setInkVariables(state.ink, { club_open: true, has_flute: true }) };
const heard: string[] = [];

function check(ok: boolean, what: string): void {
  if (!ok) throw new Error(`greenhouse sim: ${what} at (${state.player.x}, ${state.player.y})`);
}
function run(change: Partial<ActionFrame>, ticks = 1): void {
  for (let i = 0; i < ticks; i += 1) {
    state = step(world, state, { ...blankInput(), ...change }, { textSpeed: "instant" }).state;
  }
}
const press = (change: Partial<ActionFrame>): void => { run(change); run({}, 2); };
const confirm = (): void => press({ confirm: true });
function walk(axis: "x" | "y", target: number): void {
  for (let i = 0; i < 400 && Math.abs(target - state.player[axis]) > 2; i += 1) {
    const way = Math.sign(target - state.player[axis]);
    run({ move: axis === "x" ? { x: way, y: 0 } : { x: 0, y: way } });
  }
}
const face = (x: number): void => { run({ move: { x, y: 0 } }, 2); run({}); };
function listen(): string {
  const knot = state.dialogue?.knot ?? "";
  for (let i = 0; i < 40 && state.dialogue !== null; i += 1) {
    heard.push(state.dialogue.text);
    confirm();
  }
  return knot;
}
const song = (): void => {
  for (const choose of [0, 1, 2]) press({ choose });
};

// Shut: walking up at the hive stops at the vines.
walk("y", 590); walk("x", 860); walk("y", 760); walk("x", 960); walk("y", 560);
check(state.player.y > 625, "the vines did not stop Fae");

walk("x", 860); walk("y", 590); walk("x", 455); walk("y", 665);
walk("x", 560); walk("y", 635); face(-1); confirm(); confirm();
walk("y", 785); face(-1); confirm();
check(state.puzzles?.["greenhouse-sun"] === true, "the sun goal did not solve");
check(listen() === "greenhouse_sun_bloom", "the bloom was not remarked on");

walk("x", 420); face(-1); confirm();
check(state.puzzleArea?.fluteWheel !== undefined, "the bell did not open the wheel");
song();
check(state.puzzles?.["greenhouse-pollinate"] === true, "the song did not wake the bees");
check(state.dialogue === null, "the bees spoke over the wheel");
run({}, 40);
check(listen() === "greenhouse_bees_wake", "the bees were not remarked on");

const before = { coins: state.coins, snacks: state.snacks };
walk("x", 860); walk("y", 565); walk("x", 950); face(1); confirm();
check(listen() === "greenhouse_bee_hive", "the hive could not be reached");
check(state.coins === before.coins + 5 && state.snacks === before.snacks + 1, "no honey");
confirm(); listen();
check(state.coins === before.coins + 5, "the honey was paid twice");
console.log(`greenhouse chain: ok, ${heard.length} lines, tick ${state.tick}`);
