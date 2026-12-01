import type { Point } from "../core";

export const DEFAULT_OVERWORLD_DEAD_RADIUS = 18;
export const DEFAULT_OVERWORLD_RAMP_RADIUS = 64;
export const DEFAULT_OVERWORLD_TAP_DRAG = 12;
export const DEFAULT_OVERWORLD_TAP_DURATION_MS = 260;
export const DEFAULT_OVERWORLD_TAP_RADIUS = 96;
export const DEFAULT_OVERWORLD_TAP_PLAYER_TRAVEL = 20;

export type OverworldPointerEvent = {
  pointerId: number; pointerType: string; button: number;
  clientX: number; clientY: number; preventDefault: () => void;
};
export type OverworldPointerEventType =
  | "pointerdown" | "pointermove" | "pointerup" | "pointercancel"
  | "lostpointercapture" | "contextmenu";
export type OverworldPointerTarget = {
  addEventListener: (
    type: OverworldPointerEventType, listener: (event: OverworldPointerEvent) => void,
  ) => void;
  setPointerCapture?: (pointerId: number) => void;
};
export type OverworldPointerSteerOptions = {
  canvas: OverworldPointerTarget; canSteer: () => boolean;
  playerScreen: () => Point | null; playerWorld?: () => Point | null;
  onMove: (dir: Point) => void; onTapNearPlayer?: () => void;
  onTapGround?: (screenPoint: Point) => void; isPhotoMode?: () => boolean;
  isTouchUi?: () => boolean; onPhotoSnap?: () => void; onPhotoExit?: () => void;
  now?: () => number; deadRadius?: number; rampRadius?: number;
};
export type PhotoModePointerActionOptions = {
  photoMode: boolean; touchUiActive: boolean; pointerType: string;
  button: number; eventType: "pointerup" | "contextmenu";
};
export type PhotoModePointerAction = "snap" | "exit" | null;
export type OverworldPointerSteer = {
  sync: () => void; release: () => void; isActive: () => boolean;
};

/** Classifies desktop canvas pointer gestures in Photo Mode (click snaps, contextmenu exits). */
export function photoModePointerAction(
  options: PhotoModePointerActionOptions,
): PhotoModePointerAction {
  if (!options.photoMode || options.touchUiActive || options.pointerType === "touch") return null;
  if (options.eventType === "pointerup" && options.button === 0) return "snap";
  if (options.eventType === "contextmenu") return "exit";
  return null;
}

/** Maps pointer and player screen positions into a ramped overworld steering vector. */
export function computeOverworldSteer(
  pointer: Point, player: Point,
  deadRadius = DEFAULT_OVERWORLD_DEAD_RADIUS, rampRadius = DEFAULT_OVERWORLD_RAMP_RADIUS,
): Point {
  const dx = pointer.x - player.x, dy = pointer.y - player.y, distance = Math.hypot(dx, dy);
  if (!Number.isFinite(distance) || distance <= deadRadius || distance === 0) return { x: 0, y: 0 };
  const span = Math.max(1, rampRadius - deadRadius);
  const magnitude = Math.min(1, (distance - deadRadius) / span);
  return { x: (dx / distance) * magnitude, y: (dy / distance) * magnitude };
}

/**
 * Returns true when a pointerdown/pointerup pair is a brief, low-drag click
 * within `nearPlayerRadius` of Fae's screen anchor, qualifying for quick
 * overworld companion petting or bench resting without accidental steering.
 */
export function isOverworldTap(
  downPoint: Point, upPoint: Point, elapsedMs: number, playerScreen: Point | null,
  maxDragPx = DEFAULT_OVERWORLD_TAP_DRAG, maxDurationMs = DEFAULT_OVERWORLD_TAP_DURATION_MS,
  nearPlayerRadius = DEFAULT_OVERWORLD_TAP_RADIUS,
): boolean {
  if (playerScreen === null) return false;
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > maxDurationMs) return false;
  const drag = Math.hypot(upPoint.x - downPoint.x, upPoint.y - downPoint.y);
  if (!Number.isFinite(drag) || drag > maxDragPx) return false;
  const distanceFromPlayer = Math.hypot(upPoint.x - playerScreen.x, upPoint.y - playerScreen.y);
  return Number.isFinite(distanceFromPlayer) && distanceFromPlayer <= nearPlayerRadius;
}

/**
 * Returns true when a pointerdown/pointerup pair qualifies as an open-ground
 * click-to-walk tap: brief, low-drag, outside the near-player pet/rest radius,
 * and without hold-steering already walking Fae while the button was held.
 */
export function isOverworldGroundTap(
  downPoint: Point, upPoint: Point, elapsedMs: number,
  downPlayer: Point | null, upPlayer: Point | null,
  options?: { maxDurationMs?: number; maxDrag?: number; maxPlayerTravel?: number },
): boolean {
  const maxDurationMs = options?.maxDurationMs ?? DEFAULT_OVERWORLD_TAP_DURATION_MS;
  const maxDrag = options?.maxDrag ?? DEFAULT_OVERWORLD_TAP_DRAG;
  const maxPlayerTravel = options?.maxPlayerTravel ?? DEFAULT_OVERWORLD_TAP_PLAYER_TRAVEL;
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > maxDurationMs) return false;
  const drag = Math.hypot(upPoint.x - downPoint.x, upPoint.y - downPoint.y);
  if (!Number.isFinite(drag) || drag > maxDrag) return false;
  if (downPlayer === null || upPlayer === null) return false;
  const playerTravel = Math.hypot(upPlayer.x - downPlayer.x, upPlayer.y - downPlayer.y);
  if (!Number.isFinite(playerTravel) || playerTravel > maxPlayerTravel) return false;
  return !isOverworldTap(downPoint, upPoint, elapsedMs, upPlayer, maxDrag, maxDurationMs);
}
