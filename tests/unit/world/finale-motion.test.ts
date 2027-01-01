import { describe, expect, it } from "vitest";
import { calledBy, goldLight } from "../../../src/motion/dawn";
import { HOOD_SECONDS, hoodPose } from "../../../src/motion/hood";
import { washDelay, washOver, washSize } from "../../../src/motion/wash";

describe("the finale's motion", () => {
  it("lowers the hood by hand, wipes the eyes, then puts the glasses on", () => {
    expect(hoodPose(0)).toEqual({ back: 0, reach: 0, wipe: 0, don: 0, glasses: 0 });
    // The hood only moves while both hands are on it.
    for (let t = 0.65; t < 1.35; t += 0.05) expect(hoodPose(t).reach).toBeGreaterThan(0.99);
    expect(hoodPose(2.4)).toMatchObject({ back: 1, reach: 0, wipe: 1, glasses: 0 });
    // The glasses only move while a hand has hold of them.
    expect(hoodPose(3.55).don).toBeCloseTo(hoodPose(3.55).glasses);
    expect(hoodPose(HOOD_SECONDS)).toEqual({ back: 1, reach: 0, wipe: 0, don: 0, glasses: 1 });
  });

  it("clears what is near before what is far, and ends with nothing or everything", () => {
    expect(washDelay(100)).toBeLessThan(washDelay(500));
    expect(washSize(0.9, 0, false)).toBeLessThan(washSize(0.9, 800, false));
    for (const away of [0, 300, 5000]) {
      expect(washSize(0, away, false)).toBeCloseTo(1); expect(washSize(0, away, true)).toBe(0);
      expect(washOver(3.5, away)).toBe(true);
      expect(washSize(3.5, away, false)).toBe(0); expect(washSize(3.5, away, true)).toBeCloseTo(1);
    }
  });

  it("lets the tree call Fae when she looks at it, and not when she looks at the owl", () => {
    expect(calledBy({ x: 980, y: 620 })).toBe(true);
    expect(calledBy({ x: 1470, y: 680 })).toBe(false); expect(calledBy(undefined)).toBe(false);
  });

  it("gathers gold as the last line is read, hides the way home, then thins to nothing", () => {
    let gold = 0; const frame = 1 / 60;
    for (let i = 0; i < 240; i += 1) gold = goldLight(gold, frame, { ending: true, away: false });
    expect(gold).toBeGreaterThan(0.8); expect(gold).toBeLessThan(1);
    gold = goldLight(gold, frame, { ending: false, away: true }); expect(gold).toBe(1);
    for (let i = 0; i < 240; i += 1) gold = goldLight(gold, frame, { ending: false, away: false });
    expect(gold).toBe(0);
    // An ordinary door never turns gold.
    expect(goldLight(0, frame, { ending: false, away: true })).toBe(0);
  });
});
