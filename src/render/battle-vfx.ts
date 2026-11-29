import type { Battle } from "../core";
import { composePose, type MotionPose } from "./motion";
import { clamp01 } from "./battle-theater";
import type { BattleVfxParticle } from "./battle-vfx-together";
export {
  applyTogetherActive,
  applyTogetherReady,
  type BattleVfxAnchor,
  type BattleVfxBlend,
  type BattleVfxParticle,
  type BattleVfxTexture,
  type BattleVfxTextureKey,
} from "./battle-vfx-together";
export {
  applyRecoverTheater,
  applySnackTheater,
  applySoothedAndReward,
  applyTalkTheater,
  clamp01,
  classifySnackTheater,
  isRecoverTheater,
  isTalkTheater,
  radialBurst,
  RAINBOW_HEARTS,
  RECOVER_SPARKLE_TINTS,
  RELIEF_PETALS,
  SPARKLE_TINTS,
  type SnackTheaterKind,
} from "./battle-theater";
export {
  applyDualComboTheater,
  DUAL_COMBO_PALETTES,
  ECHO_CHIME_COLORS,
  echoNoteColor,
  emitEchoChimeVfx,
  emitLeanWindVfx,
  emitPeekabooVfx,
  emitRainbowLassoVfx,
  emitSoothedConfettiVfx,
  emitSpinSnagVfx,
  emitTraceBrushVfx,
  emitWhackVfx,
  emitWhichOneVfx,
  isDualComboActive,
  isLassoActionActive,
  LASSO_ARC_DURATION,
  LEAN_WIND_TINTS,
  PEEKABOO_DUST_TINT,
  PEEKABOO_WARNING_TINT,
  PEEKABOO_WATCH_TINTS,
  RAINBOW_LASSO_COLORS,
  SOOTHED_CONFETTI_COLORS,
  SPIN_SNAG_COLORS,
  TRACE_BRUSH_COLORS,
  WHACK_VFX_COLORS,
  WHICH_ONE_VFX_COLORS,
  type EchoChimeMotion,
  type EchoColor,
  type SpinSnagColors,
  type SpinSnagMotion,
  type TraceBrushMotion,
  type WhackMotion,
  type WhackVfxColors,
  type WhichOneMotion,
  type WhichOneVfxColors,
} from "./battle-vfx-stage";
export {
  AMBUSH_VFX_TINTS,
  emitAmbushVfx,
  emitBattleMissVfx,
  emitBattleStatusVfx,
  emitFirstStrikeVfx,
  FIRST_STRIKE_VFX_TINTS,
  MISS_VFX_TINTS,
  STATUS_VFX_TINTS,
} from "./battle-vfx-statuses";

export type BattleStageMood =
  | "calm-normal"
  | "windup"
  | "together-ready"
  | "together-active"
  | "soothed"
  | "rest";

export const FIZZ_TINTS: readonly number[] = [0xe6b8ff, 0xffb8d8, 0xd8c4ff];

export function applyWindUpAndFizzle(
  battle: Battle,
  puff: number,
  calmMood: boolean,
  tick: number,
  critterIn: MotionPose,
  vfx: BattleVfxParticle[],
  reducedMotion = false,
): MotionPose {
  let critter = critterIn;
  if (puff >= 2 && battle.phase !== "fizzle" && !calmMood) {
    if (!reducedMotion) {
      critter = composePose(critter, {
        offsetX: Math.sin(tick * 1.9) * 2.2,
        offsetY: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: Math.cos(tick * 2.3) * 0.025,
      });
    }
    for (let i = 0; i < 4; i += 1) {
      if (reducedMotion) {
        vfx.push({
          texture: i % 2 === 0 ? "sparkle" : "puff",
          blend: i % 2 === 0 ? "add" : "normal",
          anchor: "critter",
          offsetX: (i - 1.5) * 26,
          offsetY: -22 - (i % 2) * 18,
          scaleX: 0.36,
          scaleY: 0.36,
          rotation: 0,
          alpha: 0.62,
          tint: FIZZ_TINTS[i % FIZZ_TINTS.length] ?? 0xe6b8ff,
        });
        continue;
      }
      const cycle = ((tick + i * 9) % 36) / 36;
      vfx.push({
        texture: i % 2 === 0 ? "sparkle" : "puff",
        blend: i % 2 === 0 ? "add" : "normal",
        anchor: "critter",
        offsetX: Math.sin(cycle * Math.PI * 2 + i * 1.7) * 44,
        offsetY: 20 - cycle * 96,
        scaleX: 0.28 + (1 - cycle) * 0.16,
        scaleY: 0.28 + (1 - cycle) * 0.16,
        rotation: cycle * 1.2 + i,
        alpha: Math.sin(cycle * Math.PI) * 0.72,
        tint: FIZZ_TINTS[i % FIZZ_TINTS.length] ?? 0xe6b8ff,
      });
    }
  }
  if (battle.phase === "fizzle") {
    const u = Math.max(0, 1 - battle.phaseTicks / 28);
    if (!reducedMotion) {
      critter = composePose(critter, {
        offsetX: 0,
        offsetY: 0,
        scaleX: 1 + 0.18 * u,
        scaleY: 1 - 0.2 * u,
        rotation: 0,
      });
    }
    const puffU = clamp01((battle.phaseTicks + 2) / 28);
    const puffAlpha = (1 - puffU) * 0.78;
    if (puffAlpha > 0.02) {
      for (let i = 0; i < 5; i += 1) {
        const angle = -Math.PI + (i / 4) * Math.PI;
        const dist = reducedMotion ? 56 : 28 + puffU * 66;
        const scale = reducedMotion ? 0.68 : 0.45 + puffU * 0.55;
        vfx.push({
          texture: "puff",
          blend: "normal",
          anchor: "critter",
          offsetX: Math.cos(angle) * dist,
          offsetY: Math.sin(angle) * dist * 0.55 - (reducedMotion ? 12 : puffU * 24),
          scaleX: scale,
          scaleY: scale,
          rotation: reducedMotion ? 0 : angle * 0.25,
          alpha: puffAlpha,
          tint: i % 2 === 0 ? 0xf2d8ee : 0xfaf3df,
        });
      }
    }
  }
  return critter;
}
