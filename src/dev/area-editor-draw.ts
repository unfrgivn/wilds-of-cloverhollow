import type { SceneCameraOverride } from "../render/scene-camera";
import type { EditorOverlayDrawParams } from "./area-editor-draw-types";
import { drawPill, drawPolyHandles, toScreen, tracePoly } from "./area-editor-draw-primitives";
import { drawSpawns } from "./area-editor-draw-spawns";
import { drawTriggersAndSigns } from "./area-editor-draw-triggers";

export type { EditorOverlayDrawParams } from "./area-editor-draw-types";
export { screenToEditorWorld } from "./area-editor-draw-primitives";

function drawLegend(ctx: CanvasRenderingContext2D, height: number): void {
  const items: readonly [string, string][] = [
    ["#2e8b57", "Walkable"], ["#a53a2a", "Blocker"], ["#c48a3c", "Props"],
    ["#d81b84", "Trigger"], ["#d4922a", "SignPos"], ["#00acc1", "Spawn"],
    ["#e6a100", "Interact"],
  ];
  const x0 = 12;
  const y0 = height - 34;
  ctx.font = "700 11px Nunito, system-ui, sans-serif";
  let totalW = 14;
  for (const [, label] of items) totalW += ctx.measureText(label).width + 22;
  ctx.fillStyle = "rgba(248, 237, 207, 0.92)";
  ctx.strokeStyle = "#5b3530";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x0, y0, totalW, 24, 8);
  ctx.fill();
  ctx.stroke();
  let cx = x0 + 12;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (const [color, label] of items) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, y0 + 12, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#47321f";
    ctx.fillText(label, cx + 8, y0 + 12.5);
    cx += ctx.measureText(label).width + 22;
  }
}

function drawProps(
  ctx: CanvasRenderingContext2D, t: SceneCameraOverride, p: EditorOverlayDrawParams,
): void {
  ctx.fillStyle = "rgba(196, 138, 60, 0.2)";
  ctx.strokeStyle = "rgba(148, 96, 36, 0.55)";
  ctx.lineWidth = 1.2;
  for (const prop of p.area.props) {
    const state = prop.states[prop.state];
    if (state === undefined) continue;
    for (const poly of state.footprint) {
      tracePoly(ctx, poly, t);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawWalkableAndBlockers(
  ctx: CanvasRenderingContext2D, t: SceneCameraOverride, p: EditorOverlayDrawParams,
): void {
  const { patch, layers, selection } = p;
  if (layers.walkable) {
    const sel = selection?.kind === "walkable";
    tracePoly(ctx, patch.walkable, t);
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = sel ? "#1b9e5a" : "#2e8b57";
    ctx.lineWidth = sel ? 3 : 2;
    ctx.stroke();
    ctx.restore();
    if (sel) drawPolyHandles(ctx, patch.walkable, t, "#1b9e5a", selection.vertex);
  }
  if (!layers.blockers) return;
  patch.blockers.forEach((poly, idx) => {
    const sel = selection?.kind === "blocker" && selection.index === idx;
    tracePoly(ctx, poly, t);
    ctx.fillStyle = sel ? "rgba(184, 52, 36, 0.34)" : "rgba(165, 58, 42, 0.24)";
    ctx.strokeStyle = sel ? "#d42b1a" : "#a53a2a";
    ctx.lineWidth = sel ? 2.5 : 1.5;
    ctx.fill();
    ctx.stroke();
    if (sel) drawPolyHandles(ctx, poly, t, "#d42b1a", selection.vertex);
  });
}

function drawInteractables(
  ctx: CanvasRenderingContext2D, t: SceneCameraOverride, p: EditorOverlayDrawParams,
): void {
  const { patch, selection } = p;
  const rr = p.interactRange * t.scale;
  for (const item of patch.interactables) {
    const sel = selection?.kind === "interactable" && selection.id === item.id;
    const s = toScreen(item.point, t);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = sel ? "rgba(230, 161, 0, 0.9)" : "rgba(230, 161, 0, 0.45)";
    ctx.lineWidth = sel ? 2 : 1.2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = sel ? "#ffd54f" : "#e6a100";
    ctx.strokeStyle = "#47321f";
    ctx.lineWidth = sel ? 2.5 : 1.8;
    ctx.beginPath();
    ctx.arc(s.x, s.y, sel ? 8 : 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawPill(
      ctx, s.x, s.y + 16, `${item.id} (${item.prompt})`,
      sel ? "#8c5b00" : "rgba(92, 60, 12, 0.88)", "#fff9e6",
    );
  }
}

export function drawEditorOverlay(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  t: SceneCameraOverride,
  p: EditorOverlayDrawParams,
): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const bw = Math.max(1, Math.round(width * dpr));
  const bh = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const ctx = canvas.getContext("2d");
  if (ctx === null) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const { layers } = p;
  if (layers.props) drawProps(ctx, t, p);
  drawWalkableAndBlockers(ctx, t, p);
  if (layers.triggers) drawTriggersAndSigns(ctx, t, p);
  if (layers.spawns) drawSpawns(ctx, t, p);
  if (layers.interactables) drawInteractables(ctx, t, p);
  if (p.mode === "edit") drawLegend(ctx, height);
}
