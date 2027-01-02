import { describe, expect, it } from "vitest";
import { FAINT, faintAt } from "../../../src/motion/faint";
import { defeatOptionsReady } from "../../../src/shell/defeat-flow-logic";

describe("Fae fainting", () => {
  it("goes dark, spins, drops, and is down before the buttons come up", () => {
    expect(faintAt(0, false)).toMatchObject({ dark: 0, spin: 0, down: 0, shut: false });
    expect(faintAt(FAINT.dark, false)).toMatchObject({ dark: 1, down: 0 });
    let last = -1;
    for (let tick = FAINT.spin; tick <= FAINT.wobble; tick += 1) {
      const { spin, down } = faintAt(tick, false);
      expect(spin).toBeGreaterThanOrEqual(last); expect(down).toBe(0); last = spin;
    }
    // Whole turns, so she falls with her face to the reader.
    expect(last / (Math.PI * 2)).toBeCloseTo(3);
    const landed = faintAt(FAINT.land + 10, false);
    expect(landed.down).toBeCloseTo(1); expect(landed.shut).toBe(true);
    expect(defeatOptionsReady(FAINT.land + 9, false)).toBe(false);
    expect(defeatOptionsReady(FAINT.land + 10, false)).toBe(true);
    expect(faintAt(400, false)).toMatchObject({ down: 1, dizzy: 0, asleep: true });
  });

  it("is simply lying down with reduced motion", () => {
    expect(faintAt(0, true)).toEqual(faintAt(300, true));
    expect(faintAt(0, true)).toMatchObject({ dark: 1, spin: 0, down: 1, dizzy: 0 });
  });
});
