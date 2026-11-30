import type { Texture } from "pixi.js";
import {
  buildKeepsakeCrystal,
  buildKeepsakeGeode,
  buildKeepsakePin,
  type CanvasFactory,
  type TextureFactory,
} from "./keepsake-textures-core";
import {
  createExpansionKeepsakeTextures,
  type ExpansionKeepsakeTextureKey,
} from "./keepsake-textures-expansion";
import {
  createValleyKeepsakeTextures,
  type ValleyKeepsakeTextureKey,
} from "./keepsake-textures-valley";

export {
  buildKeepsakeCrystal,
  buildKeepsakeGeode,
  buildKeepsakePin,
  type CanvasContext,
  type CanvasFactory,
  type TextureFactory,
} from "./keepsake-textures-core";

export type KeepsakeTextureKey =
  | "keepsakeCrystal"
  | "keepsakePin"
  | "keepsakeGeode"
  | "keepsakeFeather"
  | "keepsakeTaco"
  | ValleyKeepsakeTextureKey
  | ExpansionKeepsakeTextureKey;

export const KEEPSAKE_TEXTURE_KEYS: readonly KeepsakeTextureKey[] = [
  "keepsakeCrystal",
  "keepsakePin",
  "keepsakeGeode",
  "keepsakeFeather",
  "keepsakeTaco",
  "keepsakeWreath",
  "keepsakeCompass",
  "keepsakeClover",
  "keepsakeWhistle",
  "keepsakeSketch",
  "keepsakeAurora",
  "keepsakeShell",
  "keepsakeRibbon",
];

// 48x48 hand-inked Moon Feather keepsake (pearlescent sky-lavender owl plume).
function buildKeepsakeFeather(makeCanvas: CanvasFactory, toTexture: TextureFactory): Texture {
  const { canvas, ctx } = makeCanvas(48, 48);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Soft curved plume silhouette.
  ctx.beginPath();
  ctx.moveTo(14, 39);
  ctx.bezierCurveTo(13, 27, 18, 14, 33, 8);
  ctx.bezierCurveTo(37, 17, 34, 29, 24, 36);
  ctx.bezierCurveTo(21, 38, 17, 39, 14, 39);
  ctx.closePath();
  const plume = ctx.createLinearGradient(34, 8, 14, 39);
  plume.addColorStop(0, "#F6FAFF");
  plume.addColorStop(0.55, "#C4DCFF");
  plume.addColorStop(1, "#8CA7DC");
  ctx.fillStyle = plume;
  ctx.fill();
  ctx.lineWidth = 2.3;
  ctx.strokeStyle = "#47321F";
  ctx.stroke();

  // Warm quill stem curving through the feather.
  ctx.beginPath();
  ctx.moveTo(12, 42);
  ctx.quadraticCurveTo(21, 27, 32, 11);
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = "#47321F";
  ctx.stroke();

  // Golden crescent tip spot.
  ctx.fillStyle = "#FFE694";
  ctx.beginPath();
  ctx.arc(28.5, 16, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#C4DCFF";
  ctx.beginPath();
  ctx.arc(29.8, 15.2, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Soft barb accent lines.
  ctx.strokeStyle = "rgba(71, 50, 31, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(22, 26);
  ctx.lineTo(17, 23);
  ctx.moveTo(25, 22);
  ctx.lineTo(31, 22);
  ctx.stroke();
  ctx.restore();
  return toTexture(canvas);
}

// 48x48 hand-inked Golden Taco Badge keepsake (golden folded taco with fresh toppings).
function buildKeepsakeTaco(makeCanvas: CanvasFactory, toTexture: TextureFactory): Texture {
  const { canvas, ctx } = makeCanvas(48, 48);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Peeking leafy mint lettuce waves behind shell rim.
  ctx.fillStyle = "#7FD19C";
  ctx.strokeStyle = "#47321F";
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(11, 28);
  ctx.bezierCurveTo(10, 18, 17, 14, 21, 18);
  ctx.bezierCurveTo(23, 13, 30, 13, 31, 18);
  ctx.bezierCurveTo(35, 15, 39, 20, 37, 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cheerful coral tomato dots peeking out.
  ctx.fillStyle = "#E87594";
  const tomatoes: readonly [number, number][] = [[18, 21], [25, 19], [31, 22]];
  for (const [tx, ty] of tomatoes) {
    ctx.beginPath();
    ctx.arc(tx, ty, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "#47321F";
    ctx.stroke();
  }

  // Golden crispy semi-circle taco shell in front.
  ctx.beginPath();
  ctx.moveTo(8, 33);
  ctx.bezierCurveTo(8, 19, 40, 19, 40, 33);
  ctx.quadraticCurveTo(24, 38, 8, 33);
  ctx.closePath();
  const shell = ctx.createLinearGradient(12, 20, 36, 36);
  shell.addColorStop(0, "#FFF0A8");
  shell.addColorStop(0.55, "#F6C95E");
  shell.addColorStop(1, "#DFA03C");
  ctx.fillStyle = shell;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "#47321F";
  ctx.stroke();

  // Warm toasted speckles on the shell.
  ctx.fillStyle = "rgba(138, 86, 36, 0.45)";
  const speckles: readonly [number, number][] = [[17, 29], [23, 32], [29, 28], [33, 31]];
  for (const [sx, sy] of speckles) {
    ctx.beginPath();
    ctx.arc(sx, sy, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas);
}

export function createKeepsakeTextures(
  makeCanvas: CanvasFactory,
  toTexture: TextureFactory,
): Record<KeepsakeTextureKey, Texture> {
  return {
    keepsakeCrystal: buildKeepsakeCrystal(makeCanvas, toTexture),
    keepsakePin: buildKeepsakePin(makeCanvas, toTexture),
    keepsakeGeode: buildKeepsakeGeode(makeCanvas, toTexture),
    keepsakeFeather: buildKeepsakeFeather(makeCanvas, toTexture),
    keepsakeTaco: buildKeepsakeTaco(makeCanvas, toTexture),
    ...createValleyKeepsakeTextures(makeCanvas, toTexture),
    ...createExpansionKeepsakeTextures(makeCanvas, toTexture),
  };
}
