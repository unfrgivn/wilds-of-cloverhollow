import type { Point } from "../core";
import type { BattleVfxParticle } from "./battle-vfx";
import type { MotionPose } from "./motion";

export const DEFEAT_FADE_TICKS = 24;
export const DEFEAT_SPIN_START = 24;
export const DEFEAT_SPIN_END = 80;
export const DEFEAT_KNEEL_START = 80;
export const DEFEAT_FALL_START = 92;
export const DEFEAT_LAND_TICK = 104;
export const DEFEAT_OPTIONS_TICK = 112;
export const DEFEAT_REDUCED_OPTIONS_TICK = 18;

export type DefeatCutsceneStage = "fade" | "spin" | "kneel" | "fall" | "settled";

export type DefeatSpriteSpec = {
  sheet: "fae-sheet" | "fae-faint-sheet";
  animation: "idle_down" | "idle_left" | "idle_up" | "faint_kneel" | "faint_down";
  flipX: boolean;
};

export type DefeatCutsceneFrame = {
  stage: DefeatCutsceneStage;
  blackoutAlpha: number;
  spotlightAlpha: number;
  faePosition: Point;
  sprite: DefeatSpriteSpec;
  pose: MotionPose;
  shadow: { width: number; height: number; alpha: number };
  vfx: BattleVfxParticle[];
  optionsReady: boolean;
};

export type DefeatCutsceneInput = {
  phaseTicks: number;
  tick: number;
  from: Point;
  center: Point;
  reducedMotion: boolean;
};

const SPARKLE_TINTS: readonly number[] = [0xfff099, 0xd8b8ff, 0xffe09e];

const SPIN_STEPS: readonly (readonly [
  number,
  "idle_down" | "idle_left" | "idle_up",
  boolean,
])[] = [
  [6, "idle_down", false],
  [6, "idle_left", false],
  [6, "idle_up", false],
  [6, "idle_left", true],
  [7, "idle_down", false],
  [7, "idle_left", false],
  [8, "idle_up", false],
  [10, "idle_left", true],
];

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function resolveSpinStep(spinTicks: number): {
  animation: "idle_down" | "idle_left" | "idle_up";
  flipX: boolean;
  stepOffset: number;
} {
  let cursor = 0;
  for (const [duration, animation, flipX] of SPIN_STEPS) {
    if (spinTicks < cursor + duration) {
      return { animation, flipX, stepOffset: spinTicks - cursor };
    }
    cursor += duration;
  }
  return { animation: "idle_left", flipX: true, stepOffset: 9 };
}

export function pushOrbitingSparkles(
  vfx: BattleVfxParticle[],
  tick: number,
  radiusX: number,
  radiusY: number,
  baseY: number,
  alpha: number,
  speed: number,
  baseScale = 0.58,
): void {
  if (alpha <= 0.01) return;
  for (let i = 0; i < 3; i += 1) {
    const angle = tick * speed + (i * Math.PI * 2) / 3;
    const scale = baseScale + 0.1 * Math.sin(angle);
    vfx.push({
      texture: "sparkle",
      blend: "add",
      anchor: "fae",
      offsetX: Math.cos(angle) * radiusX,
      offsetY: baseY + Math.sin(angle) * radiusY,
      scaleX: scale,
      scaleY: scale,
      rotation: angle * 0.5,
      alpha,
      tint: SPARKLE_TINTS[i] ?? 0xfff099,
    });
  }
}

export function defeatOptionsReady(phaseTicks: number, reducedMotion: boolean): boolean {
  return phaseTicks >= (reducedMotion ? DEFEAT_REDUCED_OPTIONS_TICK : DEFEAT_OPTIONS_TICK);
}
