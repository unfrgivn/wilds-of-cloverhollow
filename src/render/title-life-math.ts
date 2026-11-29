import type { Point } from "../core";
import type { Size } from "./camera-directives";
import { NEUTRAL_POSE, type MotionPose } from "./motion";
import type { ViewportRect } from "./view-projections";

export const TITLE_CAMERA_DRIFT_X = 10;
export const TITLE_CAMERA_DRIFT_Y = 7.5;
export const TITLE_CAMERA_PERIOD_SEC = 16;
export const TITLE_PETAL_COUNT = 16;
export const TITLE_MOTE_COUNT = 18;
export const TITLE_BUTTERFLY_COUNT = 3;

export type TitleClockOptions = {
  titleOpen: boolean; paused: boolean; reducedMotion: boolean; hidden?: boolean;
};
export type TitleMotionGuard = { paused?: boolean; reducedMotion?: boolean };
export type TitlePetal = {
  x: number; y: number; scaleX: number; scaleY: number;
  rotation: number; alpha: number; tint: number;
};
export type TitleDustMote = {
  x: number; y: number; scale: number; alpha: number; tint: number; sparkle: boolean;
};
export type TitleButterfly = {
  id: string; animation: "butterfly_pink" | "butterfly_blue";
  x: number; y: number; scale: number; flip: boolean; frame: 0 | 1; alpha: number;
};
export type TitleAmbientSnapshot = {
  petals: TitlePetal[]; motes: TitleDustMote[]; butterflies: TitleButterfly[];
};
export type TitleLifeRenderInfo = {
  active: boolean; clockSec: number; driftX: number; driftY: number;
  petals: number; motes: number; butterflies: number;
};

// Sakura pink, clover green, warm blossom peach, golden buttercup.
const PETAL_TINTS: readonly number[] = [0xf27da8, 0x76c26c, 0xf7a46b, 0xf7cf56];
// Sunlit honey gold, warm parchment ivory, apricot sunbeam.
const MOTE_TINTS: readonly number[] = [0xffe9a3, 0xfff7dc, 0xffd894];

type ButterflyRoute = {
  id: string; animation: "butterfly_pink" | "butterfly_blue";
  cx: number; cy: number; rx: number; ry: number; omega: number; phase: number; size: number;
};

// Positioned around the left/right/lower storybook margins so hand-painted
// butterflies clearly frame the Title wordmark plate without crowding its text.
const BUTTERFLY_ROUTES: readonly ButterflyRoute[] = [
  {
    id: "title-butterfly-pink-left", animation: "butterfly_pink",
    cx: 0.17, cy: 0.27, rx: 0.065, ry: 0.085, omega: 0.54, phase: 0.4, size: 60,
  },
  {
    id: "title-butterfly-blue-right", animation: "butterfly_blue",
    cx: 0.83, cy: 0.29, rx: 0.065, ry: 0.09, omega: 0.48, phase: 2.3, size: 56,
  },
  {
    id: "title-butterfly-pink-lower", animation: "butterfly_pink",
    cx: 0.20, cy: 0.70, rx: 0.07, ry: 0.06, omega: 0.62, phase: 4.1, size: 52,
  },
];

const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.max(minimum, Math.min(maximum, value));
const wrap01 = (value: number): number => {
  const modded = value % 1;
  return modded < 0 ? modded + 1 : modded;
};
const hash01 = (index: number, salt: number): number => {
  const x = Math.sin((index + 1) * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
};
const zeroSafe = (value: number): number => (Math.abs(value) < 1e-9 ? 0 : value);

/**
 * Advances the pure presentation title-screen clock in seconds.
 * Resets strictly to `0` whenever the title is closed, the harness is paused,
 * or Reduced Motion is active so Title Playwright baselines stay deterministic.
 */
export function stepTitleClock(
  currentSec: number, dtMs: number, options: TitleClockOptions,
): number {
  if (!options.titleOpen || options.paused || options.reducedMotion) return 0;
  const safeCurrent = Number.isFinite(currentSec) && currentSec > 0 ? currentSec : 0;
  if (options.hidden === true) return safeCurrent;
  return safeCurrent + (Number.isFinite(dtMs) ? clamp(dtMs, 0, 250) : 0) / 1000;
}

/** Stateful wrapper around `stepTitleClock` for `src/main.ts` ticker wiring. */
export function createTitleClock(): {
  step: (dtMs: number, options: TitleClockOptions) => number;
  effective: (titleOpen: boolean, paused: boolean, reducedMotion: boolean) => number;
} {
  let clock = 0;
  return {
    step: (dtMs, options) => {
      clock = stepTitleClock(clock, dtMs, options);
      return clock;
    },
    effective: (titleOpen, paused, reducedMotion) =>
      titleOpen && !paused && !reducedMotion ? clock : 0,
  };
}

/**
 * Evaluates a gentle `±10 px` figure-eight breathing camera drift clamped
 * strictly inside the area's valid camera bounds.
 */
export function computeTitleCameraDrift(
  clockSec: number, baseCamera: Point, view: Size, area: Size, guard?: TitleMotionGuard,
): Point {
  if (
    !Number.isFinite(clockSec) || clockSec <= 0 ||
    guard?.paused === true || guard?.reducedMotion === true
  ) {
    return { x: 0, y: 0 };
  }
  const phase = (clockSec / TITLE_CAMERA_PERIOD_SEC) * Math.PI * 2;
  const rawX = Math.sin(phase) * TITLE_CAMERA_DRIFT_X;
  const rawY = Math.sin(phase * 2) * TITLE_CAMERA_DRIFT_Y;
  const clampedX = clamp(
    baseCamera.x + rawX, Math.min(0, area.width - view.width), Math.max(0, area.width - view.width),
  );
  const clampedY = clamp(
    baseCamera.y + rawY,
    Math.min(0, area.height - view.height),
    Math.max(0, area.height - view.height),
  );
  return { x: zeroSafe(clampedX - baseCamera.x), y: zeroSafe(clampedY - baseCamera.y) };
}

/**
 * Subtle cozy idle breathing and tail-sway motion layered onto Fae, Maddie,
 * and accompanying friends while the Living Title Screen breathes.
 */
export function computeTitleEntityPose(
  kind: "fae" | "maddie" | "party", clockSec: number, index = 0,
): MotionPose {
  if (!Number.isFinite(clockSec) || clockSec <= 0) return { ...NEUTRAL_POSE };
  const ramp = clamp(clockSec / 0.5, 0, 1);
  if (kind === "fae") {
    const breath = Math.sin(clockSec * 1.9);
    const sway = Math.sin(clockSec * 0.95);
    return {
      offsetX: 0, offsetY: 0,
      scaleX: 1 - 0.012 * breath * ramp, scaleY: 1 + 0.018 * breath * ramp,
      rotation: 0.011 * sway * ramp,
    };
  }
  if (kind === "maddie") {
    const breath = Math.sin(clockSec * 2.15 + 0.85);
    const tailSway = Math.sin(clockSec * 1.5 + 0.35);
    return {
      offsetX: 0.9 * tailSway * ramp, offsetY: 0,
      scaleX: 1 - 0.015 * breath * ramp, scaleY: 1 + 0.022 * breath * ramp,
      rotation: 0.032 * tailSway * ramp,
    };
  }
  const phase = (index + 1) * 1.3;
  const breath = Math.sin(clockSec * 1.8 + phase);
  const sway = Math.sin(clockSec * 1.05 + phase);
  return {
    offsetX: 0.65 * sway * ramp, offsetY: 0,
    scaleX: 1 - 0.011 * breath * ramp, scaleY: 1 + 0.016 * breath * ramp,
    rotation: 0.014 * sway * ramp,
  };
}

/**
 * Pure presentation evaluator for the Title Screen's drifting pastel clover/cherry
 * petals, sunlit floating dust motes, and fluttering storybook butterflies.
 */
export function evaluateTitleAmbientParticles(
  clockSec: number, viewport: ViewportRect, guard?: TitleMotionGuard,
): TitleAmbientSnapshot {
  if (
    !Number.isFinite(clockSec) || clockSec <= 0 || viewport.width <= 0 || viewport.height <= 0 ||
    guard?.paused === true || guard?.reducedMotion === true
  ) {
    return { petals: [], motes: [], butterflies: [] };
  }
  const fadeIn = clamp(clockSec / 0.45, 0, 1);
  const scaleFactor = clamp(viewport.height / 720, 0.58, 1.15);

  const petals: TitlePetal[] = [];
  for (let i = 0; i < TITLE_PETAL_COUNT; i += 1) {
    const seedX = wrap01((i + 0.5) / TITLE_PETAL_COUNT + hash01(i, 1) * 0.05);
    const seedY = wrap01(i * 0.61803398875 + hash01(i, 2) * 0.08);
    const u = wrap01(seedX + clockSec * (0.02 + hash01(i, 4) * 0.016));
    const v = wrap01(seedY + clockSec * (0.032 + hash01(i, 3) * 0.024));
    const swayFreq = 0.95 + hash01(i, 5) * 0.85;
    const swayAmp = (12 + hash01(i, 6) * 16) * scaleFactor;
    const x = viewport.x + u * viewport.width + Math.sin(clockSec * swayFreq + i * 1.7) * swayAmp;
    const y = viewport.y + v * viewport.height;
    const edgeFade = Math.min(1, Math.min(v, 1 - v) / 0.1);
    const flutter = Math.sin(clockSec * (2.1 + hash01(i, 7)) + i * 2.3);
    const baseSize = (0.85 + hash01(i, 8) * 0.4) * scaleFactor;
    petals.push({
      x, y,
      scaleX: baseSize * (0.78 + 0.22 * Math.abs(flutter)), scaleY: baseSize * 0.95,
      rotation: clockSec * (0.55 + hash01(i, 9) * 0.65) + i * 0.9 + flutter * 0.35,
      alpha: clamp(0.92 * edgeFade * fadeIn, 0, 0.95),
      tint: PETAL_TINTS[i % PETAL_TINTS.length] ?? 0xf27da8,
    });
  }

  const motes: TitleDustMote[] = [];
  for (let i = 0; i < TITLE_MOTE_COUNT; i += 1) {
    const u = wrap01(hash01(i, 11) + Math.sin(clockSec * 0.18 + i) * 0.025);
    const v = wrap01(hash01(i, 12) - clockSec * (0.016 + hash01(i, 13) * 0.018));
    const driftFreq = 0.65 + hash01(i, 14) * 0.6;
    const x = viewport.x + u * viewport.width +
      Math.sin(clockSec * driftFreq + i * 1.9) * 10 * scaleFactor;
    const y = viewport.y + v * viewport.height;
    const edgeFade = Math.min(1, Math.min(v, 1 - v) / 0.16);
    const wave = Math.sin(clockSec * (1.8 + hash01(i, 15) * 1.4) + i * 2.1);
    const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * wave);
    const sparkle = i % 4 === 0;
    const rawScale = sparkle ? 0.2 + hash01(i, 16) * 0.12 : 0.11 + hash01(i, 16) * 0.09;
    motes.push({
      x, y, scale: rawScale * scaleFactor * (0.85 + 0.2 * twinkle),
      alpha: clamp((sparkle ? 0.44 : 0.34) * twinkle * edgeFade * fadeIn, 0, 0.52),
      tint: MOTE_TINTS[i % MOTE_TINTS.length] ?? 0xffe9a3, sparkle,
    });
  }

  const butterflies: TitleButterfly[] = BUTTERFLY_ROUTES.map((route, idx) => {
    const t = clockSec * route.omega + route.phase;
    const x = viewport.x + (route.cx + Math.sin(t) * route.rx) * viewport.width;
    const y = viewport.y + (route.cy + Math.sin(t * 2) * route.ry) * viewport.height +
      Math.sin(clockSec * 3.8 + idx * 1.4) * 3.5 * scaleFactor;
    const frame: 0 | 1 = Math.floor(clockSec * 6.5 + idx * 1.1) % 2 === 0 ? 0 : 1;
    return {
      id: route.id, animation: route.animation, x, y,
      scale: (route.size * scaleFactor) / 96,
      flip: Math.cos(t) * route.rx * route.omega < 0, frame, alpha: clamp(fadeIn, 0, 1),
    };
  });
  return { petals, motes, butterflies };
}
