import type { SceneCameraOverride } from "../render/scene-camera";
import type { EditorOverlayDrawParams } from "./area-editor-draw-types";
import { drawPill, FACING_ARROW, toScreen } from "./area-editor-draw-primitives";

export function drawSpawns(
  ctx: CanvasRenderingContext2D, t: SceneCameraOverride, p: EditorOverlayDrawParams,
): void {
  const r = Math.max(8, p.playerRadius * t.scale);
  for (const [id, spawn] of Object.entries(p.patch.spawns)) {
    const sel = p.selection?.kind === "spawn" && p.selection.id === id;
    const s = toScreen(spawn, t);
    const slots = p.partySlotsBySpawn[id] ?? [];
    const hasMissing = slots.some((slot) => slot.slot === undefined);
    if (p.layers.partySlots) {
      slots.forEach((entry, idx) => {
        if (entry.slot !== undefined) {
          const sp = toScreen(entry.slot, t);
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = "rgba(46, 158, 91, 0.7)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = "rgba(46, 158, 91, 0.35)";
          ctx.strokeStyle = "#1f7a44";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, Math.max(5, 9 * t.scale), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          const angle = (idx / Math.max(1, slots.length)) * Math.PI * 2 - Math.PI / 2;
          ctx.fillStyle = "rgba(217, 56, 41, 0.85)";
          ctx.beginPath();
          const rx = s.x + Math.cos(angle) * (r + 10);
          const ry = s.y + Math.sin(angle) * (r + 10);
          ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }
    ctx.fillStyle = hasMissing ? "rgba(217, 56, 41, 0.25)" : "rgba(0, 172, 193, 0.26)";
    ctx.strokeStyle = sel ? "#00e5ff" : hasMissing ? "#d93829" : "#008fa1";
    ctx.lineWidth = sel ? 3 : 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const dir = FACING_ARROW[spawn.facing];
    const tipX = s.x + dir.x * (r + 9);
    const tipY = s.y + dir.y * (r + 9);
    ctx.strokeStyle = "#005a66";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = "#00e5ff";
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3, 0, Math.PI * 2);
    ctx.fill();
    drawPill(ctx, s.x, s.y - r - 12, id, sel ? "#006978" : "rgba(0, 95, 110, 0.86)", "#fff");
  }
}
