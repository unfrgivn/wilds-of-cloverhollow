import type { Point } from "../core";

export type OverworldAffectionKind = "maddie-pet" | "sanctuary-pet" | "pebble-skip";
export type OverworldHealSpriteKind = "sparkle" | "heart" | "softGlow" | "energyRing" | "mistWisp";
export type OverworldHealParticle = {
  sprite: OverworldHealSpriteKind; x: number; y: number;
  scale: number; alpha: number; tint: number; rotation: number;
};

export const AFFECTION_BURST_TICKS = 38;
const FADE_OUT_TICKS = 10;
export const AFFECTION_BURST_TINTS: Readonly<Record<OverworldAffectionKind, readonly number[]>> = {
  "maddie-pet": [0xff9ec4, 0xffd084, 0xffb8cf, 0xffe97a],
  "sanctuary-pet": [0xffa8c8, 0x9be8be, 0xffe478, 0x9fd8ff, 0xd4b6fa],
  "pebble-skip": [0x8be2f7, 0x9be8be, 0xd4f7ff, 0xffe97a],
};
export function isAffectionBurstKind(kind: string): kind is OverworldAffectionKind {
  return kind === "maddie-pet" || kind === "sanctuary-pet" || kind === "pebble-skip";
}
type AffectionLane = {
  dx: number; dy: number; rise: number; sway: number; scale: number; tintIndex: number;
};
const ln = (
  dx: number, dy: number, rise: number, sway: number, scale: number, tintIndex: number,
): AffectionLane => ({ dx, dy, rise, sway, scale, tintIndex });
// Ear-framing & above-crown lanes keep Maddie & Sanctuary faces 100% crisp and unobstructed.
const MADDIE_HEARTS = [
  ln(-22, -52, 26, -3, 0.78, 0), ln(2, -72, 28, 3, 0.72, 2), ln(24, -50, 26, 3, 0.76, 1),
] as const;
const MADDIE_SPARKLES = [
  ln(-28, -32, 22, -3, 0.64, 3), ln(30, -34, 24, 3, 0.64, 1), ln(-14, -74, 24, 3, 0.6, 3),
] as const;
const SANCTUARY_HEARTS = [
  ln(-34, -48, 28, -4, 0.7, 0), ln(2, -66, 32, 3, 0.64, 2), ln(34, -46, 26, 4, 0.68, 4),
] as const;
const SANCTUARY_SPARKLES = [
  ln(-44, -22, 24, -4, 0.6, 1), ln(44, -24, 26, 4, 0.6, 3),
  ln(-24, -68, 26, 3, 0.54, 4), ln(24, -66, 28, -3, 0.54, 2),
] as const;
const PEBBLE_SPLASH = [
  { dx: -34, dy: -6, spread: -14, arc: 20, scale: 0.54, tintIndex: 0 },
  { dx: -18, dy: -12, spread: -8, arc: 28, scale: 0.62, tintIndex: 2 },
  { dx: 0, dy: -16, spread: 0, arc: 32, scale: 0.66, tintIndex: 3 },
  { dx: 18, dy: -12, spread: 8, arc: 28, scale: 0.62, tintIndex: 1 },
  { dx: 34, dy: -6, spread: 14, arc: 20, scale: 0.54, tintIndex: 0 },
] as const;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

function pushAffectionLanes(
  out: OverworldHealParticle[], sprite: "heart" | "sparkle", anchor: Point,
  lanes: readonly AffectionLane[], tints: readonly number[], elapsed: number,
  env: number, reducedMotion: boolean,
): void {
  const p = elapsed / AFFECTION_BURST_TICKS;
  const isSparkle = sprite === "sparkle";
  for (let i = 0; i < lanes.length; i += 1) {
    const lane = lanes[i]; if (lane === undefined) continue;
    const tint = tints[lane.tintIndex % tints.length] ?? tints[0] ?? 0xff9ec4;
    if (reducedMotion) {
      out.push({
        sprite, x: anchor.x + lane.dx, y: anchor.y + lane.dy - lane.rise * 0.35,
        scale: lane.scale, alpha: 0.9 * env, tint, rotation: 0,
      });
      continue;
    }
    const wave = isSparkle ? 0.88 + 0.12 * Math.sin(elapsed * 0.34 + i * 2.1)
      : 0.92 + 0.1 * Math.sin(p * Math.PI);
    const sway = Math.sin(p * Math.PI * (isSparkle ? 2 : 1.6) + i * 1.8) * lane.sway;
    const rot = isSparkle ? (i % 2 === 0 ? 1 : -1) * 0.14 * Math.sin(elapsed * 0.18 + i)
      : (i % 2 === 0 ? -0.1 : 0.1) + Math.sin(elapsed * 0.15 + i) * 0.08;
    out.push({
      sprite, x: anchor.x + lane.dx + sway, y: anchor.y + lane.dy - p * lane.rise,
      scale: lane.scale * wave, alpha: 0.96 * env, tint, rotation: rot,
    });
  }
}

/** Pure zero-Pixi evaluator for living-world affection & pebble-skip watercolor bursts. */
export function emitAffectionBurst(
  out: OverworldHealParticle[], anchor: Point, elapsedTicks: number,
  kind: OverworldAffectionKind, reducedMotion: boolean,
): void {
  if (!Number.isFinite(elapsedTicks) || elapsedTicks < 0 || elapsedTicks >= AFFECTION_BURST_TICKS) {
    return;
  }
  const remaining = AFFECTION_BURST_TICKS - elapsedTicks;
  const fadeOut = remaining >= FADE_OUT_TICKS ? 1 : clamp01(remaining / FADE_OUT_TICKS);
  const env = reducedMotion ? fadeOut : clamp01((elapsedTicks + 1) / 4) * fadeOut;
  const tints = AFFECTION_BURST_TINTS[kind];
  const p = elapsedTicks / AFFECTION_BURST_TICKS;
  const ease = 1 - (1 - p) * (1 - p);
  if (kind === "maddie-pet") {
    out.push({
      sprite: "softGlow", x: anchor.x, y: anchor.y - 24, tint: tints[1] ?? 0xffd084, rotation: 0,
      scale: reducedMotion ? 0.72 : 0.64 + 0.16 * Math.sin(p * Math.PI),
      alpha: (reducedMotion ? 0.16 : 0.18) * env,
    });
    pushAffectionLanes(out, "heart", anchor, MADDIE_HEARTS, tints, elapsedTicks, env,
      reducedMotion);
    pushAffectionLanes(out, "sparkle", anchor, MADDIE_SPARKLES, tints, elapsedTicks, env,
      reducedMotion);
    return;
  }
  if (kind === "sanctuary-pet") {
    out.push({
      sprite: "softGlow", x: anchor.x, y: anchor.y - 26, tint: tints[2] ?? 0xffe478, rotation: 0,
      scale: reducedMotion ? 0.78 : 0.68 + 0.18 * Math.sin(p * Math.PI),
      alpha: (reducedMotion ? 0.15 : 0.18) * env,
    }, {
      sprite: "energyRing", x: anchor.x, y: anchor.y - 18, tint: tints[1] ?? 0x9be8be, rotation: 0,
      scale: reducedMotion ? 0.78 : 0.48 + ease * 0.62,
      alpha: (reducedMotion ? 0.44 : 0.62 * (1 - p * 0.48)) * env,
    });
    pushAffectionLanes(out, "heart", anchor, SANCTUARY_HEARTS, tints, elapsedTicks, env,
      reducedMotion);
    pushAffectionLanes(out, "sparkle", anchor, SANCTUARY_SPARKLES, tints, elapsedTicks, env,
      reducedMotion);
    return;
  }
  out.push({
    sprite: "energyRing", x: anchor.x, y: anchor.y, tint: tints[0] ?? 0x8be2f7, rotation: 0,
    scale: reducedMotion ? 0.8 : 0.46 + ease * 0.74,
    alpha: (reducedMotion ? 0.5 : 0.7 * (1 - p * 0.45)) * env,
  });
  for (let i = 0; i < PEBBLE_SPLASH.length; i += 1) {
    const d = PEBBLE_SPLASH[i]; if (d === undefined) continue;
    const tint = tints[d.tintIndex % tints.length] ?? 0x8be2f7;
    const arcY = reducedMotion ? d.arc * 0.55 : Math.sin(p * Math.PI) * d.arc;
    const wave = reducedMotion ? 1 : 0.88 + 0.14 * Math.sin(elapsedTicks * 0.38 + i * 1.5);
    const dx = reducedMotion ? d.dx * 0.75 : d.dx * (0.45 + ease * 0.65) + d.spread * p * 0.4;
    const rot = reducedMotion ? 0
      : (i % 2 === 0 ? 1 : -1) * 0.18 * Math.sin(elapsedTicks * 0.25 + i);
    out.push({
      sprite: "sparkle", x: anchor.x + dx, y: anchor.y + d.dy - arcY,
      scale: d.scale * wave, alpha: (reducedMotion ? 0.88 : 0.95) * env, tint, rotation: rot,
    });
  }
}
