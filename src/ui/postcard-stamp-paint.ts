import { POSTCARD_STAMP_META, type PostcardStampId } from "../platform/postcard-stamps";
import { drawFourPointStar, drawRoundedRect } from "./postcard-frame-paint";

/** Computes proportional stamp scale relative to the canonical 1362 px desktop postcard width. */
export function postcardStampScale(width: number): number {
  return Math.max(0.68, Math.min(1.25, width / 1362));
}

/** Right-side footer text reservation in px; strictly `0` when `"none"` for 0-pixel diffs. */
export function postcardStampReserve(width: number, stampId: PostcardStampId): number {
  return stampId === "none" ? 0 : Math.round(148 * postcardStampScale(width));
}

function tracePerforatedStamp(
  ctx: CanvasRenderingContext2D, w: number, h: number, notchR: number,
): void {
  const hw = w / 2; const hh = h / 2;
  const cols = 5; const rows = 6;
  const stepX = w / cols; const stepY = h / rows;
  ctx.beginPath();
  ctx.moveTo(-hw, -hh);
  for (let i = 0; i < cols; i += 1) {
    const cx = -hw + (i + 0.5) * stepX;
    ctx.lineTo(cx - notchR, -hh); ctx.arc(cx, -hh, notchR, Math.PI, 0, true);
  }
  ctx.lineTo(hw, -hh);
  for (let i = 0; i < rows; i += 1) {
    const cy = -hh + (i + 0.5) * stepY;
    ctx.lineTo(hw, cy - notchR); ctx.arc(hw, cy, notchR, -Math.PI / 2, Math.PI / 2, true);
  }
  ctx.lineTo(hw, hh);
  for (let i = cols - 1; i >= 0; i -= 1) {
    const cx = -hw + (i + 0.5) * stepX;
    ctx.lineTo(cx + notchR, hh); ctx.arc(cx, hh, notchR, 0, Math.PI, true);
  }
  ctx.lineTo(-hw, hh);
  for (let i = rows - 1; i >= 0; i -= 1) {
    const cy = -hh + (i + 0.5) * stepY;
    ctx.lineTo(-hw, cy + notchR); ctx.arc(-hw, cy, notchR, Math.PI / 2, -Math.PI / 2, true);
  }
  ctx.closePath();
}

function drawWavyCancellation(
  ctx: CanvasRenderingContext2D, startX: number, cy: number, s: number, inkColor: string,
): void {
  ctx.save();
  ctx.strokeStyle = inkColor; ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1.8, 2.3 * s);
  const waveW = 54 * s; const amp = 3.8 * s;
  for (const offsetY of [-11 * s, 0, 11 * s] as const) {
    const y0 = cy + offsetY;
    ctx.beginPath(); ctx.moveTo(startX, y0);
    ctx.bezierCurveTo(
      startX + waveW * 0.25, y0 - amp, startX + waveW * 0.42, y0 + amp, startX + waveW * 0.62, y0,
    );
    ctx.quadraticCurveTo(startX + waveW * 0.82, y0 - amp, startX + waveW, y0 + amp * 0.4);
    ctx.stroke();
  }
  ctx.lineWidth = Math.max(1.5, 1.9 * s);
  ctx.beginPath();
  ctx.arc(startX + waveW + 10 * s, cy, 17 * s, Math.PI * 0.64, Math.PI * 1.36);
  ctx.stroke();
  ctx.restore();
}

function drawCloverMotif(ctx: CanvasRenderingContext2D, r: number, ink: string): void {
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.5, r * 0.13); ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, r * 0.16);
  ctx.quadraticCurveTo(r * 0.14, r * 0.72, -r * 0.14, r * 1.05); ctx.stroke();
  ctx.fillStyle = "#7cc462";
  for (const [lx, ly] of [
    [0, -r * 0.48], [r * 0.48, 0], [0, r * 0.44], [-r * 0.48, 0],
  ] as const) {
    ctx.beginPath(); ctx.arc(lx, ly, r * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, -r * 0.02, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe888"; ctx.fill(); ctx.stroke();
  drawFourPointStar(ctx, r * 0.86, -r * 0.86, r * 0.28, r * 0.1);
  ctx.fillStyle = "#ffe888"; ctx.fill();
}

function drawPawMotif(ctx: CanvasRenderingContext2D, r: number, ink: string): void {
  ctx.fillStyle = "#ec8d64"; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.5, r * 0.13);
  ctx.beginPath(); ctx.ellipse(0, r * 0.34, r * 0.62, r * 0.48, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(-r * 0.16, r * 0.22, r * 0.14, 0, Math.PI * 2);
  ctx.fillStyle = "#ffefe4"; ctx.fill();
  ctx.fillStyle = "#ec8d64";
  for (const [tx, ty, rot] of [
    [-r * 0.68, -r * 0.12, -0.35], [-r * 0.24, -r * 0.56, -0.12],
    [r * 0.24, -r * 0.56, 0.12], [r * 0.68, -r * 0.12, 0.35],
  ] as const) {
    ctx.beginPath(); ctx.ellipse(tx, ty, r * 0.22, r * 0.31, rot, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

function drawStarGemMotif(ctx: CanvasRenderingContext2D, r: number, ink: string): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r * 0.96 : r * 0.44;
    if (i === 0) ctx.moveTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
    else ctx.lineTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = "#ffd659"; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.5, r * 0.13); ctx.lineJoin = "round";
  ctx.stroke();
  drawFourPointStar(ctx, 0, 0, r * 0.42, r * 0.15); ctx.fillStyle = "#fff9d6"; ctx.fill();
  drawFourPointStar(ctx, r * 0.84, -r * 0.84, r * 0.26, r * 0.09);
  ctx.fillStyle = "#ffe98c"; ctx.fill();
}

function drawMusicMotif(ctx: CanvasRenderingContext2D, r: number, ink: string): void {
  ctx.strokeStyle = ink; ctx.fillStyle = "#9b7fe0";
  ctx.lineWidth = Math.max(1.6, r * 0.14); ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, r * 0.42); ctx.lineTo(-r * 0.24, -r * 0.54);
  ctx.lineTo(r * 0.56, -r * 0.78); ctx.lineTo(r * 0.56, r * 0.22); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, -r * 0.34); ctx.lineTo(r * 0.56, -r * 0.58); ctx.stroke();
  for (const [nx, ny] of [[-r * 0.46, r * 0.5], [r * 0.34, r * 0.28]] as const) {
    ctx.beginPath(); ctx.ellipse(nx, ny, r * 0.3, r * 0.22, -0.35, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  drawFourPointStar(ctx, -r * 0.78, -r * 0.68, r * 0.25, r * 0.09);
  ctx.fillStyle = "#ffd972"; ctx.fill();
}

/** Paints a tilted perforated postage stamp and wavy postmark in the bottom-right postcard edge. */
export function drawPostcardCornerStamp(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  stampId: PostcardStampId,
  darkPaper = false,
): void {
  if (stampId === "none") return;
  const meta = POSTCARD_STAMP_META[stampId];
  const s = postcardStampScale(width);
  const padX = Math.max(24, Math.round(width * 0.03));
  const stampW = Math.round(78 * s); const stampH = Math.round(90 * s);
  const cx = width - padX - stampW * 0.56;
  const cy = height - Math.max(44, Math.round(62 * s));
  const cancelInk = darkPaper ? "rgba(245, 216, 126, 0.82)" : "rgba(71, 50, 31, 0.66)";

  drawWavyCancellation(ctx, cx - stampW * 0.48 - 56 * s, height - Math.round(33 * s), s, cancelInk);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-5 * Math.PI) / 180);
  const notchR = Math.max(2.6, 3.6 * s);

  ctx.save(); ctx.translate(3 * s, 4 * s);
  tracePerforatedStamp(ctx, stampW, stampH, notchR);
  ctx.fillStyle = darkPaper ? "rgba(12, 14, 32, 0.48)" : "rgba(71, 50, 31, 0.24)";
  ctx.fill(); ctx.restore();

  tracePerforatedStamp(ctx, stampW, stampH, notchR);
  ctx.fillStyle = "#fffdf7"; ctx.fill();
  ctx.strokeStyle = meta.ink; ctx.lineWidth = Math.max(1.8, 2.2 * s); ctx.stroke();

  const inset = Math.max(6, Math.round(8.5 * s));
  drawRoundedRect(
    ctx, -stampW / 2 + inset, -stampH / 2 + inset,
    stampW - inset * 2, stampH - inset * 2, Math.max(3.5, 4.5 * s),
  );
  ctx.fillStyle = meta.fill; ctx.fill();
  ctx.strokeStyle = meta.accent; ctx.lineWidth = Math.max(1.4, 1.8 * s); ctx.stroke();

  const motifR = Math.min(stampW, stampH) * 0.28;
  if (stampId === "clover") drawCloverMotif(ctx, motifR, meta.ink);
  else if (stampId === "paw") drawPawMotif(ctx, motifR, meta.ink);
  else if (stampId === "star") drawStarGemMotif(ctx, motifR, meta.ink);
  else drawMusicMotif(ctx, motifR, meta.ink);

  ctx.restore();
}
