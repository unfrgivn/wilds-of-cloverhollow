import type { Box } from "./dom";
import type { TacoCalibration, TacoPhase } from "../core";

export type TacoLayout = {
  scale: number;
  width: number;
  height: number;
  radius: number;
  hud: Box;
  escape: Box;
  tickets: Box[];
  belt: Box;
  fae: Box;
  shell: Box;
  bin: Box;
  banner: Box;
  front: Box;
};

/** The smallest a finger is asked to hit, in CSS pixels. */
export const TACO_TOUCH = 44;

/** Where everything stands on the painted counter at `scale`; only `phase` moves things. */
export function layoutTaco(
  phase: TacoPhase, calibration: TacoCalibration, scale: number,
): TacoLayout {
  const { size, front } = calibration;
  const box = (x: number, y: number, width: number, height: number): Box => ({
    x: Math.round(x * scale), y: Math.round(y * scale),
    width: Math.round(width * scale), height: Math.round(height * scale),
  });
  const isResult = phase === "result";
  const tap = TACO_TOUCH / scale;
  return {
    scale,
    width: Math.round(size.w * scale),
    height: Math.round(size.h * scale),
    radius: Math.round(24 * scale),
    hud: box(500, 40, 600, 112),
    escape: box(1280, 24, 290, Math.max(tap, 96)),
    tickets: [60, 560, 1060].map((x) => box(x, 184, 480, 294)),
    belt: box(40, 490, 1520, 255),
    fae: box(400, 785, 140, 140),
    // The result's taco stands clear of the dialogue along the bottom.
    shell: isResult ? box(670, 400, 260, 260) : box(690, 750, 220, 192),
    bin: box(1010, 765, 170, 170),
    banner: isResult ? box(480, 270, 640, 100) : box(0, 0, 0, 0),
    front: box(front.x, front.y, front.w, front.h),
  };
}
