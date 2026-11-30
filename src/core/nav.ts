import { distance } from "./geometry";
import {
  auditAreaNavigation,
  type NavAuditReport,
  type NavCluster,
} from "./nav-audit";
import { NAV_DIRS, buildNavField } from "./nav-field";
import {
  NAV_CELL_SIZE,
  clamp,
  clearanceAt,
  gradientAt,
  nearestWalkablePoint,
  segmentWalkable,
  stringPull,
  type NavField,
} from "./nav-geom";
import type { Point } from "./types";

export {
  NAV_CELL_SIZE,
  auditAreaNavigation,
  buildNavField,
  clearanceAt,
  gradientAt,
  nearestWalkablePoint,
  segmentWalkable,
  type NavAuditReport,
  type NavCluster,
  type NavField,
};

const SQRT2 = 1.41421356;
const OCTILE_DIAG = SQRT2 - 2;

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

    for (const [dx, dy, stepDist] of NAV_DIRS) {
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
