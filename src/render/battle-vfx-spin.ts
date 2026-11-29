import type { BattleCheckView, CheckState } from "../core";
import type { BattleVfxParticle } from "./battle-vfx";

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export const RAINBOW_LASSO_COLORS: readonly number[] = [
  0xff6e93, 0xff9e52, 0xffd23f, 0x76d687, 0x6ec3ff, 0xa88aff, 0xee8ce0,
];

export type SpinSnagColors = {
  readonly lasso: readonly number[];
  readonly spinRing: number;
  readonly snagRing: number;
  readonly snagGlow: number;
};

export const SPIN_SNAG_COLORS: SpinSnagColors = {
  lasso: RAINBOW_LASSO_COLORS,
  spinRing: 0xffd23f,
  snagRing: 0xffc830,
  snagGlow: 0xffe484,
};

export type SpinSnagMotion = {
  faeOffsetX: number;
  faeOffsetY: number;
  faeRotation: number;
};

/**
 * Spin & Snag Lasso (`spin-snag`) stage VFX choreography:
 * - `spin`: orbiting 7-color pastel Rainbow Lasso loop (7 sparkles) + golden energyRing halo
 *   above Fae, scaling speed & glow with `turns / spinsNeeded`, plus playful Fae twirl sway.
 * - `snag`: luminous 7-color pastel rainbow rope Bézier arc across `between` + crisp golden
 *   snag energyRing & warm glow framing the target critter.
 */
export function emitSpinSnagVfx(
  vfx: BattleVfxParticle[],
  check: Extract<CheckState, { kind: "spin-snag" }>,
  view: Extract<BattleCheckView, { kind: "spin-snag" }> | null,
  tick: number,
  reducedMotion = false,
): SpinSnagMotion {
  const neutral: SpinSnagMotion = { faeOffsetX: 0, faeOffsetY: 0, faeRotation: 0 };
  const turns = view !== null ? view.turns : check.turns;
  const spinsNeeded = Math.max(1, view !== null ? view.spinsNeeded : check.spec.spinsNeeded);
  const phase: "spin" | "snag" =
    view !== null ? view.phase : turns >= spinsNeeded ? "snag" : "spin";
  const chargeRatio = clamp01(turns / spinsNeeded);

  if (phase === "spin") {
    const spinSpeed = 0.12 + chargeRatio * 0.18;
    const orbitPhase = reducedMotion ? 0 : tick * spinSpeed;
    const radiusX = 56 + chargeRatio * 14;
    const radiusY = 20 + chargeRatio * 6;
    vfx.push({
      texture: "energyRing", blend: "normal", anchor: "fae", offsetX: 0, offsetY: -72,
      scaleX: 1.24 + chargeRatio * 0.34, scaleY: 0.48 + chargeRatio * 0.14,
      rotation: reducedMotion ? 0 : Math.sin(tick * (0.14 + chargeRatio * 0.12)) * 0.1,
      alpha: 0.72 + chargeRatio * 0.22, tint: SPIN_SNAG_COLORS.spinRing,
    });
    for (let c = 0; c < SPIN_SNAG_COLORS.lasso.length; c += 1) {
      const angle = (c / SPIN_SNAG_COLORS.lasso.length) * Math.PI * 2 + orbitPhase;
      const scale = (0.48 + (c % 2) * 0.1) * (0.9 + chargeRatio * 0.22);
      vfx.push({
        texture: "sparkle", blend: "normal", anchor: "fae",
        offsetX: Math.cos(angle) * radiusX, offsetY: -72 + Math.sin(angle) * radiusY,
        scaleX: scale, scaleY: scale,
        rotation: reducedMotion ? 0 : tick * 0.1 + c * 0.65,
        alpha: 0.84 + chargeRatio * 0.14, tint: SPIN_SNAG_COLORS.lasso[c] ?? 0xffd23f,
      });
    }
    if (reducedMotion) return neutral;
    const swayPhase = tick * (0.2 + chargeRatio * 0.12);
    const amp = 0.6 + chargeRatio * 0.55;
    return {
      faeOffsetX: Math.cos(swayPhase) * 6 * amp,
      faeOffsetY: -Math.abs(Math.sin(swayPhase)) * 5 * amp,
      faeRotation: Math.sin(swayPhase) * 0.06 * amp,
    };
  }

  const snagU = view !== null
    ? clamp01(view.snagProgress)
    : clamp01(check.snagTick / Math.max(1, check.spec.snagTicks));
  const reach = reducedMotion ? 1 : clamp01(0.92 + snagU * 0.4);
  const arcSweep = 232;
  for (let c = 0; c < SPIN_SNAG_COLORS.lasso.length; c += 1) {
    const u = 0.06 + ((c + 0.5) / SPIN_SNAG_COLORS.lasso.length) * 0.84;
    if (u > reach) continue;
    const color = SPIN_SNAG_COLORS.lasso[c] ?? 0xffd23f;
    const whip = reducedMotion
      ? 0
      : Math.sin(u * Math.PI * 3 - tick * 0.32) * 4 * Math.sin(u * Math.PI);
    const tangent = Math.atan2(2 * (1 - 2 * u) * arcSweep, 330);
    const arcY = (1 - u) * -14 + 2 * u * (1 - u) * arcSweep + whip;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.38 + c * 1.1);
    vfx.push(
      {
        texture: "softGlow", blend: "normal", anchor: "between", t: u,
        offsetX: (1 - u) * 16, offsetY: arcY, scaleX: 0.84, scaleY: 0.44,
        rotation: reducedMotion ? 0 : tangent, alpha: 0.96, tint: color,
      },
      {
        texture: "sparkle", blend: "normal", anchor: "between", t: u,
        offsetX: (1 - u) * 16, offsetY: arcY,
        scaleX: 0.72 + twinkle * 0.16, scaleY: 0.72 + twinkle * 0.16,
        rotation: reducedMotion ? 0 : tick * 0.09 + c * 0.6, alpha: 0.98, tint: color,
      },
    );
  }

  const tighten = reducedMotion ? 1 : 1.24 - snagU * 0.34;
  vfx.push(
    {
      texture: "softGlow", blend: "normal", anchor: "critter", offsetX: 0, offsetY: 4,
      scaleX: 1.68, scaleY: 1.2, rotation: 0, alpha: 0.4, tint: SPIN_SNAG_COLORS.snagGlow,
    },
    {
      texture: "energyRing", blend: "normal", anchor: "critter", offsetX: 0, offsetY: 6,
      scaleX: 2.08 * tighten, scaleY: 1.02 * tighten,
      rotation: reducedMotion ? 0 : -0.1, alpha: 0.98, tint: SPIN_SNAG_COLORS.snagRing,
    },
    {
      texture: "energyRing", blend: "normal", anchor: "critter", offsetX: 0, offsetY: 6,
      scaleX: 1.82 * tighten, scaleY: 0.88 * tighten,
      rotation: reducedMotion ? 0 : -0.1, alpha: 0.88, tint: 0xffd23f,
    },
  );
  if (reducedMotion) return neutral;
  return { faeOffsetX: 10, faeOffsetY: -3, faeRotation: 0.05 };
}
