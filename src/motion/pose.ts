import type { Point } from "../core";

/** How far a figure is shifted, squashed and tipped from standing still. */
export type MotionPose = {
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
};

export const NEUTRAL_POSE: MotionPose = {
  offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0,
};

export function interpolatePoint(previous: Point, current: Point, alpha: number): Point {
  const t = Math.max(0, Math.min(1, alpha));
  return {
    x: previous.x + (current.x - previous.x) * t,
    y: previous.y + (current.y - previous.y) * t,
  };
}
