import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/content/load";
import {
  blankInput, createState, setInkVariables, step, SWING_TICKS, type State,
} from "../../../src/core";
import { resolveStoryHint } from "../../../src/core/story-hint";
import { resolveWayfinderObjective } from "../../../src/core/wayfinder";
import { branchSwing } from "../../../src/motion/branch-swing";

const { world, fixtures } = loadContent();
const fixture = fixtures["new-game"];
if (fixture === undefined) throw new Error("new-game fixture missing");
const bank = world.areas.field?.spawns["east-bank"];
if (bank === undefined) throw new Error("east bank missing");

const recess = (story: Record<string, boolean> = {}, calm = true): State => {
  const base = createState(world, fixture);
  return {
    ...base, area: "field", player: { x: 985, y: 425 },
    ink: setInkVariables(base.ink, { met_mom: true, recess: true, ...story }),
    critters: { ...base.critters, ...(calm ? { "oak-squirrel": "calm" } : {}) },
  };
};
const swinging = (): State => ({
  ...recess(), transition: {
    target: { area: "field", spawn: "east-bank" }, phase: "out", elapsed: 0, by: "swing",
  },
});

describe("the swing over the creek", () => {
  it("carries Fae over in the open and sets her down once, with no fade back in", () => {
    let state = swinging(); let ticks = 0;
    while (state.transition !== null && ticks < 200) {
      const seen = branchSwing(world, state, 1, false);
      expect(seen).not.toBeNull();
      state = step(world, state, blankInput()).state; ticks += 1;
      expect(state.transition?.phase ?? "out").toBe("out");
    }
    expect(ticks).toBe(SWING_TICKS);
    expect(state.player).toEqual({ x: bank.x, y: bank.y });
  });

  it("moves steadily from bank to bank, off the ground between them", () => {
    const base = swinging(); if (base.transition === null) throw new Error("not swinging");
    let last = base.player.x;
    for (let elapsed = 1; elapsed <= SWING_TICKS; elapsed += 1) {
      const at = branchSwing(
        world, { ...base, transition: { ...base.transition, elapsed } }, 1, false,
      )?.fae;
      if (at === undefined) throw new Error("nobody swinging");
      expect(at.x).toBeGreaterThanOrEqual(last); expect(at.x - last).toBeLessThan(14);
      if (elapsed > 8 && elapsed < SWING_TICKS - 9) expect(at.lift).toBeGreaterThan(0.4);
      last = at.x;
    }
    expect(last).toBeCloseTo(bank.x);
  });
});

describe("the way across the playing field", () => {
  it("names one step at a time, in the guide and the journal", () => {
    const steps: [Record<string, boolean>, boolean, string, RegExp][] = [
      [{}, false, "Fizzy Squirrel", /squirrel/],
      [{}, true, "Swing Over the Creek", /branch/],
      [{ swung: true }, true, "Behind the Stump", /stump/],
      [{ swung: true, stash_found: true }, true, "Bridge Lever", /lever/],
    ];
    for (const [story, calm, label, hint] of steps) {
      const state = recess(story, calm);
      expect(JSON.stringify(resolveWayfinderObjective(world, state))).toContain(label);
      expect(JSON.stringify(resolveStoryHint(world, state))).toMatch(hint);
    }
    const home = recess({ swung: true, stash_found: true, bridge_down: true });
    expect(JSON.stringify(resolveWayfinderObjective(world, home))).not.toContain("Lever");
  });
});
