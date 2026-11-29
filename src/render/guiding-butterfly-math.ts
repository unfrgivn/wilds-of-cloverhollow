import type { Point } from "../core";

export const GUIDING_BUTTERFLY_DURATION_MS = 4000;
export const GUIDING_BUTTERFLY_MAX_REACH = 420;
export const GUIDING_BUTTERFLY_REDUCED_REACH = 240;

const LAUNCH_END = 0.58;
const HOVER_END = 0.82;
const REDUCED_FADE_START = 0.85;
export const TRAIL_POOL_SIZE = 10;
export const TRAIL_STEP_MS = 105;
export const BUTTERFLY_BASE_SCALE = 0.82;

export type GuidingButterflyFlight = {
  origin: Point;
  target: Point;
  area: string;
  targetArea: string;
  complete: boolean;
  startMs: number;
  durationMs: number;
};

export type GuidingButterflySample = {
  active: boolean;
  progress: number;
  x: number;
  y: number;
  alpha: number;
  wingScaleX: number;
  rotation: number;
  haloAlpha: number;
  haloScale: number;
  twinkle: number;
  reducedMotion: boolean;
};

export type GuidingButterflyRenderInfo = {
  active: boolean;
  area: string;
  targetArea: string;
  complete: boolean;
  reducedMotion: boolean;
  x: number;
  y: number;
  progress: number;
};

export type GuidingButterflySummonMeta = {
  area: string;
  targetArea: string;
  complete: boolean;
  nowMs?: number;
  durationMs?: number;
};

/**
 * Computes the destination point of the Guiding Butterfly's arc.
 * Clamps long outdoor vectors to `maxReach` along the exact heading so Fae
 * sees the complete arc and welcoming hover without the butterfly leaving view.
 */
export function computeButterflyDestination(
  origin: Point,
  target: Point,
  complete: boolean,
  maxReach = GUIDING_BUTTERFLY_MAX_REACH,
): Point {
  if (complete) return { x: origin.x, y: origin.y - 26 };
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= maxReach || distance === 0) {
    return { x: target.x, y: target.y };
  }
  const scale = maxReach / distance;
  return { x: origin.x + dx * scale, y: origin.y + dy * scale };
}

function easeLaunchArc(t: number): number {
  const smooth = t * t * (3 - 2 * t);
  const inv = 1 - t;
  const easeOut = 1 - inv * inv * inv;
  return 0.45 * smooth + 0.55 * easeOut;
}

/**
 * Pure deterministic sampler for the Guiding Butterfly's position, wing beat,
 * golden halo, and twinkle across normal motion and Reduced Motion beacon mode.
 */
export function sampleGuidingButterfly(
  flight: GuidingButterflyFlight,
  nowMs: number,
  reducedMotion: boolean,
): GuidingButterflySample {
  const elapsed = nowMs - flight.startMs;
  if (flight.durationMs <= 0 || elapsed < 0 || elapsed >= flight.durationMs) {
    return {
      active: false,
      progress: 0,
      x: flight.origin.x,
      y: flight.origin.y,
      alpha: 0,
      wingScaleX: 1,
      rotation: 0,
      haloAlpha: 0,
      haloScale: 1,
      twinkle: 0,
      reducedMotion,
    };
  }

  const progress = elapsed / flight.durationMs;

  if (reducedMotion) {
    const beacon = computeButterflyDestination(
      flight.origin,
      flight.target,
      flight.complete,
      GUIDING_BUTTERFLY_REDUCED_REACH,
    );
    const alpha =
      progress <= REDUCED_FADE_START
        ? 1
        : Math.max(0, 1 - (progress - REDUCED_FADE_START) / (1 - REDUCED_FADE_START));
    return {
      active: true,
      progress,
      x: beacon.x,
      y: beacon.y,
      alpha,
      wingScaleX: 1,
      rotation: 0,
      haloAlpha: 0.72,
      haloScale: 1.06,
      twinkle: 0.85,
      reducedMotion: true,
    };
  }

  const tSec = elapsed / 1000;

  if (flight.complete) {
    const cx = flight.origin.x;
    const cy = flight.origin.y - 30;
    const fadeIn = Math.min(1, progress / 0.08);
    const fadeOut = progress > 0.8 ? Math.max(0, 1 - (progress - 0.8) / 0.2) : 1;
    const lift = progress > 0.8 ? ((progress - 0.8) / 0.2) * 16 : 0;
    const twinkle = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(tSec * Math.PI * 2 * 3.5));
    return {
      active: true,
      progress,
      x: cx + Math.sin(tSec * Math.PI * 1.4) * 26,
      y: cy + Math.sin(tSec * Math.PI * 2.8) * 11 - lift,
      alpha: fadeIn * fadeOut,
      wingScaleX: 0.34 + 0.66 * (0.5 + 0.5 * Math.cos(tSec * Math.PI * 2 * 9)),
      rotation: Math.cos(tSec * Math.PI * 1.4) * 0.22,
      haloAlpha: 0.58 + 0.22 * twinkle,
      haloScale: 1 + 0.16 * twinkle,
      twinkle,
      reducedMotion: false,
    };
  }

  const dest = computeButterflyDestination(
    flight.origin,
    flight.target,
    false,
    GUIDING_BUTTERFLY_MAX_REACH,
  );
  const dx = dest.x - flight.origin.x;
  const dy = dest.y - flight.origin.y;
  const distance = Math.hypot(dx, dy);
  const nx = distance > 1 ? -dy / distance : 0;
  const ny = distance > 1 ? dx / distance : 0;
  const ctrlX = (flight.origin.x + dest.x) * 0.5 + nx * 16;
  const ctrlY = (flight.origin.y + dest.y) * 0.5 + ny * 16 - 88;

  if (progress < LAUNCH_END) {
    const u = progress / LAUNCH_END;
    const e = easeLaunchArc(u);
    const inv = 1 - e;
    const bx = inv * inv * flight.origin.x + 2 * inv * e * ctrlX + e * e * dest.x;
    const by = inv * inv * flight.origin.y + 2 * inv * e * ctrlY + e * e * dest.y;
    const bobAmp = Math.sin(Math.PI * u);
    const tx = 2 * inv * (ctrlX - flight.origin.x) + 2 * e * (dest.x - ctrlX);
    const ty = 2 * inv * (ctrlY - flight.origin.y) + 2 * e * (dest.y - ctrlY);
    const rawTilt = Math.atan2(ty, Math.abs(tx) + 60) * 0.45 + (tx < 0 ? -0.1 : 0.1);
    const rotation = Math.max(-0.34, Math.min(0.34, rawTilt));
    const twinkle = 0.35 + 0.25 * (0.5 + 0.5 * Math.sin(tSec * Math.PI * 2 * 4));
    return {
      active: true,
      progress,
      x: bx + Math.sin(tSec * Math.PI * 2 * 2.2) * 5 * bobAmp,
      y: by + Math.sin(tSec * Math.PI * 2 * 3.4) * 7 * bobAmp,
      alpha: Math.min(1, progress / 0.06),
      wingScaleX: 0.34 + 0.66 * (0.5 + 0.5 * Math.cos(tSec * Math.PI * 2 * 9)),
      rotation,
      haloAlpha: 0.56 + 0.14 * twinkle,
      haloScale: 0.96 + 0.1 * twinkle,
      twinkle,
      reducedMotion: false,
    };
  }

  if (progress < HOVER_END) {
    const p = (progress - LAUNCH_END) / (HOVER_END - LAUNCH_END);
    const twinkle = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(p * Math.PI * 4));
    return {
      active: true,
      progress,
      x: dest.x + Math.sin(p * Math.PI * 2) * 10,
      y: dest.y + Math.sin(p * Math.PI * 4) * 5 - 4,
      alpha: 1,
      wingScaleX: 0.46 + 0.54 * (0.5 + 0.5 * Math.cos(tSec * Math.PI * 2 * 5.5)),
      rotation: Math.cos(p * Math.PI * 2) * 0.14,
      haloAlpha: 0.68 + 0.22 * twinkle,
      haloScale: 1.08 + 0.2 * twinkle,
      twinkle,
      reducedMotion: false,
    };
  }

  const p = (progress - HOVER_END) / (1 - HOVER_END);
  const easeOut = 1 - (1 - p) * (1 - p);
  return {
    active: true,
    progress,
    x: dest.x + Math.sin(p * Math.PI) * 5,
    y: dest.y - 4 - easeOut * 18,
    alpha: Math.max(0, 1 - p),
    wingScaleX: 0.5 + 0.5 * (0.5 + 0.5 * Math.cos(tSec * Math.PI * 2 * 5)),
    rotation: 0.08 * (1 - p),
    haloAlpha: 0.66,
    haloScale: 1.1 + 0.15 * easeOut,
    twinkle: 0.55 * (1 - p),
    reducedMotion: false,
  };
}
