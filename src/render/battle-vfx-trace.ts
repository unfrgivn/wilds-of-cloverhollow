import type { BattleCheckView, CheckState } from "../core";
import type { BattleVfxParticle } from "./battle-vfx";

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export const TRACE_BRUSH_COLORS: readonly number[] = [
  0xff85a8, 0xffd666, 0x8de0a8, 0x7ec8f2, 0xc9a8ff,
];

export type TraceBrushMotion = {
  faeOffsetX: number;
  faeOffsetY: number;
  faeRotation: number;
};

export function emitTraceBrushVfx(
  vfx: BattleVfxParticle[],
  check: Extract<CheckState, { kind: "trace" }>,
  view: Extract<BattleCheckView, { kind: "trace" }> | null,
  tick: number,
  reducedMotion = false,
): TraceBrushMotion {
  const neutral: TraceBrushMotion = { faeOffsetX: 0, faeOffsetY: 0, faeRotation: 0 };
  const points = view !== null ? view.path.points : check.path.points;
  const results = view !== null ? view.results : check.results;
  const brush = view !== null ? view.brush : check.brush;
  const checkpoint = view !== null ? view.checkpoint : check.checkpoint;

  const first = points[0];
  const brushMoved =
    first !== undefined && Math.hypot(brush.x - first.x, brush.y - first.y) > 1;
  const hits = results.filter((result) => result === "hit").length;
  // Point 0 auto-resolves on tick 1 as the starting dot; segments completed beyond point 0
  // track active tracing progress cleanly from 0..1 without perturbing tick-0/idle frames.
  const totalSegments = Math.max(1, points.length - 1);
  const progress = clamp01(Math.max(0, hits - 1) / totalSegments);
  const drawing = brushMoved || checkpoint >= 2 || hits >= 2;
  if (progress <= 0 && !drawing) return neutral;

  const glowIndex = Math.min(
    TRACE_BRUSH_COLORS.length - 1,
    Math.floor(progress * TRACE_BRUSH_COLORS.length),
  );
  const glowTint = TRACE_BRUSH_COLORS[glowIndex] ?? 0xff85a8;
  const glowPulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.24);
  vfx.push({
    texture: "softGlow",
    blend: "normal",
    anchor: "fae",
    offsetX: 44,
    offsetY: -34,
    scaleX: 1.05 + progress * 0.35 + glowPulse * 0.14,
    scaleY: 0.92 + progress * 0.3 + glowPulse * 0.12,
    rotation: 0,
    alpha: 0.26 + progress * 0.16 + glowPulse * 0.08,
    tint: glowTint,
  });

  const sparkleCount = Math.min(6, Math.max(2, 2 + Math.round(progress * 4)));
  const offsetsX: readonly number[] = [30, 48, 36, 58, 26, 62];
  const offsetsY: readonly number[] = [-18, -36, -50, -24, -40, -54];
  for (let i = 0; i < sparkleCount; i += 1) {
    const baseX = offsetsX[i] ?? 42;
    const baseY = offsetsY[i] ?? -34;
    const driftX = reducedMotion ? 0 : Math.sin(tick * 0.22 + i * 1.3) * 3;
    const driftY = reducedMotion ? 0 : Math.cos(tick * 0.26 + i * 1.1) * 3;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.32 + i * 1.4);
    const scale = (0.56 + (i % 2) * 0.16) * (0.85 + progress * 0.2 + twinkle * 0.15);
    vfx.push({
      texture: "sparkle",
      blend: "normal",
      anchor: "fae",
      offsetX: Math.max(24, Math.min(64, baseX + driftX)),
      offsetY: Math.max(-56, Math.min(-10, baseY + driftY)),
      scaleX: scale,
      scaleY: scale,
      rotation: reducedMotion ? 0 : tick * 0.09 + i * 0.75,
      alpha: Math.min(0.96, 0.82 + progress * 0.1 + twinkle * 0.08),
      tint: TRACE_BRUSH_COLORS[i % TRACE_BRUSH_COLORS.length] ?? 0xff85a8,
    });
  }

  if (reducedMotion) return neutral;
  return {
    faeOffsetX: 6 * Math.sin(tick * 0.22),
    faeOffsetY: -3 * Math.abs(Math.sin(tick * 0.22)),
    faeRotation: 0.05 * Math.sin(tick * 0.22),
  };
}
