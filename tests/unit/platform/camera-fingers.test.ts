import { describe, expect, it } from "vitest";
import { CameraFingers } from "../../../src/ui/camera-fingers";

const at = (pointerId: number, clientX: number, clientY = 100) => ({ pointerId, clientX, clientY });

describe("two fingers on the camera", () => {
  it("ignores one finger, and any that never came down", () => {
    const fingers = new CameraFingers();
    expect(fingers.press(at(1, 100))).toBe(1);
    expect(fingers.move(at(1, 300), 1000)).toBeNull();
    expect(fingers.move(at(9, 300), 1000)).toBeNull();
  });

  it("adds both fingers' moves into one drag that does not zoom", () => {
    const fingers = new CameraFingers();
    fingers.press(at(1, 100)); expect(fingers.press(at(2, 300))).toBe(2);
    const first = fingers.move(at(1, 200), 1000); const second = fingers.move(at(2, 400), 1000);
    expect((first?.across ?? 0) + (second?.across ?? 0)).toBeCloseTo(0.1);
    expect((first?.pinch ?? 0) * (second?.pinch ?? 0)).toBeCloseTo(1);
  });

  it("reads a spread as a ratio that does not turn", () => {
    const fingers = new CameraFingers();
    fingers.press(at(1, 400)); fingers.press(at(2, 600));
    const first = fingers.move(at(1, 300), 1000); const second = fingers.move(at(2, 700), 1000);
    expect((first?.across ?? 1) + (second?.across ?? 1)).toBeCloseTo(0);
    expect((first?.pinch ?? 0) * (second?.pinch ?? 0)).toBeCloseTo(2);
  });

  it("leaves a third finger out, and stops when one of the pair lifts", () => {
    const fingers = new CameraFingers();
    fingers.press(at(1, 100)); fingers.press(at(2, 300)); fingers.press(at(3, 500));
    expect(fingers.move(at(3, 600), 1000)).toBeNull();
    fingers.lift(3); fingers.lift(2);
    expect(fingers.move(at(1, 200), 1000)).toBeNull();
    fingers.clear(); expect(fingers.press(at(4, 0))).toBe(1);
  });
});
