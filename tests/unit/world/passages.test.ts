import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/content/load";
import {
  blankInput, createState, step, HOP_TICKS, RIDE_TICKS, type Point, type State,
} from "../../../src/core";
import { branchSwing } from "../../../src/motion/branch-swing";
import { doorSwing, doorWalk } from "../../../src/motion/door-walk";
import {
  arriving, boarded, FAR, hopAboard, pulledAway, rowedOut,
} from "../../../src/motion/journey";

const { world, fixtures } = loadContent();
const fixture = fixtures["new-game"];
if (fixture === undefined) throw new Error("new-game fixture missing");

const leaving = (area: string, player: Point, transition: State["transition"]): State =>
  ({ ...createState(world, fixture), area, player, transition });
/** Every state from now until the passage is over. */
function through(first: State): State[] {
  const seen = [first]; let state = first;
  while (state.transition !== null && seen.length < 400) {
    state = step(world, state, blankInput()).state; seen.push(state);
  }
  return seen;
}

describe("getting from one place to another", () => {
  it("gives a ride time to pull away and come in, and a door none", () => {
    const at = { x: 1470, y: 560 }; const target = { area: "island", spawn: "pier" };
    const ride = through(leaving("bay", at, { target, phase: "out", elapsed: 0, by: "ride" }));
    expect(ride.filter(({ area }) => area === "bay")).toHaveLength(RIDE_TICKS);
    expect(ride.at(-1)?.area).toBe("island");
    const door = through(leaving("bay", at, { target, phase: "out", elapsed: 0 }));
    expect(door.length).toBeLessThan(ride.length / 2);
  });

  it("hops from stone to stone in the open and lands on the far bank", () => {
    const start = { x: 365, y: 575 }; const target = { area: "mist", spawn: "stones" };
    const seen = through(leaving("mist", start, { target, phase: "out", elapsed: 0, by: "hop" }));
    expect(seen).toHaveLength(HOP_TICKS + 1);
    const spots = seen.slice(0, -1).map((state) => branchSwing(world, state, 1, false)?.fae);
    const xs = spots.map((spot) => spot?.x ?? 0);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    // It touches down on each stone, and is well off the ground between them.
    for (const { x } of world.areas.mist?.puzzles?.steppingStones?.[0]?.stones ?? []) {
      expect(spots.some((spot) =>
        Math.abs((spot?.x ?? 0) - x) < 4 && (spot?.lift ?? 1) < 0.15)).toBe(true);
    }
    expect(Math.max(...spots.map((spot) => spot?.lift ?? 0))).toBeGreaterThan(0.4);
    const spawn = world.areas.mist?.spawns.stones;
    expect(seen.at(-1)?.player).toEqual({ x: spawn?.x, y: spawn?.y });
  });

  it("keeps walking through a door and in at the other side, unless motion is reduced", () => {
    const door = world.areas.plaza?.triggers.find(({ id }) => id === "market-door");
    if (door === undefined) throw new Error("market door missing");
    const out = { ...leaving("plaza", { x: 700, y: 352 },
      { target: door.target, phase: "out", elapsed: 0 }), facing: "up" } satisfies State;
    const seen = through(out).filter(({ transition }) => transition !== null);
    const far = seen.map((state) => {
      const { x, y } = doorWalk(world, state, 0, false) ?? { x: 0, y: 0 };
      return { area: state.area, by: Math.hypot(x, y) };
    });
    const going = far.filter(({ area }) => area === "plaza").map(({ by }) => by);
    const coming = far.filter(({ area }) => area === "market").map(({ by }) => by);
    expect(going).toEqual([...going].sort((a, b) => a - b));
    expect(going.at(-1)).toBeGreaterThan(20);
    expect(coming[0]).toBeGreaterThan(20);
    expect(coming).toEqual([...coming].sort((a, b) => b - a));
    expect(coming.at(-1)).toBeLessThan(6);
    expect(doorWalk(world, out, 0, true)).toBeNull();
  });

  it("swings the door she takes open ahead of her and shuts it behind her", () => {
    const door = world.areas.plaza?.triggers.find(({ id }) => id === "cafe-door");
    if (door === undefined) throw new Error("cafe door missing");
    const out = { ...leaving("plaza", { x: 1068, y: 390 },
      { target: door.target, phase: "out", elapsed: 0 }), facing: "up" } satisfies State;
    const seen = through(out).filter(({ transition }) => transition !== null);
    const swung = seen.map((state) => ({ area: state.area, ...doorSwing(world, state, 0, false) }));
    const going = swung.filter(({ area }) => area === "plaza");
    const coming = swung.filter(({ area }) => area === "cafe");
    expect(new Set(going.map(({ id }) => id))).toEqual(new Set(["cafe-door"]));
    expect(new Set(coming.map(({ id }) => id))).toEqual(new Set(["door"]));
    const opening = going.map(({ open }) => open ?? 0);
    expect(opening[0]).toBe(0);
    expect(opening).toEqual([...opening].sort((a, b) => a - b));
    // Wide before the picture is half gone.
    expect(opening[Math.ceil(world.tunables.doorFadeTicks / 2)]).toBe(1);
    const shutting = coming.map(({ open }) => open ?? 0);
    expect(shutting[0]).toBe(1);
    expect(shutting).toEqual([...shutting].sort((a, b) => b - a));
    expect(shutting.at(-1)).toBeLessThan(0.05);
    expect(doorSwing(world, out, 0, true)).toBeNull();
  });

  it("leaves every door alone on a ride, a hop and an ordinary step", () => {
    const target = { area: "island", spawn: "pier" };
    const at = { x: 1470, y: 560 };
    const ride = leaving("bay", at, { target, phase: "out", elapsed: 3, by: "ride" });
    expect(doorSwing(world, ride, 0, false)).toBeNull();
    expect(doorSwing(world, createState(world, fixture), 0, false)).toBeNull();
  });
});

describe("a ride's clock", () => {
  it("waits for the last rider, then only ever gets further away", () => {
    const riders = 5;
    expect(hopAboard(boarded(riders), riders - 1)).toEqual({ on: 1, lift: expect.closeTo(0, 5) });
    expect(pulledAway(-1)).toBe(0);
    expect(pulledAway(1)).toBeGreaterThan(pulledAway(0.5));
  });
  it("rows out to the cove and stays about there for as long as they look", () => {
    expect(rowedOut(0)).toBe(0); expect(rowedOut(2)).toBeGreaterThan(rowedOut(1));
    for (let t = 9; t < 90; t += 1) expect(Math.abs(rowedOut(t) - 13)).toBeLessThan(0.6);
  });
  it("is in before anybody hops off, all inside the time the rules allow", () => {
    expect(arriving(0, 5).off).toBe(FAR);
    for (let t = 0; t < 3; t += 0.05) {
      const { off, ashore } = arriving(t, 5); if (ashore >= 0) expect(off).toBeLessThan(0.05);
    }
    expect(arriving(3, 5).done).toBe(true);
  });
});
