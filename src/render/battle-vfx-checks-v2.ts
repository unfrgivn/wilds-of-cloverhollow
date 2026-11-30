import type { BattleCheckView, CheckState } from "../core";
import type { BattleVfxParticle } from "./battle-vfx";

export {
  RAINBOW_LASSO_COLORS,
  SPIN_SNAG_COLORS,
  emitSpinSnagVfx,
  type SpinSnagColors,
  type SpinSnagMotion,
} from "./battle-vfx-spin";
export {
  WHACK_VFX_COLORS,
  emitWhackVfx,
  type WhackMotion,
  type WhackVfxColors,
} from "./battle-vfx-whack";

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export type WhichOneVfxColors = {
  readonly glow: number;
  readonly wonder: readonly number[];
  readonly ribbon: readonly number[];
  readonly pickRing: number;
  readonly pickSparkle: readonly number[];
};

export const WHICH_ONE_VFX_COLORS: WhichOneVfxColors = {
  glow: 0xffe28a,
  wonder: [0xffe49e, 0xffb3cf, 0x9de6d1],
  ribbon: [0xd4b6fa, 0xffcaa4, 0xf7b8d4],
  pickRing: 0x8be4c7,
  pickSparkle: [0xffe07d, 0x8be4c7, 0xfff2b2],
};

export type WhichOneMotion = {
  critterOffsetY: number;
  faeOffsetX: number;
};

/**
 * Cup Shuffle (`which-one`) stage VFX choreography:
 * - `show`: golden carnival glow & 3 pastel wonder sparkles over the critter + mischievous bounce.
 * - `shuffle`: 3 lilac-and-peach mistWisp sleight-of-hand ribbons & 4 carnival sparkles in the
 *   open corridor + subtle focused Fae lean.
 * - `pick`: mint-gold anticipation energyRing & 3 orbiting focus sparkles framing Fae.
 */
export function emitWhichOneVfx(
  vfx: BattleVfxParticle[],
  check: Extract<CheckState, { kind: "which-one" }>,
  view: Extract<BattleCheckView, { kind: "which-one" }> | null,
  tick: number,
  reducedMotion = false,
): WhichOneMotion {
  const neutral: WhichOneMotion = { critterOffsetY: 0, faeOffsetX: 0 };
  const shuffleEnd = check.spec.showTicks + check.spec.shuffles * check.spec.swapTicks;
  const phase: "show" | "shuffle" | "pick" =
    view !== null
      ? view.phase
      : check.tick <= check.spec.showTicks
        ? "show"
        : check.tick <= shuffleEnd
          ? "shuffle"
          : "pick";

  if (phase === "show") {
    const centerShiftX = check.side === "fae" ? -18 : 0;
    const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.24);
    vfx.push({
      texture: "softGlow",
      blend: "normal",
      anchor: "critter",
      offsetX: centerShiftX,
      offsetY: -108,
      scaleX: 1.52 + pulse * 0.2,
      scaleY: 1.2 + pulse * 0.16,
      rotation: 0,
      alpha: 0.44 + pulse * 0.1,
      tint: WHICH_ONE_VFX_COLORS.glow,
    });
    const sparkX: readonly number[] = [-56, 0, 56];
    const sparkY: readonly number[] = [-116, -138, -114];
    for (let i = 0; i < 3; i += 1) {
      const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.34 + i * 1.4);
      const lift = reducedMotion ? 0 : Math.sin(tick * 0.22 + i * 1.1) * 5;
      const scale = 0.56 + (i === 1 ? 0.14 : 0) + twinkle * 0.14;
      vfx.push({
        texture: "sparkle",
        blend: "normal",
        anchor: "critter",
        offsetX: centerShiftX + (sparkX[i] ?? 0),
        offsetY: (sparkY[i] ?? -120) - lift,
        scaleX: scale,
        scaleY: scale,
        rotation: reducedMotion ? 0 : tick * 0.08 + i * 0.85,
        alpha: 0.86 + twinkle * 0.12,
        tint: WHICH_ONE_VFX_COLORS.wonder[i % WHICH_ONE_VFX_COLORS.wonder.length] ?? 0xffe49e,
      });
    }
    if (reducedMotion) return neutral;
    return {
      critterOffsetY: -(3 + 5 * Math.abs(Math.sin(tick * 0.26))),
      faeOffsetX: 0,
    };
  }

  if (phase === "shuffle") {
    const ribbonY: readonly number[] = [-128, -110, -134];
    const ribbonSpreadX: readonly number[] = [20, 96, 188];
    for (let i = 0; i < 3; i += 1) {
      const swirl = reducedMotion ? 0 : Math.sin(tick * 0.16 + i * 2.1);
      const t = reducedMotion ? 0.24 + i * 0.28 : 0.5 + swirl * 0.28;
      const bob = reducedMotion ? 0 : Math.cos(tick * 0.2 + i * 1.4) * 8;
      const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.22 + i * 1.2);
      vfx.push({
        texture: "mistWisp",
        blend: "normal",
        anchor: "between",
        t,
        offsetX: ribbonSpreadX[i] ?? 0,
        offsetY: (ribbonY[i] ?? -120) + bob,
        scaleX: 1.48 + (i % 2) * 0.18,
        scaleY: 0.48 + (i % 2) * 0.08,
        rotation: reducedMotion ? 0 : swirl * 0.12,
        alpha: 0.88 + pulse * 0.1,
        tint: WHICH_ONE_VFX_COLORS.ribbon[i % WHICH_ONE_VFX_COLORS.ribbon.length] ?? 0xd4b6fa,
      });
    }
    const sparkT: readonly number[] = [0.22, 0.48, 0.72, 0.9];
    const sparkSpreadX: readonly number[] = [24, 78, 148, 224];
    const sparkY: readonly number[] = [-122, -142, -124, -110];
    for (let i = 0; i < 4; i += 1) {
      const dart = reducedMotion ? 0 : Math.cos(tick * 0.19 + i * 1.55) * 0.07;
      const t = clamp01((sparkT[i] ?? 0.5) + dart);
      const wave = reducedMotion ? 0 : Math.sin(tick * 0.24 + i * 1.2) * 8;
      const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.36 + i * 1.3);
      const scale = 0.72 + (i % 2) * 0.14 + twinkle * 0.12;
      vfx.push({
        texture: "sparkle",
        blend: "normal",
        anchor: "between",
        t,
        offsetX: sparkSpreadX[i] ?? 0,
        offsetY: (sparkY[i] ?? -124) + wave,
        scaleX: scale,
        scaleY: scale,
        rotation: reducedMotion ? 0 : tick * 0.11 + i * 0.8,
        alpha: 0.92 + twinkle * 0.06,
        tint: WHICH_ONE_VFX_COLORS.wonder[i % WHICH_ONE_VFX_COLORS.wonder.length] ?? 0xffe49e,
      });
    }
    return {
      critterOffsetY: 0,
      faeOffsetX: reducedMotion ? 0 : 6,
    };
  }

  const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.22);
  vfx.push({
    texture: "energyRing",
    blend: "normal",
    anchor: "fae",
    offsetX: 4,
    offsetY: -8,
    scaleX: 1.3 + pulse * 0.16,
    scaleY: 1.22 + pulse * 0.14,
    rotation: reducedMotion ? 0 : Math.sin(tick * 0.1) * 0.06,
    alpha: 0.76 + pulse * 0.14,
    tint: WHICH_ONE_VFX_COLORS.pickRing,
  });
  const orbitPhase = reducedMotion ? 0 : tick * 0.09;
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + orbitPhase;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.32 + i * 1.5);
    const scale = 0.52 + twinkle * 0.14;
    vfx.push({
      texture: "sparkle",
      blend: "normal",
      anchor: "fae",
      offsetX: 4 + Math.cos(angle) * 58,
      offsetY: -12 + Math.sin(angle) * 44,
      scaleX: scale,
      scaleY: scale,
      rotation: reducedMotion ? 0 : tick * 0.1 + i * 0.9,
      alpha: 0.84 + twinkle * 0.12,
      tint:
        WHICH_ONE_VFX_COLORS.pickSparkle[i % WHICH_ONE_VFX_COLORS.pickSparkle.length] ?? 0xffe07d,
    });
  }
  return neutral;
}
