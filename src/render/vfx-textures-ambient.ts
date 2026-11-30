import type { Texture } from "pixi.js";
import { makeCanvas, toTexture } from "./vfx-textures-shapes";

// 128x256 soft diagonal warm sunlight shaft fading smoothly on all edges.
export function buildSunbeam(): Texture {
  const { canvas, ctx } = makeCanvas(128, 256);
  const image = ctx.createImageData(128, 256);
  const data = image.data;
  for (let y = 0; y < 256; y += 1) {
    const v = y / 255;
    // Smooth fade in at top, long warm body, gentle fade out at bottom.
    const fadeTop = Math.min(1, v / 0.22);
    const fadeBottom = Math.min(1, (1 - v) / 0.34);
    const vFade = fadeTop * fadeTop * (3 - 2 * fadeTop) *
      fadeBottom * fadeBottom * (3 - 2 * fadeBottom);
    const center = 36 + v * 56;
    const halfWidth = 22 + v * 14;
    for (let x = 0; x < 128; x += 1) {
      const dist = Math.abs(x - center) / halfWidth;
      const primary = dist >= 1 ? 0 : (1 - dist * dist) * (1 - dist * dist);
      const secondaryDist = Math.abs(x - (center + 16)) / (halfWidth * 0.55);
      const secondary = secondaryDist >= 1
        ? 0
        : (1 - secondaryDist * secondaryDist) * 0.35;
      // Keep strict 0 alpha along the left/right edges so no seam shows.
      const edgeX = Math.min(1, Math.min(x, 127 - x) / 10);
      const alpha = Math.min(1, (primary + secondary) * vFade * edgeX);
      const offset = (y * 128 + x) * 4;
      data[offset] = 255;
      data[offset + 1] = 250;
      data[offset + 2] = 232;
      data[offset + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return toTexture(canvas);
}

// 256x256 hand-painted watercolor radial sunburst: 12 alternating soft tapered
// rays (6 primary + 6 secondary) from cream-gold center to feathered gold edge.
export function buildSunburst(): Texture {
  const size = 256;
  const half = size * 0.5;
  const maxR = 126;
  const { canvas, ctx } = makeCanvas(size, size);
  const image = ctx.createImageData(size, size);
  const data = image.data;
  for (let y = 0; y < size; y += 1) {
    const dy = y - half + 0.5;
    for (let x = 0; x < size; x += 1) {
      const dx = x - half + 0.5;
      const r = Math.hypot(dx, dy);
      const rn = r / maxR;
      if (rn >= 1) continue;
      const theta = Math.atan2(dy, dx);
      const wave = Math.cos(6 * theta);
      const primaryAng = Math.pow(Math.max(0, wave), 2.8);
      const secondaryAng = Math.pow(Math.max(0, -wave), 3.6);
      const primaryRad = (1 - rn * rn) * (1 - 0.18 * rn);
      const primaryRay = primaryAng * primaryRad * 0.92;
      const secRn = rn / 0.86;
      const secondaryRay = secRn >= 1
        ? 0
        : secondaryAng * (1 - secRn * secRn) * 0.62;
      const coreFalloff = Math.max(0, 1 - rn / 0.3);
      const coreGlow = coreFalloff * coreFalloff * 0.92;
      const alpha = Math.min(0.94, Math.max(coreGlow, primaryRay + secondaryRay));
      // Warm cream-gold center (255, 248, 208) -> mid gold (255, 220, 102) -> (255, 204, 72).
      const tMid = Math.min(1, rn * 1.8);
      const tOuter = Math.max(0, (rn - 0.55) / 0.45);
      const g = Math.round((248 + (220 - 248) * tMid) + (204 - 220) * tOuter);
      const b = Math.round((208 + (102 - 208) * tMid) + (72 - 102) * tOuter);
      const offset = (y * size + x) * 4;
      data[offset] = 255;
      data[offset + 1] = g;
      data[offset + 2] = b;
      data[offset + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return toTexture(canvas);
}

// 256x256 seamless cold-press watercolor paper tooth via deterministic LCG + toroidal blur.
export function buildPaperGrain(): Texture {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const raw = new Float32Array(size * size);
  const blurred = new Float32Array(size * size);
  let seed = 0x5f3759df;
  for (let i = 0; i < raw.length; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    raw[i] = seed / 0xffffffff;
  }
  // Low-frequency cold-press tooth (32x32 periodic lattice, bilinearly sampled).
  const coarse = 32;
  const tooth = new Float32Array(coarse * coarse);
  for (let i = 0; i < tooth.length; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    tooth[i] = seed / 0xffffffff;
  }
  // One toroidal 3x3 weighted smooth pass keeps the grain soft and seamless.
  for (let y = 0; y < size; y += 1) {
    const ym = (y + size - 1) & 255;
    const yp = (y + 1) & 255;
    for (let x = 0; x < size; x += 1) {
      const xm = (x + size - 1) & 255;
      const xp = (x + 1) & 255;
      const sum =
        (raw[ym * size + xm] ?? 0) +
        (raw[ym * size + x] ?? 0) * 2 +
        (raw[ym * size + xp] ?? 0) +
        (raw[y * size + xm] ?? 0) * 2 +
        (raw[y * size + x] ?? 0) * 4 +
        (raw[y * size + xp] ?? 0) * 2 +
        (raw[yp * size + xm] ?? 0) +
        (raw[yp * size + x] ?? 0) * 2 +
        (raw[yp * size + xp] ?? 0);
      blurred[y * size + x] = sum / 16;
    }
  }
  const image = ctx.createImageData(size, size);
  const data = image.data;
  for (let y = 0; y < size; y += 1) {
    const cy = (y / size) * coarse;
    const y0 = Math.floor(cy) & (coarse - 1);
    const y1 = (y0 + 1) & (coarse - 1);
    const fy = cy - Math.floor(cy);
    for (let x = 0; x < size; x += 1) {
      const cx = (x / size) * coarse;
      const x0 = Math.floor(cx) & (coarse - 1);
      const x1 = (x0 + 1) & (coarse - 1);
      const fx = cx - Math.floor(cx);
      const top = (tooth[y0 * coarse + x0] ?? 0) * (1 - fx) +
        (tooth[y0 * coarse + x1] ?? 0) * fx;
      const bot = (tooth[y1 * coarse + x0] ?? 0) * (1 - fx) +
        (tooth[y1 * coarse + x1] ?? 0) * fx;
      const coarseVal = top * (1 - fy) + bot * fy;
      const fineVal = blurred[y * size + x] ?? 0.5;
      const combined = fineVal * 0.55 + coarseVal * 0.45;
      // Map into warm light grey-cream 228..255 for gentle multiply paper tooth.
      const base = Math.round(228 + combined * 27);
      const offset = (y * size + x) * 4;
      data[offset] = Math.min(255, base);
      data[offset + 1] = Math.min(255, Math.max(228, base - 1));
      data[offset + 2] = Math.min(255, Math.max(228, base - 3));
      data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return toTexture(canvas, "repeat");
}
