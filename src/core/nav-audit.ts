import { NAV_DIRS, buildNavField } from "./nav-field";
import { clearanceAt } from "./nav-geom";
import type { Area } from "./types";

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
      for (const [dx, dy] of NAV_DIRS) {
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
