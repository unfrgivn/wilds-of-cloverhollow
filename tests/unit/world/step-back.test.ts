import { describe, expect, it } from "vitest";
import { cheatOut, stepBack, TALKING_GAP } from "../../../src/view3d/step-back";

const apart = (a: { x: number; z: number }, b: { x: number; z: number }): number =>
  Math.hypot(a.x - b.x, a.z - b.z);

describe("stepBack", () => {
  const mom = { x: -6.85, z: -2.6 }; const fae = { x: -6.65, z: -2 };

  it("backs straight away until both heads have room", () => {
    const at = stepBack(fae, mom, () => false);
    expect(apart(at, mom)).toBeCloseTo(TALKING_GAP);
    expect((at.x - mom.x) / (at.z - mom.z)).toBeCloseTo((fae.x - mom.x) / (fae.z - mom.z));
  });

  it("stops short of furniture, and never moves closer", () => {
    const at = stepBack(fae, mom, ({ z }) => z > -1.6);
    expect(at.z).toBeLessThan(-1.6);
    expect(apart(at, mom)).toBeGreaterThanOrEqual(apart(fae, mom));
    expect(apart(stepBack(fae, mom, () => true), fae)).toBeCloseTo(0);
  });

  it("leaves people who already have room alone", () => {
    const far = { x: mom.x + 2, z: mom.z };
    expect(stepBack(far, mom, () => false)).toBe(far);
  });

  it("turns a speaker halfway to the camera without changing how far they look", () => {
    const eye = cheatOut({ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 0, z: 9 });
    expect(eye.x).toBeCloseTo(eye.z); expect(apart(eye, { x: 0, z: 0 })).toBeCloseTo(1);
  });
});
