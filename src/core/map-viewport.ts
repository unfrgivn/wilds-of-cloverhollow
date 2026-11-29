export const MAP_WORLD_WIDTH = 2400;
export const MAP_WORLD_HEIGHT = 1610;
export const MAP_MAX_ZOOM = 2.6;
export const MAP_ZOOM_STEP = 0.35;
export const MAP_KEY_PAN_STEP = 140;

export type MapViewport = {
  x: number;
  y: number;
  zoom: number;
};

export type MapBounds = {
  width: number;
  height: number;
};

const DEFAULT_FOCUS_ZOOM = 1.35;

function safeDim(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 1;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

/** Computes the fit-to-viewport scale so the entire 2400x1610 valley fits cleanly. */
export function minMapZoom(viewW: number, viewH: number): number {
  const w = safeDim(viewW);
  const h = safeDim(viewH);
  const fit = Math.min(w / MAP_WORLD_WIDTH, h / MAP_WORLD_HEIGHT);
  return Math.min(MAP_MAX_ZOOM, fit);
}

/**
 * Clamps zoom to [minZoom, MAP_MAX_ZOOM] and keeps map edges flush with the viewport:
 * centers any axis whose scaled map is smaller than the viewport, and clamps larger axes
 * so players can never scroll into empty void off-screen.
 */
export function clampMapViewport(
  vp: MapViewport,
  viewW: number,
  viewH: number,
): MapViewport {
  const w = safeDim(viewW);
  const h = safeDim(viewH);
  const minZoom = minMapZoom(w, h);
  const rawZoom = Number.isFinite(vp.zoom) ? vp.zoom : minZoom;
  const zoom = Math.max(minZoom, Math.min(MAP_MAX_ZOOM, rawZoom));
  const scaledW = MAP_WORLD_WIDTH * zoom;
  const scaledH = MAP_WORLD_HEIGHT * zoom;
  const rawX = Number.isFinite(vp.x) ? vp.x : 0;
  const rawY = Number.isFinite(vp.y) ? vp.y : 0;

  const x = scaledW <= w
    ? (w - scaledW) / 2
    : Math.max(w - scaledW, Math.min(0, rawX));
  const y = scaledH <= h
    ? (h - scaledH) / 2
    : Math.max(h - scaledH, Math.min(0, rawY));

  return {
    x: normalizeZero(x),
    y: normalizeZero(y),
    zoom,
  };
}

/** Fits the entire 2400x1610 valley map centered inside the viewport. */
export function fitMapViewport(viewW: number, viewH: number): MapViewport {
  const zoom = minMapZoom(viewW, viewH);
  return clampMapViewport({ x: 0, y: 0, zoom }, viewW, viewH);
}

/** Translates the map viewport by screen pixel delta (dx, dy) and clamps cleanly. */
export function panMapViewport(
  vp: MapViewport,
  dx: number,
  dy: number,
  viewW: number,
  viewH: number,
): MapViewport {
  const safeDx = Number.isFinite(dx) ? dx : 0;
  const safeDy = Number.isFinite(dy) ? dy : 0;
  return clampMapViewport(
    { x: vp.x + safeDx, y: vp.y + safeDy, zoom: vp.zoom },
    viewW,
    viewH,
  );
}

/**
 * Zooms the map to `nextZoom` while keeping the world point under
 * `(focalScreenX, focalScreenY)` pinned to that exact screen pixel.
 */
export function zoomMapViewportAt(
  vp: MapViewport,
  nextZoom: number,
  focalScreenX: number,
  focalScreenY: number,
  viewW: number,
  viewH: number,
): MapViewport {
  const w = safeDim(viewW);
  const h = safeDim(viewH);
  const minZoom = minMapZoom(w, h);
  const cur = clampMapViewport(vp, w, h);
  const fx = Number.isFinite(focalScreenX) ? focalScreenX : w / 2;
  const fy = Number.isFinite(focalScreenY) ? focalScreenY : h / 2;
  const rawNext = Number.isFinite(nextZoom) ? nextZoom : cur.zoom;
  const targetZoom = Math.max(minZoom, Math.min(MAP_MAX_ZOOM, rawNext));

  const worldX = (fx - cur.x) / cur.zoom;
  const worldY = (fy - cur.y) / cur.zoom;
  const nextX = fx - worldX * targetZoom;
  const nextY = fy - worldY * targetZoom;

  return clampMapViewport({ x: nextX, y: nextY, zoom: targetZoom }, w, h);
}

/**
 * Centers the viewport on world coordinates `(worldX, worldY)` using `targetZoom`
 * when provided, or `max(vp.zoom, 1.35)` when focusing a land or landmark pin.
 */
export function centerMapViewportOn(
  vp: MapViewport,
  worldX: number,
  worldY: number,
  viewW: number,
  viewH: number,
  targetZoom?: number,
): MapViewport {
  const w = safeDim(viewW);
  const h = safeDim(viewH);
  const minZoom = minMapZoom(w, h);
  const clampedWorldX = Number.isFinite(worldX)
    ? Math.max(0, Math.min(MAP_WORLD_WIDTH, worldX))
    : MAP_WORLD_WIDTH / 2;
  const clampedWorldY = Number.isFinite(worldY)
    ? Math.max(0, Math.min(MAP_WORLD_HEIGHT, worldY))
    : MAP_WORLD_HEIGHT / 2;
  const curZoom = Number.isFinite(vp.zoom) ? vp.zoom : minZoom;
  const desired = targetZoom !== undefined && Number.isFinite(targetZoom)
    ? targetZoom
    : Math.max(curZoom, DEFAULT_FOCUS_ZOOM);
  const zoom = Math.max(minZoom, Math.min(MAP_MAX_ZOOM, desired));
  const x = w / 2 - clampedWorldX * zoom;
  const y = h / 2 - clampedWorldY * zoom;

  return clampMapViewport({ x, y, zoom }, w, h);
}

/** Pure Euclidean distance between two screen points using `Math.sqrt`. */
export function pointerDistance(
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 0;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Pure pinch scale ratio helper using `Math.sqrt` (returns 1 for invalid distances). */
export function pinchZoomFactor(prevDist: number, nextDist: number): number {
  if (
    !Number.isFinite(prevDist) ||
    !Number.isFinite(nextDist) ||
    prevDist <= 0 ||
    nextDist <= 0
  ) {
    return 1;
  }
  const ratio = nextDist / prevDist;
  return Math.sqrt(ratio * ratio);
}
