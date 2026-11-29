import {
  battleCommands,
  blankInput,
  createState,
  distanceToPolygon,
  pointInPolygon,
  stableHash,
  step,
  type ActionFrame,
  type Area,
  type Point,
  type World,
} from "../../src/core";
import { loadContent } from "../../src/content/load";

const base = loadContent().world;
const harness = base.areas.harness;
if (harness === undefined) throw new Error("missing harness");
const home = { x: 600, y: 900 };
const world: World = {
  ...base,
  areas: {
    ...base.areas,
    harness: {
      ...harness,
      recurring: { dens: [{ point: home, radius: 150, kinds: ["frog"], chance: 1 }] },
    },
  },
};
const press = (frame: Partial<ActionFrame>): ActionFrame => ({
  ...blankInput(),
  ...frame,
});
const valid = (point: Point, area: Area): boolean => {
  const radius = world.tunables.follow.radius - 0.01;
  return pointInPolygon(point, area.walkable) &&
    distanceToPolygon(point, area.walkable) >= radius &&
    area.blockers.every((blocker) =>
      !pointInPolygon(point, blocker) && distanceToPolygon(point, blocker) >= radius,
    );
};

const FACING_DIR: Readonly<Record<"up" | "down" | "left" | "right", Point>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const openNear = (
  origin: Point & { facing: "up" | "down" | "left" | "right" },
  area: Area,
  gap: number,
): Point => {
  const front = FACING_DIR[origin.facing];
  const dirs: readonly Point[] = [
    front,
    { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
    { x: 0.7071, y: 0.7071 }, { x: -0.7071, y: 0.7071 },
    { x: 0.7071, y: -0.7071 }, { x: -0.7071, y: -0.7071 },
  ];
  const radius = world.tunables.playerRadius;
  for (const dir of dirs) {
    const candidate = { x: origin.x + dir.x * gap, y: origin.y + dir.y * gap };
    if (
      pointInPolygon(candidate, area.walkable) &&
      distanceToPolygon(candidate, area.walkable) >= radius &&
      area.blockers.every(
        (blocker) =>
          !pointInPolygon(candidate, blocker) && distanceToPolygon(candidate, blocker) >= radius,
      )
    )
      return candidate;
  }
  throw new Error(`no open spot ${gap} from (${origin.x}, ${origin.y})`);
};

const scripted = (): string => {
  let state = createState(world, { area: "harness", spawn: "start", seed: 7 });
  const initial = state.wild[0];
  const startArea = world.areas[state.area];
  if (initial === undefined || startArea === undefined) throw new Error("roamer did not spawn");
  state = {
    ...state,
    player: openNear(initial, startArea, 120),
    wild: state.wild.map((critter, index) =>
      index === 0
        ? { ...critter, pauseTicks: Math.max(critter.pauseTicks, world.tunables.roam.noticeTicks) }
        : critter),
  };
  for (let tick = 0; tick < 200 && state.battle === null; tick += 1)
    state = step(world, state, blankInput()).state;
  if (state.battle === null) throw new Error("roamer did not start a battle");
  // Read up to the command prompt, typed out (a choice while it types is
  // ignored), then pick Run.
  const prompted = (): boolean => state.battle?.phase === "command" &&
    state.battle.revealed >= state.battle.message.length;
  for (let tick = 0; tick < 400 && !prompted(); tick += 1)
    state = step(world, state, press({ confirm: tick % 2 === 0 })).state;
  const run = battleCommands(world, state).findIndex((command) => command.id === "run");
  if (!prompted() || run < 0) throw new Error("roamer battle never offered Run");
  state = step(world, state, blankInput()).state;
  state = step(world, state, press({ choose: run })).state;
  if (state.battle?.phase !== "run") throw new Error("Run wasn't chosen");
  for (let tick = 0; tick < 400 && state.battle !== null; tick += 1)
    state = step(world, state, press({ confirm: tick % 2 === 0 })).state;
  if (state.battle !== null) throw new Error("roamer battle did not end");
  for (let tick = 0; tick < world.tunables.roam.cooldownTicks; tick += 1) {
    state = step(world, state, blankInput()).state;
    const area = world.areas[state.area];
    const roamer = state.wild[0];
    if (area === undefined || roamer === undefined || !valid(roamer, area))
      throw new Error(`roamer left floor at tick ${state.tick}`);
    if (state.battle !== null) throw new Error("roamer ignored cooldown");
  }
  return stableHash(state);
};

const first = scripted();
const second = scripted();
if (first !== second) throw new Error(`roam sim is not deterministic: ${first} != ${second}`);
console.log(`roam: ticked battle, run, cooldown, floor, deterministic (${first})`);
