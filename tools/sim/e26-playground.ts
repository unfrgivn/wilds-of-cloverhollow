import {
  blankInput,
  createState,
  isPuzzleSolved,
  pointInPolygon,
  sceneryArea,
  stableHash,
  step,
  type ActionFrame,
  type State,
} from "../../src/core";
import { loadContent } from "../../src/content/load";

const { world } = loadContent();
const none = blankInput();
const press = (partial: Partial<ActionFrame>): ActionFrame => ({ ...none, ...partial });

function assertInside(state: State, label: string): void {
  const area = world.areas[state.area];
  if (area === undefined) throw new Error(`${label}: unknown area ${state.area}`);
  const sc = sceneryArea(world, state.ink, area);
  if (!pointInPolygon(state.player, sc.walkable)) {
    throw new Error(`${label}: player left walkable floor at tick ${state.tick}`);
  }
}

function runPlaygroundJourney(): State {
  const playground = world.areas.playground!;
  const swing = playground.playground!.find((p) => p.id === "park-swing")!;
  const seesaw = playground.playground!.find((p) => p.id === "park-seesaw")!;
  const slide = playground.playground!.find((p) => p.id === "park-slide")!;
  const sandbox = playground.playground!.find((p) => p.id === "park-sandbox")!;

  let state: State = {
    ...createState(world, {
      area: "playground", spawn: "plaza-path", seed: 26, party: ["maddie", "sue"],
    }),
    player: { x: swing.x, y: swing.y + 30 },
    facing: "up",
  };
  // 1. Mount & pump swing set 3 times (unlocks childhood memory), then finish dialogue / dismount.
  state = step(world, state, press({ confirm: true })).state;
  for (let i = 0; i < 3 && state.playground?.active?.kind === "swing"; i += 1) {
    for (let t = 0; t < 10; t += 1) state = step(world, state, none).state;
    state = step(world, state, press({ confirm: true })).state;
  }
  if (state.dialogue?.knot !== "playground_swing_memory") {
    throw new Error("swing peak did not open playground_swing_memory");
  }
  for (let t = 0; t < 260 && state.dialogue !== null; t += 1) {
    state = step(world, state, press({ confirm: t % 2 === 0 })).state;
  }
  if (state.dialogue !== null) throw new Error("playground_swing_memory dialogue did not close");
  if (world.storyVariable(state.ink, "playground_swing_memory_seen") !== true) {
    throw new Error("playground_swing_memory_seen variable did not flip true");
  }
  state = step(world, state, none).state;
  assertInside(state, "after-swing");

  // 2. Step onto seesaw left seat -> auto-board with companion, bounce twice, dismount.
  state = { ...state, player: { x: seesaw.x - 74, y: seesaw.y }, facing: "right" };
  for (let t = 0; t < 18 && state.playground?.active === undefined; t += 1) {
    state = step(world, state, press({ move: { x: 1, y: 0 } })).state;
  }
  if (state.playground?.active?.kind !== "seesaw") throw new Error("seesaw auto-board failed");
  for (let t = 0; t < 20; t += 1) state = step(world, state, none).state;
  state = step(world, state, press({ confirm: true })).state;
  state = step(world, state, none).state;
  state = step(world, state, press({ cancel: true })).state;
  assertInside(state, "after-seesaw");

  // 3. Ride coral park slide to completion.
  state = { ...state, player: { x: slide.x - 24, y: slide.y + 10 }, facing: "right" };
  state = step(world, state, press({ confirm: true })).state;
  for (let t = 0; t < 64 && state.playground?.active !== undefined; t += 1) {
    state = step(world, state, none).state;
  }
  assertInside(state, "after-slide");

  // 4. Dig in Meadow Park sandbox for seeded shell treasure.
  state = { ...state, player: { x: sandbox.x, y: sandbox.y + 28 }, facing: "up" };
  state = step(world, state, press({ confirm: true })).state;
  for (let t = 0; t < 40 && state.playground?.active !== undefined; t += 1) {
    state = step(world, state, none).state;
  }
  if (state.coins <= 0) throw new Error("sandbox dig did not award coins");

  // 5. Solve Sunberry Lane crate + plate puzzle deterministically.
  let lane: State = {
    ...createState(world, { area: "lane", spawn: "plaza", seed: 26 }),
    coins: state.coins,
    player: { x: 1084, y: 840 },
    facing: "right",
  };
  for (let t = 0; t < 60; t += 1) {
    lane = step(world, lane, press({ move: { x: 1, y: 0 } })).state;
  }
  if (!isPuzzleSolved(world, lane, "lane-sunberry-cache")) {
    throw new Error("lane crate puzzle did not solve");
  }
  assertInside(lane, "after-lane-puzzle");
  return lane;
}

const first = runPlaygroundJourney();
const second = runPlaygroundJourney();
const hashA = stableHash(first);
const hashB = stableHash(second);
if (hashA !== hashB) {
  throw new Error(`Non-deterministic playground sim hash: ${hashA} !== ${hashB}`);
}
console.log(
  `e26-playground: tick ${first.tick}, coins ${first.coins}, ` +
  `lane-sunberry-cache=solved, deterministic (${hashA})`,
);
