import { describe, expect, it } from "vitest";
import { fitAround, fitInto, WHOLE, type Fit, type NdcPoint } from "../../../src/motion/frame-fit";

const SAFE = { left: -0.6, right: 0.6, bottom: -0.4, top: 0.6 };
const after = (fit: Fit, point: NdcPoint): NdcPoint =>
  ({ x: point.x * fit.zoom + fit.x, y: point.y * fit.zoom + fit.y });

describe("fitting a fight between the banner and the cards", () => {
  it("leaves the picture alone when everything is already clear", () => {
    expect(fitInto([{ x: -0.5, y: -0.3 }, { x: 0.5, y: 0.5 }], SAFE)).toEqual(WHOLE);
  });

  it("only slides when there is room, and no further than it must", () => {
    const fit = fitInto([{ x: 0, y: -0.7 }, { x: 0.2, y: 0 }], SAFE);
    expect(fit.zoom).toBe(1);
    expect(after(fit, { x: 0, y: -0.7 }).y).toBeCloseTo(SAFE.bottom);
    expect(fit.x).toBe(0);
  });

  it("shrinks until a wide ring clears the cards", () => {
    const points = [{ x: -0.2, y: -0.9 }, { x: 0.3, y: 0.7 }];
    const fit = fitInto(points, SAFE);
    expect(fit.zoom).toBeLessThan(1);
    for (const point of points.map((each) => after(fit, each))) {
      expect(point.y).toBeGreaterThanOrEqual(SAFE.bottom - 1e-9);
      expect(point.y).toBeLessThanOrEqual(SAFE.top + 1e-9);
    }
  });

  it("never shrinks past half, and shares out what still spills", () => {
    const fit = fitInto([{ x: 0, y: -3 }, { x: 0, y: 3 }], SAFE);
    expect(fit.zoom).toBe(0.5);
    expect(after(fit, { x: 0, y: 0 }).y).toBeCloseTo((SAFE.top + SAFE.bottom) / 2);
  });
});

describe("fitting around the thumb controls", () => {
  const room = {
    wide: { left: -1, right: 1, bottom: -0.5, top: 0.6 },
    narrow: { left: -0.4, right: 0.4, bottom: -0.5, top: 0.6 },
    blocked: [{ left: -1, right: -0.4, bottom: -0.5, top: -0.1 }],
  };

  it("uses the width above the controls without shrinking", () => {
    const points = [{ x: -0.8, y: 0.3 }, { x: 0.8, y: 0.3 }];
    expect(fitAround(points, room)).toEqual(WHOLE);
  });

  it("moves a point out from under a control, and stays bigger than the narrow column", () => {
    const points = [{ x: -0.6, y: -0.3 }, { x: 0.6, y: 0.5 }];
    const fit = fitAround(points, room);
    const [low] = points.map((each) => after(fit, each));
    expect(low !== undefined && (low.x >= -0.4 || low.y >= -0.1)).toBe(true);
    expect(fit.zoom).toBeGreaterThan(fitInto(points, room.narrow).zoom);
  });
});
