import type { Direction, Point } from "../core";
import { centerCameraOn, type Size } from "./camera-directives";

const LOOK_AHEAD_X = 22;
const LOOK_AHEAD_Y = 14;
const CAMERA_DAMP = 0.14;
const CAMERA_SNAP_EPSILON = 0.15;

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

export function interpolatePoint(previous: Point, current: Point, alpha: number): Point {
  const t = clamp(alpha, 0, 1);
  return {
    x: previous.x + (current.x - previous.x) * t,
    y: previous.y + (current.y - previous.y) * t,
  };
}

function lookAhead(player: Point, facing: Direction): Point {
  if (facing === "left") return { x: player.x - LOOK_AHEAD_X, y: player.y };
  if (facing === "right") return { x: player.x + LOOK_AHEAD_X, y: player.y };
  if (facing === "up") return { x: player.x, y: player.y - LOOK_AHEAD_Y };
  return { x: player.x, y: player.y + LOOK_AHEAD_Y };
}

export function dampAxis(
  previous: number,
  target: number,
  viewSize: number,
  areaSize: number,
): number {
  if (areaSize <= viewSize) return (areaSize - viewSize) / 2;
  const gap = target - previous;
  const next = Math.abs(gap) <= CAMERA_SNAP_EPSILON ? target : previous + gap * CAMERA_DAMP;
  return clamp(next, 0, areaSize - viewSize);
}

function axisCamera(
  previous: number | undefined,
  player: number,
  viewSize: number,
  areaSize: number,
  deadZone: number,
): number {
  if (areaSize <= viewSize) return (areaSize - viewSize) / 2;
  const centre = player - viewSize / 2;
  const camera =
    previous === undefined ? centre : clamp(previous, centre - deadZone / 2, centre + deadZone / 2);
  return clamp(camera, 0, areaSize - viewSize);
}

export function followCamera(
  previous: Point | undefined,
  player: Point,
  view: Size,
  area: Size,
  deadZone: Point,
): Point {
  return {
    x: axisCamera(previous?.x, player.x, view.width, area.width, deadZone.x),
    y: axisCamera(previous?.y, player.y, view.height, area.height, deadZone.y),
  };
}

export function smoothFollowCamera(
  previous: Point | undefined,
  player: Point,
  facing: Direction,
  view: Size,
  area: Size,
  deadZone: Point,
  snap: boolean,
): Point {
  if (snap || previous === undefined) {
    return followCamera(previous, player, view, area, deadZone);
  }
  const target = followCamera(previous, lookAhead(player, facing), view, area, deadZone);
  return {
    x: dampAxis(previous.x, target.x, view.width, area.width),
    y: dampAxis(previous.y, target.y, view.height, area.height),
  };
}

export function cutsceneCameraPoint(focus: Point, view: Size, area: Size): Point {
  return centerCameraOn(focus, view, area, 1);
}

export function worldToScreen(
  point: Point,
  camera: Point,
  viewWidth: number,
  viewHeight: number,
  width: number,
  height: number,
  zoom = 1,
): Point {
  const baseScale = Math.min(width / viewWidth, height / viewHeight);
  const scale = baseScale * zoom;
  const letterboxX = (width - viewWidth * baseScale) / 2;
  const letterboxY = (height - viewHeight * baseScale) / 2;
  return {
    x: letterboxX + (point.x - camera.x) * scale,
    y: letterboxY + (point.y - camera.y) * scale,
  };
}

export function screenToWorld(
  point: Point,
  camera: Point,
  viewWidth: number,
  viewHeight: number,
  width: number,
  height: number,
  zoom = 1,
): Point {
  const baseScale = Math.min(width / viewWidth, height / viewHeight);
  const scale = baseScale * zoom;
  if (!Number.isFinite(scale) || scale <= 0) return { x: camera.x, y: camera.y };
  const letterboxX = (width - viewWidth * baseScale) / 2;
  const letterboxY = (height - viewHeight * baseScale) / 2;
  return {
    x: camera.x + (point.x - letterboxX) / scale,
    y: camera.y + (point.y - letterboxY) / scale,
  };
}
