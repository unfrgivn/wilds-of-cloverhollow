import type { SceneCameraOverride } from "../render/scene-camera";
import { effectiveSignPos, polygonCentroid } from "./area-editor-model";
import { isPathwayTrigger } from "../render/exit-markers";
import type { EditorOverlayDrawParams } from "./area-editor-draw-types";
import { drawPill, drawPolyHandles, toScreen, tracePoly } from "./area-editor-draw-primitives";

export function drawTriggersAndSigns(
  ctx: CanvasRenderingContext2D, t: SceneCameraOverride, p: EditorOverlayDrawParams,
): void {
  const { patch, layers, selection } = p;
  const areaRef = {
    width: p.area.width, height: p.area.height, spawns: patch.spawns, walkable: patch.walkable,
  };
  for (const trig of patch.triggers) {
    const sel = selection?.kind === "trigger" && selection.id === trig.id;
    const signSel = selection?.kind === "signPos" && selection.triggerId === trig.id;
    tracePoly(ctx, trig.polygon, t);
    ctx.fillStyle = sel ? "rgba(216, 27, 132, 0.34)" : "rgba(216, 27, 132, 0.22)";
    ctx.strokeStyle = sel ? "#ff2e9b" : "#d81b84";
    ctx.lineWidth = sel ? 3 : 2;
    ctx.fill();
    ctx.stroke();
    const c = toScreen(polygonCentroid(trig.polygon), t);
    const minY = Math.min(...trig.polygon.map(([, wy]) => t.offsetY + wy * t.scale));
    const pillY = sel ? minY - 22 : c.y;
    const pill = `${trig.id} -> ${trig.target.area}.${trig.target.spawn}`;
    drawPill(ctx, c.x, pillY, pill, sel ? "#a31263" : "rgba(91, 20, 62, 0.85)", "#fff9ee");
    if (sel) drawPolyHandles(ctx, trig.polygon, t, "#d81b84", selection.vertex);
    if (!isPathwayTrigger(trig)) continue;
    const sign = toScreen(effectiveSignPos(areaRef, trig), t);
    if (layers.signTethers) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "#b57419";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(sign.x, sign.y);
      ctx.stroke();
      ctx.restore();
    }
    const r = signSel ? 9 : 7.5;
    ctx.fillStyle = signSel ? "#ffe07d" : trig.signPos ? "#f0a830" : "#d4922a";
    ctx.strokeStyle = "#47321f";
    ctx.lineWidth = signSel ? 2.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(sign.x, sign.y - r);
    ctx.lineTo(sign.x + r, sign.y);
    ctx.lineTo(sign.x, sign.y + r);
    ctx.lineTo(sign.x - r, sign.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
