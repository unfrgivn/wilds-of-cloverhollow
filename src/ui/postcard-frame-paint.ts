import type { PostcardFrameId } from "../platform/postcard-album";

export type StationeryPalette = {
  paper: string;
  outerRule: string;
  innerRule: string;
  photoRule: string;
  ink: string;
  subInk: string;
  stampRing: string;
  cloverHalo: string | null;
};

const PALETTES: Readonly<Record<PostcardFrameId, StationeryPalette>> = {
  classic: {
    paper: "#fbf6e8",
    outerRule: "#e6dac0",
    innerRule: "#47321f",
    photoRule: "#47321f",
    ink: "#47321f",
    subInk: "#6f5947",
    stampRing: "#47321f",
    cloverHalo: null,
  },
  meadow: {
    paper: "#edf6e3",
    outerRule: "#7cb87a",
    innerRule: "#354a34",
    photoRule: "#354a34",
    ink: "#354a34",
    subInk: "#526d50",
    stampRing: "#354a34",
    cloverHalo: null,
  },
  starlight: {
    paper: "#2c2e54",
    outerRule: "#6b6da0",
    innerRule: "#f5d87e",
    photoRule: "#f5d87e",
    ink: "#fff8e4",
    subInk: "#e6d39a",
    stampRing: "#f5d87e",
    cloverHalo: "#3b3e72",
  },
  seaside: {
    paper: "#e6f5fa",
    outerRule: "#e89886",
    innerRule: "#324c5c",
    photoRule: "#324c5c",
    ink: "#324c5c",
    subInk: "#4d6d7e",
    stampRing: "#324c5c",
    cloverHalo: null,
  },
};

/** Returns the paper, border, stamp, and ink palette for a postcard stationery frame. */
export function stationeryPalette(frame: PostcardFrameId): StationeryPalette {
  return PALETTES[frame];
}

/** Traces a rounded rectangle path on a 2D canvas context. */
export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Traces a crisp 4-point storybook sparkle star path on a 2D canvas context. */
export function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
): void {
  ctx.beginPath();
  for (let index = 0; index < 8; index += 1) {
    const angle = (index * Math.PI) / 4 - Math.PI / 2;
    const radius = index % 2 === 0 ? outer : inner;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawCloverSprig(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  angle: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = "#354a34";
  ctx.lineWidth = Math.max(1.1, size * 0.14);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, size * 0.1);
  ctx.quadraticCurveTo(size * 0.12, size * 0.62, -size * 0.12, size * 0.92);
  ctx.stroke();
  const leaves: readonly [number, number][] = [
    [0, -size * 0.42],
    [-size * 0.38, size * 0.08],
    [size * 0.38, size * 0.08],
  ];
  ctx.fillStyle = "#8bc882";
  for (const [lx, ly] of leaves) {
    ctx.beginPath();
    ctx.arc(lx, ly, size * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawScallopShell(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  angle: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = "#f9d6cb";
  ctx.strokeStyle = "#324c5c";
  ctx.lineWidth = Math.max(1.1, size * 0.13);
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-size * 0.24, size * 0.42);
  ctx.lineTo(-size * 0.72, -size * 0.06);
  ctx.arc(0, -size * 0.04, size * 0.72, Math.PI, 0, false);
  ctx.lineTo(size * 0.24, size * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Delicate coral fan flutes radiating from the shell hinge.
  ctx.strokeStyle = "#d97a68";
  ctx.lineWidth = Math.max(0.9, size * 0.09);
  for (const rib of [-0.36, 0, 0.36] as const) {
    ctx.beginPath();
    ctx.moveTo(0, size * 0.32);
    ctx.lineTo(rib * size * 1.15, -size * 0.56);
    ctx.stroke();
  }
  ctx.restore();
}

/** Paints the stationery paper mat and outer/inner hand-inked border rules. */
export function paintStationeryBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  padX: number,
  srcWidth: number,
  frame: PostcardFrameId,
): void {
  const palette = PALETTES[frame];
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
  const palette = PALETTES[frame];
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
