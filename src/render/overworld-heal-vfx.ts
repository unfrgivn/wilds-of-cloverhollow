import type { Point } from "../core";
import {
  AFFECTION_BURST_TINTS, emitAffectionBurst, isAffectionBurstKind,
  type OverworldAffectionKind, type OverworldHealParticle, type OverworldHealSpriteKind,
} from "./overworld-affection-vfx";
import {
  emitToolBurst, isToolBurstKind, TOOL_BURST_TINTS, type OverworldToolBurstKind,
} from "./overworld-tool-vfx";

export {
  AFFECTION_BURST_TINTS, TOOL_BURST_TINTS, type OverworldAffectionKind, type OverworldToolBurstKind,
};
export type HealBurstKind =
  | "rest-heal" | "camp-recover" | "camp-snack" | "ribbon-earned" | "puzzle-solve"
  | "gem-found" | "level-up" | OverworldAffectionKind | OverworldToolBurstKind;
export type HealBurstSpriteKind = OverworldHealSpriteKind;
export type HealBurstParticle = OverworldHealParticle;
export type HealBurstRenderInfo = {
  active: boolean; kind: HealBurstKind | null; particles: number;
};
export const OVERWORLD_HEAL_BURST_TICKS = 48;
export const OVERWORLD_HEAL_BURST_POOL_SIZE = 32;
const MAX_HEAL_ANCHORS = 4; const BODY_CENTER_OFFSET_Y = 36;
const FADE_OUT_START = 34; const REDUCED_FADE_TICKS = 10;
const PUZZLE_SPIRAL_COUNT = 6; const LEVEL_UP_SPIRAL_COUNT = 4;
export const HEAL_BURST_TINTS: Readonly<Record<HealBurstKind, readonly number[]>> = {
  "rest-heal": [0x9be8be, 0xffe97a, 0xffb8cf, 0x9fd8ff],
  "camp-recover": [0x8be2a8, 0xfff0a8, 0xc8f7dc], "camp-snack": [0xffd97d, 0xffa8c4, 0xfff5c4],
  "ribbon-earned": [0xffe478, 0xffa8c8, 0x9be8be, 0x9fd8ff, 0xd4b6fa],
  "puzzle-solve": [0x9fd8ff, 0xd4b6fa, 0xffe97a, 0x9be8be],
  "gem-found": [0xffe97a, 0xfff5c4, 0x8be2f7, 0xffb8cf],
  "level-up": [0xffe878, 0xffc668, 0xffa8c8, 0x9be8be, 0x9fd8ff],
  ...AFFECTION_BURST_TINTS, ...TOOL_BURST_TINTS,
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
const REST_HEARTS = [lane(-32, -64, 36, -4, 0.68, 2), lane(28, -60, 32, 4, 0.6, 2)] as const;
const RECOVER_SPARKLES: readonly RisingLane[] = [
  lane(-44, -14, 36, -5, 0.66, 0), lane(44, -18, 40, 5, 0.64, 1),
  lane(-24, -66, 32, 4, 0.56, 2), lane(24, -64, 36, -4, 0.54, 1),
];
const SNACK_HEARTS = [lane(-36, -54, 36, -4, 0.66, 1), lane(36, -48, 34, 4, 0.58, 1)] as const;
const SNACK_SPARKLES: readonly RisingLane[] = [
  lane(-44, -14, 32, -4, 0.62, 0), lane(44, -20, 38, 5, 0.58, 2), lane(4, -72, 30, 3, 0.54, 0),
];
const RIBBON_FAE_SPARKLES: readonly RisingLane[] = [
  lane(-56, -12, 36, -5, 0.74, 1), lane(56, -16, 40, 5, 0.72, 2),
  lane(-34, -88, 34, -4, 0.68, 3), lane(34, -90, 38, 4, 0.68, 4),
];
const RIBBON_FAE_HEARTS = [lane(-52, -68, 38, -4, 0.74, 1), lane(52, -64, 36, 4, 0.68, 0)] as const;
const RIBBON_COMP_SPARKLES: readonly RisingLane[] = [
  lane(-38, -10, 30, -4, 0.64, 2), lane(38, -14, 34, 4, 0.62, 3), lane(0, -76, 30, 3, 0.6, 4),
];
const RIBBON_COMP_HEARTS = [lane(28, -64, 32, 4, 0.64, 1)] as const;
const LEVEL_UP_HEARTS = [lane(-50, -56, 36, -4, 0.78, 2), lane(50, -52, 34, 4, 0.74, 1)] as const;
const LEVEL_UP_COMP_H = [lane(28, -58, 32, 4, 0.7, 2)] as const;
const GEM_SPARKLES: readonly RisingLane[] = [
  lane(-52, -6, 38, -5, 0.72, 0), lane(52, -10, 42, 5, 0.7, 2), lane(-36, -64, 36, -4, 0.66, 1),
  lane(36, -68, 40, 4, 0.66, 0), lane(-12, -82, 34, 4, 0.6, 2), lane(14, -80, 36, -4, 0.58, 1),
];
const GEM_HEARTS = [lane(-44, -46, 36, -4, 0.68, 3), lane(44, -44, 34, 4, 0.64, 3)] as const;
const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
function envelopeAlpha(elapsed: number, reducedMotion: boolean): number {
  const remaining = OVERWORLD_HEAL_BURST_TICKS - elapsed;
  if (reducedMotion)
    return remaining >= REDUCED_FADE_TICKS ? 1 : clamp01(remaining / REDUCED_FADE_TICKS);
  const fadeOut = elapsed < FADE_OUT_START
    ? 1 : clamp01(remaining / (OVERWORLD_HEAL_BURST_TICKS - FADE_OUT_START));
  return clamp01((elapsed + 1) / 5) * fadeOut;
}

function pushRising(
  out: HealBurstParticle[], sprite: "sparkle" | "heart", anchor: Point,
  lanes: readonly RisingLane[], tints: readonly number[], elapsed: number,
  env: number, reducedMotion: boolean, anchorIndex: number,
): void {
  const cy = anchor.y - BODY_CENTER_OFFSET_Y;
  const p = elapsed / OVERWORLD_HEAL_BURST_TICKS;
  const isSparkle = sprite === "sparkle";
  for (let i = 0; i < lanes.length; i += 1) {
    const ln = lanes[i];
    if (ln === undefined) continue;
    const tint = tints[ln.tintIndex % tints.length] ?? tints[0] ?? 0x9be8be;
    if (reducedMotion) {
      out.push({
        sprite, x: anchor.x + ln.dx, y: cy + ln.dy - ln.rise * 0.35,
        scale: ln.scale, alpha: 0.88 * env, tint, rotation: 0,
      });
      continue;
    }
    const wave = isSparkle
      ? 0.88 + 0.12 * Math.sin(elapsed * 0.32 + i * 2.1 + anchorIndex)
      : 0.92 + 0.1 * Math.sin(p * Math.PI);
    const swayPhase = p * Math.PI * (isSparkle ? 2 : 1.6) + i * 1.9 + anchorIndex * 0.9;
    const rot = isSparkle
      ? (i % 2 === 0 ? 1 : -1) * 0.14 * Math.sin(elapsed * 0.15 + i + anchorIndex)
      : (i === 0 ? -0.1 : 0.1) + Math.sin(elapsed * 0.14 + i + anchorIndex) * 0.08;
    out.push({
      sprite, x: anchor.x + ln.dx + Math.sin(swayPhase) * ln.sway,
      y: cy + ln.dy - p * ln.rise, scale: ln.scale * wave, alpha: 0.95 * env, tint, rotation: rot,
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
    alpha: (reducedMotion ? 0.44 : 0.58 * (1 - ringP * 0.52)) * env, tint: ringTint, rotation: 0,
  });
}

function pushPuzzleSolve(
  out: HealBurstParticle[], anchor: Point, tints: readonly number[],
  elapsed: number, env: number, reducedMotion: boolean,
): void {
  const cy = anchor.y - BODY_CENTER_OFFSET_Y;
  const p = elapsed / OVERWORLD_HEAL_BURST_TICKS;
  const ringP = clamp01(elapsed / 38); const ease = 1 - (1 - ringP) * (1 - ringP);
  const aqua = tints[0] ?? 0x9fd8ff;
  out.push({
    sprite: "softGlow", x: anchor.x, y: cy + 10,
    scale: reducedMotion ? 0.88 : 0.76 + 0.2 * Math.sin(p * Math.PI),
    alpha: (reducedMotion ? 0.16 : 0.18) * env, tint: tints[2] ?? 0xffe97a, rotation: 0,
  }, {
    sprite: "energyRing", x: anchor.x, y: cy + 16,
    scale: reducedMotion ? 1.12 : 0.78 + ease * 0.76,
    alpha: (reducedMotion ? 0.54 : 0.72 * (1 - ringP * 0.42)) * env, tint: aqua, rotation: 0,
  }, {
    sprite: "energyRing", x: anchor.x, y: cy + 16,
    scale: reducedMotion ? 0.64 : 0.42 + ease * 0.4,
    alpha: (reducedMotion ? 0.66 : 0.88 * (1 - ringP * 0.38)) * env,
    tint: tints[1] ?? 0xd4b6fa, rotation: 0,
  });
  for (let i = 0; i < PUZZLE_SPIRAL_COUNT; i += 1) {
    const base = (i / PUZZLE_SPIRAL_COUNT) * Math.PI * 2;
    const tint = tints[i % tints.length] ?? aqua;
    const angle = reducedMotion ? base : base + p * Math.PI * 0.9;
    const wave = reducedMotion ? 1 : 0.9 + 0.1 * Math.sin(elapsed * 0.34 + i * 1.4);
    out.push({
      sprite: "sparkle", x: anchor.x + Math.cos(angle) * (reducedMotion ? 62 : 60 + p * 12),
      y: (reducedMotion ? cy - 104 : cy - 100 - p * 22) + Math.sin(angle) * 12,
      scale: reducedMotion ? 0.78 : (0.76 + (i % 2) * 0.08) * wave,
      alpha: (reducedMotion ? 0.96 : 0.98) * env, tint,
      rotation: reducedMotion ? 0 : (i % 2 === 0 ? 1 : -1) * 0.16 * Math.sin(elapsed * 0.28 + i),
    });
  }
}

function pushLevelUp(
  out: HealBurstParticle[], anchors: readonly Point[], tints: readonly number[],
  elapsed: number, env: number, reducedMotion: boolean,
): void {
  const count = Math.min(MAX_HEAL_ANCHORS, anchors.length);
  const p = elapsed / OVERWORLD_HEAL_BURST_TICKS;
  const ringP = clamp01(elapsed / 38); const ease = 1 - (1 - ringP) * (1 - ringP);
  const gold = tints[0] ?? 0xffe878; const warmGold = tints[1] ?? 0xffc668;
  for (let a = 0; a < count; a += 1) {
    const anchor = anchors[a]; if (anchor === undefined) continue;
    if (a > 0) {
      pushAuraAndRing(out, anchor, gold, warmGold, elapsed, env, reducedMotion);
      pushRising(out, "sparkle", anchor, RIBBON_COMP_SPARKLES, tints, elapsed, env,
        reducedMotion, a);
      pushRising(out, "heart", anchor, LEVEL_UP_COMP_H, tints, elapsed, env, reducedMotion, a);
      continue;
    }
    const cy = anchor.y - BODY_CENTER_OFFSET_Y;
    pushAuraAndRing(out, anchor, gold, gold, elapsed, env, reducedMotion);
    out.push({
      sprite: "energyRing", x: anchor.x, y: reducedMotion ? cy + 4 : cy + 12 - ease * 14,
      scale: reducedMotion ? 0.64 : 0.42 + ease * 0.44, tint: warmGold, rotation: 0,
      alpha: (reducedMotion ? 0.56 : 0.78 * (1 - ringP * 0.44)) * env,
    });
    for (let i = 0; i < LEVEL_UP_SPIRAL_COUNT; i += 1) {
      const base = (i / LEVEL_UP_SPIRAL_COUNT) * Math.PI * 2 + Math.PI * 0.25;
      const tint = tints[(i + 1) % tints.length] ?? warmGold;
      const angle = reducedMotion ? base : base + p * Math.PI * 0.85;
      const wave = reducedMotion ? 1 : 0.9 + 0.1 * Math.sin(elapsed * 0.34 + i * 1.6);
      out.push({
        sprite: "sparkle", x: anchor.x + Math.cos(angle) * (reducedMotion ? 58 : 54 + p * 14),
        y: (reducedMotion ? cy - 88 : cy - 78 - p * 28) + Math.sin(angle) * 14,
        scale: (reducedMotion ? 0.74 : 0.72 + (i % 2) * 0.08) * wave,
        alpha: (reducedMotion ? 0.94 : 0.96) * env, tint,
        rotation: reducedMotion ? 0 : (i % 2 === 0 ? 1 : -1) * 0.16 * Math.sin(elapsed * 0.26 + i),
      });
    }
    pushRising(out, "heart", anchor, LEVEL_UP_HEARTS, tints, elapsed, env, reducedMotion, 0);
  }
}
/** Pure overworld healing, celebration & affection burst evaluator with Reduced Motion parity. */
export function computeOverworldHealBurst(
  anchors: readonly Point[], elapsedTicks: number, kind: HealBurstKind, reducedMotion = false,
): HealBurstParticle[] {
  if (!Number.isFinite(elapsedTicks) || elapsedTicks < 0 || anchors.length === 0) return [];
  const out: HealBurstParticle[] = [];
  if (isAffectionBurstKind(kind) || isToolBurstKind(kind)) {
    const first = anchors[0];
    if (first === undefined) return out;
    if (isAffectionBurstKind(kind)) {
      emitAffectionBurst(out, first, elapsedTicks, kind, reducedMotion);
    } else emitToolBurst(out, first, elapsedTicks, kind, reducedMotion);
    return out;
  }
  if (elapsedTicks >= OVERWORLD_HEAL_BURST_TICKS) return [];
  const env = envelopeAlpha(elapsedTicks, reducedMotion); const tints = HEAL_BURST_TINTS[kind];
  if (kind === "level-up") {
    pushLevelUp(out, anchors, tints, elapsedTicks, env, reducedMotion); return out;
  }
  if (kind === "rest-heal" || kind === "ribbon-earned") {
    const count = Math.min(MAX_HEAL_ANCHORS, anchors.length);
    for (let a = 0; a < count; a += 1) {
      const anchor = anchors[a]; if (anchor === undefined) continue;
      const isRest = kind === "rest-heal";
      const glow = isRest ? (tints[1] ?? 0xffe97a) : (tints[0] ?? 0xffe478);
      const ring = isRest ? (a % 2 === 0 ? (tints[0] ?? 0x9be8be) : glow) : glow;
      pushAuraAndRing(out, anchor, glow, ring, elapsedTicks, env, reducedMotion);
      const sparkles = isRest ? REST_SPARKLES
        : (a === 0 ? RIBBON_FAE_SPARKLES : RIBBON_COMP_SPARKLES);
      const hearts = isRest ? REST_HEARTS : (a === 0 ? RIBBON_FAE_HEARTS : RIBBON_COMP_HEARTS);
      pushRising(out, "sparkle", anchor, sparkles, tints, elapsedTicks, env, reducedMotion, a);
      pushRising(out, "heart", anchor, hearts, tints, elapsedTicks, env, reducedMotion, a);
    }
    return out;
  }
  const fae = anchors[0]; if (fae === undefined) return [];
  if (kind === "camp-recover") {
    pushAuraAndRing(out, fae, tints[0] ?? 0x8be2a8, tints[2] ?? 0xc8f7dc, elapsedTicks, env,
      reducedMotion);
    pushRising(out, "sparkle", fae, RECOVER_SPARKLES, tints, elapsedTicks, env, reducedMotion, 0);
  } else if (kind === "camp-snack") {
    pushAuraAndRing(out, fae, tints[0] ?? 0xffd97d, null, elapsedTicks, env, reducedMotion);
    pushRising(out, "heart", fae, SNACK_HEARTS, tints, elapsedTicks, env, reducedMotion, 0);
    pushRising(out, "sparkle", fae, SNACK_SPARKLES, tints, elapsedTicks, env, reducedMotion, 0);
  } else if (kind === "puzzle-solve") {
    pushPuzzleSolve(out, fae, tints, elapsedTicks, env, reducedMotion);
  } else {
    pushAuraAndRing(out, fae, tints[1] ?? 0xfff5c4, tints[0] ?? 0xffe97a, elapsedTicks, env,
      reducedMotion);
    pushRising(out, "sparkle", fae, GEM_SPARKLES, tints, elapsedTicks, env, reducedMotion, 0);
    pushRising(out, "heart", fae, GEM_HEARTS, tints, elapsedTicks, env, reducedMotion, 0);
  }
  return out;
}
