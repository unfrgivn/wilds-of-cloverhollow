import type { PeekabooStatus } from "../core";
import type { BattleVfxParticle } from "./battle-vfx";

export {
  ECHO_CHIME_COLORS,
  echoNoteColor,
  emitEchoChimeVfx,
  type EchoChimeMotion,
  type EchoColor,
} from "./battle-vfx-rhythm";
export {
  TRACE_BRUSH_COLORS,
  emitTraceBrushVfx,
  type TraceBrushMotion,
} from "./battle-vfx-trace";

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export const LEAN_WIND_TINTS: readonly number[] = [0x7ac7ea, 0x82d8be];
export const PEEKABOO_WARNING_TINT = 0xffd966;
export const PEEKABOO_WATCH_TINTS: readonly number[] = [0x9bc8ff, 0xd4b6fa];
export const PEEKABOO_DUST_TINT = 0xfff3d8;

export function emitLeanWindVfx(
  vfx: BattleVfxParticle[],
  blowing: boolean,
  tick: number,
  reducedMotion = false,
): void {
  if (!blowing) return;
  const wispLanes: readonly number[] = [-46, -24, -4, 16, -34, 30];
  for (let i = 0; i < 6; i += 1) {
    const phase = ((tick * 0.042 + i / 6) % 1 + 1) % 1;
    const t = reducedMotion ? 0.22 + (i / 5) * 0.44 : 0.66 - phase * 0.5;
    const fade = reducedMotion ? 0.94 : Math.pow(Math.sin(phase * Math.PI), 0.55);
    const wave = reducedMotion ? 0 : Math.sin(phase * Math.PI * 2 + i * 1.1) * 5;
    vfx.push({
      texture: "mistWisp",
      blend: "normal",
      anchor: "between",
      t,
      offsetX: 0,
      offsetY: (wispLanes[i] ?? 0) + wave,
      scaleX: 1.0 + (i % 3) * 0.14,
      scaleY: 0.34 + (i % 2) * 0.06,
      rotation: reducedMotion ? 0 : -0.04 + ((i % 3) - 1) * 0.025,
      alpha: Math.min(0.96, 0.98 * fade),
      tint: LEAN_WIND_TINTS[i % LEAN_WIND_TINTS.length] ?? 0x7ac7ea,
    });
  }

  const fleckLanes: readonly number[] = [-30, 4, 24];
  for (let i = 0; i < 3; i += 1) {
    const phase = ((tick * 0.055 + i / 3 + 0.16) % 1 + 1) % 1;
    const t = reducedMotion ? 0.26 + i * 0.18 : 0.64 - phase * 0.48;
    const fade = reducedMotion ? 0.94 : Math.pow(Math.sin(phase * Math.PI), 0.55);
    const wave = reducedMotion ? 0 : Math.cos(phase * Math.PI * 2 + i) * 6;
    vfx.push({
      texture: "sparkle",
      blend: "normal",
      anchor: "between",
      t,
      offsetX: 0,
      offsetY: (fleckLanes[i] ?? 0) + wave,
      scaleX: 0.94 + (i % 2) * 0.14,
      scaleY: 0.5 + (i % 2) * 0.08,
      rotation: reducedMotion ? 0 : -0.08 + Math.sin(phase * Math.PI * 2 + i) * 0.06,
      alpha: Math.min(0.98, 0.98 * fade),
      tint: LEAN_WIND_TINTS[(i + 1) % LEAN_WIND_TINTS.length] ?? 0x82d8be,
    });
  }
}

export function emitPeekabooVfx(
  vfx: BattleVfxParticle[],
  status: PeekabooStatus,
  progress: number,
  tick: number,
  reducedMotion = false,
  progressRatio = 0,
): void {
  if (status === "warning") {
    const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.35);
    vfx.push({
      texture: "softGlow",
      blend: "normal",
      anchor: "critter",
      offsetX: 4,
      offsetY: -128,
      scaleX: 1.55 + pulse * 0.2,
      scaleY: 1.12 + pulse * 0.14,
      rotation: 0,
      alpha: 0.44 + pulse * 0.12,
      tint: PEEKABOO_WARNING_TINT,
    });
    const sparkX: readonly number[] = [-42, 4, 48];
    const sparkY: readonly number[] = [-132, -150, -128];
    for (let i = 0; i < 3; i += 1) {
      const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.42 + i * 1.4);
      const scale = 0.52 + twinkle * 0.18;
      vfx.push({
        texture: "sparkle",
        blend: "normal",
        anchor: "critter",
        offsetX: sparkX[i] ?? 0,
        offsetY: (sparkY[i] ?? -136) - (reducedMotion ? 0 : twinkle * 4),
        scaleX: scale,
        scaleY: scale,
        rotation: reducedMotion ? 0 : tick * 0.08 + i * 0.7,
        alpha: 0.82 + twinkle * 0.16,
        tint: PEEKABOO_WARNING_TINT,
      });
    }
    return;
  }

  if (status === "watching") {
    const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.24);
    vfx.push(
      {
        texture: "softGlow",
        blend: "normal",
        anchor: "critter",
        offsetX: -112,
        offsetY: -22,
        scaleX: 1.85 + pulse * 0.16,
        scaleY: 1.45 + pulse * 0.12,
        rotation: 0,
        alpha: 0.34 + pulse * 0.08,
        tint: PEEKABOO_WATCH_TINTS[1] ?? 0xd4b6fa,
      },
      {
        texture: "energyRing",
        blend: "normal",
        anchor: "critter",
        offsetX: -16,
        offsetY: -12,
        scaleX: 2.48 + pulse * 0.14,
        scaleY: 2.28 + pulse * 0.12,
        rotation: reducedMotion ? 0 : -0.05 + Math.sin(tick * 0.12) * 0.04,
        alpha: 0.8 + pulse * 0.1,
        tint: PEEKABOO_WATCH_TINTS[0] ?? 0x9bc8ff,
      },
    );
    const starX: readonly number[] = [-142, -112, -132, 114];
    const starY: readonly number[] = [-82, -18, 38, -94];
    for (let i = 0; i < 4; i += 1) {
      const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.3 + i * 1.25);
      const scale = 0.66 + (i % 2) * 0.14 + twinkle * 0.12;
      vfx.push({
        texture: "sparkle",
        blend: "normal",
        anchor: "critter",
        offsetX: starX[i] ?? -100,
        offsetY: (starY[i] ?? -20) + (reducedMotion ? 0 : Math.sin(tick * 0.2 + i) * 4),
        scaleX: scale,
        scaleY: scale,
        rotation: reducedMotion ? 0 : tick * 0.06 + i * 0.75,
        alpha: 0.88 + twinkle * 0.1,
        tint: PEEKABOO_WATCH_TINTS[i % PEEKABOO_WATCH_TINTS.length] ?? 0x9bc8ff,
      });
    }
    return;
  }

  if (progress <= 0) return;
  const tiptoeShift = 34 * clamp01(progressRatio);
  for (let i = 0; i < 2; i += 1) {
    const cycle = reducedMotion ? 0.35 + i * 0.25 : ((tick + i * 11) % 22) / 22;
    const fade = reducedMotion ? 0.92 : Math.sin(cycle * Math.PI);
    const scale = 0.26 + cycle * 0.1;
    vfx.push({
      texture: "puff",
      blend: "normal",
      anchor: "fae",
      offsetX: tiptoeShift - 24 - i * 14 - cycle * 12,
      offsetY: 64 - i * 4 - cycle * 9,
      scaleX: scale,
      scaleY: scale * 0.82,
      rotation: reducedMotion ? 0 : -0.18 - i * 0.14,
      alpha: 0.45 * fade,
      tint: PEEKABOO_DUST_TINT,
    });
  }
}
