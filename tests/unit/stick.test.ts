import { describe, expect, it } from "vitest";
import { stickVector } from "../../src/platform/stick";
import { TouchInput } from "../../src/platform/touch";

describe("stickVector", () => {
  it("has a dead zone", () => {
    expect(stickVector({ x: 0, y: 0 }, { x: 5, y: 0 }, 56)).toEqual({ x: 0, y: 0 });
  });

  it("clamps to unit length", () => {
    expect(stickVector({ x: 0, y: 0 }, { x: 100, y: 0 }, 56)).toEqual({ x: 1, y: 0 });
  });

  it("preserves direction", () => {
    const value = stickVector({ x: 10, y: 10 }, { x: 38, y: 38 }, 56);
    expect(value.x).toBeCloseTo(value.y);
    expect(value.x).toBeGreaterThan(0);
  });
});

describe("TouchInput anchored stick", () => {
  it("computes direction from explicit origin, tracks moves, and resets on end", () => {
    const input = new TouchInput();
    const origin = { x: 76, y: 326 };

    const downMove = input.beginStick(
      { pointerId: 7, clientX: origin.x + 28, clientY: origin.y },
      origin,
    );
    expect(downMove.x).toBeCloseTo(0.5);
    expect(downMove.y).toBeCloseTo(0);
    expect(input.stickMove()).toEqual(downMove);
    expect(input.frame().move).toEqual(downMove);

    // Unrelated pointer moves and releases do not disturb the active stick pointer.
    input.moveStick({ pointerId: 99, clientX: origin.x - 56, clientY: origin.y });
    expect(input.stickMove()).toEqual(downMove);
    input.endStick({ pointerId: 99, clientX: origin.x, clientY: origin.y });
    expect(input.stickMove()).toEqual(downMove);

    const moved = input.moveStick({ pointerId: 7, clientX: origin.x, clientY: origin.y - 80 });
    expect(moved.x).toBeCloseTo(0);
    expect(moved.y).toBeCloseTo(-1);
    expect(input.frame().move).toEqual(moved);

    const ended = input.endStick({ pointerId: 7, clientX: origin.x, clientY: origin.y - 80 });
    expect(ended).toEqual({ x: 0, y: 0 });
    expect(input.stickMove()).toEqual({ x: 0, y: 0 });
    expect(input.frame().move).toEqual({ x: 0, y: 0 });
  });
});
