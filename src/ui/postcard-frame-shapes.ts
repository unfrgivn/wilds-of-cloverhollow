import type { PostcardFrameId } from "../platform/postcard-album";

export type StationeryPalette = {
  paper: string; outerRule: string; innerRule: string; photoRule: string;
  ink: string; subInk: string; stampRing: string; cloverHalo: string | null;
};

const PALETTES: Readonly<Record<PostcardFrameId, StationeryPalette>> = {
  classic: {
    paper: "#fbf6e8", outerRule: "#e6dac0", innerRule: "#47321f", photoRule: "#47321f",
    ink: "#47321f", subInk: "#6f5947", stampRing: "#47321f", cloverHalo: null,
  },
  meadow: {
    paper: "#edf6e3", outerRule: "#7cb87a", innerRule: "#354a34", photoRule: "#354a34",
    ink: "#354a34", subInk: "#526d50", stampRing: "#354a34", cloverHalo: null,
  },
  starlight: {
    paper: "#2c2e54", outerRule: "#6b6da0", innerRule: "#f5d87e", photoRule: "#f5d87e",
    ink: "#fff8e4", subInk: "#e6d39a", stampRing: "#f5d87e", cloverHalo: "#3b3e72",
  },
  seaside: {
    paper: "#e6f5fa", outerRule: "#e89886", innerRule: "#324c5c", photoRule: "#324c5c",
    ink: "#324c5c", subInk: "#4d6d7e", stampRing: "#324c5c", cloverHalo: null,
  },
};

/** Returns the paper, border, stamp, and ink palette for a postcard stationery frame. */
export function stationeryPalette(frame: PostcardFrameId): StationeryPalette {
  return PALETTES[frame];
}

/** Traces a rounded rectangle path on a 2D canvas context. */
export function drawRoundedRect(
  ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number,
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
  ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number,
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

export function drawCloverSprig(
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

export function drawScallopShell(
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
