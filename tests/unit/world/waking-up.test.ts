import { describe, expect, it } from "vitest";
import { ALL_OUT, hopOut, inBed, MADDIE_AFTER, risen } from "../../../src/motion/waking-up";

describe("waking up in bed", () => {
  it("has Fae flat on her back with her eyes shut, then sitting with them open", () => {
    expect(risen(0)).toBe(0); expect(risen(Infinity)).toBe(1);
    const asleep = inBed(0); const up = inBed(1);
    expect(asleep.shut).toBe(true); expect(asleep.pitch).toBeLessThan(-1.2);
    expect(up.shut).toBe(false); expect(up.pitch).toBeGreaterThan(-0.3);
  });

  it("goes from the bed to the floor in one hop, Maddie after her", () => {
    expect(hopOut(0)).toMatchObject({ along: 0 }); expect(hopOut(0).lift).toBeGreaterThan(0.5);
    expect(hopOut(0.3).lift).toBeGreaterThan(hopOut(0).lift);
    expect(hopOut(MADDIE_AFTER).along).toBeGreaterThan(hopOut(0).along);
    expect(hopOut(ALL_OUT - MADDIE_AFTER).along).toBe(1);
    expect(hopOut(ALL_OUT).lift).toBeCloseTo(0);
  });
});
