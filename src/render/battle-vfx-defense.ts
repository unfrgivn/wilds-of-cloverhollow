import type { Battle } from "../core";
import type {
  BattleVfxAnchor, BattleVfxBlend, BattleVfxParticle, BattleVfxTexture,
} from "./battle-vfx";

export type BattleDefenseVfxKind =
  | "lucky-dodge" | "counter-bell" | "treat-saver"
  | "revive" | "bubble-block" | "encore-sparkle" | "shield-up";

export const DEFENSE_VFX_TINTS: Readonly<Record<BattleDefenseVfxKind, readonly number[]>> = {
  "lucky-dodge": [0x9be8be, 0x8be2f7, 0xffe97a, 0xd8fff0],
  "counter-bell": [0xffe066, 0xffb84d, 0xffa6c4, 0xfff5c4],
  "treat-saver": [0x9be8be, 0xffe478, 0xffb8cf, 0xd4f7ff],
  revive: [0x8ee0a8, 0xffe478, 0xc8f7dc, 0xffa8c8, 0xfff5c4],
  "bubble-block": [0x9fd8ff, 0xd4b6fa, 0xb8f4e8, 0xfff5ff],
  "encore-sparkle": [0xffe478, 0xff9ec4, 0xffc668, 0xd4b6fa, 0xfff5c4],
  "shield-up": [0x8ee0a8, 0x9fd8ff, 0xffe478, 0xd8fff0],
};

const DEFENSE_VFX_TICKS = 28; const DEFENSE_FADE_START = 20;
const COUNTER_BELL_RE = /Counter Bell/i;
const TREAT_SAVER_RE = /Treat Saver/i;
const REVIVE_TEA_RE = /Clover Wake-Up Tea/i;
const BUBBLE_BLOCK_RE = /\bBubble\s+(?:Block|Guard|Shield|Charm)\b/i;
const ENCORE_SPARKLE_RE = /\bEncore\s+(?:Ribbon|Sparkle)\b/i;
const SHIELD_UP_RE = /\bshield\b/i;
type DefenseBattleSlice = Pick<
  Battle, "phase" | "phaseTicks" | "lastGrade" | "message" | "statuses" | "greatStreak"
> & { command?: Battle["command"]; shieldActive?: boolean };
type DefenseCtx = {
  vfx: BattleVfxParticle[]; phaseTicks: number; u: number; easeOut: number;
  tick: number; fade: number; reducedMotion: boolean;
};

function clamp01(value: number): number { return Math.max(0, Math.min(1, value)); }

function pushDefense(
  vfx: BattleVfxParticle[], texture: BattleVfxTexture, blend: BattleVfxBlend,
  anchor: BattleVfxAnchor, offsetX: number, offsetY: number, scaleX: number, scaleY: number,
  rotation: number, alpha: number, tint: number,
): void {
  vfx.push({ texture, blend, anchor, offsetX, offsetY, scaleX, scaleY, rotation, alpha, tint });
}

function pushGlow(
  ctx: DefenseCtx, anchor: BattleVfxAnchor, offsetY: number,
  rmScale: readonly [number, number], base: readonly [number, number],
  grow: readonly [number, number], rmAlpha: number, baseAlpha: number, tint: number,
): void {
  const { vfx, u, easeOut, fade, reducedMotion } = ctx;
  const sx = reducedMotion ? rmScale[0] : base[0] + easeOut * grow[0];
  const sy = reducedMotion ? rmScale[1] : base[1] + easeOut * grow[1];
  const alpha = (reducedMotion ? rmAlpha : baseAlpha * (1 - u * 0.25)) * fade;
  pushDefense(vfx, "softGlow", "add", anchor, 0, offsetY, sx, sy, 0, alpha, tint);
}

function pushRing(
  ctx: DefenseCtx, anchor: BattleVfxAnchor, offsetY: number, scale: number, ratioY: number,
  rotRate: number, alpha: number, tint: number,
): void {
  pushDefense(
    ctx.vfx, "energyRing", "normal", anchor, 0, offsetY, scale, scale * ratioY,
    ctx.reducedMotion ? 0 : ctx.phaseTicks * rotRate, alpha * ctx.fade, tint,
  );
}

function emitAscendingSparkles(
  ctx: DefenseCtx, slots: readonly (readonly [number, number])[],
  tints: readonly number[], lift: number,
): void {
  const { vfx, u, tick, fade, reducedMotion } = ctx;
  for (let i = 0; i < slots.length; i += 1) {
    const [bx, by] = slots[i] ?? [0, -32];
    const ox = reducedMotion ? bx : bx + Math.sin(u * Math.PI * 2 + i * 1.4) * 5;
    const oy = reducedMotion ? by : by - u * lift;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.3 + i * 1.4);
    const sc = reducedMotion ? 0.72 + (i % 2) * 0.1 : 0.65 + (i % 2) * 0.12 + twinkle * 0.14;
    pushDefense(
      vfx, "sparkle", "normal", "fae", ox, oy, sc, sc,
      reducedMotion ? 0 : tick * 0.09 + i * 0.75,
      (reducedMotion ? 0.92 : 0.88 + twinkle * 0.12) * fade, tints[i % tints.length] ?? 0x9be8be,
    );
  }
}

/**
 * Classifies Lucky Dodge, Counter-Bell, Bubble Block, Encore Ribbon Sparkle,
 * Treat-Saver, or Wake-Up Tea revival stage VFX strictly within `[0, 28)`.
 */
export function classifyDefenseVfx(battle: DefenseBattleSlice): readonly BattleDefenseVfxKind[] {
  if (battle.phaseTicks < 0 || battle.phaseTicks >= DEFENSE_VFX_TICKS) return [];
  const hasEncoreSparkle =
    (battle.lastGrade === "great" && (battle.greatStreak ?? 0) > 0) ||
    ENCORE_SPARKLE_RE.test(battle.message);
  if (battle.phase === "burstResult") {
    const kinds: BattleDefenseVfxKind[] = [];
    if (battle.lastGrade === "great") {
      kinds.push("lucky-dodge");
      if (COUNTER_BELL_RE.test(battle.message)) kinds.push("counter-bell");
    }
    if ((battle.statuses?.bubbled ?? 0) > 0 || BUBBLE_BLOCK_RE.test(battle.message)) {
      kinds.push("bubble-block");
    }
    if (hasEncoreSparkle) kinds.push("encore-sparkle");
    return kinds;
  }
  if (battle.phase === "result") {
    const kinds: BattleDefenseVfxKind[] = [];
    if (TREAT_SAVER_RE.test(battle.message)) kinds.push("treat-saver");
    if (REVIVE_TEA_RE.test(battle.message)) kinds.push("revive");
    if (hasEncoreSparkle) kinds.push("encore-sparkle");
    if (
      battle.command === "skill:clover-shield" ||
      (battle.shieldActive === true && SHIELD_UP_RE.test(battle.message))
    ) kinds.push("shield-up");
    return kinds;
  }
  return [];
}

function emitLuckyDodge(ctx: DefenseCtx): void {
  const { u, easeOut, reducedMotion } = ctx;
  const tints = DEFENSE_VFX_TINTS["lucky-dodge"];
  pushGlow(ctx, "fae", -8, [1.56, 1.44], [1.32, 1.22], [0.42, 0.36], 0.36, 0.42, tints[3] ?? 0);
  pushRing(
    ctx, "fae", -6, reducedMotion ? 1.54 : 0.96 + easeOut * 1.06, 0.88, 0.045,
    reducedMotion ? 0.86 : (1 - u * 0.26) * 0.96, tints[0] ?? 0x9be8be,
  );
  emitAscendingSparkles(ctx, [[-58, -42], [60, -38], [-50, 12], [52, 14], [0, -68]], tints, 20);
}

function emitCounterBell(ctx: DefenseCtx): void {
  const { vfx, u, easeOut, tick, fade, reducedMotion } = ctx;
  const tints = DEFENSE_VFX_TINTS["counter-bell"];
  pushGlow(ctx, "critter", -14, [1.96, 1.78], [1.62, 1.48], [0.62, 0.54], 0.44, 0.54, 0xfff5c4);
  pushRing(
    ctx, "critter", -12, reducedMotion ? 1.56 : 1.05 + easeOut * 1.18, 0.86, 0.05,
    reducedMotion ? 0.94 : (1 - u * 0.2) * 1.0, tints[0] ?? 0xffe066,
  );
  pushRing(
    ctx, "critter", -12, reducedMotion ? 2.12 : 1.48 + easeOut * 1.48, 0.86, -0.04,
    reducedMotion ? 0.82 : (1 - u * 0.3) * 0.92, tints[1] ?? 0xffb84d,
  );
  for (let i = 0; i < 5; i += 1) {
    const base = -Math.PI * 0.5 + (i / 5) * Math.PI * 2;
    const angle = reducedMotion ? base : base + u * 0.72;
    const rx = reducedMotion ? 92 : 74 + easeOut * 38;
    const ry = reducedMotion ? 74 : 60 + easeOut * 30;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.32 + i * 1.3);
    const sc = reducedMotion ? 0.84 + (i % 2) * 0.14 : 0.76 + (i % 2) * 0.14 + twinkle * 0.14;
    pushDefense(
      vfx, "sparkle", "normal", "critter", Math.cos(angle) * rx, -14 + Math.sin(angle) * ry,
      sc, sc, reducedMotion ? 0 : tick * 0.1 + i * 0.75,
      (reducedMotion ? 0.96 : 0.92 + twinkle * 0.08) * fade, tints[i % tints.length] ?? 0xffe066,
    );
  }
}

function emitTreatSaver(ctx: DefenseCtx): void {
  const { vfx, u, tick, fade, reducedMotion } = ctx;
  const tints = DEFENSE_VFX_TINTS["treat-saver"];
  pushGlow(ctx, "fae", -18, [1.68, 1.56], [1.46, 1.36], [0.42, 0.38], 0.42, 0.48, tints[0] ?? 0);
  emitAscendingSparkles(ctx, [[-56, -50], [58, -46], [-48, 2], [50, 0]], tints, 20);
  const hs = reducedMotion ? 0.86 : 0.78 + Math.sin(u * Math.PI) * 0.16;
  pushDefense(
    vfx, "heart", "normal", "fae", 0, reducedMotion ? -156 : -146 - u * 18, hs, hs,
    reducedMotion ? 0 : Math.sin(tick * 0.16) * 0.14, 0.98 * fade, tints[2] ?? 0xffb8cf,
  );
}

function emitRevive(ctx: DefenseCtx): void {
  const { vfx, u, easeOut, tick, fade, reducedMotion } = ctx;
  const tints = DEFENSE_VFX_TINTS.revive;
  pushGlow(ctx, "fae", -22, [1.86, 1.72], [1.54, 1.42], [0.56, 0.5], 0.44, 0.52, tints[0] ?? 0);
  pushRing(
    ctx, "fae", reducedMotion ? -14 : -6 - easeOut * 18,
    reducedMotion ? 1.48 : 0.96 + easeOut * 1.12, 0.84, 0.045,
    reducedMotion ? 0.9 : (1 - u * 0.22) * 0.96, tints[0] ?? 0x8ee0a8,
  );
  pushRing(
    ctx, "fae", reducedMotion ? -26 : -14 - easeOut * 26,
    reducedMotion ? 2.04 : 1.38 + easeOut * 1.44, 0.84, -0.04,
    reducedMotion ? 0.8 : (1 - u * 0.3) * 0.9, tints[1] ?? 0xffe478,
  );
  emitAscendingSparkles(ctx, [[-68, -46], [68, -42], [-54, 14], [56, 12]], tints, 24);
  const hearts: readonly (readonly [number, number, number])[] = [
    [-38, -148, tints[3] ?? 0xffa8c8],
    [38, -156, tints[1] ?? 0xffe478],
  ];
  for (let i = 0; i < hearts.length; i += 1) {
    const [hx, hy, htint] = hearts[i] ?? [0, -150, 0xffa8c8];
    const hs = reducedMotion ? 0.86 : 0.78 + Math.sin(u * Math.PI + i * 0.7) * 0.14;
    pushDefense(
      vfx, "heart", "normal", "fae", hx, reducedMotion ? hy - 8 : hy - u * 20, hs, hs,
      reducedMotion ? 0 : Math.sin(tick * 0.16 + i * 1.2) * 0.14, 0.96 * fade, htint,
    );
  }
}

function emitBubbleBlock(ctx: DefenseCtx): void {
  const { u, easeOut, reducedMotion } = ctx; const tints = DEFENSE_VFX_TINTS["bubble-block"];
  pushGlow(ctx, "fae", -18, [1.62, 1.5], [1.34, 1.24], [0.46, 0.42], 0.38, 0.46, tints[0] ?? 0);
  pushRing(ctx, "fae", -14, reducedMotion ? 1.62 : 0.94 + easeOut * 1.18, 0.92, -0.04,
    reducedMotion ? 0.88 : (1 - u * 0.24) * 0.96, tints[1] ?? 0xd4b6fa);
  emitAscendingSparkles(ctx, [[-60, -48], [62, -44], [-52, 8], [54, 10]], tints, 18);
}

function emitEncoreSparkle(ctx: DefenseCtx): void {
  const { vfx, u, easeOut, tick, fade, reducedMotion } = ctx;
  const tints = DEFENSE_VFX_TINTS["encore-sparkle"];
  pushGlow(ctx, "fae", -20, [1.74, 1.6], [1.46, 1.34], [0.48, 0.44], 0.42, 0.5, tints[0] ?? 0);
  pushRing(ctx, "fae", -16, reducedMotion ? 1.68 : 1.0 + easeOut * 1.24, 0.86, 0.05,
    reducedMotion ? 0.9 : (1 - u * 0.22) * 0.98, tints[1] ?? 0xff9ec4);
  emitAscendingSparkles(ctx, [[-62, -52], [64, -48], [-52, 10], [54, 8]], tints, 22);
  const hs = reducedMotion ? 0.88 : 0.8 + Math.sin(u * Math.PI) * 0.16;
  pushDefense(vfx, "heart", "normal", "fae", 0, reducedMotion ? -156 : -146 - u * 20, hs, hs,
    reducedMotion ? 0 : Math.sin(tick * 0.16) * 0.14, 0.98 * fade, tints[1] ?? 0xff9ec4);
}

function emitShieldUp(ctx: DefenseCtx): void {
  const { u, easeOut, reducedMotion } = ctx; const tints = DEFENSE_VFX_TINTS["shield-up"];
  pushGlow(ctx, "fae", -20, [1.72, 1.62], [1.4, 1.32], [0.5, 0.46], 0.42, 0.5, tints[0] ?? 0);
  pushRing(ctx, "fae", -16, reducedMotion ? 1.72 : 0.98 + easeOut * 1.26, 0.94, 0.045,
    reducedMotion ? 0.9 : (1 - u * 0.22) * 0.98, tints[1] ?? 0x9fd8ff);
  emitAscendingSparkles(ctx, [[-64, -52], [66, -48], [-54, 10], [56, 12]], tints, 20);
}

/** Emits face-unobstructing watercolor VFX for battle defense, charm pins, shields & revival. */
export function emitBattleDefenseVfx(
  vfx: BattleVfxParticle[], battle: DefenseBattleSlice, tick: number, reducedMotion = false,
): void {
  const kinds = classifyDefenseVfx(battle);
  if (kinds.length === 0) return;
  const fade = battle.phaseTicks < DEFENSE_FADE_START
    ? 1 : clamp01((DEFENSE_VFX_TICKS - battle.phaseTicks) / (DEFENSE_VFX_TICKS - 19));
  if (fade <= 0.01) return;
  const u = clamp01(battle.phaseTicks / (DEFENSE_VFX_TICKS - 1));
  const phaseTicks = battle.phaseTicks;
  const ctx: DefenseCtx = {
    vfx, phaseTicks, u, easeOut: 1 - (1 - u) * (1 - u), tick, fade, reducedMotion,
  };
  for (const kind of kinds) {
    if (kind === "lucky-dodge") emitLuckyDodge(ctx);
    else if (kind === "counter-bell") emitCounterBell(ctx);
    else if (kind === "treat-saver") emitTreatSaver(ctx);
    else if (kind === "revive") emitRevive(ctx);
    else if (kind === "bubble-block") emitBubbleBlock(ctx);
    else if (kind === "encore-sparkle") emitEncoreSparkle(ctx);
    else emitShieldUp(ctx);
  }
}
