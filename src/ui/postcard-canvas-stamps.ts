import type { CozyWeatherKind } from "../core/weather";
import { drawFourPointStar, type StationeryPalette } from "./postcard-frame-paint";

/** Draws the hand-inked four-leaf Cloverhollow postmark badge on a postcard strip. */
export function drawCloverStamp(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, palette: StationeryPalette,
): void {
  ctx.save(); ctx.translate(cx, cy);
  if (palette.cloverHalo !== null) {
    ctx.beginPath(); ctx.arc(0, 0, size * 1.02, 0, Math.PI * 2);
    ctx.fillStyle = palette.cloverHalo; ctx.fill();
    ctx.strokeStyle = palette.stampRing; ctx.lineWidth = Math.max(1.3, size * 0.12); ctx.stroke();
  }
  ctx.fillStyle = "#97c982";
  ctx.strokeStyle = palette.cloverHalo !== null ? "#242648" : palette.stampRing;
  ctx.lineWidth = Math.max(1.5, size * 0.14);
  const offsets: readonly [number, number][] = [
    [0, -size * 0.44], [size * 0.44, 0], [0, size * 0.44], [-size * 0.44, 0],
  ];
  for (const [ox, oy] of offsets) {
    ctx.beginPath();
    ctx.arc(ox, oy, size * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe896";
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

const WEATHER_STAMP_FILLS: Readonly<Record<Exclude<CozyWeatherKind, "clear">, string>> = {
  sunshower: "#f3faff",
  "snow-flurry": "#eff8ff",
  "breeze-petals": "#fff4f7",
  "twilight-fireflies": "#eee9ff",
};

/** Draws the circular hand-inked cozy weather postmark cancel medallion on a postcard strip. */
export function drawWeatherStamp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  weather: Exclude<CozyWeatherKind, "clear">,
  ringColor: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const ink = "#47321f";
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.96, 0, Math.PI * 2);
  ctx.fillStyle = WEATHER_STAMP_FILLS[weather];
  ctx.fill();
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = Math.max(1.2, size * 0.11);
  ctx.stroke();

  if (weather === "sunshower") {
    ctx.lineCap = "round";
    const arcY = size * 0.14;
    const bands: readonly [number, string, number][] = [
      [size * 0.58, "#f29082", Math.max(1.6, size * 0.15)],
      [size * 0.43, "#f6da7c", Math.max(1.5, size * 0.14)],
      [size * 0.28, "#82cce8", Math.max(1.4, size * 0.13)],
    ];
    for (const [radius, color, width] of bands) {
      ctx.beginPath();
      ctx.arc(0, arcY, radius, Math.PI * 1.08, Math.PI * 1.92);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, arcY, size * 0.66, Math.PI * 1.08, Math.PI * 1.92);
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.0, size * 0.08);
    ctx.stroke();

    const drops: readonly [number, number][] = [
      [-size * 0.2, size * 0.3], [size * 0.18, size * 0.32],
    ];
    for (const [dx, dy] of drops) {
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx - size * 0.09, dy + size * 0.26);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(2.0, size * 0.18);
      ctx.stroke();
      ctx.strokeStyle = "#5cb4e6";
      ctx.lineWidth = Math.max(1.1, size * 0.1);
      ctx.stroke();
    }
  } else if (weather === "snow-flurry") {
    ctx.lineCap = "round";
    const arm = size * 0.62;
    const tickAt = size * 0.38;
    const tickLen = size * 0.16;
    const strokeFlake = (color: string, width: number): void => {
      ctx.beginPath();
      for (let spoke = 0; spoke < 6; spoke += 1) {
        const angle = (spoke * Math.PI) / 3 - Math.PI / 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        ctx.moveTo(0, 0);
        ctx.lineTo(cos * arm, sin * arm);
        const bx = cos * tickAt;
        const by = sin * tickAt;
        for (const side of [-1, 1] as const) {
          const branchAngle = angle + side * 0.72;
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(branchAngle) * tickLen, by + Math.sin(branchAngle) * tickLen);
        }
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    strokeFlake(ink, Math.max(2.0, size * 0.17));
    strokeFlake("#86d0f8", Math.max(1.0, size * 0.09));
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.9, size * 0.07);
    ctx.stroke();
  } else if (weather === "breeze-petals") {
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-size * 0.56, size * 0.34);
    ctx.bezierCurveTo(
      -size * 0.16, size * 0.5, size * 0.24, size * 0.28, size * 0.44, size * 0.1,
    );
    ctx.quadraticCurveTo(size * 0.6, -size * 0.04, size * 0.44, -size * 0.16);
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.2, size * 0.095);
    ctx.stroke();

    const petals: readonly [number, number, number, string][] = [
      [-size * 0.28, -size * 0.16, -0.48, "#f59ebc"],
      [size * 0.04, -size * 0.3, 0.28, "#fff5e2"],
      [size * 0.14, -size * 0.02, -0.25, "#f9bfd4"],
    ];
    for (const [px, py, rot, fill] of petals) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.23, size * 0.13, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.0, size * 0.085);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    const moonX = -size * 0.14;
    const moonR = size * 0.46;
    const startA = 0.38 * Math.PI;
    const endA = 1.62 * Math.PI;
    ctx.beginPath();
    ctx.arc(moonX, 0, moonR, startA, endA, false);
    ctx.quadraticCurveTo(
      moonX - moonR * 0.95, 0, moonX + Math.cos(startA) * moonR, Math.sin(startA) * moonR,
    );
    ctx.closePath();
    ctx.fillStyle = "#f7dc84";
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.1, size * 0.09);
    ctx.stroke();

    const stars: readonly [number, number, number][] = [
      [size * 0.34, -size * 0.26, size * 0.24],
      [size * 0.24, size * 0.34, size * 0.18],
    ];
    for (const [sx, sy, outer] of stars) {
      drawFourPointStar(ctx, sx, sy, outer, outer * 0.34);
      ctx.fillStyle = "#ffe470";
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.9, size * 0.075);
      ctx.stroke();
    }
  }

  ctx.restore();
}
