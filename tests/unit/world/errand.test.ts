import { describe, expect, it } from "vitest";
import { errandPose, errandSeconds, type ErrandWay } from "../../../src/motion/errand";

const WAYS: ErrandWay[] = ["dive", "burrow", "climb", "behind"];

describe("an animal friend's errand", () => {
  it.each(WAYS)("runs there in the open and is gone at the end (%s)", (way) => {
    const metres = 4; const height = 2; const long = errandSeconds(way, metres);
    expect(errandPose(way, 0, metres, height))
      .toMatchObject({ along: 0, into: 0, hidden: false });
    expect(errandPose(way, long, metres, height)).toMatchObject({ along: 1, hidden: true });
    // Never out of sight before it has got there, and never a jump on the way.
    let last = errandPose(way, 0, metres, height);
    for (let t = 0; t < long - 0.001; t += 1 / 60) {
      const pose = errandPose(way, t, metres, height);
      expect(pose.hidden).toBe(false);
      if (pose.into > 0) expect(pose.along).toBe(1);
      expect(Math.abs(pose.lift - last.lift)).toBeLessThan(0.2);
      expect(Math.abs(pose.into - last.into)).toBeLessThan(0.15); last = pose;
    }
  });

  it("leaps before it dives, and climbs as high as the hole", () => {
    const metres = 2; const end = errandSeconds("dive", metres);
    expect(errandPose("dive", end - 0.45, metres, 0).lift).toBeGreaterThan(0.4);
    expect(errandPose("dive", end - 0.01, metres, 0).lift).toBeLessThan(0);
    const up = errandSeconds("climb", metres);
    expect(errandPose("climb", up - 0.01, metres, 2.1).lift).toBeCloseTo(2.1);
  });
});
