import { CanvasSource, Texture } from "pixi.js";
import type { CanvasContext } from "./keepsake-textures";

export const STAR_GEM_CHARM_SPEC = {
  size: 48, outerR: 17, innerR: 5.5, strokeWidth: 2.6, glintRadius: 3.2,
};

export function makeCanvas(width: number, height: number): CanvasContext {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx === null) throw new Error("2D canvas context unavailable for VFX textures");
  return { canvas, ctx };
}

export function toTexture(
  canvas: HTMLCanvasElement,
  addressMode: "clamp-to-edge" | "repeat" = "clamp-to-edge",
): Texture {
  return new Texture({
    source: new CanvasSource({
      resource: canvas,
      addressMode,
      scaleMode: "linear",
    }),
  });
}

// 96x48 elliptical multi-stop radial wash in warm plum-brown #52455F.
export function buildContactShadow(): Texture {
  const { canvas, ctx } = makeCanvas(96, 48);
  ctx.save();
  ctx.translate(48, 24);
  ctx.scale(1, 0.5);
  const wash = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
  wash.addColorStop(0, "rgba(68, 53, 82, 1)");
  wash.addColorStop(0.45, "rgba(78, 63, 92, 0.85)");
  wash.addColorStop(0.72, "rgba(86, 71, 100, 0.42)");
  wash.addColorStop(0.9, "rgba(92, 78, 106, 0.1)");
  wash.addColorStop(1, "rgba(82, 69, 95, 0)");
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return toTexture(canvas);
}

// 128x128 smooth radial white/warm glow for tinting into halos and light pools.
export function buildSoftGlow(): Texture {
  const { canvas, ctx } = makeCanvas(128, 128);
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 60);
  glow.addColorStop(0, "rgba(255, 255, 255, 1)");
  glow.addColorStop(0.24, "rgba(255, 253, 246, 0.72)");
  glow.addColorStop(0.54, "rgba(255, 252, 242, 0.26)");
  glow.addColorStop(0.82, "rgba(255, 250, 240, 0.05)");
  glow.addColorStop(1, "rgba(255, 250, 240, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(canvas);
}

// 48x48 chubby soft 4-point concave diamond flare matching vfx_particles.png.
export function buildSparkle(): Texture {
  const { canvas, ctx } = makeCanvas(48, 48);
  const halo = ctx.createRadialGradient(24, 24, 1, 24, 24, 22);
  halo.addColorStop(0, "rgba(255, 252, 236, 0.65)");
  halo.addColorStop(0.45, "rgba(255, 246, 214, 0.24)");
  halo.addColorStop(1, "rgba(255, 246, 214, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 48, 48);

  const rx = 15;
  const ry = 19;
  const waist = 4.2;
  ctx.save();
  ctx.translate(24, 24);
  ctx.beginPath();
  ctx.moveTo(0, -ry);
  ctx.quadraticCurveTo(waist, -waist, rx, 0);
  ctx.quadraticCurveTo(waist, waist, 0, ry);
  ctx.quadraticCurveTo(-waist, waist, -rx, 0);
  ctx.quadraticCurveTo(-waist, -waist, 0, -ry);
  ctx.closePath();
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
  core.addColorStop(0, "rgba(255, 255, 255, 1)");
  core.addColorStop(0.48, "rgba(255, 252, 238, 0.92)");
  core.addColorStop(1, "rgba(255, 244, 212, 0.15)");
  ctx.fillStyle = core;
  ctx.fill();
  ctx.restore();
  return toTexture(canvas);
}

// 48x48 hand-inked 4-point storybook diamond star sparkle for overworld Star Gems:
// golden-cream radial wash, crisp warm cocoa-brown outline, and bright ivory core dot.
export function buildStarGemCharm(): Texture {
  const { size, outerR, innerR, strokeWidth, glintRadius } = STAR_GEM_CHARM_SPEC;
  const center = size * 0.5;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.save();
  ctx.translate(center, center);
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const fill = ctx.createRadialGradient(0, 0, 1, 0, 0, outerR);
  fill.addColorStop(0, "#fffdf0");
  fill.addColorStop(0.55, "#ffe37a");
  fill.addColorStop(1, "#f4b93a");
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = strokeWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "#47321f";
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, glintRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return toTexture(canvas);
}

// 32x32 soft organic watercolor teardrop/petal silhouette, tintable.
export function buildPetal(): Texture {
  const { canvas, ctx } = makeCanvas(32, 32);
  ctx.save();
  ctx.translate(16, 16);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.bezierCurveTo(7.5, -6, 10, 3.5, 4.5, 9.5);
  ctx.bezierCurveTo(1.5, 12, -2.5, 12, -5, 9.2);
  ctx.bezierCurveTo(-10, 3.2, -7.2, -5.8, 0, -11);
  ctx.closePath();
  const fill = ctx.createRadialGradient(-2, -2, 1, 0, 1, 13);
  fill.addColorStop(0, "rgba(255, 255, 255, 0.96)");
  fill.addColorStop(0.62, "rgba(255, 255, 255, 0.86)");
  fill.addColorStop(0.92, "rgba(255, 255, 255, 0.45)");
  fill.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  return toTexture(canvas);
}

// 48x24 soft luminous horizontal water shimmer diamond/ellipse.
export function buildWaterGlint(): Texture {
  const { canvas, ctx } = makeCanvas(48, 24);
  ctx.save();
  ctx.translate(24, 12);
  ctx.scale(1, 0.44);
  const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, 22);
  halo.addColorStop(0, "rgba(255, 255, 255, 0.85)");
  halo.addColorStop(0.45, "rgba(255, 255, 255, 0.36)");
  halo.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(24, 12);
  ctx.beginPath();
  ctx.moveTo(0, -6.5);
  ctx.quadraticCurveTo(4.5, -2.2, 20, 0);
  ctx.quadraticCurveTo(4.5, 2.2, 0, 6.5);
  ctx.quadraticCurveTo(-4.5, 2.2, -20, 0);
  ctx.quadraticCurveTo(-4.5, -2.2, 0, -6.5);
  ctx.closePath();
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 20);
  core.addColorStop(0, "rgba(255, 255, 255, 1)");
  core.addColorStop(0.55, "rgba(255, 255, 255, 0.7)");
  core.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = core;
  ctx.fill();
  ctx.restore();
  return toTexture(canvas);
}

// 160x80 soft horizontal cloud-ribbon gradient for drifting mist and smoke.
export function buildMistWisp(): Texture {
  const { canvas, ctx } = makeCanvas(160, 80);
  const puffs: readonly [number, number, number, number, number][] = [
    [52, 42, 44, 24, 0.62],
    [82, 36, 52, 28, 0.78],
    [110, 44, 42, 22, 0.58],
    [76, 48, 56, 20, 0.5],
  ];
  for (const [cx, cy, rx, ry, peak] of puffs) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const puff = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    puff.addColorStop(0, `rgba(255, 255, 255, ${peak})`);
    puff.addColorStop(0.52, `rgba(255, 255, 255, ${peak * 0.42})`);
    puff.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return toTexture(canvas);
}
