import { distanceToPolygon, pointInPolygon } from "./geometry";
import type { Point, Polygon } from "./types";

export const NAV_CELL_SIZE = 10;

export type NavField = {
  width: number;
  height: number;
  cellSize: number;
  cols: number;
  rows: number;
  radius: number;
  clearance: Float32Array;
  reachable: Uint8Array;
};

export type BoundedPolygon = {
  polygon: Polygon;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function boundPolygon(polygon: Polygon): BoundedPolygon {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of polygon) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { polygon, minX, minY, maxX, maxY };
}

export function signedClearance(
  pt: Point, walkable: Polygon, blockers: readonly BoundedPolygon[],
): number {
  if (!pointInPolygon(pt, walkable)) return -distanceToPolygon(pt, walkable);
  let minD = distanceToPolygon(pt, walkable);
  let insideBlocker = false;
  let worstNeg = 0;
  for (const blocker of blockers) {
    if (insideBlocker) {
      if (pt.x < blocker.minX || pt.x > blocker.maxX || pt.y < blocker.minY || pt.y > blocker.maxY)
        continue;
      if (pointInPolygon(pt, blocker.polygon)) {
        const neg = -distanceToPolygon(pt, blocker.polygon);
        if (neg < worstNeg) worstNeg = neg;
      }
      continue;
    }
    const bx = pt.x < blocker.minX ? blocker.minX - pt.x
      : pt.x > blocker.maxX ? pt.x - blocker.maxX : 0;
    const by = pt.y < blocker.minY ? blocker.minY - pt.y
      : pt.y > blocker.maxY ? pt.y - blocker.maxY : 0;
    if (bx > 0 || by > 0) {
      if (bx * bx + by * by >= minD * minD) continue;
      const d = distanceToPolygon(pt, blocker.polygon);
      if (d < minD) minD = d;
      continue;
    }
    if (pointInPolygon(pt, blocker.polygon)) {
      insideBlocker = true;
      worstNeg = -distanceToPolygon(pt, blocker.polygon);
    } else {
      const d = distanceToPolygon(pt, blocker.polygon);
      if (d < minD) minD = d;
    }
  }
  return insideBlocker ? worstNeg : minD;
}

export function findSpawnSeed(
  spawn: Point, clearance: Float32Array, cols: number, rows: number,
  cellSize: number, radius: number,
): number {
  const sx = clamp(Math.round(spawn.x / cellSize), 0, cols - 1);
  const sy = clamp(Math.round(spawn.y / cellSize), 0, rows - 1);
  const exact = sy * cols + sx;
  if ((clearance[exact] ?? -Infinity) >= radius) return exact;
  let bestIdx = -1;
  let bestDistSq = Infinity;
  for (let dy = -1; dy <= 1; dy += 1) {
    const ny = sy + dy;
    if (ny < 0 || ny >= rows) continue;
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = sx + dx;
      if (nx < 0 || nx >= cols) continue;
      const idx = ny * cols + nx;
      if ((clearance[idx] ?? -Infinity) < radius) continue;
      const wx = nx * cellSize - spawn.x;
      const wy = ny * cellSize - spawn.y;
      const dSq = wx * wx + wy * wy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
  }
  return bestIdx;
}

export function clearanceAt(field: NavField, point: Point): number {
  const fx = clamp(point.x / field.cellSize, 0, field.cols - 1);
  const fy = clamp(point.y / field.cellSize, 0, field.rows - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(x0 + 1, field.cols - 1);
  const y1 = Math.min(y0 + 1, field.rows - 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const row0 = y0 * field.cols;
  const row1 = y1 * field.cols;
  const c00 = field.clearance[row0 + x0] ?? 0;
  const c10 = field.clearance[row0 + x1] ?? 0;
  const c01 = field.clearance[row1 + x0] ?? 0;
  const c11 = field.clearance[row1 + x1] ?? 0;
  const top = c00 + (c10 - c00) * tx;
  const bottom = c01 + (c11 - c01) * tx;
  return top + (bottom - top) * ty;
}

export function gradientAt(field: NavField, point: Point): Point {
  const h = field.cellSize * 0.5;
  const gx =
    (clearanceAt(field, { x: point.x + h, y: point.y }) -
      clearanceAt(field, { x: point.x - h, y: point.y })) /
    (2 * h);
  const gy =
    (clearanceAt(field, { x: point.x, y: point.y + h }) -
      clearanceAt(field, { x: point.x, y: point.y - h })) /
    (2 * h);
  const mag = Math.sqrt(gx * gx + gy * gy);
  if (mag < 0.0001) return { x: 0, y: 0 };
  return { x: gx / mag, y: gy / mag };
}

export function nearestWalkablePoint(
  field: NavField,
  point: Point,
  maxSearchCells = 12,
): Point | null {
  const cx = clamp(Math.round(point.x / field.cellSize), 0, field.cols - 1);
  const cy = clamp(Math.round(point.y / field.cellSize), 0, field.rows - 1);
  if (
    point.x >= 0 &&
    point.x <= field.width &&
    point.y >= 0 &&
    point.y <= field.height &&
    clearanceAt(field, point) >= field.radius &&
    field.reachable[cy * field.cols + cx] === 1
  ) {
    return { x: point.x, y: point.y };
  }

  let bestX = -1;
  let bestY = -1;
  let bestDistSq = Infinity;

  const checkCell = (gx: number, gy: number): void => {
    if (gx < 0 || gx >= field.cols || gy < 0 || gy >= field.rows) return;
    const idx = gy * field.cols + gx;
    if (field.reachable[idx] !== 1) return;
    if ((field.clearance[idx] ?? -Infinity) < field.radius) return;
    const dx = gx * field.cellSize - point.x;
    const dy = gy * field.cellSize - point.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = gx;
      bestY = gy;
    }
  };

  checkCell(cx, cy);
  for (let ring = 1; ring <= maxSearchCells; ring += 1) {
    const minPossible = (ring - 0.5) * field.cellSize;
    if (bestX >= 0 && minPossible * minPossible >= bestDistSq) break;
    const minX = cx - ring;
    const maxX = cx + ring;
    const minY = cy - ring;
    const maxY = cy + ring;
    for (let gx = minX; gx <= maxX; gx += 1) {
      checkCell(gx, minY);
      checkCell(gx, maxY);
    }
    for (let gy = minY + 1; gy < maxY; gy += 1) {
      checkCell(minX, gy);
      checkCell(maxX, gy);
    }
  }

  if (bestX < 0) return null;
  return { x: bestX * field.cellSize, y: bestY * field.cellSize };
}

export function segmentWalkable(
  field: NavField,
  a: Point,
  b: Point,
  minClearance?: number,
): boolean {
  const threshold = minClearance ?? field.radius + 0.5;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  const stepSize = Math.max(0.5, field.cellSize * 0.5);
  const steps = Math.max(1, Math.ceil(length / stepSize));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const sample = { x: a.x + dx * t, y: a.y + dy * t };
    if (clearanceAt(field, sample) < threshold) return false;
  }
  return true;
}

export function stringPull(field: NavField, raw: readonly Point[]): Point[] {
  const smooth: Point[] = [];
  let index = 0;
  while (index < raw.length - 1) {
    const current = raw[index];
    if (current === undefined) break;
    let next = index + 1;
    for (let j = raw.length - 1; j > index + 1; j -= 1) {
      const target = raw[j];
      if (target !== undefined && segmentWalkable(field, current, target)) {
        next = j;
        break;
      }
    }
    const chosen = raw[next];
    if (chosen !== undefined) smooth.push(chosen);
    index = next;
  }
  return smooth;
}
