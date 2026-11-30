import type { RestorationRingVisual } from "./restoration-math";

export const RESTORATION_ATLAS_ALIAS = "restoration-sheet";
export const RESTORATION_ATLAS_URL = "assets/restoration/restoration.json";
export const RESTORATION_RING_SEGMENTS = 64;
export const RESTORATION_DECAL_MIN_VISIBLE = 0.005;
export const RESTORATION_RING_GOLD_COLOR = 0xffe074;

export type RestorationRingBand = {
  readonly points: number[];
  readonly width: number;
  readonly color: number;
  readonly alpha: number;
};

export function isDecalLayerVisible(alpha: number, scale: number): boolean {
  return alpha > RESTORATION_DECAL_MIN_VISIBLE && scale > RESTORATION_DECAL_MIN_VISIBLE;
}

export function scallopedRingPoints(
  cx: number,
  cy: number,
  radius: number,
  phase: number,
  wobble: number,
): number[] {
  const pts: number[] = [];
  for (let i = 0; i < RESTORATION_RING_SEGMENTS; i += 1) {
    const theta = (i / RESTORATION_RING_SEGMENTS) * Math.PI * 2;
    const ripple =
      Math.sin(theta * 5 + phase) * wobble +
      Math.cos(theta * 9 - phase * 1.4) * (wobble * 0.55) +
      Math.sin(theta * 13 + phase * 0.7) * (wobble * 0.25);
    const rr = Math.max(12, radius + ripple);
    pts.push(cx + Math.cos(theta) * rr, cy + Math.sin(theta) * rr);
  }
  return pts;
}

export function buildRestorationRingBands(
  ring: RestorationRingVisual,
  calmPulse: number,
): readonly RestorationRingBand[] {
  const r = ring.radius;
  const w = ring.thickness;
  const a = ring.alpha;
  const phase = calmPulse * 4.5;
  const wobble = Math.min(22, r * 0.045 + 6);
  return [
    // Outer scalloped pastel orchid-lavender wet-edge leading wash
    {
      points: scallopedRingPoints(ring.x, ring.y, r + w * 0.22, phase, wobble),
      width: w * 0.58,
      color: ring.outerColor,
      alpha: a * 0.56,
    },
    // Primary warm sunlit golden watercolor wash band
    {
      points: scallopedRingPoints(ring.x, ring.y, r, phase + 0.9, wobble * 0.85),
      width: w * 0.36,
      color: RESTORATION_RING_GOLD_COLOR,
      alpha: a * 0.72,
    },
    // Trailing fresh meadow-mint scalloped watercolor bloom edge
    {
      points: scallopedRingPoints(
        ring.x,
        ring.y,
        Math.max(12, r - w * 0.24),
        phase + 1.8,
        wobble * 0.75,
      ),
      width: w * 0.24,
      color: ring.innerColor,
      alpha: a * 0.58,
    },
  ];
}
