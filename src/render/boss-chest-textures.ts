import type { Texture } from "pixi.js";
import type { CanvasFactory, TextureFactory } from "./keepsake-textures";

export type BossChestTextureKey = "bossChestClosed" | "bossChestOpen";

export const BOSS_CHEST_TEXTURE_KEYS: readonly BossChestTextureKey[] = [
  "bossChestClosed",
  "bossChestOpen",
];

const INK = "#47321F";

function traceStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  points: number,
  outerR: number,
  innerR: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawWoodBase(ctx: CanvasRenderingContext2D, topY: number, height: number): void {
  const body = ctx.createLinearGradient(14, topY, 14, topY + height);
  body.addColorStop(0, "#D3965B");
  body.addColorStop(0.55, "#B5733D");
  body.addColorStop(1, "#8F542A");
  ctx.fillStyle = body;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(12, topY, 56, height, [4, 4, 7, 7]);
  ctx.fill();
  ctx.stroke();

  // Horizontal watercolor wood plank seams.
  ctx.strokeStyle = "rgba(71, 50, 31, 0.35)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(14.5, topY + height * 0.36);
  ctx.lineTo(65.5, topY + height * 0.36);
  ctx.moveTo(14.5, topY + height * 0.7);
  ctx.lineTo(65.5, topY + height * 0.7);
  ctx.stroke();

  // Twin vertical butter-gold iron straps with corner rivets.
  const gold = ctx.createLinearGradient(16, topY, 26, topY + height);
  gold.addColorStop(0, "#FFF1A8");
  gold.addColorStop(0.5, "#F2BE46");
  gold.addColorStop(1, "#C98B22");
  for (const sx of [19, 53]) {
    ctx.fillStyle = gold;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(sx, topY, 8, height, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FFF8CC";
    for (const ry of [topY + 6, topY + height - 6]) {
      ctx.beginPath();
      ctx.arc(sx + 4, ry, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStarClasp(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const plate = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 10);
  plate.addColorStop(0, "#FFF8C8");
  plate.addColorStop(0.65, "#F5C445");
  plate.addColorStop(1, "#C88A20");
  ctx.fillStyle = plate;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.roundRect(cx - 8, cy - 7.5, 16, 15, 5);
  ctx.fill();
  ctx.stroke();

  // Pastel star gem inset in the center of the clasp.
  const gem = ctx.createLinearGradient(cx - 5, cy - 5, cx + 5, cy + 5);
  gem.addColorStop(0, "#FFFBE0");
  gem.addColorStop(0.5, "#C7F6FF");
  gem.addColorStop(1, "#E8C8FF");
  traceStar(ctx, cx, cy, 5, 5.6, 2.5);
  ctx.fillStyle = gem;
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

// 80x80 hand-inked closed treasure chest with domed painted cedar lid, gold bands & star clasp.
function buildBossChestClosed(makeCanvas: CanvasFactory, toTexture: TextureFactory): Texture {
  const { canvas, ctx } = makeCanvas(80, 80);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  drawWoodBase(ctx, 41, 29);

  // Arched domed cedar lid resting snugly on the base.
  const lid = ctx.createLinearGradient(12, 16, 12, 43);
  lid.addColorStop(0, "#F0BD7E");
  lid.addColorStop(0.55, "#CE8B4E");
  lid.addColorStop(1, "#A66534");
  ctx.fillStyle = lid;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.7;
  ctx.beginPath();
  ctx.moveTo(10.5, 42);
  ctx.quadraticCurveTo(11.5, 20, 40, 19);
  ctx.quadraticCurveTo(68.5, 20, 69.5, 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft sunlit watercolor sheen along the upper dome.
  ctx.fillStyle = "rgba(255, 246, 218, 0.45)";
  ctx.beginPath();
  ctx.ellipse(36, 26.5, 19, 3.8, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Curved gold lid straps continuing from the chest base.
  const lidGold = ctx.createLinearGradient(18, 20, 28, 42);
  lidGold.addColorStop(0, "#FFF6BC");
  lidGold.addColorStop(0.55, "#F6C84C");
  lidGold.addColorStop(1, "#CC8E24");
  for (const sx of [19, 53]) {
    ctx.fillStyle = lidGold;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(sx, 22, 8, 20, 2.5);
    ctx.fill();
    ctx.stroke();
  }

  // Horizontal golden rim moulding along the lid seam.
  ctx.fillStyle = lidGold;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.roundRect(10, 38.5, 60, 5.5, 2.5);
  ctx.fill();
  ctx.stroke();

  drawStarClasp(ctx, 40, 43.5);
  return toTexture(canvas);
}

// 80x80 hand-inked opened treasure chest with raised arched lid and soft warm-gold interior glow.
function buildBossChestOpen(makeCanvas: CanvasFactory, toTexture: TextureFactory): Texture {
  const { canvas, ctx } = makeCanvas(80, 80);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Raised wooden lid tipped open behind the chest rim.
  const outerLid = ctx.createLinearGradient(12, 8, 12, 37);
  outerLid.addColorStop(0, "#E4AC6E");
  outerLid.addColorStop(1, "#9E5E30");
  ctx.fillStyle = outerLid;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(12, 37);
  ctx.quadraticCurveTo(13, 11, 40, 10);
  ctx.quadraticCurveTo(67, 11, 68, 37);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm shadowed velvet underside of the raised lid.
  const lining = ctx.createLinearGradient(16, 15, 16, 37);
  lining.addColorStop(0, "#6E3F2C");
  lining.addColorStop(1, "#4D2B22");
  ctx.fillStyle = lining;
  ctx.beginPath();
  ctx.moveTo(16, 36);
  ctx.quadraticCurveTo(18, 17, 40, 16);
  ctx.quadraticCurveTo(62, 17, 64, 36);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Soft warm golden treasure glow resting inside the open chest mouth.
  const inner = ctx.createRadialGradient(40, 38, 3, 40, 38, 25);
  inner.addColorStop(0, "#FFFBE0");
  inner.addColorStop(0.55, "#FCE08B");
  inner.addColorStop(1, "#C98532");
  ctx.fillStyle = inner;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(12, 33, 56, 12, 3);
  ctx.fill();
  ctx.stroke();

  // Twin brass hinges along the back rim.
  ctx.fillStyle = "#F4C448";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (const hx of [20, 54]) {
    ctx.beginPath();
    ctx.roundRect(hx, 32, 6, 4.5, 1.5);
    ctx.fill();
    ctx.stroke();
  }

  drawWoodBase(ctx, 42, 28);

  // Open rim trim + lower star clasp latch.
  ctx.fillStyle = "#F5C445";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(10.5, 40, 59, 4.5, 2);
  ctx.fill();
  ctx.stroke();

  drawStarClasp(ctx, 40, 47.5);
  return toTexture(canvas);
}

export function createBossChestTextures(
  makeCanvas: CanvasFactory,
  toTexture: TextureFactory,
): Record<BossChestTextureKey, Texture> {
  return {
    bossChestClosed: buildBossChestClosed(makeCanvas, toTexture),
    bossChestOpen: buildBossChestOpen(makeCanvas, toTexture),
  };
}
