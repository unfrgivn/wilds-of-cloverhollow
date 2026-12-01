import type { Graphics } from "pixi.js";
import type { NavField, Point } from "../core";

const TIGHT_MARGIN = 12;
const FALSE_GAP_MIN_CLEARANCE = 8;

/** Renders the navigation clearance & reachability debug heatmap for an area. */
export function drawHeatmap(graphics: Graphics, field: NavField): void {
  graphics.clear();
  const { cols, rows, cellSize, radius, clearance, reachable } = field;
  const half = cellSize * 0.5;
  const comfortable: Point[] = [];
  const tight: Point[] = [];
  const falseGap: Point[] = [];
  const unreachable: Point[] = [];

  for (let gy = 0; gy < rows; gy += 1) {
    const wy = gy * cellSize - half;
    const rowOffset = gy * cols;
    for (let gx = 0; gx < cols; gx += 1) {
      const idx = rowOffset + gx;
      const c = clearance[idx] ?? -Infinity;
      const wx = gx * cellSize - half;
      if (c >= radius) {
        if (reachable[idx] === 0) unreachable.push({ x: wx, y: wy });
        else if (c >= radius + TIGHT_MARGIN) comfortable.push({ x: wx, y: wy });
        else tight.push({ x: wx, y: wy });
      } else if (c > FALSE_GAP_MIN_CLEARANCE) {
        falseGap.push({ x: wx, y: wy });
      }
    }
  }

  const paintBucket = (cells: readonly Point[], color: number, alpha: number): void => {
    if (cells.length === 0) return;
    for (const cell of cells) graphics.rect(cell.x, cell.y, cellSize, cellSize);
    graphics.fill({ color, alpha });
  };

  paintBucket(comfortable, 0x4caf50, 0.18);
  paintBucket(tight, 0xffb300, 0.36);
  paintBucket(falseGap, 0xe53935, 0.44);
  paintBucket(unreachable, 0x8e24aa, 0.5);
}
