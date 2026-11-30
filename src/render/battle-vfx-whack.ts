import type { BattleCheckView, CheckState } from "../core";
import type { BattleVfxParticle } from "./battle-vfx";

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export type WhackVfxColors = {
  readonly hitGlow: number;
  readonly hitStarburst: readonly number[];
  readonly missPuff: number;
  readonly ticketMotes: readonly number[];
};

export const WHACK_VFX_COLORS: WhackVfxColors = {
  hitGlow: 0xffb36b,
  hitStarburst: [0xff7d8a, 0xffd666, 0xff9f68, 0xfff099],
  missPuff: 0xd8c4f8,
  ticketMotes: [0xffd966, 0xff9ebb, 0x8ee0c4, 0x9ecaf2],
};

export type WhackMotion = {
  faeOffsetX: number;
  faeRotation: number;
};

/**
 * Arcade Ticket Whack (`whack`) stage VFX choreography:
 * - On `lastSwing.hit === true`: coral-gold carnival starburst (4 sparkles + warm softGlow pop
 *   on `between`) + joyful Fae swing lean.
 * - On `lastSwing.hit === false`: gentle soft lavender `puff` whiff on `between`.
 * - Always flanks the open corridor with 2..4 pastel arcade ticket sparkles scaling with hit count.
 */
export function emitWhackVfx(
  vfx: BattleVfxParticle[],
  check: Extract<CheckState, { kind: "whack" }>,
  view: Extract<BattleCheckView, { kind: "whack" }> | null,
  tick: number,
  reducedMotion = false,
): WhackMotion {
  const neutral: WhackMotion = { faeOffsetX: 0, faeRotation: 0 };
  const results = view !== null ? view.results : check.results;
  let hits = 0;
  for (const result of results) {
    if (result === "hit") hits += 1;
  }

  let motion: WhackMotion = neutral;
  const swing = check.lastSwing;
  if (swing !== null) {
    const rawU = clamp01((10 - swing.ticksLeft) / 10);
    const u = reducedMotion ? 0.35 : rawU;
    const fade = reducedMotion ? 0.9 : Math.max(0.18, 1 - u * 0.72);
    if (swing.hit) {
      vfx.push({
        texture: "softGlow",
        blend: "normal",
        anchor: "between",
        t: 0.24,
        offsetX: 0,
        offsetY: 36,
        scaleX: 1.52 + (1 - u) * 0.28,
        scaleY: 1.36 + (1 - u) * 0.24,
        rotation: 0,
        alpha: 0.48 * fade,
        tint: WHACK_VFX_COLORS.hitGlow,
      });
      for (let i = 0; i < 4; i += 1) {
        const angle = (i / 4) * Math.PI * 2 + 0.45;
        const dist = 24 + u * 54;
        const scale = (0.68 + (i % 2) * 0.14) * (1 - u * 0.22);
        vfx.push({
          texture: "sparkle",
          blend: "normal",
          anchor: "between",
          t: 0.24,
          offsetX: Math.cos(angle) * dist,
          offsetY: 36 + Math.sin(angle) * dist * 0.78,
          scaleX: scale,
          scaleY: scale,
          rotation: reducedMotion ? 0 : u * 2.2 + i * 0.7,
          alpha: 0.96 * fade,
          tint:
            WHACK_VFX_COLORS.hitStarburst[i % WHACK_VFX_COLORS.hitStarburst.length] ?? 0xffd666,
        });
      }
      if (!reducedMotion) {
        const swingArc = Math.sin((1 - u) * Math.PI * 0.85);
        motion = { faeOffsetX: 14 * swingArc, faeRotation: 0.1 * swingArc };
      }
    } else {
      vfx.push({
        texture: "puff",
        blend: "normal",
        anchor: "between",
        t: 0.24,
        offsetX: reducedMotion ? 0 : -u * 14,
        offsetY: 34 - u * 16,
        scaleX: 0.66 + u * 0.34,
        scaleY: 0.6 + u * 0.28,
        rotation: reducedMotion ? 0 : -0.18 * u,
        alpha: 0.76 * fade,
        tint: WHACK_VFX_COLORS.missPuff,
      });
    }
  }

  const moteCount = Math.min(4, 2 + Math.min(2, hits));
  const moteT: readonly number[] = [0.12, 0.88, 0.22, 0.78];
  const moteY: readonly number[] = [-24, -18, 66, 62];
  for (let i = 0; i < moteCount; i += 1) {
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.28 + i * 1.45);
    const driftY = reducedMotion ? 0 : Math.sin(tick * 0.18 + i * 1.2) * 6;
    const scale = 0.48 + (i % 2) * 0.12 + twinkle * 0.12;
    vfx.push({
      texture: "sparkle",
      blend: "normal",
      anchor: "between",
      t: moteT[i] ?? 0.22,
      offsetX: 0,
      offsetY: (moteY[i] ?? -64) + driftY,
      scaleX: scale,
      scaleY: scale,
      rotation: reducedMotion ? 0 : tick * 0.08 + i * 0.85,
      alpha: 0.76 + twinkle * 0.18,
      tint: WHACK_VFX_COLORS.ticketMotes[i % WHACK_VFX_COLORS.ticketMotes.length] ?? 0xffd966,
    });
  }

  return motion;
}
