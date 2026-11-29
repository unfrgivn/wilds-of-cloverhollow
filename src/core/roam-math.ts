import type { Area, Direction, Point, Polygon, PropState, State, Wild, World } from "./types";
import { distance, distanceToPolygon, pointInPolygon, resolveCollision } from "./geometry";
import { propCovers } from "./props";
import { nextRandom } from "./random";

export const WILD_GRID = 25;
export const WILD_BOX = { width: 50, height: 70 };
export const WILD_ATTEMPTS = 32;
export const WILD_FACINGS: readonly Direction[] = ["up", "down", "left", "right"];

export type GridBounds = {
  minGx: number; maxGx: number; minGy: number; maxGy: number; cols: number; rows: number;
};

export type SolidBox = {
  poly: Polygon; minX: number; maxX: number; minY: number; maxY: number;
};

export type ReachabilityGrid = {
  bounds: GridBounds; passable: Int8Array; area: Area;
  solids: readonly SolidBox[]; radius: number; components: Uint8Array[];
};

export type OccludingProp = { state: PropState; left: number; right: number };

export function solidBox(poly: Polygon): SolidBox {
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const [vx, vy] of poly) {
    if (vx < minX) minX = vx;
    if (vx > maxX) maxX = vx;
    if (vy < minY) minY = vy;
    if (vy > maxY) maxY = vy;
  }
  return { poly, minX, maxX, minY, maxY };
}

export function pointClearOfSolids(
  point: Point,
  walkable: Polygon,
  solids: readonly SolidBox[],
  walkableMargin: number,
  solidMargin: number,
): boolean {
  if (!pointInPolygon(point, walkable) || distanceToPolygon(point, walkable) < walkableMargin)
    return false;
  for (const solid of solids) {
    if (
      point.x < solid.minX - solidMargin || point.x > solid.maxX + solidMargin ||
      point.y < solid.minY - solidMargin || point.y > solid.maxY + solidMargin
    ) continue;
    if (pointInPolygon(point, solid.poly) || distanceToPolygon(point, solid.poly) < solidMargin)
      return false;
  }
  return true;
}

export function cellPassable(grid: ReachabilityGrid, gx: number, gy: number): boolean {
  const { minGx, maxGx, minGy, maxGy, cols } = grid.bounds;
  if (gx < minGx || gx > maxGx || gy < minGy || gy > maxGy) return false;
  const idx = (gy - minGy) * cols + (gx - minGx);
  const cached = grid.passable[idx];
  if (cached !== 0) return cached === 1;
  const ok = pointClearOfSolids(
    { x: gx * WILD_GRID, y: gy * WILD_GRID },
    grid.area.walkable, grid.solids, grid.radius, grid.radius,
  );
  grid.passable[idx] = ok ? 1 : -1;
  return ok;
}

export function roamSegmentClear(
  a: Point, b: Point, walkable: Polygon, solids: readonly SolidBox[], margin: number,
): boolean {
  for (const ratio of [0.25, 0.5, 0.75]) {
    const sample = { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio };
    if (!pointClearOfSolids(sample, walkable, solids, margin, margin)) return false;
  }
  return true;
}

export function segmentInsideClear(
  a: Point, b: Point, walkable: Polygon, solids: readonly SolidBox[],
): boolean {
  for (const ratio of [0.25, 0.5, 0.75]) {
    const sample = { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio };
    if (!pointInPolygon(sample, walkable)) return false;
    for (const solid of solids) {
      if (
        sample.x < solid.minX || sample.x > solid.maxX ||
        sample.y < solid.minY || sample.y > solid.maxY
      ) continue;
      if (pointInPolygon(sample, solid.poly)) return false;
    }
  }
  return true;
}

export function reachableFrom(grid: ReachabilityGrid, start: Point): Uint8Array | null {
  const { minGx, minGy, cols, rows } = grid.bounds;
  const startGx = Math.round(start.x / WILD_GRID);
  const startGy = Math.round(start.y / WILD_GRID);
  let seedGx: number | undefined;
  let seedGy: number | undefined;
  if (cellPassable(grid, startGx, startGy)) {
    const cellPt = { x: startGx * WILD_GRID, y: startGy * WILD_GRID };
    if (segmentInsideClear(start, cellPt, grid.area.walkable, grid.solids)) {
      seedGx = startGx; seedGy = startGy;
    }
  }
  if (seedGx === undefined) {
    let bestDist = Infinity;
    for (let ring = 1; ring <= 2 && seedGx === undefined; ring += 1) {
      for (let dy = -ring; dy <= ring; dy += 1) {
        for (let dx = -ring; dx <= ring; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          const gx = startGx + dx; const gy = startGy + dy;
          if (!cellPassable(grid, gx, gy)) continue;
          const cellPt = { x: gx * WILD_GRID, y: gy * WILD_GRID };
          if (!segmentInsideClear(start, cellPt, grid.area.walkable, grid.solids)) continue;
          const gap = distance(start, cellPt);
          if (gap < bestDist) { bestDist = gap; seedGx = gx; seedGy = gy; }
        }
      }
    }
  }
  if (seedGx === undefined || seedGy === undefined) return null;
  const startIdx = (seedGy - minGy) * cols + (seedGx - minGx);
  for (const cached of grid.components) if (cached[startIdx] === 1) return cached;
  const visited = new Uint8Array(cols * rows);
  visited[startIdx] = 1;
  const queue: number[] = [startIdx];
  const dirs: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let head = 0;
  while (head < queue.length) {
    const idx = queue[head] ?? 0;
    head += 1;
    const gx = minGx + (idx % cols);
    const gy = minGy + Math.floor(idx / cols);
    const curPt = { x: gx * WILD_GRID, y: gy * WILD_GRID };
    for (const [dx, dy] of dirs) {
      const nx = gx + dx; const ny = gy + dy;
      if (!cellPassable(grid, nx, ny)) continue;
      const nIdx = (ny - minGy) * cols + (nx - minGx);
      if (visited[nIdx] === 1) continue;
      const mid = { x: curPt.x + dx * (WILD_GRID / 2), y: curPt.y + dy * (WILD_GRID / 2) };
      if (!pointClearOfSolids(mid, grid.area.walkable, grid.solids, grid.radius, grid.radius))
        continue;
      visited[nIdx] = 1;
      queue.push(nIdx);
    }
  }
  grid.components.push(visited);
  return visited;
}

export function isReachablePoint(
  grid: ReachabilityGrid, visited: Uint8Array, point: Point,
): boolean {
  const { minGx, maxGx, minGy, maxGy, cols } = grid.bounds;
  const gx = Math.round(point.x / WILD_GRID);
  const gy = Math.round(point.y / WILD_GRID);
  if (gx >= minGx && gx <= maxGx && gy >= minGy && gy <= maxGy) {
    if (visited[(gy - minGy) * cols + (gx - minGx)] === 1) {
      const cellPt = { x: gx * WILD_GRID, y: gy * WILD_GRID };
      if (roamSegmentClear(point, cellPt, grid.area.walkable, grid.solids, grid.radius))
        return true;
    }
  }
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const nx = gx + dx; const ny = gy + dy;
      if (nx < minGx || nx > maxGx || ny < minGy || ny > maxGy) continue;
      if (visited[(ny - minGy) * cols + (nx - minGx)] !== 1) continue;
      const cellPt = { x: nx * WILD_GRID, y: ny * WILD_GRID };
      if (roamSegmentClear(point, cellPt, grid.area.walkable, grid.solids, grid.radius))
        return true;
    }
  }
  return false;
}

export function sceneryHidden(point: Point, occluding: readonly OccludingProp[]): boolean {
  const halfWidth = WILD_BOX.width / 2;
  const left = point.x - halfWidth;
  const right = point.x + halfWidth;
  let covered = 0;
  for (const prop of occluding) {
    if (prop.right < left || prop.left > right) continue;
    covered += propCovers(prop.state, point, WILD_BOX);
    if (covered > 0.5) return true;
  }
  return false;
}

export function chooseRoamTarget(
  world: World, state: State, area: Area, home: Point, radius: number,
): { target: Point; state: State } {
  const first = nextRandom(state);
  const second = nextRandom(first[1]);
  const third = nextRandom(second[1]);
  const rawX = first[0] * 2 - 1;
  const rawY = second[0] * 2 - 1;
  const length = Math.sqrt(rawX * rawX + rawY * rawY);
  const unitX = length === 0 ? 1 : rawX / length;
  const unitY = length === 0 ? 0 : rawY / length;
  const targetRadius = third[0] * radius;
  const candidate = { x: home.x + unitX * targetRadius, y: home.y + unitY * targetRadius };
  const resolved = resolveCollision(candidate, area, world.tunables.follow.radius);
  const gap = distance(home, resolved);
  const target = gap <= radius
    ? resolved
    : {
        x: home.x + (resolved.x - home.x) * radius / gap,
        y: home.y + (resolved.y - home.y) * radius / gap,
      };
  return { target, state: third[1] };
}

// A recurring critter heads home and leaves Fae alone for a while: after a
// battle with it, or once she runs (spec 8).
export function sendHome(world: World, area: Area, critter: Wild, back: boolean): Wild {
  const home = critter.home ??
    area.recurring?.dens[critter.den]?.point ?? { x: critter.x, y: critter.y };
  return {
    ...critter,
    ...(back ? { x: home.x, y: home.y } : {}),
    cooldownTicks: world.tunables.roam.cooldownTicks,
    target: { ...home },
    notice: 0,
  };
}
