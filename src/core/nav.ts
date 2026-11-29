import { distance } from "./geometry";
import {
  NAV_CELL_SIZE,
  boundPolygon,
  clamp,
  clearanceAt,
  findSpawnSeed,
  gradientAt,
  nearestWalkablePoint,
  segmentWalkable,
  signedClearance,
  stringPull,
  type BoundedPolygon,
  type NavField,
} from "./nav-geom";
import type { Area, Point } from "./types";

export {
  NAV_CELL_SIZE,
  clearanceAt,
  gradientAt,
  nearestWalkablePoint,
  segmentWalkable,
  type NavField,
};

const SQRT2 = 1.41421356;
const OCTILE_DIAG = SQRT2 - 2;

const DIRS: readonly (readonly [number, number, number])[] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [-1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, -1, SQRT2],
];

export type NavCluster = {
  count: number;
  cx: number;
  cy: number;
};

export type NavAuditReport = {
  areaId: string;
  freeCells: number;
  reachableCells: number;
  unreachableCells: number;
  tightCells: number;
  falseGapCells: number;
  minSpawnClearance: number;
  unreachableClusters: NavCluster[];
};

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
    for (const [dx, dy] of DIRS) {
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

function heapPush(
  nodes: number[],
  scores: number[],
  node: number,
  score: number,
): void {
  let index = nodes.length;
  nodes.push(node);
  scores.push(score);
  while (index > 0) {
    const parent = (index - 1) >> 1;
    const parentScore = scores[parent] ?? Infinity;
    if (score >= parentScore) break;
    nodes[index] = nodes[parent] ?? 0;
    scores[index] = parentScore;
    nodes[parent] = node;
    scores[parent] = score;
    index = parent;
  }
}

function heapPop(nodes: number[], scores: number[]): number {
  const top = nodes[0] ?? -1;
  const lastNode = nodes.pop();
  const lastScore = scores.pop();
  if (nodes.length === 0 || lastNode === undefined || lastScore === undefined)
    return top;
  nodes[0] = lastNode;
  scores[0] = lastScore;
  let index = 0;
  const size = nodes.length;
  while (true) {
    const left = index * 2 + 1;
    const right = left + 1;
    let smallest = index;
    let smallestScore = scores[index] ?? Infinity;
    if (left < size) {
      const leftScore = scores[left] ?? Infinity;
      if (leftScore < smallestScore) {
        smallest = left;
        smallestScore = leftScore;
      }
    }
    if (right < size) {
      const rightScore = scores[right] ?? Infinity;
      if (rightScore < smallestScore) {
        smallest = right;
        smallestScore = rightScore;
      }
    }
    if (smallest === index) break;
    const curNode = nodes[index] ?? 0;
    const curScore = scores[index] ?? Infinity;
    nodes[index] = nodes[smallest] ?? 0;
    scores[index] = smallestScore;
    nodes[smallest] = curNode;
    scores[smallest] = curScore;
    index = smallest;
  }
  return top;
}

export function findPath(
  field: NavField,
  start: Point,
  goal: Point,
  maxNodes = 4000,
): Point[] {
  const snappedStart = nearestWalkablePoint(field, start);
  const snappedGoal = nearestWalkablePoint(field, goal);
  if (snappedStart === null || snappedGoal === null) return [];

  if (
    distance(snappedStart, snappedGoal) <= field.cellSize &&
    segmentWalkable(field, snappedStart, snappedGoal, field.radius)
  ) {
    return [snappedGoal];
  }

  const { cols, rows, cellSize, radius, clearance, reachable } = field;
  const startGx = clamp(Math.round(snappedStart.x / cellSize), 0, cols - 1);
  const startGy = clamp(Math.round(snappedStart.y / cellSize), 0, rows - 1);
  const goalGx = clamp(Math.round(snappedGoal.x / cellSize), 0, cols - 1);
  const goalGy = clamp(Math.round(snappedGoal.y / cellSize), 0, rows - 1);
  const startIdx = startGy * cols + startGx;
  const goalIdx = goalGy * cols + goalGx;

  if (startIdx === goalIdx) return [snappedGoal];

  const total = cols * rows;
  const gScore = new Float32Array(total);
  gScore.fill(Infinity);
  const cameFrom = new Int32Array(total);
  cameFrom.fill(-1);
  const closed = new Uint8Array(total);

  const heuristic = (gx: number, gy: number): number => {
    const adx = Math.abs(gx - goalGx);
    const ady = Math.abs(gy - goalGy);
    return adx + ady + OCTILE_DIAG * Math.min(adx, ady);
  };

  const openNodes: number[] = [];
  const openScores: number[] = [];
  gScore[startIdx] = 0;
  heapPush(openNodes, openScores, startIdx, heuristic(startGx, startGy));

  let found = false;
  let expanded = 0;
  while (openNodes.length > 0) {
    const current = heapPop(openNodes, openScores);
    if (current < 0) break;
    if (closed[current] === 1) continue;
    closed[current] = 1;
    if (current === goalIdx) {
      found = true;
      break;
    }
    expanded += 1;
    if (expanded >= maxNodes) break;

    const gx = current % cols;
    const gy = (current - gx) / cols;
    const baseG = gScore[current] ?? Infinity;

    for (const [dx, dy, stepDist] of DIRS) {
      const nx = gx + dx;
      const ny = gy + dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const nIdx = ny * cols + nx;
      if (closed[nIdx] === 1) continue;
      if (reachable[nIdx] !== 1) continue;
      const nClear = clearance[nIdx] ?? -Infinity;
      if (nClear < radius) continue;
      if (dx !== 0 && dy !== 0) {
        const adj1 = gy * cols + nx;
        const adj2 = ny * cols + gx;
        if (
          reachable[adj1] !== 1 ||
          reachable[adj2] !== 1 ||
          (clearance[adj1] ?? -Infinity) < radius ||
          (clearance[adj2] ?? -Infinity) < radius
        )
          continue;
      }
      const penalty = 1 + 6 / Math.max(1, nClear - radius + 1);
      const tentative = baseG + stepDist * penalty;
      if (tentative < (gScore[nIdx] ?? Infinity)) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentative;
        heapPush(openNodes, openScores, nIdx, tentative + heuristic(nx, ny));
      }
    }
  }

  if (!found) return [];

  const cells: number[] = [];
  let cursor = goalIdx;
  while (cursor >= 0) {
    cells.push(cursor);
    if (cursor === startIdx) break;
    cursor = cameFrom[cursor] ?? -1;
  }
  cells.reverse();

  const raw: Point[] = [snappedStart];
  for (const idx of cells) {
    const gx = idx % cols;
    const gy = (idx - gx) / cols;
    const pt = { x: gx * cellSize, y: gy * cellSize };
    const prev = raw[raw.length - 1];
    if (prev === undefined || distance(prev, pt) > 0.01) raw.push(pt);
  }
  const last = raw[raw.length - 1];
  if (last === undefined || distance(last, snappedGoal) > 0.01) {
    raw.push(snappedGoal);
  } else {
    raw[raw.length - 1] = snappedGoal;
  }

  if (raw.length <= 1) return [snappedGoal];
  return stringPull(field, raw);
}

export function auditAreaNavigation(area: Area, radius: number): NavAuditReport {
  const field = buildNavField(area, radius);
  const { cols, rows, cellSize, clearance, reachable } = field;
  const total = cols * rows;

  let freeCells = 0;
  let reachableCells = 0;
  let tightCells = 0;
  let falseGapCells = 0;

  for (let i = 0; i < total; i += 1) {
    const c = clearance[i] ?? -Infinity;
    if (c >= radius) {
      freeCells += 1;
      if (reachable[i] === 1) reachableCells += 1;
      if (c < radius + 12) tightCells += 1;
    } else if (c > 8) {
      falseGapCells += 1;
    }
  }

  const spawns = Object.values(area.spawns);
  let minSpawnClearance = spawns.length === 0 ? 0 : Infinity;
  for (const spawn of spawns) {
    const c = clearanceAt(field, spawn);
    if (c < minSpawnClearance) minSpawnClearance = c;
  }

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const unreachableClusters: NavCluster[] = [];

  for (let i = 0; i < total; i += 1) {
    if (visited[i] === 1) continue;
    if ((clearance[i] ?? -Infinity) < radius || reachable[i] === 1) continue;
    let head = 0;
    let tail = 0;
    visited[i] = 1;
    queue[tail] = i;
    tail += 1;
    let count = 0;
    let sumX = 0;
    let sumY = 0;
    while (head < tail) {
      const cur = queue[head] ?? 0;
      head += 1;
      const gx = cur % cols;
      const gy = (cur - gx) / cols;
      count += 1;
      sumX += gx * cellSize;
      sumY += gy * cellSize;
      for (const [dx, dy] of DIRS) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        const nIdx = ny * cols + nx;
        if (visited[nIdx] === 1) continue;
        if ((clearance[nIdx] ?? -Infinity) < radius || reachable[nIdx] === 1)
          continue;
        visited[nIdx] = 1;
        queue[tail] = nIdx;
        tail += 1;
      }
    }
    if (count >= 4) {
      unreachableClusters.push({
        count,
        cx: sumX / count,
        cy: sumY / count,
      });
    }
  }

  unreachableClusters.sort((a, b) => b.count - a.count);

  return {
    areaId: area.id,
    freeCells,
    reachableCells,
    unreachableCells: freeCells - reachableCells,
    tightCells,
    falseGapCells,
    minSpawnClearance,
    unreachableClusters,
  };
}
