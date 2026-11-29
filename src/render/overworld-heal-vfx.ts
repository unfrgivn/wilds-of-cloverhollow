import type { Point } from "../core";

export type HealBurstKind =
  | "rest-heal" | "camp-recover" | "camp-snack"
  | "ribbon-earned" | "puzzle-solve" | "gem-found";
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
  "ribbon-earned": [0xffe478, 0xffa8c8, 0x9be8be, 0x9fd8ff, 0xd4b6fa],
  "puzzle-solve": [0x9fd8ff, 0xd4b6fa, 0xffe97a, 0x9be8be],
  "gem-found": [0xffe97a, 0xfff5c4, 0x8be2f7, 0xffb8cf],
};
type RisingLane = {
  dx: number; dy: number; rise: number; sway: number; scale: number; tintIndex: number;
};
const lane = (
  dx: number, dy: number, rise: number, sway: number, scale: number, tintIndex: number,
): RisingLane => ({ dx, dy, rise, sway, scale, tintIndex });
// Perimeter & above-crown lanes keep faces 100% crisp and unobstructed.
const REST_SPARKLES: readonly RisingLane[] = [
  lane(-36, 18, 28, -4, 0.64, 1), lane(34, -66, 34, 5, 0.62, 0), lane(-10, -76, 30, 4, 0.56, 3),
];
const REST_HEARTS: readonly RisingLane[] = [
  lane(-32, -64, 36, -4, 0.68, 2), lane(28, -60, 32, 4, 0.6, 2),
];
const RECOVER_SPARKLES: readonly RisingLane[] = [
  lane(-44, -14, 36, -5, 0.66, 0), lane(44, -18, 40, 5, 0.64, 1),
  lane(-24, -66, 32, 4, 0.56, 2), lane(24, -64, 36, -4, 0.54, 1),
];
const SNACK_HEARTS: readonly RisingLane[] = [
  lane(-36, -54, 36, -4, 0.66, 1), lane(36, -48, 34, 4, 0.58, 1),
];
const SNACK_SPARKLES: readonly RisingLane[] = [
  lane(-44, -14, 32, -4, 0.62, 0), lane(44, -20, 38, 5, 0.58, 2), lane(4, -72, 30, 3, 0.54, 0),
];
const RIBBON_FAE_SPARKLES: readonly RisingLane[] = [
  lane(-56, -12, 36, -5, 0.74, 1), lane(56, -16, 40, 5, 0.72, 2),
  lane(-34, -88, 34, -4, 0.68, 3), lane(34, -90, 38, 4, 0.68, 4),
];
const RIBBON_FAE_HEARTS: readonly RisingLane[] = [
  lane(-52, -68, 38, -4, 0.74, 1), lane(52, -64, 36, 4, 0.68, 0),
];
const RIBBON_COMP_SPARKLES: readonly RisingLane[] = [
  lane(-38, -10, 30, -4, 0.64, 2), lane(38, -14, 34, 4, 0.62, 3), lane(0, -76, 30, 3, 0.6, 4),
];
const RIBBON_COMP_HEARTS: readonly RisingLane[] = [lane(28, -64, 32, 4, 0.64, 1)];
const GEM_SPARKLES: readonly RisingLane[] = [
  lane(-52, -6, 38, -5, 0.72, 0), lane(52, -10, 42, 5, 0.7, 2),
  lane(-36, -64, 36, -4, 0.66, 1), lane(36, -68, 40, 4, 0.66, 0),
  lane(-12, -82, 34, 4, 0.6, 2), lane(14, -80, 36, -4, 0.58, 1),
];
const GEM_HEARTS: readonly RisingLane[] = [
  lane(-44, -46, 36, -4, 0.68, 3), lane(44, -44, 34, 4, 0.64, 3),
];
const PUZZLE_SPIRAL_COUNT = 6;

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

function pushPuzzleSolve(
  out: HealBurstParticle[], anchor: Point, tints: readonly number[],
  elapsed: number, env: number, reducedMotion: boolean,
): void {
  const cy = anchor.y - BODY_CENTER_OFFSET_Y;
  const p = elapsed / OVERWORLD_HEAL_BURST_TICKS;
  const ringP = clamp01(elapsed / 38);
  const ease = 1 - (1 - ringP) * (1 - ringP);
  const aqua = tints[0] ?? 0x9fd8ff;
  const lavender = tints[1] ?? 0xd4b6fa;
  const gold = tints[2] ?? 0xffe97a;
  out.push({
    sprite: "softGlow", x: anchor.x, y: cy + 10,
    scale: reducedMotion ? 0.88 : 0.76 + 0.2 * Math.sin(p * Math.PI),
    alpha: (reducedMotion ? 0.16 : 0.18) * env, tint: gold, rotation: 0,
  });
  out.push({
    sprite: "energyRing", x: anchor.x, y: cy + 16,
    scale: reducedMotion ? 1.12 : 0.78 + ease * 0.76,
    alpha: (reducedMotion ? 0.54 : 0.72 * (1 - ringP * 0.42)) * env,
    tint: aqua, rotation: 0,
  });
  out.push({
    sprite: "energyRing", x: anchor.x, y: cy + 16,
    scale: reducedMotion ? 0.64 : 0.42 + ease * 0.4,
    alpha: (reducedMotion ? 0.66 : 0.88 * (1 - ringP * 0.38)) * env,
    tint: lavender, rotation: 0,
  });
  for (let i = 0; i < PUZZLE_SPIRAL_COUNT; i += 1) {
    const baseAngle = (i / PUZZLE_SPIRAL_COUNT) * Math.PI * 2;
    const tint = tints[i % tints.length] ?? aqua;
    if (reducedMotion) {
      out.push({
        sprite: "sparkle", x: anchor.x + Math.cos(baseAngle) * 62,
        y: cy - 104 + Math.sin(baseAngle) * 12, scale: 0.78, alpha: 0.96 * env, tint, rotation: 0,
      });
      continue;
    }
    const angle = baseAngle + p * Math.PI * 0.9;
    const wave = 0.9 + 0.1 * Math.sin(elapsed * 0.34 + i * 1.4);
    const rot = (i % 2 === 0 ? 1 : -1) * 0.16 * Math.sin(elapsed * 0.28 + i);
    out.push({
      sprite: "sparkle", x: anchor.x + Math.cos(angle) * (60 + p * 12),
      y: cy - 100 + Math.sin(angle) * 12 - p * 22,
      scale: (0.76 + (i % 2) * 0.08) * wave, alpha: 0.98 * env, tint, rotation: rot,
    });
  }
}

/**
 * Pure overworld healing & celebration burst evaluator for Cozy Rest Spots
 * (`rest-heal`), Journal Camp (`camp-recover`, `camp-snack`), Valley Merit
 * Ribbons (`ribbon-earned`), Spatial Tool Puzzles (`puzzle-solve`), and Star
 * Gems (`gem-found`). Emits 0 particles outside `0..OVERWORLD_HEAL_BURST_TICKS - 1`
 * and enforces calm static `rotation: 0` framing under Reduced Motion.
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
  if (kind === "rest-heal" || kind === "ribbon-earned") {
    const count = Math.min(MAX_HEAL_ANCHORS, anchors.length);
    for (let a = 0; a < count; a += 1) {
      const anchor = anchors[a];
      if (anchor === undefined) continue;
      if (kind === "rest-heal") {
        const glowTint = tints[1] ?? 0xffe97a;
        const ringTint = a % 2 === 0 ? (tints[0] ?? 0x9be8be) : glowTint;
        pushAuraAndRing(out, anchor, glowTint, ringTint, elapsedTicks, env, reducedMotion);
        pushRising(out, "sparkle", anchor, REST_SPARKLES, tints,
          elapsedTicks, env, reducedMotion, a);
        pushRising(out, "heart", anchor, REST_HEARTS, tints, elapsedTicks, env, reducedMotion, a);
      } else {
        const gold = tints[0] ?? 0xffe478;
        pushAuraAndRing(out, anchor, gold, gold, elapsedTicks, env, reducedMotion);
        const sparkles = a === 0 ? RIBBON_FAE_SPARKLES : RIBBON_COMP_SPARKLES;
        const hearts = a === 0 ? RIBBON_FAE_HEARTS : RIBBON_COMP_HEARTS;
        pushRising(out, "sparkle", anchor, sparkles, tints, elapsedTicks, env, reducedMotion, a);
        pushRising(out, "heart", anchor, hearts, tints, elapsedTicks, env, reducedMotion, a);
      }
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
  if (kind === "camp-snack") {
    pushAuraAndRing(out, fae, tints[0] ?? 0xffd97d, null, elapsedTicks, env, reducedMotion);
    pushRising(out, "heart", fae, SNACK_HEARTS, tints, elapsedTicks, env, reducedMotion, 0);
    pushRising(out, "sparkle", fae, SNACK_SPARKLES, tints, elapsedTicks, env, reducedMotion, 0);
    return out;
  }
  if (kind === "puzzle-solve") {
    pushPuzzleSolve(out, fae, tints, elapsedTicks, env, reducedMotion);
    return out;
  }
  pushAuraAndRing(out, fae, tints[1] ?? 0xfff5c4, tints[0] ?? 0xffe97a,
    elapsedTicks, env, reducedMotion);
  pushRising(out, "sparkle", fae, GEM_SPARKLES, tints, elapsedTicks, env, reducedMotion, 0);
  pushRising(out, "heart", fae, GEM_HEARTS, tints, elapsedTicks, env, reducedMotion, 0);
  return out;
}
