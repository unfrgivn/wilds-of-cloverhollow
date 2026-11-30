import {
  NAV_CELL_SIZE,
  boundPolygon,
  findSpawnSeed,
  signedClearance,
  type BoundedPolygon,
  type NavField,
} from "./nav-geom";
import type { Area } from "./types";

const SQRT2 = 1.41421356;

export const NAV_DIRS: readonly (readonly [number, number, number])[] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [-1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, -1, SQRT2],
];

export function buildNavField(
  area: Area,
  radius: number,
  cellSize = NAV_CELL_SIZE,
): NavField {
  const cols = Math.ceil(area.width / cellSize) + 1;
  const rows = Math.ceil(area.height / cellSize) + 1;
  const total = cols * rows;
  const clearance = new Float32Array(total);
  const reachable = new Uint8Array(total);
  const blockers: BoundedPolygon[] = [];
  for (const poly of area.blockers)
    if (poly.length > 0) blockers.push(boundPolygon(poly));

  for (let gy = 0; gy < rows; gy += 1) {
    const y = gy * cellSize;
    const rowOffset = gy * cols;
    for (let gx = 0; gx < cols; gx += 1) {
      clearance[rowOffset + gx] = signedClearance(
        { x: gx * cellSize, y },
        area.walkable,
        blockers,
      );
    }
  }

  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  for (const spawn of Object.values(area.spawns)) {
    const seed = findSpawnSeed(spawn, clearance, cols, rows, cellSize, radius);
    if (seed >= 0 && reachable[seed] === 0) {
      reachable[seed] = 1;
      queue[tail] = seed;
      tail += 1;
    }
  }

  while (head < tail) {
    const current = queue[head] ?? 0;
    head += 1;
    const gx = current % cols;
    const gy = (current - gx) / cols;
    for (const [dx, dy] of NAV_DIRS) {
      const nx = gx + dx;
      const ny = gy + dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const nIdx = ny * cols + nx;
      if (reachable[nIdx] === 1) continue;
      if ((clearance[nIdx] ?? -Infinity) < radius) continue;
      if (dx !== 0 && dy !== 0) {
        if ((clearance[gy * cols + nx] ?? -Infinity) < radius) continue;
        if ((clearance[ny * cols + gx] ?? -Infinity) < radius) continue;
      }
      reachable[nIdx] = 1;
      queue[tail] = nIdx;
      tail += 1;
    }
  }

  return {
    width: area.width,
    height: area.height,
    cellSize,
    cols,
    rows,
    radius,
    clearance,
    reachable,
  };
}
