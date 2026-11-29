import type { Point } from "../core";

export type HealBurstKind = "rest-heal" | "camp-recover" | "camp-snack";
export type HealBurstSpriteKind = "sparkle" | "heart" | "softGlow" | "energyRing";
export type HealBurstParticle = {
  sprite: HealBurstSpriteKind; x: number; y: number;
  scale: number; alpha: number; tint: number; rotation: number;
};
export type HealBurstRenderInfo = {
  active: boolean; kind: HealBurstKind | null; particles: number;
};

export const OVERWORLD_HEAL_BURST_TICKS = 48;
export const OVERWORLD_HEAL_BURST_POOL_SIZE = 32;

const MAX_HEAL_ANCHORS = 4;
const BODY_CENTER_OFFSET_Y = 36;
const FADE_OUT_START = 34;
const REDUCED_FADE_TICKS = 10;
export const HEAL_BURST_TINTS: Readonly<Record<HealBurstKind, readonly number[]>> = {
  "rest-heal": [0x9be8be, 0xffe97a, 0xffb8cf, 0x9fd8ff],
  "camp-recover": [0x8be2a8, 0xfff0a8, 0xc8f7dc],
  "camp-snack": [0xffd97d, 0xffa8c4, 0xfff5c4],
};
type RisingLane = {
  dx: number; dy: number; rise: number; sway: number; scale: number; tintIndex: number;
};
// Perimeter & above-crown lanes keep faces 100% crisp and unobstructed.
const REST_SPARKLES: readonly RisingLane[] = [
  { dx: -36, dy: 18, rise: 28, sway: -4, scale: 0.64, tintIndex: 1 },
  { dx: 34, dy: -66, rise: 34, sway: 5, scale: 0.62, tintIndex: 0 },
  { dx: -10, dy: -76, rise: 30, sway: 4, scale: 0.56, tintIndex: 3 },
];
const REST_HEARTS: readonly RisingLane[] = [
  { dx: -32, dy: -64, rise: 36, sway: -4, scale: 0.68, tintIndex: 2 },
  { dx: 28, dy: -60, rise: 32, sway: 4, scale: 0.6, tintIndex: 2 },
];
const RECOVER_SPARKLES: readonly RisingLane[] = [
  { dx: -44, dy: -14, rise: 36, sway: -5, scale: 0.66, tintIndex: 0 },
  { dx: 44, dy: -18, rise: 40, sway: 5, scale: 0.64, tintIndex: 1 },
  { dx: -24, dy: -66, rise: 32, sway: 4, scale: 0.56, tintIndex: 2 },
  { dx: 24, dy: -64, rise: 36, sway: -4, scale: 0.54, tintIndex: 1 },
];
const SNACK_HEARTS: readonly RisingLane[] = [
  { dx: -36, dy: -54, rise: 36, sway: -4, scale: 0.66, tintIndex: 1 },
  { dx: 36, dy: -48, rise: 34, sway: 4, scale: 0.58, tintIndex: 1 },
];
const SNACK_SPARKLES: readonly RisingLane[] = [
  { dx: -44, dy: -14, rise: 32, sway: -4, scale: 0.62, tintIndex: 0 },
  { dx: 44, dy: -20, rise: 38, sway: 5, scale: 0.58, tintIndex: 2 },
  { dx: 4, dy: -72, rise: 30, sway: 3, scale: 0.54, tintIndex: 0 },
];

function clamp01(value: number): number { return Math.max(0, Math.min(1, value)); }

function envelopeAlpha(elapsed: number, reducedMotion: boolean): number {
  const remaining = OVERWORLD_HEAL_BURST_TICKS - elapsed;
  if (reducedMotion) {
    return remaining >= REDUCED_FADE_TICKS ? 1 : clamp01(remaining / REDUCED_FADE_TICKS);
  }
  const fadeIn = clamp01((elapsed + 1) / 5);
  const fadeOut = elapsed < FADE_OUT_START
    ? 1 : clamp01(remaining / (OVERWORLD_HEAL_BURST_TICKS - FADE_OUT_START));
  return fadeIn * fadeOut;
}

function pushRising(
  out: HealBurstParticle[], sprite: "sparkle" | "heart", anchor: Point,
  lanes: readonly RisingLane[], tints: readonly number[], elapsed: number,
  env: number, reducedMotion: boolean, anchorIndex: number,
): void {
  const cy = anchor.y - BODY_CENTER_OFFSET_Y;
  const p = elapsed / OVERWORLD_HEAL_BURST_TICKS;
  for (let i = 0; i < lanes.length; i += 1) {
    const lane = lanes[i];
    if (lane === undefined) continue;
    const tint = tints[lane.tintIndex % tints.length] ?? tints[0] ?? 0x9be8be;
    if (reducedMotion) {
      out.push({
        sprite, x: anchor.x + lane.dx, y: cy + lane.dy - lane.rise * 0.35,
        scale: lane.scale, alpha: 0.88 * env, tint, rotation: 0,
      });
      continue;
    }
    const isSparkle = sprite === "sparkle";
    const wave = isSparkle
      ? 0.88 + 0.12 * Math.sin(elapsed * 0.32 + i * 2.1 + anchorIndex)
      : 0.92 + 0.1 * Math.sin(p * Math.PI);
    const swayPhase = p * Math.PI * (isSparkle ? 2 : 1.6) + i * 1.9 + anchorIndex * 0.9;
    const rot = isSparkle
      ? (i % 2 === 0 ? 1 : -1) * 0.14 * Math.sin(elapsed * 0.15 + i + anchorIndex)
      : (i === 0 ? -0.1 : 0.1) + Math.sin(elapsed * 0.14 + i + anchorIndex) * 0.08;
    out.push({
      sprite, x: anchor.x + lane.dx + Math.sin(swayPhase) * lane.sway,
      y: cy + lane.dy - p * lane.rise, scale: lane.scale * wave,
      alpha: 0.95 * env, tint, rotation: rot,
    });
  }
}

function pushAuraAndRing(
  out: HealBurstParticle[], anchor: Point, glowTint: number, ringTint: number | null,
  elapsed: number, env: number, reducedMotion: boolean,
): void {
  const cy = anchor.y - BODY_CENTER_OFFSET_Y;
  const p = elapsed / OVERWORLD_HEAL_BURST_TICKS;
  out.push({
    sprite: "softGlow", x: anchor.x, y: cy + 12,
    scale: reducedMotion ? 0.84 : 0.72 + 0.18 * Math.sin(p * Math.PI),
    alpha: (reducedMotion ? 0.14 : 0.16) * env, tint: glowTint, rotation: 0,
  });
  if (ringTint === null) return;
  const ringP = clamp01(elapsed / 38);
  const ease = 1 - (1 - ringP) * (1 - ringP);
  out.push({
    sprite: "energyRing", x: anchor.x, y: cy + 16,
    scale: reducedMotion ? 0.88 : 0.56 + ease * 0.64,
    alpha: (reducedMotion ? 0.44 : 0.58 * (1 - ringP * 0.52)) * env,
    tint: ringTint, rotation: 0,
  });
}

/**
 * Pure overworld healing burst evaluator for Cozy Rest Spots (`rest-heal`) and
 * Journal Camp healing (`camp-recover`, `camp-snack`). Emits 0 particles outside
 * `0..OVERWORLD_HEAL_BURST_TICKS - 1` and enforces calm static `rotation: 0`
 * framing under Reduced Motion.
 */
export function computeOverworldHealBurst(
  anchors: readonly Point[], elapsedTicks: number, kind: HealBurstKind, reducedMotion = false,
): HealBurstParticle[] {
  if (!Number.isFinite(elapsedTicks) || elapsedTicks < 0 ||
      elapsedTicks >= OVERWORLD_HEAL_BURST_TICKS || anchors.length === 0) {
    return [];
  }
  const env = envelopeAlpha(elapsedTicks, reducedMotion);
  const tints = HEAL_BURST_TINTS[kind];
  const out: HealBurstParticle[] = [];

  if (kind === "rest-heal") {
    const count = Math.min(MAX_HEAL_ANCHORS, anchors.length);
    for (let a = 0; a < count; a += 1) {
      const anchor = anchors[a];
      if (anchor === undefined) continue;
      const glowTint = tints[1] ?? 0xffe97a;
      const ringTint = a % 2 === 0 ? (tints[0] ?? 0x9be8be) : glowTint;
      pushAuraAndRing(out, anchor, glowTint, ringTint, elapsedTicks, env, reducedMotion);
      pushRising(out, "sparkle", anchor, REST_SPARKLES, tints, elapsedTicks, env, reducedMotion, a);
      pushRising(out, "heart", anchor, REST_HEARTS, tints, elapsedTicks, env, reducedMotion, a);
    }
    return out;
  }

  const fae = anchors[0];
  if (fae === undefined) return [];
  if (kind === "camp-recover") {
    const ring = tints[2] ?? 0xc8f7dc;
    pushAuraAndRing(out, fae, tints[0] ?? 0x8be2a8, ring, elapsedTicks, env, reducedMotion);
    pushRising(out, "sparkle", fae, RECOVER_SPARKLES, tints, elapsedTicks, env, reducedMotion, 0);
    return out;
  }

  pushAuraAndRing(out, fae, tints[0] ?? 0xffd97d, null, elapsedTicks, env, reducedMotion);
  pushRising(out, "heart", fae, SNACK_HEARTS, tints, elapsedTicks, env, reducedMotion, 0);
  pushRising(out, "sparkle", fae, SNACK_SPARKLES, tints, elapsedTicks, env, reducedMotion, 0);
  return out;
}
