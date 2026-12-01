import type { Point } from "../core";
import type {
  PointerHoldEvent, PointerHoldTarget, PointerMoveHoldEvent, PointerMoveHoldTarget,
} from "./pointer-hold-math";

export {
  isConfirmCheckKind, isDirectionalCheckKind, resolveCatchDirection, resolveCometLaneStep,
  resolveLeanDirection, type PointerHoldEvent, type PointerHoldTarget, type PointerMoveHoldEvent,
  type PointerMoveHoldTarget,
} from "./pointer-hold-math";

const INTERACTIVE_SELECTOR = "button, a, input, textarea";

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (target === null) return false;
  if (typeof Element !== "undefined") {
    return target instanceof Element && target.closest(INTERACTIVE_SELECTOR) !== null;
  }
  if (
    typeof target === "object" &&
    "closest" in target &&
    typeof target.closest === "function"
  ) {
    return target.closest(INTERACTIVE_SELECTOR) !== null;
  }
  return false;
}

/**
 * Sticky-proof pointer press-and-hold helper: tracks one active `pointerId`,
 * ignores secondary mouse buttons and interactive controls, captures pointer
 * events cleanly, and releases idempotently on pointer end, lost capture,
 * window blur, or manual `release()`.
 */
export function bindPointerHold(
  target: PointerHoldTarget,
  onHold: (held: boolean) => void,
  canStart: () => boolean,
): { release: () => void } {
  let activePointerId: number | null = null;

  const release = (): void => {
    if (activePointerId === null) return;
    activePointerId = null;
    onHold(false);
  };

  const onPointerDown = (event: PointerHoldEvent): void => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (isInteractiveTarget(event.target)) return;
    if (activePointerId !== null || !canStart()) return;
    event.preventDefault();
    try {
      target.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic or detached pointer events may reject capture; window listeners still release.
    }
    activePointerId = event.pointerId;
    onHold(true);
  };

  const onPointerEnd = (event: PointerHoldEvent): void => {
    if (activePointerId === null || event.pointerId !== activePointerId) return;
    release();
  };

  target.addEventListener("pointerdown", onPointerDown);
  target.addEventListener("pointerup", onPointerEnd);
  target.addEventListener("pointercancel", onPointerEnd);
  target.addEventListener("lostpointercapture", onPointerEnd);

  if (typeof window !== "undefined") {
    window.addEventListener("blur", release);
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
  }

  return { release };
}

/**
 * Sticky-proof directional pointer press/move/hold helper: tracks one active
 * `pointerId` and last pointer coordinates, ignores secondary mouse buttons and
 * interactive controls, refreshes on demand while held, and releases
 * idempotently to `{ x: 0, y: 0 }` on pointer end, lost capture, window blur,
 * or programmatic `release()`.
 */
export function bindPointerMoveHold(
  target: PointerMoveHoldTarget,
  onDirection: (dir: Point) => void,
  resolve: (clientX: number, clientY: number) => Point,
  canStart: () => boolean,
): { release: () => void; refresh: () => void } {
  let activePointerId: number | null = null;
  let lastX = 0;
  let lastY = 0;
  let lastMoveEvent: PointerMoveHoldEvent | null = null;

  const release = (): void => {
    if (activePointerId === null) return;
    activePointerId = null;
    lastMoveEvent = null;
    onDirection({ x: 0, y: 0 });
  };

  const refresh = (): void => {
    if (activePointerId === null) return;
    onDirection(resolve(lastX, lastY));
  };

  const onPointerDown = (event: PointerMoveHoldEvent): void => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (isInteractiveTarget(event.target)) return;
    if (activePointerId !== null || !canStart()) return;
    event.preventDefault();
    try {
      target.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic or detached pointer events may reject capture; window listeners still release.
    }
    activePointerId = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    lastMoveEvent = null;
    onDirection(resolve(lastX, lastY));
  };

  const onPointerMove = (event: PointerMoveHoldEvent): void => {
    if (activePointerId === null || event.pointerId !== activePointerId) return;
    if (event === lastMoveEvent) return;
    lastMoveEvent = event;
    lastX = event.clientX;
    lastY = event.clientY;
    onDirection(resolve(lastX, lastY));
  };

  const onPointerEnd = (event: PointerMoveHoldEvent): void => {
    if (activePointerId === null || event.pointerId !== activePointerId) return;
    release();
  };

  target.addEventListener("pointerdown", onPointerDown);
  target.addEventListener("pointermove", onPointerMove);
  target.addEventListener("pointerup", onPointerEnd);
  target.addEventListener("pointercancel", onPointerEnd);
  target.addEventListener("lostpointercapture", onPointerEnd);

  if (typeof window !== "undefined") {
    window.addEventListener("blur", release);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
  }

  return { release, refresh };
}
