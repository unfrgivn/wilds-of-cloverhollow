import type { Point } from "../core";
import type { OverworldHealParticle } from "./overworld-affection-vfx";

export type OverworldToolBurstKind = "lantern-on" | "flute-play";

export const TOOL_BURST_TICKS = 32;
const FADE_OUT_TICKS = 8;
const BODY_CENTER_OFFSET_Y = 36;

export const TOOL_BURST_TINTS: Readonly<Record<OverworldToolBurstKind, readonly number[]>> = {
  "lantern-on": [0xc9b4f7, 0xffe478, 0x9fd8ff, 0xefe0ff],
  "flute-play": [0x9be8be, 0xffe478, 0xffa8c8, 0xd4b6fa],
};

export function isToolBurstKind(kind: string): kind is OverworldToolBurstKind {
  return kind === "lantern-on" || kind === "flute-play";
}

type ToolLane = {
  dx: number; dy: number; rise: number; spread: number; scale: number; tintIndex: number;
};

const lane = (
  dx: number, dy: number, rise: number, spread: number, scale: number, tintIndex: number,
): ToolLane => ({ dx, dy, rise, spread, scale, tintIndex });

// Perimeter & above-crown lanes keep Fae's face crisp and unobstructed.
const LANTERN_LANES: readonly ToolLane[] = [
  lane(-52, -8, 18, -10, 0.66, 0), lane(52, -12, 20, 10, 0.66, 2),
  lane(-36, -60, 22, -8, 0.62, 1), lane(36, -58, 22, 8, 0.62, 3), lane(0, -80, 24, 0, 0.68, 1),
];
const FLUTE_LANES: readonly ToolLane[] = [
  lane(-46, -24, 28, -6, 0.64, 0), lane(-24, -56, 34, -4, 0.66, 1),
  lane(2, -78, 36, 3, 0.7, 2), lane(28, -60, 32, 4, 0.64, 3), lane(48, -28, 28, 6, 0.62, 0),
];

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Pure zero-Pixi evaluator for overworld Blacklight Lantern & Harmony Flute bursts. */
export function emitToolBurst(
  out: OverworldHealParticle[],
  anchor: Point,
  elapsedTicks: number,
  kind: OverworldToolBurstKind,
  reducedMotion: boolean,
): void {
  if (!Number.isFinite(elapsedTicks) || elapsedTicks < 0 || elapsedTicks >= TOOL_BURST_TICKS) {
    return;
  }
  const remaining = TOOL_BURST_TICKS - elapsedTicks;
  const fadeOut = remaining >= FADE_OUT_TICKS ? 1 : clamp01(remaining / FADE_OUT_TICKS);
  const env = reducedMotion ? fadeOut : clamp01((elapsedTicks + 1) / 4) * fadeOut;
  const tints = TOOL_BURST_TINTS[kind];
  const p = elapsedTicks / TOOL_BURST_TICKS;
  const ease = 1 - (1 - p) * (1 - p);
  const cy = anchor.y - BODY_CENTER_OFFSET_Y;
  const isLantern = kind === "lantern-on";

  out.push(
    {
      sprite: "softGlow", x: anchor.x, y: cy + (isLantern ? 8 : 6), rotation: 0,
      tint: isLantern ? (tints[0] ?? 0xc9b4f7) : (tints[1] ?? 0xffe478),
      scale: reducedMotion
        ? (isLantern ? 0.86 : 0.78)
        : (isLantern ? 0.72 + 0.2 * Math.sin(p * Math.PI) : 0.66 + 0.18 * Math.sin(p * Math.PI)),
      alpha: (reducedMotion ? (isLantern ? 0.22 : 0.18) : (isLantern ? 0.26 : 0.22)) * env,
    },
    {
      sprite: "energyRing", x: anchor.x, y: cy + (isLantern ? 12 : 10), rotation: 0,
      tint: isLantern ? (tints[2] ?? 0x9fd8ff) : (tints[0] ?? 0x9be8be),
      scale: reducedMotion
        ? (isLantern ? 0.94 : 0.86)
        : (isLantern ? 0.52 + ease * 0.78 : 0.48 + ease * 0.68),
      alpha: (reducedMotion
        ? (isLantern ? 0.56 : 0.52)
        : (isLantern ? 0.74 * (1 - p * 0.45) : 0.7 * (1 - p * 0.48))) * env,
    },
  );

  const lanes = isLantern ? LANTERN_LANES : FLUTE_LANES;
  for (let i = 0; i < lanes.length; i += 1) {
    const ln = lanes[i];
    if (ln === undefined) continue;
    const tint = tints[ln.tintIndex % tints.length] ?? tints[0] ?? 0xc9b4f7;
    if (reducedMotion) {
      out.push({
        sprite: "sparkle", x: anchor.x + ln.dx, y: cy + ln.dy - ln.rise * 0.35,
        scale: ln.scale, alpha: 0.92 * env, tint, rotation: 0,
      });
      continue;
    }
    const wave = 0.88 + 0.14 * Math.sin(elapsedTicks * 0.34 + i * 1.9);
    const sway = isLantern ? ln.spread * ease : Math.sin(p * Math.PI * 2 + i * 1.3) * ln.spread;
    const rot = (i % 2 === 0 ? 1 : -1) * 0.16 * Math.sin(elapsedTicks * 0.24 + i);
    out.push({
      sprite: "sparkle", x: anchor.x + ln.dx + sway,
      y: cy + ln.dy - (isLantern ? ease : p) * ln.rise,
      scale: ln.scale * wave, alpha: 0.96 * env, tint, rotation: rot,
    });
  }
}
