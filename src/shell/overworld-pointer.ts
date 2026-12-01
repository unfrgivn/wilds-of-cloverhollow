import type { Point } from "../core";
import {
  computeOverworldSteer, DEFAULT_OVERWORLD_DEAD_RADIUS, DEFAULT_OVERWORLD_RAMP_RADIUS,
  DEFAULT_OVERWORLD_TAP_DRAG, DEFAULT_OVERWORLD_TAP_DURATION_MS,
  DEFAULT_OVERWORLD_TAP_PLAYER_TRAVEL, DEFAULT_OVERWORLD_TAP_RADIUS, isOverworldGroundTap,
  isOverworldTap, photoModePointerAction, type OverworldPointerEvent,
  type OverworldPointerEventType, type OverworldPointerSteer, type OverworldPointerSteerOptions,
  type OverworldPointerTarget, type PhotoModePointerAction, type PhotoModePointerActionOptions,
} from "./overworld-pointer-math";

export {
  computeOverworldSteer, DEFAULT_OVERWORLD_DEAD_RADIUS, DEFAULT_OVERWORLD_RAMP_RADIUS,
  DEFAULT_OVERWORLD_TAP_DRAG, DEFAULT_OVERWORLD_TAP_DURATION_MS,
  DEFAULT_OVERWORLD_TAP_PLAYER_TRAVEL, DEFAULT_OVERWORLD_TAP_RADIUS, isOverworldGroundTap,
  isOverworldTap, photoModePointerAction, type OverworldPointerEvent,
  type OverworldPointerEventType, type OverworldPointerSteer, type OverworldPointerSteerOptions,
  type OverworldPointerTarget, type PhotoModePointerAction, type PhotoModePointerActionOptions,
};

/**
 * Sticky-proof desktop mouse/pen press-and-hold overworld steering on the game
 * canvas. Ignores touch pointers (leaving the virtual joystick untouched) and
 * secondary mouse buttons, tracks one active pointer, recomputes per tick via
 * `sync()` so Fae decelerates to a clean stop beside the cursor, fires
 * `onTapNearPlayer` on crisp clicks near Fae, and releases idempotently on
 * pointer end, lost capture, blur, hidden tab, or overlay open.
 */
export function bindOverworldPointerSteer(
  options: OverworldPointerSteerOptions,
): OverworldPointerSteer {
  const now = options.now ?? (() => performance.now());
  let activePointerId: number | null = null, lastPointer: Point = { x: 0, y: 0 };
  let downPoint: Point = { x: 0, y: 0 }, downPlayer: Point | null = null;
  let downWorld: Point | null = null, downTime = 0;
  let lastMoveEvent: OverworldPointerEvent | null = null, photoPointerId: number | null = null;
  let photoDownPoint: Point = { x: 0, y: 0 };

  const emitSteer = (): void => {
    const player = options.playerScreen();
    if (player === null) { options.onMove({ x: 0, y: 0 }); return; }
    options.onMove(
      computeOverworldSteer(lastPointer, player, options.deadRadius, options.rampRadius),
    );
  };
  const clearPhotoPointer = (): void => { photoPointerId = null; };
  const release = (): void => {
    if (options.isPhotoMode?.() !== true) photoPointerId = null;
    if (activePointerId === null) return;
    activePointerId = null; downPlayer = null; downWorld = null; lastMoveEvent = null;
    options.onMove({ x: 0, y: 0 });
  };
  const sync = (): void => {
    if (activePointerId === null) return;
    if (!options.canSteer()) { release(); return; }
    emitSteer();
  };

  const isActive = (): boolean => activePointerId !== null;

  const onPointerDown = (event: OverworldPointerEvent): void => {
    if (options.isPhotoMode?.() === true) {
      if (
        !(options.isTouchUi?.() ?? false) &&
        event.pointerType !== "touch" &&
        event.button === 0
      ) {
        event.preventDefault();
        photoPointerId = event.pointerId;
        photoDownPoint = { x: event.clientX, y: event.clientY };
      }
      return;
    }
    if (
      (event.pointerType !== "mouse" && event.pointerType !== "pen") ||
      event.button !== 0
    ) {
      return;
    }
    if (activePointerId !== null || !options.canSteer()) return;
    event.preventDefault();
    try {
      options.canvas.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic or detached events may reject capture; window listeners still release.
    }
    activePointerId = event.pointerId;
    lastPointer = { x: event.clientX, y: event.clientY };
    downPoint = { x: event.clientX, y: event.clientY };
    downPlayer = options.playerScreen();
    downWorld = options.playerWorld?.() ?? null;
    downTime = now();
    lastMoveEvent = null;
    emitSteer();
  };

  const onPointerMove = (event: OverworldPointerEvent): void => {
    if (activePointerId === null || event.pointerId !== activePointerId) return;
    if (event === lastMoveEvent) return;
    lastMoveEvent = event;
    lastPointer = { x: event.clientX, y: event.clientY };
    if (!options.canSteer()) {
      release();
      return;
    }
    emitSteer();
  };

  const onPointerUp = (event: OverworldPointerEvent): void => {
    if (photoPointerId !== null && event.pointerId === photoPointerId) {
      photoPointerId = null;
      const drag = Math.hypot(
        event.clientX - photoDownPoint.x,
        event.clientY - photoDownPoint.y,
      );
      const action = photoModePointerAction({
        photoMode: options.isPhotoMode?.() ?? false,
        touchUiActive: options.isTouchUi?.() ?? false,
        pointerType: event.pointerType,
        button: event.button,
        eventType: "pointerup",
      });
      if (action === "snap" && Number.isFinite(drag) && drag <= DEFAULT_OVERWORLD_TAP_DRAG) {
        options.onPhotoSnap?.();
      }
      return;
    }
    if (activePointerId === null || event.pointerId !== activePointerId) return;
    const upPoint: Point = { x: event.clientX, y: event.clientY };
    const elapsedMs = now() - downTime;
    const canSteerNow = options.canSteer();
    const player = canSteerNow ? options.playerScreen() : null;
    const upWorld = canSteerNow ? (options.playerWorld?.() ?? null) : null;
    const worldTravel =
      downWorld !== null && upWorld !== null
        ? Math.hypot(upWorld.x - downWorld.x, upWorld.y - downWorld.y)
        : 0;
    const nearTap = canSteerNow && isOverworldTap(downPoint, upPoint, elapsedMs, player);
    const groundTap =
      canSteerNow &&
      Number.isFinite(worldTravel) &&
      worldTravel <= DEFAULT_OVERWORLD_TAP_PLAYER_TRAVEL &&
      isOverworldGroundTap(downPoint, upPoint, elapsedMs, downPlayer, player);
    release();
    if (nearTap) options.onTapNearPlayer?.();
    else if (groundTap) options.onTapGround?.(upPoint);
  };

  const onPointerCancel = (event: OverworldPointerEvent): void => {
    if (photoPointerId !== null && event.pointerId === photoPointerId) {
      photoPointerId = null;
    }
    if (activePointerId === null || event.pointerId !== activePointerId) return;
    release();
  };

  const onContextMenu = (event: OverworldPointerEvent): void => {
    const pointerType =
      typeof event.pointerType === "string" && event.pointerType.length > 0
        ? event.pointerType
        : "mouse";
    const action = photoModePointerAction({
      photoMode: options.isPhotoMode?.() ?? false,
      touchUiActive: options.isTouchUi?.() ?? false,
      pointerType,
      button: event.button,
      eventType: "contextmenu",
    });
    if (action === "exit") {
      event.preventDefault();
      photoPointerId = null;
      options.onPhotoExit?.();
    }
  };

  options.canvas.addEventListener("pointerdown", onPointerDown);
  options.canvas.addEventListener("pointermove", onPointerMove);
  options.canvas.addEventListener("pointerup", onPointerUp);
  options.canvas.addEventListener("pointercancel", onPointerCancel);
  options.canvas.addEventListener("lostpointercapture", onPointerCancel);
  options.canvas.addEventListener("contextmenu", onContextMenu);

  if (typeof window !== "undefined") {
    window.addEventListener("blur", () => { clearPhotoPointer(); release(); });
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
  }
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { clearPhotoPointer(); release(); }
    });
  }
  return { sync, release, isActive };
}
