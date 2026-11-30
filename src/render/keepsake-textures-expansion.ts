import type { Texture } from "pixi.js";
import type { CanvasFactory, TextureFactory } from "./keepsake-textures";
import {
  buildKeepsakeAurora,
  buildKeepsakeSketch,
  drawHalo,
  tracePoly,
  traceStar,
} from "./keepsake-textures-alpine";

export type ExpansionKeepsakeTextureKey =
  | "keepsakeSketch" | "keepsakeAurora" | "keepsakeShell" | "keepsakeRibbon";

// 48x48 hand-inked Starlight Shell Shard keepsake (pastel pearlescent scallop + star glint).
function buildKeepsakeShell(makeCanvas: CanvasFactory, toTexture: TextureFactory): Texture {
  const { canvas, ctx } = makeCanvas(48, 48);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  drawHalo(ctx, 24, 24, 4, 22, "156, 242, 235", 0.42);

  // Scalloped hinge base.
  ctx.fillStyle = "#F7C8D8";
  ctx.strokeStyle = "#47321F";
  ctx.lineWidth = 2.1;
  tracePoly(ctx, [[18, 37], [30, 37], [27.5, 41], [20.5, 41]]);
  ctx.fill();
  ctx.stroke();

  // Pearlescent pastel-pink & seafoam scalloped fan.
  ctx.beginPath();
  ctx.moveTo(19, 37);
  ctx.bezierCurveTo(11, 33, 7.5, 26, 9.5, 19);
  ctx.bezierCurveTo(11.5, 14, 15.5, 12, 18.5, 13);
  ctx.bezierCurveTo(20, 9.5, 24, 8.5, 24, 8.5);
  ctx.bezierCurveTo(24, 8.5, 28, 9.5, 29.5, 13);
  ctx.bezierCurveTo(32.5, 12, 36.5, 14, 38.5, 19);
  ctx.bezierCurveTo(40.5, 26, 37, 33, 29, 37);
  ctx.closePath();
  const pearl = ctx.createLinearGradient(10, 10, 38, 38);
  pearl.addColorStop(0, "#FFE5EE");
  pearl.addColorStop(0.5, "#C7F4EC");
  pearl.addColorStop(1, "#F3DCFF");
  ctx.fillStyle = pearl;
  ctx.fill();
  ctx.lineWidth = 2.3;
  ctx.stroke();

  // Radiating shell flutes.
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#D996B2";
  ctx.beginPath();
  ctx.moveTo(21, 36);
  ctx.quadraticCurveTo(14, 28, 15.5, 15.5);
  ctx.moveTo(27, 36);
  ctx.quadraticCurveTo(34, 28, 32.5, 15.5);
  ctx.stroke();
  ctx.strokeStyle = "#92C9BE";
  ctx.beginPath();
  ctx.moveTo(24, 36);
  ctx.lineTo(24, 12.5);
  ctx.stroke();

  // Golden starlight glint + white pearl highlight.
  traceStar(ctx, 31.5, 20.6, 4, 5.2, 1.8);
  ctx.fillStyle = "#FFF4B8";
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = "#47321F";
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.beginPath();
  ctx.arc(16.5, 21, 1.8, 0, Math.PI * 2);
  ctx.fill();
  return toTexture(canvas);
}

// 48x48 hand-inked Jubilee Festival Ribbon keepsake (gold rosette + coral/mint tails + star).
function buildKeepsakeRibbon(makeCanvas: CanvasFactory, toTexture: TextureFactory): Texture {
  const { canvas, ctx } = makeCanvas(48, 48);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  drawHalo(ctx, 24, 22, 4, 22, "255, 217, 102", 0.42);

  // Twin notched festival ribbon tails in coral-rose and sunlit mint.
  ctx.strokeStyle = "#47321F";
  ctx.lineWidth = 2.1;
  ctx.fillStyle = "#EE849E";
  tracePoly(ctx, [[18.5, 27], [11.5, 42.5], [18, 39.5], [22.5, 43], [23.5, 29]]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#7FD1A8";
  tracePoly(ctx, [[29.5, 27], [36.5, 42.5], [30, 39.5], [25.5, 43], [24.5, 29]]);
  ctx.fill();
  ctx.stroke();

  // Fluted sunlit golden rosette medallion.
  traceStar(ctx, 24, 20, 10, 14, 11.4);
  const rosette = ctx.createRadialGradient(21, 16, 2, 24, 20, 15);
  rosette.addColorStop(0, "#FFF3B0");
  rosette.addColorStop(0.6, "#F8C846");
  rosette.addColorStop(1, "#DFA034");
  ctx.fillStyle = rosette;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = "#47321F";
  ctx.stroke();

  // Warm cream inner ring + 5-point jubilee star center + soft specular glint.
  ctx.fillStyle = "#FFF6D4";
  ctx.strokeStyle = "#C48A1C";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(24, 20, 8.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  traceStar(ctx, 24, 20, 5, 6.4, 2.9);
  ctx.fillStyle = "#FFE37D";
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = "#7D521B";
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  ctx.beginPath();
  ctx.ellipse(18.5, 14.5, 2.4, 1.3, -0.52, 0, Math.PI * 2);
  ctx.fill();
  return toTexture(canvas);
}

export function createExpansionKeepsakeTextures(
  makeCanvas: CanvasFactory,
  toTexture: TextureFactory,
): Record<ExpansionKeepsakeTextureKey, Texture> {
  return {
    keepsakeSketch: buildKeepsakeSketch(makeCanvas, toTexture),
    keepsakeAurora: buildKeepsakeAurora(makeCanvas, toTexture),
    keepsakeShell: buildKeepsakeShell(makeCanvas, toTexture),
    keepsakeRibbon: buildKeepsakeRibbon(makeCanvas, toTexture),
  };
}
