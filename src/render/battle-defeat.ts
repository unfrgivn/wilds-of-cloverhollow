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
const DUST_TINT = 0xfff8eb;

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

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function resolveSpinStep(spinTicks: number): {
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

function pushOrbitingSparkles(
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

export function evaluateDefeatCutscene(input: DefeatCutsceneInput): DefeatCutsceneFrame {
  const { phaseTicks, tick, from, center, reducedMotion } = input;
  const optionsReady = defeatOptionsReady(phaseTicks, reducedMotion);

  if (reducedMotion) {
    return {
      stage: "settled",
      blackoutAlpha: 1,
      spotlightAlpha: 0.34,
      faePosition: { x: center.x, y: center.y },
      sprite: { sheet: "fae-faint-sheet", animation: "faint_down", flipX: false },
      pose: { offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0 },
      shadow: { width: 148, height: 38, alpha: 0.42 },
      vfx: [
        {
          texture: "sparkle",
          blend: "add",
          anchor: "fae",
          offsetX: -22,
          offsetY: -22,
          scaleX: 0.36,
          scaleY: 0.36,
          rotation: 0,
          alpha: 0.78,
          tint: 0xfff099,
        },
        {
          texture: "sparkle",
          blend: "add",
          anchor: "fae",
          offsetX: 16,
          offsetY: -28,
          scaleX: 0.32,
          scaleY: 0.32,
          rotation: 0,
          alpha: 0.78,
          tint: 0xd8b8ff,
        },
      ],
      optionsReady,
    };
  }

  const vfx: BattleVfxParticle[] = [];

  if (phaseTicks < DEFEAT_FADE_TICKS) {
    const fadeT = smoothstep(phaseTicks / DEFEAT_FADE_TICKS);
    const spotT = smoothstep((phaseTicks - 8) / (DEFEAT_FADE_TICKS - 8));
    const wobble = Math.sin(tick * 0.28);
    pushOrbitingSparkles(vfx, tick, 48, 12, -134, 0.9 * smoothstep(phaseTicks / 16), 0.09, 0.58);
    return {
      stage: "fade",
      blackoutAlpha: fadeT,
      spotlightAlpha: 0.34 * spotT,
      faePosition: { x: lerp(from.x, center.x, fadeT), y: lerp(from.y, center.y, fadeT) },
      sprite: { sheet: "fae-sheet", animation: "idle_left", flipX: true },
      pose: {
        offsetX: wobble * 4,
        offsetY: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: wobble * 0.05,
      },
      shadow: { width: 72, height: 22, alpha: 0.36 },
      vfx,
      optionsReady,
    };
  }

  if (phaseTicks < DEFEAT_SPIN_END) {
    const spinStep = resolveSpinStep(phaseTicks - DEFEAT_SPIN_START);
    const turnScaleX = spinStep.stepOffset === 0 ? 0.84 : spinStep.stepOffset === 1 ? 0.92 : 1;
    const turnScaleY = spinStep.stepOffset === 0 ? 1.03 : spinStep.stepOffset === 1 ? 1.015 : 1;
    const sway = Math.sin(tick * 0.24);
    pushOrbitingSparkles(vfx, tick, 58, 14, -134, 0.94, 0.12, 0.62);
    return {
      stage: "spin",
      blackoutAlpha: 1,
      spotlightAlpha: 0.36,
      faePosition: { x: center.x, y: center.y },
      sprite: { sheet: "fae-sheet", animation: spinStep.animation, flipX: spinStep.flipX },
      pose: {
        offsetX: sway * 6,
        offsetY: -Math.abs(sway) * 4,
        scaleX: turnScaleX,
        scaleY: turnScaleY,
        rotation: sway * 0.05,
      },
      shadow: { width: 72, height: 22, alpha: 0.36 },
      vfx,
      optionsReady,
    };
  }

  if (phaseTicks < DEFEAT_FALL_START) {
    const u = clamp01((phaseTicks - DEFEAT_KNEEL_START) / (DEFEAT_FALL_START - DEFEAT_KNEEL_START));
    const ease = smoothstep(u);
    const settle = 1 - ease;
    for (const side of [-1, 1] as const) {
      vfx.push({
        texture: "puff",
        blend: "normal",
        anchor: "fae",
        offsetX: side * (52 + u * 42),
        offsetY: 66 - u * 8,
        scaleX: 0.72 + u * 0.38,
        scaleY: 0.56 + u * 0.28,
        rotation: side * (0.15 + u * 0.2),
        alpha: 0.84 * (1 - u * 0.62),
        tint: DUST_TINT,
      });
    }
    pushOrbitingSparkles(vfx, tick, 48, 12, -110 + u * 12, 0.9, 0.09, 0.56);
    return {
      stage: "kneel",
      blackoutAlpha: 1,
      spotlightAlpha: 0.36,
      faePosition: { x: center.x, y: center.y },
      sprite: { sheet: "fae-faint-sheet", animation: "faint_kneel", flipX: false },
      pose: {
        offsetX: Math.sin(phaseTicks * 1.4) * 2.5 * settle,
        offsetY: 0,
        scaleX: 1 + 0.08 * settle,
        scaleY: 1 - 0.09 * settle,
        rotation: Math.sin(phaseTicks * 1.1) * 0.03 * settle,
      },
      shadow: {
        width: lerp(72, 108, ease),
        height: lerp(22, 28, ease),
        alpha: lerp(0.36, 0.39, u),
      },
      vfx,
      optionsReady,
    };
  }

  if (phaseTicks < DEFEAT_LAND_TICK) {
    const t = clamp01((phaseTicks - DEFEAT_FALL_START) / (DEFEAT_LAND_TICK - DEFEAT_FALL_START));
    const ease = smoothstep(t);
    const dropOffsetY =
      t < 0.5
        ? -10 * (1 - (t / 0.5) * (t / 0.5))
        : -4 * Math.sin(((t - 0.5) / 0.5) * Math.PI);
    const squash = Math.sin(t * Math.PI);
    const spreads: readonly number[] = [-102, -62, 62, 102];
    for (let i = 0; i < spreads.length; i += 1) {
      const spread = spreads[i] ?? 0;
      const side = spread < 0 ? -1 : 1;
      const outer = i === 0 || i === 3;
      vfx.push({
        texture: "puff",
        blend: "normal",
        anchor: "fae",
        offsetX: spread * (0.72 + t * 0.5),
        offsetY: 66 - t * 8 - (outer ? 2 : 0),
        scaleX: (outer ? 0.82 : 0.68) + t * 0.38,
        scaleY: (outer ? 0.62 : 0.52) + t * 0.26,
        rotation: side * (0.2 + t * 0.25),
        alpha: 0.88 * (1 - t * 0.65),
        tint: DUST_TINT,
      });
    }
    pushOrbitingSparkles(vfx, tick, 40, 10, -52, 0.84, 0.07, 0.5);
    return {
      stage: "fall",
      blackoutAlpha: 1,
      spotlightAlpha: 0.36,
      faePosition: { x: center.x, y: center.y },
      sprite: { sheet: "fae-faint-sheet", animation: "faint_down", flipX: false },
      pose: {
        offsetX: 0,
        offsetY: dropOffsetY,
        scaleX: 1 + 0.08 * squash,
        scaleY: 1 - 0.1 * squash,
        rotation: 0,
      },
      shadow: {
        width: lerp(108, 148, ease),
        height: lerp(28, 38, ease),
        alpha: lerp(0.39, 0.42, t),
      },
      vfx,
      optionsReady,
    };
  }

  const breath = 0.012 * Math.sin(tick / 22);
  const twinkleA = 0.5 + 0.5 * Math.sin(tick * 0.08);
  const twinkleB = 0.5 + 0.5 * Math.sin(tick * 0.08 + 2.1);
  vfx.push(
    {
      texture: "sparkle",
      blend: "add",
      anchor: "fae",
      offsetX: -32,
      offsetY: -28 + Math.sin(tick * 0.05) * 3,
      scaleX: 0.42 + twinkleA * 0.14,
      scaleY: 0.42 + twinkleA * 0.14,
      rotation: tick * 0.02,
      alpha: 0.65 + twinkleA * 0.3,
      tint: 0xfff099,
    },
    {
      texture: "sparkle",
      blend: "add",
      anchor: "fae",
      offsetX: 16,
      offsetY: -36 + Math.cos(tick * 0.05) * 3,
      scaleX: 0.38 + twinkleB * 0.14,
      scaleY: 0.38 + twinkleB * 0.14,
      rotation: -tick * 0.02,
      alpha: 0.65 + twinkleB * 0.3,
      tint: 0xd8b8ff,
    },
  );
  const zCycle = ((phaseTicks - DEFEAT_LAND_TICK) % 90) / 90;
  const zFade = Math.sin((0.1 + zCycle * 0.85) * Math.PI);
  const zScale = 0.68 + zCycle * 0.22;
  vfx.push({
    texture: "emoteZzz",
    blend: "normal",
    anchor: "fae",
    offsetX: 28 + Math.sin(zCycle * Math.PI * 2) * 8,
    offsetY: -12 - zCycle * 46,
    scaleX: zScale,
    scaleY: zScale,
    rotation: Math.sin(zCycle * Math.PI * 2) * 0.08,
    alpha: 0.88 * zFade,
    tint: 0xffffff,
  });

  return {
    stage: "settled",
    blackoutAlpha: 1,
    spotlightAlpha: 0.34,
    faePosition: { x: center.x, y: center.y },
    sprite: { sheet: "fae-faint-sheet", animation: "faint_down", flipX: false },
    pose: {
      offsetX: 0,
      offsetY: 0,
      scaleX: 1 + breath,
      scaleY: 1 - breath,
      rotation: 0,
    },
    shadow: { width: 148, height: 38, alpha: 0.42 },
    vfx,
    optionsReady,
  };
}
