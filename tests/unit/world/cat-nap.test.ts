import { describe, expect, it } from "vitest";
import {
  AWAKE, DULL, napLift, stepNap, type CatNap, type NapCue,
} from "../../../src/motion/cat-nap";

const DT = 1 / 60;
const quiet: NapCue = { asked: false, busy: false, leaving: false, far: 3 };
const run = (nap: CatNap, cue: Partial<NapCue>, seconds: number): CatNap => {
  let now = nap;
  for (let t = 0; t < seconds; t += DT) now = stepNap(now, { ...quiet, ...cue }, DT, false);
  return now;
};

describe("Maddie's naps", () => {
  it("goes to bed when asked, and stays there while Fae walks about", () => {
    const asked = stepNap(AWAKE, { ...quiet, asked: true, busy: true }, DT, false);
    expect(asked.phase).toBe("going");
    const abed = run(asked, { busy: true }, 3);
    expect(abed.phase).toBe("asleep");
    expect(run(abed, { busy: true }, 20).phase).toBe("asleep");
  });

  it("goes by herself once Fae has stood about, and not before", () => {
    expect(run(AWAKE, {}, DULL - 0.5).phase).toBe("along");
    expect(run(AWAKE, {}, DULL + 0.5).phase).toBe("going");
    expect(run(AWAKE, { busy: true }, DULL * 3)).toEqual(AWAKE);
  });

  it("gets up when Fae leaves, asked or not", () => {
    const abed = run(AWAKE, {}, DULL + 4);
    expect(abed.phase).toBe("asleep");
    expect(stepNap(abed, { ...quiet, leaving: true }, DT, false).phase).toBe("coming");
    expect(run(abed, { leaving: true }, 4)).toEqual(AWAKE);
    expect(run(AWAKE, { leaving: true }, DULL * 2)).toEqual(AWAKE);
  });

  it("is in bed at once with reduced motion, and lies on the cushion", () => {
    const now = stepNap(stepNap(AWAKE, { ...quiet, asked: true }, DT, true), quiet, DT, true);
    expect(now.phase).toBe("asleep");
    expect(napLift(0)).toBe(0);
    expect(napLift(1)).toBeCloseTo(0.12);
  });
});
