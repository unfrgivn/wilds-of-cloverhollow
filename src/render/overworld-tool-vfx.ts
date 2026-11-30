import type { Point } from "../core";
import type { OverworldHealParticle } from "./overworld-affection-vfx";

export type OverworldToolBurstKind = "lantern-on" | "flute-play" | "lasso-snap" | "arcade-best";
export const TOOL_BURST_TICKS = 32;
const FADE_OUT_TICKS = 8; const BODY_CENTER_OFFSET_Y = 36;
export const TOOL_BURST_TINTS: Readonly<Record<OverworldToolBurstKind, readonly number[]>> = {
  "lantern-on": [0xc9b4f7, 0xffe478, 0x9fd8ff, 0xefe0ff],
  "flute-play": [0x9be8be, 0xffe478, 0xffa8c8, 0xd4b6fa],
  "lasso-snap": [0xff9ec4, 0xffe478, 0x9be8be, 0x8be2f7, 0xd4b6fa],
  "arcade-best": [0xffe478, 0xffc668, 0xffa8c8, 0x9be8be, 0xfff5c4],
};
export function isToolBurstKind(kind: string): kind is OverworldToolBurstKind {
  return kind === "lantern-on" || kind === "flute-play" ||
    kind === "lasso-snap" || kind === "arcade-best";
}
type ToolLane = {
  dx: number; dy: number; rise: number; spread: number; scale: number; tintIndex: number;
  sprite?: "sparkle" | "heart";
};
type BurstProfile = {
  glowY: number; glowTint: number; glowRmS: number; glowBase: number; glowAmp: number;
  glowRmA: number; glowA: number; ringY: number; ringTint: number; ringRmS: number;
  ringBase: number; ringSpan: number; ringRmA: number; ringA: number; ringFade: number;
  lanes: readonly ToolLane[];
};
const lane = (
  dx: number, dy: number, rise: number, spread: number, scale: number, tintIndex: number,
  sprite?: "sparkle" | "heart",
): ToolLane => ({ dx, dy, rise, spread, scale, tintIndex, ...(sprite ? { sprite } : {}) });
const PROFILES: Readonly<Record<OverworldToolBurstKind, BurstProfile>> = {
  "lantern-on": {
    glowY: 8, glowTint: 0, glowRmS: 0.86, glowBase: 0.72, glowAmp: 0.2, glowRmA: 0.22, glowA: 0.26,
    ringY: 12, ringTint: 2, ringRmS: 0.94, ringBase: 0.52, ringSpan: 0.78, ringRmA: 0.56,
    ringA: 0.74, ringFade: 0.45,
    lanes: [lane(-52, -8, 18, -10, 0.66, 0), lane(52, -12, 20, 10, 0.66, 2),
      lane(-36, -60, 22, -8, 0.62, 1), lane(36, -58, 22, 8, 0.62, 3), lane(0, -80, 24, 0, 0.68, 1)],
  },
  "flute-play": {
    glowY: 6, glowTint: 1, glowRmS: 0.78, glowBase: 0.66, glowAmp: 0.18, glowRmA: 0.18, glowA: 0.22,
    ringY: 10, ringTint: 0, ringRmS: 0.86, ringBase: 0.48, ringSpan: 0.68, ringRmA: 0.52,
    ringA: 0.7, ringFade: 0.48,
    lanes: [lane(-46, -24, 28, -6, 0.64, 0), lane(-24, -56, 34, -4, 0.66, 1),
      lane(2, -78, 36, 3, 0.7, 2), lane(28, -60, 32, 4, 0.64, 3), lane(48, -28, 28, 6, 0.62, 0)],
  },
  "lasso-snap": {
    glowY: 8, glowTint: 1, glowRmS: 0.84, glowBase: 0.7, glowAmp: 0.2, glowRmA: 0.2, glowA: 0.25,
    ringY: 12, ringTint: 0, ringRmS: 0.92, ringBase: 0.46, ringSpan: 0.82, ringRmA: 0.56,
    ringA: 0.76, ringFade: 0.44,
    lanes: [lane(-50, -18, 22, 12, 0.68, 0), lane(-28, -64, 26, 10, 0.66, 1),
      lane(0, -82, 24, 12, 0.72, 2), lane(30, -62, 26, 10, 0.66, 3),
      lane(52, -16, 22, 12, 0.68, 4)],
  },
  "arcade-best": {
    glowY: 6, glowTint: 0, glowRmS: 0.9, glowBase: 0.76, glowAmp: 0.22, glowRmA: 0.24, glowA: 0.28,
    ringY: 12, ringTint: 1, ringRmS: 0.98, ringBase: 0.52, ringSpan: 0.84, ringRmA: 0.58,
    ringA: 0.78, ringFade: 0.42,
    lanes: [lane(-54, -14, 28, -10, 0.7, 0), lane(54, -16, 30, 10, 0.7, 1),
      lane(-26, -74, 32, -6, 0.72, 4), lane(26, -76, 34, 6, 0.72, 3),
      lane(-42, -52, 34, -5, 0.68, 2, "heart"), lane(42, -50, 32, 5, 0.66, 0, "heart")],
  },
};
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
/** Pure zero-Pixi evaluator for overworld tool & Arcade New-Best celebration bursts. */
export function emitToolBurst(
  out: OverworldHealParticle[], anchor: Point, elapsed: number,
  kind: OverworldToolBurstKind, reducedMotion: boolean,
): void {
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= TOOL_BURST_TICKS) return;
  const rem = TOOL_BURST_TICKS - elapsed;
  const fadeOut = rem >= FADE_OUT_TICKS ? 1 : clamp01(rem / FADE_OUT_TICKS);
  const env = reducedMotion ? fadeOut : clamp01((elapsed + 1) / 4) * fadeOut;
  const tints = TOOL_BURST_TINTS[kind]; const pr = PROFILES[kind];
  const p = elapsed / TOOL_BURST_TICKS; const ease = 1 - (1 - p) * (1 - p);
  const cy = anchor.y - BODY_CENTER_OFFSET_Y;
  out.push({ sprite: "softGlow", x: anchor.x, y: cy + pr.glowY, rotation: 0,
    tint: tints[pr.glowTint] ?? tints[0] ?? 0xc9b4f7,
    scale: reducedMotion ? pr.glowRmS : pr.glowBase + pr.glowAmp * Math.sin(p * Math.PI),
    alpha: (reducedMotion ? pr.glowRmA : pr.glowA) * env,
  }, { sprite: "energyRing", x: anchor.x, y: cy + pr.ringY, rotation: 0,
    tint: tints[pr.ringTint] ?? tints[0] ?? 0x9fd8ff,
    scale: reducedMotion ? pr.ringRmS : pr.ringBase + ease * pr.ringSpan,
    alpha: (reducedMotion ? pr.ringRmA : pr.ringA * (1 - p * pr.ringFade)) * env });
  for (let i = 0; i < pr.lanes.length; i += 1) {
    const ln = pr.lanes[i]; if (ln === undefined) continue;
    const sprite = ln.sprite ?? "sparkle";
    const tint = tints[ln.tintIndex % tints.length] ?? tints[0] ?? 0xc9b4f7;
    if (reducedMotion) {
      out.push({ sprite, x: anchor.x + ln.dx, y: cy + ln.dy - ln.rise * 0.35,
        scale: ln.scale, alpha: 0.92 * env, tint, rotation: 0 }); continue;
    }
    const wave = 0.88 + 0.14 * Math.sin(elapsed * 0.34 + i * 1.9);
    const ang = p * Math.PI * 2.4 + i * 1.25;
    const sway = kind === "lantern-on" ? ln.spread * ease : kind === "lasso-snap"
      ? Math.cos(ang) * ln.spread : Math.sin(p * Math.PI * 2 + i * 1.3) * ln.spread;
    const dy = (kind === "flute-play" ? -p : -ease) * ln.rise +
      (kind === "lasso-snap" ? Math.sin(ang) * 6 : 0);
    out.push({ sprite, x: anchor.x + ln.dx + sway, y: cy + ln.dy + dy, scale: ln.scale * wave,
      alpha: 0.96 * env, tint, rotation: (i % 2 === 0 ? 1 : -1) *
        (kind === "lasso-snap" ? 0.22 : 0.16) * Math.sin(elapsed * 0.24 + i) });
  }
}
