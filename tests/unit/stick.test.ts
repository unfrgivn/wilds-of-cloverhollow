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

  it("supports anywhere-drag from a right-side touch-down point as origin", () => {
    const input = new TouchInput();
    const touchDown = { x: 920, y: 310 };

    const start = input.beginStick(
      { pointerId: 12, clientX: touchDown.x, clientY: touchDown.y },
      touchDown,
    );
    expect(start).toEqual({ x: 0, y: 0 });

    const dragged = input.moveStick({
      pointerId: 12,
      clientX: touchDown.x + 56,
      clientY: touchDown.y,
    });
    expect(dragged.x).toBeCloseTo(1);
    expect(dragged.y).toBeCloseTo(0);
    expect(input.frame().move).toEqual(dragged);

    const released = input.endStick({
      pointerId: 12,
      clientX: touchDown.x + 56,
      clientY: touchDown.y,
    });
    expect(released).toEqual({ x: 0, y: 0 });
    expect(input.frame().move).toEqual({ x: 0, y: 0 });
  });

  it("resetStick clears active stick, notifies onStickChange, and allows fresh pointer", () => {
    const input = new TouchInput();
    const seen: { x: number; y: number }[] = [];
    input.onStickChange = (move) => { seen.push({ ...move }); };
    const origin = { x: 200, y: 200 };

    input.beginStick({ pointerId: 21, clientX: origin.x + 56, clientY: origin.y }, origin);
    expect(input.stickMove()).toEqual({ x: 1, y: 0 });
    expect(input.frame().move).toEqual({ x: 1, y: 0 });
    expect(seen).toEqual([{ x: 1, y: 0 }]);

    const cleared = input.resetStick();
    expect(cleared).toEqual({ x: 0, y: 0 });
    expect(input.stickMove()).toEqual({ x: 0, y: 0 });
    expect(input.frame().move).toEqual({ x: 0, y: 0 });
    expect(seen).toEqual([{ x: 1, y: 0 }, { x: 0, y: 0 }]);

    // Redundant reset when already idle does not re-notify onStickChange.
    expect(input.resetStick()).toEqual({ x: 0, y: 0 });
    expect(seen).toHaveLength(2);

    // A fresh pointer can immediately take control without a prior endStick(21).
    const next = input.beginStick(
      { pointerId: 22, clientX: origin.x, clientY: origin.y + 56 },
      origin,
    );
    expect(next).toEqual({ x: 0, y: 1 });
    expect(input.frame().move).toEqual({ x: 0, y: 1 });
    expect(seen).toHaveLength(3);
  });
});
