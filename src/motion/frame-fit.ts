/** A point or a box in screen space as three.js has it: -1 to 1, with up positive. */
export type NdcPoint = { x: number; y: number };
export type NdcBox = { left: number; right: number; bottom: number; top: number };
/** A picture shrunk about its middle and then slid: p' = p * zoom + (x, y). */
export type Fit = { zoom: number; x: number; y: number };

/**
 * What is clear during a fight. `wide` runs edge to edge, with the thumb controls in `blocked`
 * standing in its corners; `narrow` is the column between them, clear all the way up.
 */
export type Room = { wide: NdcBox; blocked: readonly NdcBox[]; narrow: NdcBox };

export const WHOLE: Fit = { zoom: 1, x: 0, y: 0 };
const SMALLEST = 0.5;

/** How far a span has to slide to sit inside its room, or to straddle it evenly if it can't. */
function slide(low: number, high: number, floor: number, ceiling: number): number {
  if (high - low > ceiling - floor) return (floor + ceiling - low - high) / 2;
  if (low < floor) return floor - low;
  return high > ceiling ? ceiling - high : 0;
}

/**
 * The least change that brings every point into the clear part of the screen: the picture only
 * shrinks if they can't all fit, and only slides as far as it must.
 */
export function fitInto(points: readonly NdcPoint[], safe: NdcBox): Fit {
  if (points.length === 0) return WHOLE;
  const xs = points.map((point) => point.x); const ys = points.map((point) => point.y);
  const low = { x: Math.min(...xs), y: Math.min(...ys) };
  const high = { x: Math.max(...xs), y: Math.max(...ys) };
  const zoom = Math.max(SMALLEST, Math.min(1,
    (safe.right - safe.left) / Math.max(1e-6, high.x - low.x),
    (safe.top - safe.bottom) / Math.max(1e-6, high.y - low.y)));
  return {
    zoom,
    x: slide(low.x * zoom, high.x * zoom, safe.left, safe.right),
    y: slide(low.y * zoom, high.y * zoom, safe.bottom, safe.top),
  };
}

const STEP = 0.02;
const TRIES = 8;

/** Slides worth trying along one axis: the least one first, then ever further either way. */
function slides(low: number, high: number, floor: number, ceiling: number): number[] {
  const least = slide(low, high, floor, ceiling);
  const from = floor - low; const to = ceiling - high;
  if (to <= from) return [least];
  const spread = Array.from({ length: TRIES + 1 }, (_, i) => from + (to - from) * i / TRIES);
  return [least, ...spread.sort((a, b) => Math.abs(a - least) - Math.abs(b - least))];
}

/**
 * Like `fitInto` across the whole screen, sliding and then shrinking until no point lies under a
 * control. It never does worse than keeping between the controls.
 */
export function fitAround(points: readonly NdcPoint[], room: Room): Fit {
  if (points.length === 0) return WHOLE;
  const between = fitInto(points, room.narrow);
  const widest = fitInto(points, room.wide);
  const xs = points.map((point) => point.x); const ys = points.map((point) => point.y);
  for (let zoom = widest.zoom; zoom > between.zoom; zoom -= STEP) {
    const across = slides(Math.min(...xs) * zoom, Math.max(...xs) * zoom,
      room.wide.left, room.wide.right);
    const y = slide(Math.min(...ys) * zoom, Math.max(...ys) * zoom,
      room.wide.bottom, room.wide.top);
    const x = across.find((x) => points.every((point) => room.blocked.every((box) => {
      const px = point.x * zoom + x; const py = point.y * zoom + y;
      return px <= box.left || px >= box.right || py <= box.bottom || py >= box.top;
    })));
    if (x !== undefined) return { zoom, x, y };
  }
  return between;
}
