import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/content/load";
import { portalGraphErrors } from "../../../src/content/portal-checks";
import { parseAreaPuzzles } from "../../../src/content/puzzle-parsers";
import {
  blankInput, createState, mirrorOrientation, parseSave, pushablePosition, serializeSave,
  setInkVariables, step, targetInteractable, targetPuzzleAction, tracePrismBeams,
  type ActionFrame, type Area, type Point, type State,
} from "../../../src/core";
import { buildNavField } from "../../../src/core/nav";
import { solidArea } from "../../../src/core/sim-state";
import { buildFluteWheelView, fluteWheelStatusText } from "../../../src/ui/flute-wheel-model";

const { world } = loadContent();
const room = world.areas.greenhouse;
if (room === undefined) throw new Error("no greenhouse");
const area: Area = room;
const HIVE = { x: 960, y: 565 };

function inRoom(extra: Partial<State> = {}, flute = true): State {
  const base = createState(world, { area: "greenhouse", spawn: "door", seed: 1 });
  const ink = setInkVariables(base.ink, { club_open: true, has_flute: flute });
  return { ...base, ink, ...extra };
}
const solved = { "greenhouse-sun": true, "greenhouse-pollinate": true };

function run(state: State, change: Partial<ActionFrame> = {}, ticks = 1): State {
  let next = state;
  for (let i = 0; i < ticks; i += 1) {
    next = step(world, next, { ...blankInput(), ...change }, { textSpeed: "instant" }).state;
  }
  return next;
}
const press = (state: State, change: Partial<ActionFrame>): State =>
  run(run(state, change), {}, 1);
const atBell = (state: State): State =>
  press({ ...state, player: { x: 420, y: 785 }, facing: "left" }, { confirm: true });
const song = (state: State): State =>
  [0, 1, 2].reduce((next, choose) => press(next, { choose }), state);

/** Ground Fae can walk to from the door. */
function ground(state: State, radius: number): (spot: Point) => boolean {
  const field = buildNavField(solidArea(world, state, area), radius, 4);
  return (spot) => field.reachable[
    Math.round(spot.y / field.cellSize) * field.cols + Math.round(spot.x / field.cellSize)] === 1;
}

describe("the greenhouse chain", () => {
  it("shuts the hive corner until the bees are awake, for Fae and followers", () => {
    const radii = [world.tunables.playerRadius, world.tunables.follow.radius];
    for (const radius of radii) {
      const shut = ground(inRoom(), radius);
      const open = ground(inRoom({ puzzles: solved }), radius);
      expect(shut(HIVE)).toBe(false);
      expect(open(HIVE)).toBe(true);
      for (const spot of [
        { x: 1028, y: 776 }, { x: 900, y: 792 }, { x: 724, y: 560 }, { x: 420, y: 784 },
      ]) expect(shut(spot), `${spot.x},${spot.y}`).toBe(true);
    }
  });

  it("never offers the hive across the vines", () => {
    const state = inRoom();
    const reached = ground(state, world.tunables.playerRadius);
    for (let x = 800; x <= 1100; x += 8) {
      for (let y = 488; y <= 720; y += 8) {
        if (!reached({ x, y })) continue;
        for (const facing of ["up", "right", "down", "left"] as const) {
          const target = targetInteractable(world, { ...state, player: { x, y }, facing });
          expect(target?.id, `${x},${y} ${facing}`).not.toBe("greenhouse-bee-hive");
        }
      }
    }
  });

  it("puts a save from inside the shut corner back at the door, and leaves a solved one", () => {
    const inside = inRoom({ player: HIVE });
    const loaded = parseSave(serializeSave(inside), inRoom(), {}, world.levels.thresholds);
    if (loaded === null) throw new Error("save refused");
    expect(run(loaded).player).toEqual({ x: 725, y: 558 });
    expect(run(inRoom({ player: HIVE, puzzles: solved })).player).toEqual(HIVE);
  });

  it("hides the song until the sun has shown it, and counts a lucky guess", () => {
    const unsolved = atBell(inRoom());
    const view = buildFluteWheelView(world, unsolved);
    expect(view.hidden).toBe(true);
    expect(view.hintLabel).toBe("Melody clue not found yet");
    expect(fluteWheelStatusText(view)).toBe("Find the song first");

    const guessed = song(unsolved);
    expect(guessed.puzzles?.["greenhouse-pollinate"]).toBe(true);
    expect(buildFluteWheelView(world, guessed).hidden).toBe(false);
    expect(run(guessed, {}, 30).dialogue?.knot).toBe("greenhouse_bees_wake");

    const sunny = atBell(inRoom({ puzzles: { "greenhouse-sun": true } }));
    const known = buildFluteWheelView(world, sunny);
    expect(known.hidden).toBe(false);
    expect(known.hintLabel).toBe("Red · Yellow · Green");
  });

  it("talks about a goal once, after the wheel has closed, and never for a solved one", () => {
    let state = song(atBell(inRoom()));
    expect(state.puzzleArea?.fluteWheel?.status).toBe("matched");
    expect(state.dialogue).toBeNull();
    state = run(state, {}, 30);
    expect(state.puzzleArea?.fluteWheel).toBeUndefined();
    expect(state.dialogue?.knot).toBe("greenhouse_bees_wake");
    expect(state.dialogue?.look).toEqual({ x: 790, y: 640 });
    for (let i = 0; i < 6 && state.dialogue !== null; i += 1) {
      state = press(state, { confirm: true });
    }
    expect(state.dialogue).toBeNull();

    const again = run(song(atBell(state)), {}, 40);
    expect(again.dialogue).toBeNull();
    expect([again.coins, again.garden?.scrapsBonus]).toEqual(
      [state.coins, state.garden?.scrapsBonus]);
    expect(run(inRoom({ puzzles: solved }), {}, 5).dialogue).toBeNull();
  });

  it("finds a solved room still lit, without saving the crate or mirrors", () => {
    const state = inRoom({ puzzles: { "greenhouse-sun": true } });
    expect(tracePrismBeams(area, state).energizedReceivers).toEqual(["greenhouse-sun-receiver"]);
    const crate = area.puzzles?.pushables?.[0];
    const mirror = area.puzzles?.mirrors?.[0];
    if (crate === undefined || mirror === undefined) throw new Error("missing pieces");
    expect(pushablePosition(area, state, crate)).toEqual({ x: 455, y: 700 });
    expect(mirrorOrientation(area, state, mirror)).toBe("sw");
    expect(tracePrismBeams(area, inRoom()).energizedReceivers).toEqual([]);
  });

  it("has Fae say she needs something to play before she has the flute", () => {
    const state = inRoom({ player: { x: 420, y: 785 }, facing: "left" }, false);
    expect(targetPuzzleAction(world, state)?.prompt).toBe("Look");
    const asked = run(press(state, { confirm: true }));
    expect(asked.dialogue?.knot).toBe("greenhouse_bell_fluteless");
  });

  it("checks what a goal, a bell clue and a settled piece point at", () => {
    const puzzles = area.puzzles;
    if (puzzles === undefined) throw new Error("no puzzles");
    const goals = puzzles.goals?.map((goal) => ({ ...goal, knot: "no_such_knot" }));
    const broken = { ...area, puzzles: { ...puzzles, ...(goals ? { goals } : {}) } };
    expect(portalGraphErrors({ ...world.areas, greenhouse: broken }, world.story))
      .toContain('greenhouse: puzzle "greenhouse-sun" names a missing knot "no_such_knot"');
    const bells = puzzles.bells?.map((bell) => ({ ...bell, clueFrom: "nowhere" }));
    expect(() => parseAreaPuzzles({ ...puzzles, bells }, "x.json")).toThrow(/clueFrom/);
  });
});
