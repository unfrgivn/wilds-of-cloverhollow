import type { PostcardFrameId } from "../platform/postcard-album";
import {
  drawCloverSprig, drawFourPointStar, drawRoundedRect, drawScallopShell, stationeryPalette,
} from "./postcard-frame-shapes";

export * from "./postcard-frame-shapes";

/** Paints the stationery paper mat and outer/inner hand-inked border rules. */
export function paintStationeryBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  padX: number,
  srcWidth: number,
  frame: PostcardFrameId,
): void {
  const palette = stationeryPalette(frame);
  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, width, height);

  const outerInset = Math.max(8, Math.round(padX * 0.26));
  const outerRadius = Math.max(10, Math.round(padX * 0.34));
  ctx.strokeStyle = palette.outerRule;
  ctx.lineWidth = Math.max(2, Math.round(padX * 0.08));
  drawRoundedRect(
    ctx,
    outerInset,
    outerInset,
    width - outerInset * 2,
    height - outerInset * 2,
    outerRadius,
  );
  ctx.stroke();

  ctx.strokeStyle = palette.innerRule;
  ctx.lineWidth = Math.max(2, Math.round(srcWidth * 0.002));
  drawRoundedRect(
    ctx,
    outerInset + 4,
    outerInset + 4,
    width - (outerInset + 4) * 2,
    height - (outerInset + 4) * 2,
    Math.max(8, outerRadius - 3),
  );
  ctx.stroke();

  if (frame === "meadow") {
    ctx.save();
    ctx.strokeStyle = "#7cb87a";
    ctx.lineWidth = Math.max(1.5, Math.round(srcWidth * 0.0016));
    ctx.setLineDash([7, 5]);
    const stitchInset = outerInset + 9;
    drawRoundedRect(
      ctx,
      stitchInset,
      stitchInset,
      width - stitchInset * 2,
      height - stitchInset * 2,
      Math.max(6, outerRadius - 5),
    );
    ctx.stroke();
    ctx.restore();
  } else if (frame === "starlight") {
    ctx.save();
    ctx.strokeStyle = "rgba(245, 216, 126, 0.48)";
    ctx.lineWidth = Math.max(1.2, Math.round(srcWidth * 0.0012));
    const doubleInset = outerInset + 9;
    drawRoundedRect(
      ctx,
      doubleInset,
      doubleInset,
      width - doubleInset * 2,
      height - doubleInset * 2,
      Math.max(6, outerRadius - 5),
    );
    ctx.stroke();
    ctx.restore();
  } else if (frame === "seaside") {
    ctx.save();
    ctx.strokeStyle = "#e89886";
    ctx.lineWidth = Math.max(1.4, Math.round(srcWidth * 0.0014));
    const coralInset = outerInset + 8;
    drawRoundedRect(
      ctx,
      coralInset,
      coralInset,
      width - coralInset * 2,
      height - coralInset * 2,
      Math.max(6, outerRadius - 5),
    );
    ctx.stroke();
    ctx.restore();
  }
}

/** Paints the inner photo border and style-specific corner stationery artwork. */
export function paintStationeryPhotoAccent(
  ctx: CanvasRenderingContext2D,
  padX: number,
  padTop: number,
  srcWidth: number,
  srcHeight: number,
  width: number,
  height: number,
  frame: PostcardFrameId,
): void {
  const palette = stationeryPalette(frame);
  if (frame === "seaside") {
    ctx.strokeStyle = "#e89886";
    ctx.lineWidth = Math.max(1.5, Math.round(srcWidth * 0.0016));
    ctx.strokeRect(padX - 3, padTop - 3, srcWidth + 6, srcHeight + 6);
  }
  ctx.strokeStyle = palette.photoRule;
  ctx.lineWidth = Math.max(2, Math.round(srcWidth * 0.0022));
  ctx.strokeRect(padX, padTop, srcWidth, srcHeight);

  if (frame === "classic") return;

  const outerInset = Math.max(8, Math.round(padX * 0.26));
  const corner = outerInset + Math.max(13, Math.round((padX - outerInset) * 0.56));
  if (frame === "meadow") {
    const sprigSize = Math.max(7, Math.round(padX * 0.24));
    drawCloverSprig(ctx, corner, corner, sprigSize, -0.55);
    drawCloverSprig(ctx, width - corner, corner, sprigSize, 0.55);
  } else if (frame === "starlight") {
    const starR = Math.max(6.5, Math.round(padX * 0.23));
    const corners: readonly [number, number][] = [
      [corner, corner],
      [width - corner, corner],
      [corner, height - corner],
      [width - corner, height - corner],
    ];
    ctx.save();
    for (const [sx, sy] of corners) {
      drawFourPointStar(ctx, sx, sy, starR, starR * 0.34);
      ctx.fillStyle = "#f5d87e";
      ctx.fill();
      ctx.strokeStyle = "#fff8e4";
      ctx.lineWidth = Math.max(0.8, starR * 0.1);
      ctx.stroke();
    }
    const dotOffset = Math.max(11, Math.round(padX * 0.36));
    const glints: readonly [number, number][] = [
      [corner + dotOffset, corner - 3],
      [width - corner - dotOffset, corner - 3],
    ];
    ctx.fillStyle = "#fff4c2";
    for (const [gx, gy] of glints) {
      ctx.beginPath();
      ctx.arc(gx, gy, Math.max(1.6, starR * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (frame === "seaside") {
    const shellSize = Math.max(7.5, Math.round(padX * 0.25));
    drawScallopShell(ctx, corner, corner, shellSize, -0.58);
    drawScallopShell(ctx, width - corner, corner, shellSize, 0.58);
  }
}
