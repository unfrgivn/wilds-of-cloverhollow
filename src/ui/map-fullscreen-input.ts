import {
  MAP_MAX_ZOOM, MAP_ZOOM_STEP, fitMapViewport, panMapViewport, pinchZoomFactor,
  pointerDistance, zoomMapViewportAt, type MapViewport,
} from "../core/map-viewport";

const DRAG_THRESHOLD_PX = 6;

export type MapPanDirection = "up" | "down" | "left" | "right";

export function mapPanVectorForDirection(
  dir: MapPanDirection, step: number,
): { dx: number; dy: number } {
  if (dir === "left") return { dx: step, dy: 0 };
  if (dir === "right") return { dx: -step, dy: 0 };
  if (dir === "up") return { dx: 0, dy: step };
  return { dx: 0, dy: -step };
}

export function mapPanDirectionForKey(code: string): MapPanDirection | null {
  if (code === "ArrowLeft" || code === "KeyA") return "left";
  if (code === "ArrowRight" || code === "KeyD") return "right";
  if (code === "ArrowUp" || code === "KeyW") return "up";
  if (code === "ArrowDown" || code === "KeyS") return "down";
  return null;
}

export function mapZoomDeltaForKey(code: string, key: string): -1 | 0 | 1 {
  if (code === "Equal" || code === "NumpadAdd" || code === "PageUp" || key === "+" || key === "=") {
    return 1;
  }
  if (
    code === "Minus" || code === "NumpadSubtract" || code === "PageDown" ||
    key === "-" || key === "_"
  ) return -1;
  return 0;
}

export function mapLandStepDeltaForKey(
  code: string, key: string, shiftKey: boolean,
): -1 | 1 | 0 {
  if (code === "KeyN" || key === "n" || key === "N") return shiftKey ? -1 : 1;
  if (code === "Comma" || key === "," || key === "<") return -1;
  if (code === "Period" || key === "." || key === ">") return 1;
  return 0;
}

export function nextRevealedLandId<T extends { id: string; revealed: boolean }>(
  lands: readonly T[], currentId: string | null, delta: -1 | 1,
): T | null {
  const revealed = lands.filter((l) => l.revealed);
  if (revealed.length === 0) return null;
  const idx = currentId === null ? -1 : revealed.findIndex((l) => l.id === currentId);
  const nextIdx = idx === -1
    ? (delta > 0 ? 0 : revealed.length - 1)
    : (((idx + delta) % revealed.length) + revealed.length) % revealed.length;
  return revealed[nextIdx] ?? null;
}

export type MapGestureHost = {
  viewport: HTMLElement;
  isOpen: () => boolean;
  getViewport: () => MapViewport;
  viewSize: () => { w: number; h: number };
  applyViewport: (next: MapViewport, smooth: boolean) => void;
};

export type MapGestureController = {
  shouldSuppressClick: () => boolean;
  reset: () => void;
};

/**
 * Binds pointer drag (with 6px threshold + pointer capture), two-finger pinch-to-zoom & pan,
 * mouse/trackpad wheel pan, Ctrl/Meta-wheel focal zoom, and empty-map double-click zoom.
 */
export function bindMapFullscreenGestures(host: MapGestureHost): MapGestureController {
  const { viewport } = host;
  const activePointers = new Map<number, { x: number; y: number }>();
  let drag: {
    pointerId: number; startX: number; startY: number; lastX: number; lastY: number;
    moved: boolean;
  } | null = null;
  let pinch: { prevDist: number; prevMidX: number; prevMidY: number } | null = null;
  let suppressClick = false;

  viewport.addEventListener("pointerdown", (event) => {
    if (!host.isOpen()) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size === 1) {
      drag = {
        pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
        lastX: event.clientX, lastY: event.clientY, moved: false,
      };
      pinch = null;
    } else if (activePointers.size === 2) {
      const [a, b] = activePointers.values();
      if (a !== undefined && b !== undefined) {
        const rect = viewport.getBoundingClientRect();
        pinch = {
          prevDist: Math.max(1, pointerDistance(a.x, a.y, b.x, b.y)),
          prevMidX: (a.x + b.x) / 2 - rect.left, prevMidY: (a.y + b.y) / 2 - rect.top,
        };
      }
      if (drag !== null) drag.moved = true;
    }
  });

  viewport.addEventListener("pointermove", (event) => {
    if (!activePointers.has(event.pointerId)) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const { w, h } = host.viewSize();
    const vp = host.getViewport();

    if (activePointers.size >= 2 && pinch !== null) {
      const [a, b] = activePointers.values();
      if (a === undefined || b === undefined) return;
      const rect = viewport.getBoundingClientRect();
      const nextDist = Math.max(1, pointerDistance(a.x, a.y, b.x, b.y));
      const midX = (a.x + b.x) / 2 - rect.left;
      const midY = (a.y + b.y) / 2 - rect.top;
      const panned = panMapViewport(vp, midX - pinch.prevMidX, midY - pinch.prevMidY, w, h);
      const factor = pinchZoomFactor(pinch.prevDist, nextDist);
      host.applyViewport(zoomMapViewportAt(panned, panned.zoom * factor, midX, midY, w, h), false);
      pinch = { prevDist: nextDist, prevMidX: midX, prevMidY: midY };
      return;
    }

    if (drag !== null && drag.pointerId === event.pointerId) {
      const total = pointerDistance(drag.startX, drag.startY, event.clientX, event.clientY);
      if (!drag.moved && total >= DRAG_THRESHOLD_PX) {
        drag.moved = true;
        viewport.classList.add("is-dragging");
        if (typeof viewport.setPointerCapture === "function") {
          try { viewport.setPointerCapture(event.pointerId); } catch { /* synthetic pointer */ }
        }
      }
      if (drag.moved) {
        const dx = event.clientX - drag.lastX;
        const dy = event.clientY - drag.lastY;
        drag.lastX = event.clientX; drag.lastY = event.clientY;
        host.applyViewport(panMapViewport(vp, dx, dy, w, h), false);
      }
    }
  });

  const endPointer = (event: PointerEvent): void => {
    if (!activePointers.has(event.pointerId)) return;
    const wasMoved = drag?.pointerId === event.pointerId && drag.moved;
    activePointers.delete(event.pointerId);
    if (activePointers.size < 2) pinch = null;
    if (drag?.pointerId === event.pointerId) drag = null;
    if (activePointers.size === 0) viewport.classList.remove("is-dragging");
    if (wasMoved) { suppressClick = true; queueMicrotask(() => { suppressClick = false; }); }
  };
  viewport.addEventListener("pointerup", endPointer);
  viewport.addEventListener("pointercancel", endPointer);

  viewport.addEventListener("wheel", (event) => {
    if (!host.isOpen()) return;
    event.preventDefault();
    const { w, h } = host.viewSize();
    const vp = host.getViewport();
    if (event.ctrlKey || event.metaKey) {
      const rect = viewport.getBoundingClientRect();
      const fx = event.clientX - rect.left; const fy = event.clientY - rect.top;
      const stepScale = Math.min(0.32, Math.abs(event.deltaY) * 0.01 + 0.04);
      const factor = event.deltaY < 0 ? 1 + stepScale : 1 / (1 + stepScale);
      host.applyViewport(zoomMapViewportAt(vp, vp.zoom * factor, fx, fy, w, h), false);
    } else {
      host.applyViewport(panMapViewport(vp, -event.deltaX, -event.deltaY, w, h), false);
    }
  }, { passive: false });

  viewport.addEventListener("dblclick", (event) => {
    if (!host.isOpen()) return;
    if (event.target instanceof HTMLElement && event.target.closest("button") !== null) return;
    const { w, h } = host.viewSize();
    const vp = host.getViewport();
    const rect = viewport.getBoundingClientRect();
    const fx = event.clientX - rect.left; const fy = event.clientY - rect.top;
    if (vp.zoom >= MAP_MAX_ZOOM - 0.05) {
      host.applyViewport(fitMapViewport(w, h), true);
    } else {
      host.applyViewport(
        zoomMapViewportAt(vp, Math.min(MAP_MAX_ZOOM, vp.zoom + MAP_ZOOM_STEP * 2), fx, fy, w, h),
        true,
      );
    }
  });

  return {
    shouldSuppressClick: () => suppressClick,
    reset: () => {
      activePointers.clear(); drag = null; pinch = null; suppressClick = false;
      viewport.classList.remove("is-dragging");
    },
  };
}
