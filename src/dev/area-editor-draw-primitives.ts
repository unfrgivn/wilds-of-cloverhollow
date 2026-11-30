import type { Direction, Point, Polygon } from "../core";
import type { SceneCameraOverride } from "../render/scene-camera";

export const FACING_ARROW: Readonly<Record<Direction, Point>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function toScreen(pt: Point, t: SceneCameraOverride): Point {
  return { x: t.offsetX + pt.x * t.scale, y: t.offsetY + pt.y * t.scale };
}

export function screenToEditorWorld(pt: Point, t: SceneCameraOverride): Point {
  const scale = t.scale > 0 ? t.scale : 1;
  return { x: (pt.x - t.offsetX) / scale, y: (pt.y - t.offsetY) / scale };
}

export function tracePoly(
  ctx: CanvasRenderingContext2D, poly: Polygon, t: SceneCameraOverride,
): void {
  if (poly.length === 0) return;
  ctx.beginPath();
  poly.forEach(([wx, wy], idx) => {
    const sx = t.offsetX + wx * t.scale;
    const sy = t.offsetY + wy * t.scale;
    if (idx === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
}

export function drawPill(
  ctx: CanvasRenderingContext2D, x: number, y: number, text: string, bg: string, fg: string,
): void {
  ctx.font = "700 10px Nunito, system-ui, sans-serif";
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 8, w, 16, 5);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 0.5);
}

export function drawPolyHandles(
  ctx: CanvasRenderingContext2D,
  poly: Polygon,
  t: SceneCameraOverride,
  color: string,
  selectedVertex?: number,
): void {
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (a === undefined || b === undefined) continue;
    const mid = toScreen({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }, t);
    ctx.fillStyle = "#fdf6e3";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mid.x, mid.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = "800 10px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("+", mid.x, mid.y + 0.5);
  }
  poly.forEach(([wx, wy], i) => {
    const s = toScreen({ x: wx, y: wy }, t);
    const active = selectedVertex === i;
    const sz = active ? 10 : 8;
    ctx.fillStyle = active ? "#fff2a8" : "#ffffff";
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 2.5 : 2;
    ctx.fillRect(s.x - sz / 2, s.y - sz / 2, sz, sz);
    ctx.strokeRect(s.x - sz / 2, s.y - sz / 2, sz, sz);
  });
}
