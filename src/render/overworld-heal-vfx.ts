import type { Point } from "../core";
import {
  AFFECTION_BURST_TINTS, emitAffectionBurst, isAffectionBurstKind,
  type OverworldAffectionKind,
} from "./overworld-affection-vfx";
import {
  BODY_CENTER_OFFSET_Y, clamp01, envelopeAlpha, GEM_HEARTS, GEM_SPARKLES, HEAL_BURST_TINTS,
  LEVEL_UP_COMP_H, LEVEL_UP_HEARTS, OVERWORLD_HEAL_BURST_TICKS, pushAuraAndRing, pushRising,
  RECOVER_SPARKLES, REST_HEARTS, REST_SPARKLES, RIBBON_COMP_HEARTS, RIBBON_COMP_SPARKLES,
  RIBBON_FAE_HEARTS, RIBBON_FAE_SPARKLES, SNACK_HEARTS, SNACK_SPARKLES,
  type HealBurstKind, type HealBurstParticle,
} from "./overworld-heal-tints";
import {
  CELEBRATION_COMPANION_ECHO_COUNT, emitToolBurst, isToolBurstKind, MAX_CELEBRATION_COMPANIONS,
  PARTY_CELEBRATION_TOOL_BURSTS, TOOL_BURST_TINTS, type OverworldToolBurstKind,
} from "./overworld-tool-vfx";

export {
  AFFECTION_BURST_TINTS, CELEBRATION_COMPANION_ECHO_COUNT, MAX_CELEBRATION_COMPANIONS,
  PARTY_CELEBRATION_TOOL_BURSTS, TOOL_BURST_TINTS, type OverworldAffectionKind,
  type OverworldToolBurstKind,
};
export {
  HEAL_BURST_TINTS, OVERWORLD_HEAL_BURST_POOL_SIZE, OVERWORLD_HEAL_BURST_TICKS,
  type HealBurstKind, type HealBurstParticle, type HealBurstRenderInfo, type HealBurstSpriteKind,
} from "./overworld-heal-tints";

const MAX_HEAL_ANCHORS = 4; const PUZZLE_SPIRAL_COUNT = 6; const LEVEL_UP_SPIRAL_COUNT = 4;
const GEM_COMP_SPARKLES = RIBBON_COMP_SPARKLES.slice(0, 2);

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
    } else emitToolBurst(out, first, elapsedTicks, kind, reducedMotion, anchors.slice(1));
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
    const compLimit = Math.min(MAX_HEAL_ANCHORS, anchors.length);
    for (let a = 1; a < compLimit; a += 1) {
      const comp = anchors[a]; if (comp === undefined) continue;
      pushRising(out, "sparkle", comp, GEM_COMP_SPARKLES, tints, elapsedTicks, env,
        reducedMotion, a);
      pushRising(out, "heart", comp, LEVEL_UP_COMP_H, tints, elapsedTicks, env,
        reducedMotion, a);
    }
  }
  return out;
}
