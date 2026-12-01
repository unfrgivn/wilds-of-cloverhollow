import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { areaConnectionErrors, hiddenPositions } from "../../../src/content/area-checks";
import { completeSurfaceMaps, loadContent, parseArea } from "../../../src/content/load";
import {
  parsePropCatalogue,
  parsePropPlacements,
  placeProps,
  propRuleErrors,
  type PropCatalogue,
} from "../../../src/content/props";
import { parseScript } from "../../../src/content/script";
import { parseSurfaceMap } from "../../../src/content/surfaces";
import {
  battleCommands,
  battleView,
  blankInput,
  burstDamage,
  createState,
  critterSeesPlayer,
  currentLife,
  distance,
  distanceToPolygon,
  drainTicks,
  faeBox,
  firstTouch,
  frontEdge,
  isBehindFacing,
  levelForXp,
  nextRandom,
  pointInPolygon,
  propCovers,
  propCoversPoint,
  propState,
  propStateName,
  resolveCollision,
  resolveMove,
  sceneryArea,
  soundCues,
  stableHash,
  startBattle,
  statsForLevel,
  step,
  surfaceAt,
  targetInteractable,
  validResolved,
  type ActionFrame,
  type Area,
  type Direction,
  type Point,
  type Polygon,
  type State,
  type Surface,
  type SurfaceMap,
  type Wild,
  type World,
} from "../../../src/core";
import { createInkState, runInk } from "../../../src/core/ink";
import * as geometry from "../../../src/core/geometry";
import * as geometryPolygons from "../../../src/core/geometry-polygons";
import * as partyOrderMod from "../../../src/core/party-order";
import * as partySlotsMod from "../../../src/core/party-slots";
import * as roamMod from "../../../src/core/roam";
import * as roamStepMod from "../../../src/core/roam-step";
import { chunkGroups } from "../../../vite.config";
import {
  auditAreaNavigation,
  buildNavField,
  clearanceAt,
  findPath,
  gradientAt,
  nearestWalkablePoint,
  segmentWalkable,
} from "../../../src/core/nav";
import { screenToWorld, worldToScreen } from "../../../src/render/camera";
import { emitAmbushVfx } from "../../../src/render/battle-vfx-statuses";
import type { BattleVfxParticle } from "../../../src/render/battle-vfx";
import { createNavPathFollower, mergeNavSteerInput } from "../../../src/shell/nav-steer";
import {
  bindOverworldPointerSteer,
  type OverworldPointerEvent,
  type OverworldPointerTarget,
} from "../../../src/shell/overworld-pointer";
import { classifyBattlePopup, type BattlePopupSnapshot } from "../../../src/ui/battle-popups";

const content = loadContent();
const world = content.world;
const none = blankInput();

function rect(x0: number, y0: number, x1: number, y1: number): Polygon {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

function square(x: number, y: number, half: number): Polygon {
  return rect(x - half, y - half, x + half, y + half);
}

function makeTestArea(overrides: Partial<Area> = {}): Area {
  return {
    id: "test-arena",
    name: "Test Arena",
    width: 500,
    height: 300,
    walkable: rect(0, 0, 500, 300),
    blockers: [],
    glows: [],
    triggers: [],
    interactables: [],
    critters: [],
    npcs: [],
    props: [],
    atlases: [],
    spawns: { start: { x: 70, y: 150, facing: "right" } },
    ...overrides,
  };
}

function validPlayer(targetWorld: World, state: State): boolean {
  const area = targetWorld.areas[state.area];
  if (area === undefined) return false;
  return (
    pointInPolygon(state.player, area.walkable) &&
    distanceToPolygon(state.player, area.walkable) >= targetWorld.tunables.playerRadius - 0.01 &&
    sceneryArea(targetWorld, state.ink, area).blockers.every(
      (blocker) =>
        !pointInPolygon(state.player, blocker) &&
        distanceToPolygon(state.player, blocker) >= targetWorld.tunables.playerRadius - 0.01,
    )
  );
}

function runTicks(targetWorld: World, start: State, input: ActionFrame, ticks: number): State {
  let state = start;
  for (let i = 0; i < ticks; i += 1) state = step(targetWorld, state, input).state;
  return state;
}

describe("fixed-step timing and deterministic movement", () => {
  const harnessFixture = content.fixtures.harness;
  const harness = world.areas.harness;
  if (harnessFixture === undefined || harness === undefined) {
    throw new Error("harness content missing");
  }

  it("drains 60/30/120 Hz frames and caps hitches while keeping exact remainder", () => {
    const stepMs = 1000 / 60;
    expect(drainTicks(stepMs, stepMs, 5)).toEqual({ ticks: 1, remainingMs: 0 });
    expect(drainTicks(1000 / 30, stepMs, 5)).toEqual({ ticks: 2, remainingMs: 0 });
    const fast = drainTicks(1000 / 120, stepMs, 5);
    expect(fast.ticks).toBe(0);
    expect(fast.remainingMs).toBeCloseTo(1000 / 120);
    expect(drainTicks(250, stepMs, 5)).toEqual({ ticks: 5, remainingMs: 0 });
    const capped = drainTicks(5 * stepMs + 2, stepMs, 5);
    expect(capped.ticks).toBe(5);
    expect(capped.remainingMs).toBeCloseTo(2);
  });

  it("steps walk speed, counts resolved slide displacement, and emits button edges", () => {
    const walked = step(world, createState(world, harnessFixture), {
      ...none,
      move: { x: 1, y: 0 },
    });
    expect(walked.state.player.x).toBe(304);
    expect(walked.state.motion).toEqual({ distance: 4, moving: true });

    const wallStart: State = {
      ...createState(world, harnessFixture),
      player: { x: 820, y: 400 },
    };
    const slide = step(world, wallStart, { ...none, move: { x: 1, y: 1 } });
    const dx = slide.state.player.x - wallStart.player.x;
    const dy = slide.state.player.y - wallStart.player.y;
    expect(slide.state.motion.distance).toBeCloseTo(Math.hypot(dx, dy));
    expect(slide.state.motion.distance).toBeGreaterThan(0);

    const first = step(world, createState(world, harnessFixture), {
      ...none,
      move: { x: 1, y: 1 },
      confirm: true,
    });
    const second = step(world, first.state, { ...none, confirm: true });
    expect(first.state.facing).toBe("right");
    expect(first.events).toEqual([{ type: "button", button: "confirm" }]);
    expect(second.events).toEqual([]);
  });

  it("recovers from blockers, slides walls/corners, and checks non-rect approaches", () => {
    for (const blocker of harness.blockers) {
      const first = blocker[0];
      const opposite = blocker[2];
      if (first === undefined || opposite === undefined) throw new Error("bad blocker");
      const start: State = {
        ...createState(world, harnessFixture),
        player: { x: (first[0] + opposite[0]) / 2, y: (first[1] + opposite[1]) / 2 },
      };
      expect(validPlayer(world, step(world, start, none).state)).toBe(true);
    }

    const centre = { x: 1450, y: 735 };
    const directions: readonly Point[] = [
      { x: -1, y: -1 },
      { x: 0, y: -1 },
      { x: 1, y: -1 },
      { x: -1, y: 0 },
      { x: 1, y: 0 },
      { x: -1, y: 1 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ];
    for (const dir of directions) {
      const start: State = {
        ...createState(world, harnessFixture),
        player: { x: centre.x - dir.x * 80, y: centre.y - dir.y * 80 },
      };
      expect(validPlayer(world, runTicks(world, start, { ...none, move: dir }, 30))).toBe(true);
    }

    const wallSlide = runTicks(
      world,
      { ...createState(world, harnessFixture), player: { x: 820, y: 400 } },
      { ...none, move: { x: 1, y: 1 } },
      30,
    );
    expect(wallSlide.player.y).toBeGreaterThan(400);
    expect(validPlayer(world, wallSlide)).toBe(true);

    const convex = runTicks(
      world,
      createState(world, harnessFixture),
      { ...none, move: { x: -1, y: -1 } },
      300,
    );
    const concave = runTicks(
      world,
      { ...createState(world, harnessFixture), player: { x: 1000, y: 900 } },
      { ...none, move: { x: 1, y: 1 } },
      300,
    );
    expect(validPlayer(world, convex)).toBe(true);
    expect(validPlayer(world, concave)).toBe(true);
  });

  it("produces deterministic PRNG sequences and stable state hashes", () => {
    const first = nextRandom(createState(world, harnessFixture, 42));
    const second = nextRandom(first[1]);
    expect([first[0], second[0]]).toEqual([0.2523451747838408, 0.08812504541128874]);
    expect(stableHash({ a: 1, b: 2 })).toBe(stableHash({ b: 2, a: 1 }));
    expect(stableHash({ a: 1 })).not.toBe(stableHash({ a: 2 }));

    const runA = runTicks(
      world,
      createState(world, harnessFixture),
      { ...none, move: { x: 1, y: 1 } },
      100,
    );
    const runB = runTicks(
      world,
      createState(world, harnessFixture),
      { ...none, move: { x: 1, y: 1 } },
      100,
    );
    expect(stableHash(runA)).toBe(stableHash(runB));
    expect(() => createState(world, { area: "missing", spawn: "start" })).toThrow(/missing/);
  });
});

describe("door transitions, crossings, and locked doors", () => {
  const newGame = content.fixtures["new-game"];
  const woods = world.areas.woods;
  const woodsFixture = content.fixtures.woods;
  const bedroom = world.areas.bedroom;
  if (
    newGame === undefined ||
    woods === undefined ||
    woodsFixture === undefined ||
    bedroom === undefined
  ) {
    throw new Error("door/crossing content missing");
  }

  it("fires a door only on entering its trigger and finishes fade deterministically", () => {
    const start: State = { ...createState(world, newGame), player: { x: 525, y: 340 } };
    const outside = step(world, start, none).state;
    expect(outside.transition).toBeNull();
    const inside: State = { ...start, player: { x: 525, y: 300 } };
    expect(step(world, inside, none).state.transition).toBeNull();

    let state = runTicks(world, outside, { ...none, move: { x: 0, y: -1 } }, 2);
    expect(state.transition?.phase).toBe("out");
    state = runTicks(world, state, { ...none, move: { x: 1, y: 0 } }, world.tunables.doorFadeTicks);
    expect(state.area).toBe("kitchen");
    const stairs = world.areas.kitchen?.spawns.stairs;
    if (stairs === undefined) throw new Error("kitchen stairs spawn missing");
    expect(state.player).toEqual({ x: stairs.x, y: stairs.y });
    expect(state.facing).toBe(stairs.facing);
    expect(state.transition?.phase).toBe("in");
    state = runTicks(world, state, { ...none, move: { x: 1, y: 0 } }, world.tunables.doorFadeTicks);
    expect(state.transition).toBeNull();
    expect(state.player.x).toBe(stairs.x);
  });

  it("blocks closed crossings and opens them when their Ink variable becomes true", () => {
    const crossing: Polygon = [
      [1000, 450],
      [1020, 450],
      [1020, 600],
      [1000, 600],
    ];
    const withCrossing = (opens: string): Area => ({
      ...woods,
      crossings: [{ id: "creek", polygon: crossing, opens }],
    });
    const state = createState(world, woodsFixture);
    const closedArea = withCrossing("club_open");
    const openArea = withCrossing("maple_in_hall");
    expect(sceneryArea(world, state.ink, closedArea).blockers).toContain(crossing);
    expect(sceneryArea(world, state.ink, openArea).blockers).not.toContain(crossing);

    const start: State = { ...state, area: "woods", player: { x: 985, y: 520 } };
    const closedWorld: World = { ...world, areas: { ...world.areas, woods: closedArea } };
    const openWorld: World = { ...world, areas: { ...world.areas, woods: openArea } };
    const closed = step(closedWorld, start, { ...none, move: { x: 1, y: 0 } }).state;
    const open = step(openWorld, start, { ...none, move: { x: 1, y: 0 } }).state;
    expect(closed.player.x).toBeLessThan(1000);
    expect(open.player.x).toBeGreaterThan(closed.player.x);

    const eastSpawn = woods.spawns.east;
    if (eastSpawn === undefined) throw new Error("woods east spawn missing");
    const overlapErrors = areaConnectionErrors(
      {
        woods: {
          ...closedArea,
          spawns: { ...woods.spawns, bad: { ...eastSpawn, x: 1010, y: 520 } },
          triggers: [{ id: "door", polygon: crossing, target: { area: "woods", spawn: "east" } }],
        },
      },
      world.tunables,
      world.critters,
      world.party,
    );
    expect(overlapErrors).toContain("woods: spawn bad overlaps crossing creek");
    expect(overlapErrors).toContain("woods: crossing creek overlaps trigger door");

    expect(
      propRuleErrors({ woods: withCrossing("not_declared") }, (name) =>
        world.storyVariable(state.ink, name),
      ),
    ).toEqual(["woods: crossing creek reads undeclared Ink variable not_declared"]);

    const raw = {
      ...woods,
      props: [],
      crossings: [{ id: "creek", polygon: crossing, opens: "club_open" }],
    };
    expect(parseArea(raw, "woods.json").crossings).toHaveLength(1);
    expect(() =>
      parseArea({ ...raw, crossings: [raw.crossings[0], raw.crossings[0]] }, "woods.json"),
    ).toThrow("duplicate id");
  });

  it("gates a locked door behind its Ink variable and opens it once true", () => {
    const lockedWorld: World = {
      ...world,
      areas: {
        ...world.areas,
        bedroom: {
          ...bedroom,
          triggers: bedroom.triggers.map((trigger) =>
            trigger.id === "hall-door"
              ? { ...trigger, requires: { variable: "ate_breakfast", knot: "fridge" } }
              : trigger,
          ),
        },
      },
    };
    const closeDialogue = (start: State): State => {
      let next = start;
      for (let i = 0; i < 20 && next.dialogue !== null; i += 1) {
        next = step(lockedWorld, next, none).state;
        next = step(lockedWorld, next, { ...none, confirm: true }).state;
      }
      return next;
    };

    let state = runTicks(
      lockedWorld,
      createState(lockedWorld, newGame),
      { ...none, move: { x: 0, y: -1 } },
      30,
    );
    expect(state.area).toBe("bedroom");
    expect(state.transition).toBeNull();
    expect(state.dialogue?.knot).toBe("fridge");
    state = closeDialogue(state);
    state = runTicks(lockedWorld, state, { ...none, move: { x: 0, y: -1 } }, 20);
    expect(state.dialogue).toBeNull();
    state = runTicks(lockedWorld, state, { ...none, move: { x: 0, y: 1 } }, 15);
    state = runTicks(lockedWorld, state, { ...none, move: { x: 0, y: -1 } }, 20);
    expect(state.dialogue?.knot).toBe("fridge");

    const greeting = runInk(world.story, createInkState(world.story, 1), {
      type: "start",
      knot: "mom",
    });
    const ink = runInk(world.story, greeting.ink, { type: "choose", index: 0 }).ink;
    let unlocked: State = { ...createState(lockedWorld, newGame), ink };
    unlocked = runTicks(lockedWorld, unlocked, { ...none, move: { x: 0, y: -1 } }, 30);
    expect(unlocked.dialogue).toBeNull();
    unlocked = runTicks(lockedWorld, unlocked, none, 60);
    expect(unlocked.area).toBe("kitchen");
  });
});

describe("nav clearance, pathfinding, and click-to-steer", () => {
  const radius = 20;

  it("funnels off-center doorway approaches, avoids dead-center drift, and slides corners", () => {
    const doorway = makeTestArea({
      width: 400,
      height: 400,
      walkable: rect(0, 0, 400, 400),
      blockers: [rect(0, 180, 176, 220), rect(224, 180, 400, 220)],
    });
    let pos: Point = { x: 184, y: 260 };
    for (let i = 0; i < 50; i += 1) {
      pos = resolveMove(pos, { x: pos.x, y: pos.y - 4 }, doorway, radius);
      expect(validResolved(pos, doorway, radius)).toBe(true);
    }
    expect(pos.y).toBeLessThan(160);
    expect(pos.x).toBeGreaterThanOrEqual(195.5);
    expect(pos.x).toBeLessThanOrEqual(204.5);

    const wide = makeTestArea({
      width: 400,
      height: 400,
      walkable: rect(0, 0, 400, 400),
      blockers: [rect(120, 180, 280, 220)],
    });
    let centered: Point = { x: 200, y: 260 };
    for (let i = 0; i < 40; i += 1) {
      centered = resolveMove(centered, { x: centered.x, y: centered.y - 4 }, wide, radius);
      expect(validResolved(centered, wide, radius)).toBe(true);
    }
    expect(Math.abs(centered.x - 200)).toBeLessThan(0.01);

    const diagonal = makeTestArea({
      width: 400,
      height: 400,
      walkable: rect(0, 0, 400, 400),
      blockers: [
        [
          [40, 69],
          [300, 329],
          [270, 359],
          [10, 99],
        ],
        [
          [69, 40],
          [329, 300],
          [359, 270],
          [99, 10],
        ],
      ],
    });
    let diag: Point = { x: 140, y: 140 };
    for (let i = 0; i < 40; i += 1) {
      diag = resolveMove(diag, { x: diag.x + 4, y: diag.y }, diagonal, radius);
      expect(validResolved(diag, diagonal, radius)).toBe(true);
    }
    expect(diag.x).toBeGreaterThan(210);
    expect(diag.y).toBeGreaterThan(210);

    const acute = makeTestArea({
      width: 400,
      height: 400,
      walkable: [
        [40, 100],
        [360, 200],
        [40, 300],
      ],
    });
    let vpos: Point = { x: 290, y: 200 };
    for (let i = 0; i < 30; i += 1) {
      vpos = resolveMove(vpos, { x: vpos.x - 2, y: vpos.y - 3.5 }, acute, radius);
      expect(validResolved(vpos, acute, radius)).toBe(true);
    }
    expect(vpos.x).toBeLessThan(230);
  });

  it("computes signed clearance, gradients, clearance-weighted paths, and audit reports", () => {
    const corridor = makeTestArea({
      width: 400,
      height: 360,
      walkable: rect(20, 100, 380, 260),
      spawns: { start: { x: 200, y: 180, facing: "right" } },
    });
    const field = buildNavField(corridor, radius);
    expect(clearanceAt(field, { x: 200, y: 180 })).toBeCloseTo(80, 1);
    expect(clearanceAt(field, { x: 200, y: 80 })).toBeCloseTo(-20, 1);
    expect(gradientAt(field, { x: 200, y: 125 }).y).toBeGreaterThan(0.95);
    expect(gradientAt(field, { x: 200, y: 180 })).toEqual({ x: 0, y: 0 });
    expect(nearestWalkablePoint(field, { x: 200, y: 95 })).toEqual({ x: 200, y: 120 });
    expect(nearestWalkablePoint(field, { x: 200, y: 10 }, 4)).toBeNull();

    const shifted = makeTestArea({
      blockers: [rect(190, 120, 310, 250)],
      spawns: { start: { x: 70, y: 185, facing: "right" } },
    });
    const shiftedField = buildNavField(shifted, radius);
    const path = findPath(shiftedField, { x: 70, y: 185 }, { x: 430, y: 185 });
    expect(path.length).toBeGreaterThan(1);
    expect(path.slice(0, -1).some((p) => p.y < 120)).toBe(true);
    let prev: Point = { x: 70, y: 185 };
    for (const wp of path) {
      expect(segmentWalkable(shiftedField, prev, wp, radius)).toBe(true);
      prev = wp;
    }

    const split = makeTestArea({ blockers: [rect(230, 0, 270, 300)] });
    expect(findPath(buildNavField(split, radius), { x: 80, y: 150 }, { x: 440, y: 150 })).toEqual(
      [],
    );

    const audited = makeTestArea({
      id: "synthetic-audit",
      blockers: [rect(320, 0, 360, 300), rect(140, 0, 180, 120), rect(140, 172, 180, 270)],
    });
    const report = auditAreaNavigation(audited, radius);
    expect(report.freeCells).toBe(report.reachableCells + report.unreachableCells);
    expect(report.unreachableClusters).toHaveLength(1);
    expect(report.tightCells).toBeGreaterThan(0);
    expect(report.falseGapCells).toBeGreaterThan(0);
  });

  it("walks nav paths around blockers, rebuilds on crossing open, and cancels cleanly", () => {
    const vars: Record<string, boolean> = { bridge_open: false };
    const obstacle = rect(210, 100, 290, 200);
    const arena = makeTestArea({ blockers: [obstacle] });
    const testWorld: World = {
      ...world,
      areas: { ...world.areas, [arena.id]: arena },
      storyVariable: (_ink, name) => vars[name] ?? false,
    };
    const initial = createState(testWorld, { area: arena.id, spawn: "start" }, 1);
    const follower = createNavPathFollower(testWorld);
    const goal: Point = { x: 430, y: 150 };
    expect(follower.setTarget(initial, goal)).toBe(true);

    let state = initial;
    let ticks = 0;
    while (follower.snapshot() !== null && ticks < 300) {
      const move = follower.stepMove(state);
      if (move.x === 0 && move.y === 0) break;
      state = step(testWorld, state, { ...none, move }).state;
      expect(validResolved(state.player, arena, testWorld.tunables.playerRadius)).toBe(true);
      ticks += 1;
    }
    expect(follower.snapshot()).toBeNull();
    expect(distance(state.player, goal)).toBeLessThanOrEqual(8.5);

    // Final-18 ramp and 24-tick stall cancellation
    const openArena = makeTestArea({ id: "open-arena" });
    const openWorld: World = {
      ...testWorld,
      areas: { ...testWorld.areas, [openArena.id]: openArena },
    };
    const openStart = createState(openWorld, { area: openArena.id, spawn: "start" }, 1);
    const rampFollower = createNavPathFollower(openWorld);
    expect(rampFollower.setTarget(openStart, { x: 200, y: 150 })).toBe(true);
    const nearMove = rampFollower.stepMove({ ...openStart, player: { x: 187, y: 150 } });
    expect(Math.hypot(nearMove.x, nearMove.y)).toBeLessThan(1);
    expect(rampFollower.stepMove({ ...openStart, player: { x: 193, y: 150 } })).toEqual({
      x: 0,
      y: 0,
    });

    expect(rampFollower.setTarget(openStart, { x: 400, y: 150 })).toBe(true);
    for (let i = 0; i < 23; i += 1) rampFollower.stepMove(openStart);
    expect(rampFollower.stepMove(openStart)).toEqual({ x: 0, y: 0 });
    expect(rampFollower.snapshot()).toBeNull();

    // Crossing open invalidates cached NavField
    const bridgeArena = makeTestArea({
      id: "bridge-arena",
      crossings: [{ id: "bridge", polygon: rect(230, 0, 270, 300), opens: "bridge_open" }],
    });
    const bridgeWorld: World = {
      ...testWorld,
      areas: { ...testWorld.areas, [bridgeArena.id]: bridgeArena },
    };
    const bridgeState = createState(bridgeWorld, { area: bridgeArena.id, spawn: "start" }, 1);
    const bridgeFollower = createNavPathFollower(bridgeWorld);
    const f1 = bridgeFollower.getField(bridgeState);
    expect(bridgeFollower.getField(bridgeState)).toBe(f1);
    expect(bridgeFollower.setTarget(bridgeState, { x: 420, y: 150 })).toBe(false);
    vars.bridge_open = true;
    expect(bridgeFollower.getField(bridgeState)).not.toBe(f1);
    expect(bridgeFollower.setTarget(bridgeState, { x: 420, y: 150 })).toBe(true);

    // mergeNavSteerInput yields to manual input, buttons, pointer hold, or blocked steer
    expect(
      mergeNavSteerInput(none, false, true, bridgeFollower, bridgeState).move.x,
    ).toBeGreaterThan(0.9);
    const manual = { ...none, move: { x: -1, y: 0 } };
    expect(mergeNavSteerInput(manual, false, true, bridgeFollower, bridgeState).move).toEqual({
      x: -1,
      y: 0,
    });
    expect(bridgeFollower.snapshot()).toBeNull();
  });

  it("distinguishes near-player vs ground taps and round-trips screenToWorld", () => {
    const listeners: Record<string, ((e: OverworldPointerEvent) => void)[]> = {};
    const canvas: OverworldPointerTarget = {
      addEventListener: (type, fn) => {
        const list = listeners[type] ?? [];
        list.push(fn);
        listeners[type] = list;
      },
      setPointerCapture: () => undefined,
    };
    const emit = (type: string, overrides: Partial<OverworldPointerEvent>): void => {
      const event: OverworldPointerEvent = {
        pointerId: 1,
        pointerType: "mouse",
        button: 0,
        clientX: 0,
        clientY: 0,
        preventDefault: () => undefined,
        ...overrides,
      };
      for (const fn of listeners[type] ?? []) fn(event);
    };

    let clock = 1000;
    let nearTaps = 0;
    const groundTaps: Point[] = [];
    bindOverworldPointerSteer({
      canvas,
      canSteer: () => true,
      playerScreen: () => ({ x: 640, y: 360 }),
      onMove: () => undefined,
      onTapNearPlayer: () => {
        nearTaps += 1;
      },
      onTapGround: (pt) => {
        groundTaps.push(pt);
      },
      now: () => clock,
    });

    emit("pointerdown", { pointerId: 1, clientX: 660, clientY: 380 });
    clock += 60;
    emit("pointerup", { pointerId: 1, clientX: 664, clientY: 382 });
    expect(nearTaps).toBe(1);
    expect(groundTaps).toEqual([]);

    emit("pointerdown", { pointerId: 2, clientX: 900, clientY: 420 });
    clock += 70;
    emit("pointerup", { pointerId: 2, clientX: 904, clientY: 423 });
    expect(groundTaps).toEqual([{ x: 904, y: 423 }]);

    emit("pointerdown", { pointerId: 3, clientX: 900, clientY: 420 });
    clock += 350;
    emit("pointerup", { pointerId: 3, clientX: 900, clientY: 420 });
    expect(groundTaps).toHaveLength(1);

    const worldPt: Point = { x: 512.5, y: 344.25 };
    const camera: Point = { x: 145, y: 82 };
    const screenPt = worldToScreen(worldPt, camera, 1280, 720, 1440, 900);
    const roundTrip = screenToWorld(screenPt, camera, 1280, 720, 1440, 900);
    expect(roundTrip.x).toBeCloseTo(worldPt.x, 6);
    expect(roundTrip.y).toBeCloseTo(worldPt.y, 6);
  });
});

describe("dynamic prop footprints, sorting, and rules", () => {
  const plaza = world.areas.plaza;
  const harness = world.areas.harness;
  const plazaFixture = content.fixtures.plaza;
  if (plaza === undefined || harness === undefined || plazaFixture === undefined) {
    throw new Error("prop content missing");
  }
  const fresh = createState(world, plazaFixture);
  const silhouette = { left: -30, step: 5, columns: Array.from({ length: 8 }, () => "-60 0") };
    const rawSilhouette = {
      left: -50,
      step: 5,
      columns: Array.from({ length: 20 }, () => "-120 0"),
    };
    const catalogue: PropCatalogue = parsePropCatalogue(
    {
      atlases: ["assets/areas/test/props-0.json"],
      props: {
        crate: {
          canopy: false,
          painted: false,
          home: [100, 100],
          states: {
            default: { frame: "crate", shadow: null, footprint: [square(0, -10, 10)], silhouette },
            smashed: { frame: "crate-smashed", shadow: null, footprint: [], silhouette },
            flat: { frame: "crate-flat", shadow: null, footprint: [], silhouette, flat: true },
          },
        },
        arch: {
          canopy: false,
          painted: true,
          home: [300, 300],
          states: {
            default: {
              frame: "arch",
              shadow: null,
              silhouette: rawSilhouette,
              footprint: [square(-40, -5, 5), square(40, -45, 5)],
            },
          },
        },
      },
    },
    "test.json",
  );
  const place = (props: unknown): Area["props"] =>
    placeProps(parsePropPlacements(props, "test.json"), catalogue, "test.json");

  it("places mirrored props, evaluates Ink state rules, and handles flat vs solid states", () => {
    const [crate] = place([{ id: "a", prop: "crate", x: 500, y: 400 }]);
    const [flipped] = place([{ id: "b", prop: "crate", x: 500, y: 400, flip: true }]);
    expect(crate?.states.default?.footprint).toEqual([square(500, 390, 10)]);
    expect(flipped?.states.default?.silhouette.left).toBe(490);

    const [ruled] = place([
      {
        id: "a",
        prop: "crate",
        x: 0,
        y: 0,
        rules: [
          { state: "smashed", while: "club_open" },
          { state: "smashed", while: "maple_in_hall" },
        ],
      },
    ]);
    const [flat] = place([
      {
        id: "f",
        prop: "crate",
        x: 100,
        y: 100,
        rules: [{ state: "flat", while: "maple_in_hall" }],
      },
    ]);
    if (ruled === undefined || flat === undefined) throw new Error("placed props missing");
    expect(propStateName(world, fresh.ink, ruled)).toBe("smashed");
    expect(propState(world, fresh.ink, ruled).footprint).toEqual([]);

    const flatState = propState(world, fresh.ink, flat);
    expect(flatState.flat).toBe(true);
    expect(propCovers(flatState, { x: 100, y: 100 }, faeBox)).toBe(0);
    expect(hiddenPositions({ ...harness, props: [flat] }, world.tunables.playerRadius)).toEqual([]);

    const solidArea: Area = {
      ...harness,
      props: place([{ id: "a", prop: "crate", x: 400, y: 400 }]),
    };
    const pushed = resolveCollision(
      { x: 400, y: 390 },
      sceneryArea(world, fresh.ink, solidArea),
      20,
    );
    expect(distanceToPolygon(pushed, square(400, 390, 10))).toBeGreaterThanOrEqual(19.99);
    expect(sceneryArea(world, fresh.ink, harness)).toBe(harness);
  });

  it("computes front edges, column coverage, and plaza bench collision", () => {
    const front = frontEdge([square(10, 10, 5), square(40, 30, 5)], 0, 10, 7, 99);
    expect(front.ys).toEqual([15, 15, 25, 35, 35, 35, 35]);

    const [arch] = place([{ id: "a", prop: "arch", x: 300, y: 300 }]);
    const archState = arch?.states.default;
    if (archState === undefined) throw new Error("arch missing");
    expect(propCoversPoint(archState, { x: 260, y: 290 }, { x: 260, y: 250 })).toBe(true);
    expect(propCoversPoint(archState, { x: 260, y: 305 }, { x: 260, y: 250 })).toBe(false);
    expect(propCovers(archState, { x: 300, y: 250 }, faeBox)).toBeGreaterThan(0.25);
    expect(propCovers(archState, { x: 300, y: 320 }, faeBox)).toBe(0);

    const bench = plaza.props.find((p) => p.id === "bench-south");
    const footprint = bench?.states.default?.footprint[0];
    if (footprint === undefined) throw new Error("bench-south missing");
    const walked = runTicks(
      world,
      { ...fresh, player: { x: 877, y: 830 } },
      { ...none, move: { x: 0, y: -1 } },
      60,
    );
    expect(distanceToPolygon(walked.player, footprint)).toBeGreaterThanOrEqual(
      world.tunables.playerRadius - 0.01,
    );
  });

  it("validates prop catalogues, placements, and undeclared Ink rules", () => {
    expect(() => place([{ id: "a", prop: "barrel", x: 0, y: 0 }])).toThrow("unknown prop");
    expect(() => place([{ id: "a", prop: "crate", x: 0, y: 0, state: "burnt" }])).toThrow(
      "no state burnt",
    );
    expect(() => place([{ id: "a", prop: "arch", x: 301, y: 300 }])).toThrow("must stay");
    const ruled: Area = {
      ...harness,
      props: place([
        {
          id: "a",
          prop: "crate",
          x: 0,
          y: 0,
          rules: [{ state: "smashed", while: "no_such_flag" }],
        },
      ]),
    };
    expect(propRuleErrors({ harness: ruled }, (n) => world.storyVariable(fresh.ink, n))).toEqual([
      "harness: prop a reads undeclared Ink variable no_such_flag",
    ]);
  });
});

describe("surface maps and footstep transitions", () => {
  const { areas, surfaces } = world;

  function areaOf(id: string): Area {
    const area = areas[id];
    if (area === undefined) throw new Error(`no area ${id}`);
    return area;
  }
  function mapOf(id: string): SurfaceMap {
    const map = surfaces[id];
    if (map === undefined) throw new Error(`no surface map ${id}`);
    return map;
  }
  function spawn(area: string, name: string): Point {
    const pt = areaOf(area).spawns[name];
    if (pt === undefined) throw new Error(`no spawn ${area}.${name}`);
    return pt;
  }
  function npcPoint(area: string, id: string): Point {
    const npc = areaOf(area).npcs.find((n) => n.id === id);
    if (npc === undefined) throw new Error(`no npc ${area}.${id}`);
    return npc.point;
  }
  function polygonArea(poly: Polygon): number {
    let twice = 0;
    poly.forEach(([x, y], index) => {
      const [nx, ny] = poly[(index + 1) % poly.length] ?? [x, y];
      twice += x * ny - nx * y;
    });
    return Math.abs(twice) / 2;
  }

    const samples: readonly { area: string; label: string; point: Point; surface: Surface }[] = [
    {
      area: "bay",
      label: "plaza-road arrival",
      point: spawn("bay", "plaza-road"),
      surface: "sand",
    },
    { area: "bay", label: "Sue on dock", point: npcPoint("bay", "sue"), surface: "wood" },
    {
      area: "kitchen",
      label: "Oliver on rug",
      point: npcPoint("kitchen", "oliver"),
      surface: "carpet",
    },
    { area: "kitchen", label: "Mom on wood", point: npcPoint("kitchen", "mom"), surface: "wood" },
    { area: "pass", label: "bus stone pad", point: spawn("pass", "bus"), surface: "stone" },
    { area: "pass", label: "Jordan on snow", point: npcPoint("pass", "jordan"), surface: "snow" },
    { area: "trail", label: "pass entry snow", point: spawn("trail", "pass"), surface: "snow" },
    { area: "trail", label: "bay entry sand", point: spawn("trail", "bay"), surface: "sand" },
    { area: "plaza", label: "fountain stone", point: spawn("plaza", "fountain"), surface: "stone" },
    { area: "gym", label: "Coach on court", point: npcPoint("gym", "coach"), surface: "wood" },
    { area: "parlor", label: "checkered tile", point: spawn("parlor", "door"), surface: "tile" },
    { area: "summit", label: "snow clearing", point: spawn("summit", "lift-top"), surface: "snow" },
    { area: "island", label: "landing beach", point: spawn("island", "pier"), surface: "sand" },
    { area: "island", label: "clover meadow", point: { x: 820, y: 580 }, surface: "grass" },
  ];

  it.each(samples)("$area: $label is $surface", ({ area, point, surface }) => {
    expect(surfaceAt(mapOf(area), point)).toBe(surface);
  });

  it("keeps carpet rugs bounded, aligns crossings, and rejects invalid surface maps", () => {
    for (const area of Object.values(areas)) {
      const map = mapOf(area.id);
      for (const region of map.regions) {
        if (region.surface !== "carpet") continue;
        const share = polygonArea(region.polygon) / polygonArea(area.walkable);
        const limit = area.id === "jordan-cabin" ? 0.38 : 0.25;
        expect(share, `${area.id} rug share`).toBeLessThan(limit);
        expect(map.default).not.toBe("carpet");
      }
      for (const crossing of area.crossings ?? []) {
        const centroid = crossing.polygon.reduce(
          (sum, [x, y]) => ({
            x: sum.x + x / crossing.polygon.length,
            y: sum.y + y / crossing.polygon.length,
          }),
          { x: 0, y: 0 },
        );
        const expected = area.id === "cavern" && crossing.id === "spring" ? "stone" : "wood";
        expect(surfaceAt(map, centroid), `${area.id} ${crossing.id}`).toBe(expected);
      }
    }

    expect(() =>
      parseSurfaceMap({ default: "mud", precedence: "first", regions: [] }, "t.json", 10, 10),
    ).toThrow("unknown default surface");
    expect(() =>
      parseSurfaceMap(
        {
          default: "grass",
          precedence: "first",
          regions: [{ surface: "sand", polygon: [[0, 0], [1, 0], [11, 1]] }],
        },
        "t.json",
        10,
        10,
      ),
    ).toThrow("outside area");
    expect(() => completeSurfaceMaps({ bay: areaOf("bay") }, {})).toThrow(
      "content/surfaces/bay.json is missing",
    );
  });

  it("steps sand, wood dock, then sand on the recorded bay run", () => {
    const bayFixture = content.fixtures.bay;
    if (bayFixture === undefined) throw new Error("bay fixture missing");
    const scriptPath = "tests/sim/scripts/bay/bay.json";
    let state = createState(world, bayFixture);
    const walked: { surface: string; steps: number }[] = [];
    for (const seg of parseScript(JSON.parse(readFileSync(scriptPath, "utf8")), scriptPath)) {
      for (let tick = 0; tick < seg.ticks; tick += 1) {
        const next = step(world, state, seg.frame).state;
        for (const cue of soundCues(state, next, world)) {
          if (!cue.startsWith("footstep-")) continue;
          const surface = cue.slice("footstep-".length);
          const last = walked.at(-1);
          if (last?.surface === surface) last.steps += 1;
          else walked.push({ surface, steps: 1 });
        }
        state = next;
      }
    }
    expect(walked.map((w) => w.surface)).toEqual(["sand", "wood", "sand"]);
    expect(walked[1]?.steps ?? 0).toBeGreaterThanOrEqual(15);
  });
});

describe("roaming critters, sneak attacks, and enemy ambushes", () => {
  const roam = world.tunables.roam;
  const harness = world.areas.harness;
  const pup = world.critters.pup;
  const parkFixture = content.fixtures.park;
  if (harness === undefined || pup === undefined || parkFixture === undefined) {
    throw new Error("roam/sneak content missing");
  }

  const home: Point = { x: 600, y: 900 };
  const roamRadius = 150;
  const denWorld: World = {
    ...world,
    areas: {
      ...world.areas,
      harness: {
        ...harness,
        recurring: { dens: [{ point: home, radius: roamRadius, kinds: ["frog"], chance: 1 }] },
      },
    },
  };

  function makeWild(overrides: Partial<Wild> = {}): Wild {
    return {
      kind: "pup",
      den: 0,
      mood: "chaos",
      x: 200,
      y: 200,
      home: { x: 200, y: 200 },
      target: { x: 200, y: 200 },
      pauseTicks: 1000,
      cooldownTicks: 0,
      facing: "right",
      moving: false,
      notice: 0,
      ...overrides,
    };
  }

  function confirmPhase(targetWorld: World, start: State): State {
    let state = start;
    const phase = state.battle?.phase;
    for (let i = 0; i < 300; i += 1) {
      if (state.battle === null || state.battle.phase !== phase) return state;
      const revealed = state.battle.revealed >= state.battle.message.length;
      state = step(targetWorld, state, { ...none, confirm: revealed && i % 2 === 0 }).state;
    }
    throw new Error(`battle stayed in phase ${String(phase)}`);
  }

  it("chases in sight, wanders within leash, respects run cooldown, and pauses calm", () => {
    expect(roam.chaseSpeed).toBeLessThan(world.tunables.walkSpeed / 60);
    expect(roam.wanderSpeed).toBeLessThan(roam.chaseSpeed);

    const init = createState(denWorld, { area: "harness", spawn: "start", seed: 7 });
    const anchor = init.wild[0]?.home ?? home;
    let wander: State = { ...init, player: { x: 1800, y: 200 } };
    let moved = 0;
    let prev: Point = { x: anchor.x, y: anchor.y };
    for (let i = 0; i < 400; i += 1) {
      wander = step(denWorld, wander, none).state;
      const spot = wander.wild[0];
      if (spot === undefined) throw new Error("roamer vanished");
      expect(distance(spot, anchor)).toBeLessThanOrEqual(roamRadius + 1e-6);
      moved += distance(spot, prev);
      prev = { x: spot.x, y: spot.y };
    }
    expect(moved).toBeGreaterThan(40);
    expect(wander.battle).toBeNull();

    // Chases and starts battle when Fae stands in sight, then cools down after Run
    let chase: State = {
      ...init,
      player: { x: anchor.x + 120, y: anchor.y },
      wild: init.wild.map((c) => ({
        ...c,
        facing: "right",
        pauseTicks: roam.noticeTicks + 10,
      })),
    };
    for (let i = 0; i < 200 && chase.battle === null; i += 1) {
      chase = step(denWorld, chase, none).state;
    }
    expect(chase.battle).toMatchObject({ critterId: "frog", den: 0 });
    for (let i = 0; i < 400; i += 1) {
      const b = chase.battle;
      if (b?.phase === "command" && b.revealed >= b.message.length) break;
      chase = step(denWorld, chase, { ...none, confirm: i % 2 === 0 }).state;
    }
    const runIdx = battleCommands(denWorld, chase).findIndex((c) => c.id === "run");
    chase = step(denWorld, chase, none).state;
    chase = step(denWorld, chase, { ...none, choose: runIdx }).state;
    for (let i = 0; i < 400 && chase.battle !== null; i += 1) {
      chase = step(denWorld, chase, { ...none, confirm: i % 2 === 0 }).state;
    }
    expect(chase.battle).toBeNull();
    for (let i = 0; i < roam.cooldownTicks - 10; i += 1) {
      chase = step(denWorld, chase, none).state;
      expect(chase.battle).toBeNull();
    }

    // Calm critter stays put as a Talk target; journal freezes roamers
    let calmState: State = {
      ...init,
      player: { x: anchor.x + 45, y: anchor.y },
      facing: "left",
      wild: init.wild.map((c) => ({ ...c, mood: "calm" })),
    };
    calmState = runTicks(denWorld, calmState, none, 60);
    expect(targetInteractable(denWorld, calmState)?.id).toBe("critter:wild:0");
    const frozenBefore = { x: init.wild[0]?.x ?? 0, y: init.wild[0]?.y ?? 0 };
    const frozen = runTicks(denWorld, { ...init, journalOpen: true }, none, 40);
    expect({ x: frozen.wild[0]?.x ?? 0, y: frozen.wild[0]?.y ?? 0 }).toEqual(frozenBefore);
  });

  it("enforces blind spots, sneak vs ambush classification, and Turn 0 enemy ambush", () => {
    const origin: Point = { x: 100, y: 100 };
    const facingCases: readonly [Direction, Point, Point][] = [
      ["up", { x: 100, y: 140 }, { x: 100, y: 60 }],
      ["down", { x: 100, y: 60 }, { x: 100, y: 140 }],
      ["left", { x: 140, y: 100 }, { x: 60, y: 100 }],
      ["right", { x: 60, y: 100 }, { x: 140, y: 100 }],
    ];
    for (const [facing, behind, front] of facingCases) {
      expect(isBehindFacing(facing, origin, behind)).toBe(true);
      expect(isBehindFacing(facing, origin, front)).toBe(false);
    }

    const unaware = makeWild({ facing: "right", notice: 0 });
    expect(critterSeesPlayer(unaware, { x: 120, y: 200 }, { x: 200, y: 200 }, 300, roam)).toBe(
      false,
    );
    expect(critterSeesPlayer(unaware, { x: 280, y: 200 }, { x: 200, y: 200 }, 300, roam)).toBe(
      true,
    );
    const alerted = makeWild({ facing: "right", notice: roam.noticeTicks });
    expect(critterSeesPlayer(alerted, { x: 120, y: 200 }, { x: 200, y: 200 }, 300, roam)).toBe(
      true,
    );

    expect(firstTouch(unaware, roam, { x: 130, y: 200 }, { x: 134, y: 200 }, "right")).toBe(
      "sneak",
    );
    expect(firstTouch(unaware, roam, { x: 270, y: 200 }, { x: 266, y: 200 }, "left")).toBe(
      "surprised",
    );
    const chasing = makeWild({ facing: "left", notice: roam.noticeTicks });
    expect(firstTouch(chasing, roam, { x: 130, y: 200 }, { x: 130, y: 200 }, "left")).toBe(
      "ambushed",
    );

    // Player sneak opens at calm=45, turn=1
    const base = createState(world, { ...parkFixture, party: ["maddie", "sue"] });
    const sneakState: State = { ...base, player: { x: 130, y: 200 }, facing: "right" };
    const sneakBattle = startBattle(world, sneakState, pup, unaware, { x: 134, y: 200 });
    expect(sneakBattle.ambush).toBe("player");
    expect(sneakBattle.calm).toBe(45);
    expect(sneakBattle.turn).toBe(1);
    expect(battleView(world, { ...sneakState, battle: sneakBattle })?.ambush).toBe("player");
    expect(soundCues(sneakState, { ...sneakState, battle: sneakBattle }, world)).toEqual([
      "battle-great",
      "battle-start",
    ]);

    // Enemy ambush executes guaranteed bigBurst on Turn 0 then enters Turn 1
    const ambushState: State = { ...base, player: { x: 130, y: 200 }, facing: "left" };
    const ambushBattle = startBattle(world, ambushState, pup, chasing, { x: 130, y: 200 });
    expect(ambushBattle.ambush).toBe("enemy");
    expect(ambushBattle.turn).toBe(0);
    expect(soundCues(ambushState, { ...ambushState, battle: ambushBattle }, world)).toEqual([
      "battle-miss",
      "battle-start",
    ]);

    const lifeBefore = currentLife(world, ambushState);
    const guard = statsForLevel(world.levels, levelForXp(world.levels, ambushState.xp)).guard;
    const expectedDmg = burstDamage(world.levels, pup.id, "miss", true, guard);
    const inBurst = confirmPhase(world, { ...ambushState, battle: ambushBattle });
    expect(inBurst.battle?.phase).toBe("burst");
    const afterHit = confirmPhase(world, inBurst);
    expect(afterHit.battle?.phase).toBe("burstResult");
    expect(afterHit.battle?.partyVitals?.fae?.life).toBe(Math.max(0, lifeBefore - expectedDmg));
    const turn1 = confirmPhase(world, afterHit);
    expect(turn1.battle?.phase).toBe("command");
    expect(turn1.battle?.turn).toBe(1);

    // Ambush popups and opening VFX
    const baseSnap: BattlePopupSnapshot = {
      battleKey: "pup",
      calm: 0,
      energy: 5,
      poppedCount: 0,
      message: "",
      tick: 10,
    };
    expect(classifyBattlePopup(null, { ...baseSnap, ambush: "player", calm: 45 })).toEqual([
      { kind: "fav", text: "SURPRISE HIT! ★", side: "critter" },
      { kind: "big", text: "+45 ★", side: "critter" },
    ]);
    expect(classifyBattlePopup(null, { ...baseSnap, ambush: "enemy", calm: 0 })).toEqual([
      { kind: "pop", text: "AMBUSHED! !", side: "fae" },
    ]);

    const vfx: BattleVfxParticle[] = [];
    emitAmbushVfx(vfx, { phase: "intro", phaseTicks: 6, ambush: "player" }, 12, false);
    expect(vfx).toHaveLength(7);
    expect(vfx.every((p) => p.anchor === "critter")).toBe(true);
    const reduced: BattleVfxParticle[] = [];
    emitAmbushVfx(reduced, { phase: "intro", phaseTicks: 4, ambush: "player" }, 10, true);
    expect(reduced).toHaveLength(5);
    expect(reduced.every((p) => p.rotation === 0)).toBe(true);
  });

  it("re-exports geometry-polygons helpers reference-identically with zero cycles", () => {
    expect(geometry.distance).toBe(geometryPolygons.distance);
    expect(geometry.pointInPolygon).toBe(geometryPolygons.pointInPolygon);
    expect(geometry.closestPointOnPolygon).toBe(geometryPolygons.closestPointOnPolygon);
    expect(geometry.distanceToPolygon).toBe(geometryPolygons.distanceToPolygon);
    expect(geometry.resolveCollision).toBe(geometryPolygons.resolveCollision);
    expect(geometry.validResolved).toBe(geometryPolygons.validResolved);

    const geomSrc = readFileSync("src/core/geometry.ts", "utf8");
    const polySrc = readFileSync("src/core/geometry-polygons.ts", "utf8");
    expect(geomSrc.trimEnd().split("\n").length).toBeLessThan(230);
    expect(polySrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(polySrc).not.toMatch(/from\s+["']\.\/geometry["']/);

    // Milestone 595 / Track E19HN: pure zero-cycle roam-step.ts headroom split in core-engine.
    expect(roamMod.stepWild).toBe(roamStepMod.stepWild);
    const roamSrc = readFileSync("src/core/roam.ts", "utf8");
    const roamStepSrc = readFileSync("src/core/roam-step.ts", "utf8");
    expect(roamSrc.trimEnd().split("\n").length).toBeLessThan(230);
    expect(roamStepSrc.trimEnd().split("\n").length).toBeLessThan(85);
    expect(roamStepSrc).not.toMatch(/from\s+["']\.\/roam["']/);
    expect(roamSrc).toContain('from "./roam-step"');
    const matchedRoamStep = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/roam-step.ts"));
    expect(matchedRoamStep?.name).toBe("core-engine");

    // Milestone 647 / Track E19IK: pure zero-cycle party-order.ts headroom split in core-engine.
    expect(partySlotsMod.faeBox).toBe(partyOrderMod.faeBox);
    expect(partySlotsMod.partyContent).toBe(partyOrderMod.partyContent);
    expect(partySlotsMod.orderPartyContent).toBe(partyOrderMod.orderPartyContent);
    expect(partySlotsMod.orderPartyIds).toBe(partyOrderMod.orderPartyIds);
    expect(partySlotsMod.orderPartyMembers).toBe(partyOrderMod.orderPartyMembers);
    expect(partySlotsMod.restingParty).toBe(partyOrderMod.restingParty);
    expect(partySlotsMod.haltedParty).toBe(partyOrderMod.haltedParty);
    expect(partySlotsMod.segmentClear).toBe(partyOrderMod.segmentClear);
    expect(partySlotsMod.validFollowerPoint).toBe(partyOrderMod.validFollowerPoint);
    const partySlotsSrc = readFileSync("src/core/party-slots.ts", "utf8");
    const partyOrderSrc = readFileSync("src/core/party-order.ts", "utf8");
    expect(partySlotsSrc.trimEnd().split("\n").length).toBeLessThan(175);
    expect(partyOrderSrc.trimEnd().split("\n").length).toBeLessThan(115);
    expect(partyOrderSrc).not.toMatch(/from\s+["']\.\/party-slots["']/);
    expect(partySlotsSrc).toContain('from "./party-order"');
    const matchedPartyOrder = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/party-order.ts"));
    expect(matchedPartyOrder?.name).toBe("core-engine");
  });
});
