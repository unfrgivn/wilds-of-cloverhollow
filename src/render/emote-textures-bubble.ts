import type { Texture } from "pixi.js";
import type { CanvasFactory, TextureFactory } from "./keepsake-textures";

export type { CanvasFactory, TextureFactory };

export type EmoteTextureKey =
  | "emoteQuestion" | "emoteExclaim" | "emoteNote" | "emoteZzz"
  | "emoteHeart" | "emoteSparkle" | "emoteWave" | "emoteWorry";

export const EMOTE_TEXTURE_KEYS: readonly EmoteTextureKey[] = [
  "emoteQuestion", "emoteExclaim", "emoteNote", "emoteZzz",
  "emoteHeart", "emoteSparkle", "emoteWave", "emoteWorry",
];

// Shared hand-inked puffy comic bubble base on a 48x48 offscreen canvas.
export function drawComicBubble(
  ctx: CanvasRenderingContext2D,
  topColor: string,
  bottomColor: string,
): void {
  const trace = (dy: number): void => {
    ctx.beginPath();
    ctx.moveTo(24, 6 + dy);
    ctx.bezierCurveTo(36, 6 + dy, 42, 12.5 + dy, 42, 22 + dy);
    ctx.bezierCurveTo(42, 31 + dy, 36.5, 36.5 + dy, 28, 37.5 + dy);
    ctx.lineTo(24, 43.2 + dy);
    ctx.lineTo(20, 37.5 + dy);
    ctx.bezierCurveTo(11.5, 36.5 + dy, 6, 31 + dy, 6, 22 + dy);
    ctx.bezierCurveTo(6, 12.5 + dy, 12, 6 + dy, 24, 6 + dy);
    ctx.closePath();
  };
  // Soft warm shadow beneath the die-cut bubble.
  trace(2.2);
  ctx.fillStyle = "rgba(71, 50, 31, 0.18)";
  ctx.fill();
  // Creamy watercolor bubble body + warm-brown hand-inked outline.
  trace(0);
  const fill = ctx.createRadialGradient(19, 14, 2, 24, 23, 22);
  fill.addColorStop(0, topColor);
  fill.addColorStop(1, bottomColor);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "#47321F";
  ctx.stroke();
  // Subtle upper-left cream shine.
  ctx.fillStyle = "rgba(255, 253, 247, 0.65)";
  ctx.beginPath();
  ctx.ellipse(16, 13, 4.6, 2.3, -0.45, 0, Math.PI * 2);
  ctx.fill();
}

// 48x48 cream puff comic bubble with hand-inked warm-brown "?".
export function buildEmoteQuestion(makeCanvas: CanvasFactory, toTexture: TextureFactory): Texture {
  const { canvas, ctx } = makeCanvas(48, 48);
  drawComicBubble(ctx, "#FFFDF6", "#FAF3DF");
  ctx.strokeStyle = "#47321F";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(19.2, 17.5);
  ctx.bezierCurveTo(19.4, 12.2, 29, 12, 29, 17.2);
  ctx.bezierCurveTo(29, 21, 24, 21.4, 24, 25.4);
  ctx.stroke();
  ctx.fillStyle = "#47321F";
  ctx.beginPath();
  ctx.arc(24, 30.8, 2.2, 0, Math.PI * 2);
  ctx.fill();
  return toTexture(canvas);
}

// 48x48 sunny butter-gold starburst bubble with hand-inked warm-brown "!".
export function buildEmoteExclaim(makeCanvas: CanvasFactory, toTexture: TextureFactory): Texture {
  const { canvas, ctx } = makeCanvas(48, 48);
  const points = 8;
  const traceBurst = (dy: number): void => {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const angle = (i * Math.PI) / points - Math.PI / 2;
      const r = i % 2 === 0 ? 20.5 : 14.5;
      const px = 24 + Math.cos(angle) * r;
      const py = 23 + dy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };
  traceBurst(2);
  ctx.fillStyle = "rgba(71, 50, 31, 0.2)";
  ctx.fill();
  traceBurst(0);
  const fill = ctx.createRadialGradient(21, 17, 2, 24, 23, 21);
  fill.addColorStop(0, "#FFF2B2");
  fill.addColorStop(0.55, "#FFE27A");
  fill.addColorStop(1, "#F6CA52");
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#47321F";
  ctx.stroke();
  // Crisp tapered "!" stroke and dot.
  ctx.strokeStyle = "#47321F";
  ctx.lineWidth = 3.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(24, 13.5);
  ctx.lineTo(24, 24.8);
  ctx.stroke();
  ctx.fillStyle = "#47321F";
  ctx.beginPath();
  ctx.arc(24, 30.8, 2.3, 0, Math.PI * 2);
  ctx.fill();
  return toTexture(canvas);
}

// 48x48 pastel mint-cream bubble with warm-brown eighth note "♪".
export function buildEmoteNote(makeCanvas: CanvasFactory, toTexture: TextureFactory): Texture {
  const { canvas, ctx } = makeCanvas(48, 48);
  drawComicBubble(ctx, "#F3FCF7", "#E3F6EC");
  ctx.save();
  ctx.fillStyle = "#47321F";
  ctx.strokeStyle = "#47321F";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Tilted note head.
  ctx.beginPath();
  ctx.ellipse(20.5, 28.4, 4.4, 3.2, -0.35, 0, Math.PI * 2);
  ctx.fill();
  // Stem + curved flag.
  ctx.beginPath();
  ctx.moveTo(24.2, 27.2);
  ctx.lineTo(24.2, 13.8);
  ctx.bezierCurveTo(28.5, 14.4, 31.8, 17.6, 30.6, 22);
  ctx.stroke();
  ctx.restore();
  return toTexture(canvas);
}

// 48x48 dreamy lavender-cream bubble with soft purple-brown sleepy "z".
export function buildEmoteZzz(makeCanvas: CanvasFactory, toTexture: TextureFactory): Texture {
  const { canvas, ctx } = makeCanvas(48, 48);
  drawComicBubble(ctx, "#F8F4FE", "#EFE8FB");
  ctx.strokeStyle = "#5B4374";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Main cozy "z".
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(16.5, 19);
  ctx.lineTo(25.5, 19);
  ctx.lineTo(16.8, 29.5);
  ctx.lineTo(26, 29.5);
  ctx.stroke();
  // Tiny companion sleepy "z" tucked upper right.
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(28, 13.5);
  ctx.lineTo(33.2, 13.5);
  ctx.lineTo(28.2, 19.2);
  ctx.lineTo(33.5, 19.2);
  ctx.stroke();
  return toTexture(canvas);
}
