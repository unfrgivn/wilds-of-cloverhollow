import { describe, expect, it } from "vitest";
import { chestPose, holeDepth, RISE_SECONDS, scoop, SCOOP_SECONDS } from "../../../src/motion/dig";
import { SWOOP_SECONDS, swoopPose } from "../../../src/motion/swoop";

describe("coming down and coming up", () => {
  it("glides in from above with wings out, and lands on its spot with them folded", () => {
    expect(swoopPose(0).y).toBeGreaterThan(3); expect(swoopPose(0).wings).toBe(1);
    const down = swoopPose(SWOOP_SECONDS);
    for (const value of [down.x, down.y, down.z, down.wings, down.lean]) {
      expect(value).toBeCloseTo(0);
    }
    for (let t = 0; t < SWOOP_SECONDS; t += 1 / 60) {
      const pose = swoopPose(t); expect(pose.y).toBeGreaterThanOrEqual(0);
      if (pose.y > 0.3) expect(pose.wings).toBe(1);
    }
  });

  it("deepens the hole scoop by scoop, then brings the chest up before opening it", () => {
    expect(scoop(0)).toBe(0); expect(scoop(SCOOP_SECONDS / 2)).toBeCloseTo(1);
    expect(holeDepth(0)).toBe(0); expect(holeDepth(3)).toBe(1);
    expect(chestPose(0)).toEqual({ up: 0, lid: 0 });
    expect(chestPose(0.55).up).toBeCloseTo(1); expect(chestPose(0.55).lid).toBe(0);
    expect(chestPose(RISE_SECONDS).lid).toBeCloseTo(1);
  });
});
