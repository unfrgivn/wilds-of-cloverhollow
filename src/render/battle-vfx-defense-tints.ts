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

export const DEFENSE_VFX_TICKS = 28;

const COUNTER_BELL_RE = /Counter Bell/i;
const TREAT_SAVER_RE = /Treat Saver/i;
const REVIVE_TEA_RE = /Clover Wake-Up Tea/i;
const BUBBLE_BLOCK_RE = /\bBubble\s+(?:Block|Guard|Shield|Charm)\b/i;
const ENCORE_SPARKLE_RE = /\bEncore\s+(?:Ribbon|Sparkle)\b/i;
const SHIELD_UP_RE = /\bshield\b/i;

export type DefenseBattleSlice = Pick<
  Battle, "phase" | "phaseTicks" | "lastGrade" | "message" | "statuses" | "greatStreak"
> & { command?: Battle["command"]; shieldActive?: boolean };

export type DefenseCtx = {
  vfx: BattleVfxParticle[]; phaseTicks: number; u: number; easeOut: number;
  tick: number; fade: number; reducedMotion: boolean;
};

export function clamp01(value: number): number { return Math.max(0, Math.min(1, value)); }

export function pushDefense(
  vfx: BattleVfxParticle[], texture: BattleVfxTexture, blend: BattleVfxBlend,
  anchor: BattleVfxAnchor, offsetX: number, offsetY: number, scaleX: number, scaleY: number,
  rotation: number, alpha: number, tint: number,
): void {
  vfx.push({ texture, blend, anchor, offsetX, offsetY, scaleX, scaleY, rotation, alpha, tint });
}

export function pushGlow(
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

export function pushRing(
  ctx: DefenseCtx, anchor: BattleVfxAnchor, offsetY: number, scale: number, ratioY: number,
  rotRate: number, alpha: number, tint: number,
): void {
  pushDefense(
    ctx.vfx, "energyRing", "normal", anchor, 0, offsetY, scale, scale * ratioY,
    ctx.reducedMotion ? 0 : ctx.phaseTicks * rotRate, alpha * ctx.fade, tint,
  );
}

export function emitAscendingSparkles(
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
