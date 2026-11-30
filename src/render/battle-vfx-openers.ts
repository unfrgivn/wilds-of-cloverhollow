import type { Battle, BattleAmbush, FirstStrikeTool } from "../core";
import type { BattleVfxAnchor, BattleVfxParticle, BattleVfxTexture } from "./battle-vfx";

export function clamp01(value: number): number { return Math.max(0, Math.min(1, value)); }

export function pushVfx(
  vfx: BattleVfxParticle[], texture: BattleVfxTexture, anchor: BattleVfxAnchor,
  offsetX: number, offsetY: number, scaleX: number, scaleY: number,
  rotation: number, alpha: number, tint: number,
): void {
  vfx.push({
    texture, blend: "normal", anchor, offsetX, offsetY, scaleX, scaleY, rotation, alpha, tint,
  });
}

export const FIRST_STRIKE_VFX_TINTS: Readonly<Record<FirstStrikeTool, readonly number[]>> = {
  lantern: [0xffe066, 0xffb84d, 0xfff5b8],
  lasso: [0xff9ebb, 0xffd580, 0x9be8be, 0x9fd8ff],
  flute: [0xc6b8f5, 0x9be8be, 0xfff0b8],
};

export const AMBUSH_VFX_TINTS: Readonly<Record<BattleAmbush, readonly number[]>> = {
  player: [0xffe066, 0x9be8be, 0xfff5b8],
  enemy: [0xf47a8b, 0xff9ebb, 0xffcaa4],
};

export const MISS_VFX_TINTS = {
  whiff: [0xe6daf5, 0xf7efe0, 0xcfc4e8],
  dodge: [0x9be8be, 0x9fd8ff, 0xfff3a8],
} as const;

function emitOpeningStarburst(
  vfx: BattleVfxParticle[], anchor: BattleVfxAnchor, palette: readonly number[],
  phaseTicks: number, tick: number, reducedMotion: boolean,
): void {
  if (phaseTicks < 0 || phaseTicks >= 36) return;
  if (reducedMotion) {
    if (phaseTicks >= 28) return;
    pushVfx(vfx, "energyRing", anchor, 0, -10, 1.92, 1.76, 0, 0.88, palette[0] ?? 0xffe066);
    for (let i = 0; i < 4; i += 1) {
      const a = Math.PI * 0.25 + (i / 4) * Math.PI * 2;
      pushVfx(vfx, "sparkle", anchor, Math.cos(a) * 88, -10 + Math.sin(a) * 70, 0.78, 0.78, 0,
        0.94, palette[i % palette.length] ?? 0xffe066);
    }
    return;
  }
  const u = clamp01(phaseTicks / 35);
  const easeOut = 1 - (1 - u) * (1 - u);
  const fade = phaseTicks < 26 ? 1 : clamp01((36 - phaseTicks) / 11);
  if (fade <= 0.01) return;
  const ringScale = 1.32 + easeOut * 1.36;
  pushVfx(vfx, "energyRing", anchor, 0, -10, ringScale, ringScale * 0.9, phaseTicks * 0.04,
    0.98 * fade, palette[0] ?? 0xffe066);
  const dist = 48 + easeOut * 86;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + u * 0.35;
    const twinkle = 0.5 + 0.5 * Math.sin(tick * 0.32 + i * 1.2);
    const s = (0.72 + (i % 2) * 0.16 + twinkle * 0.1) * (1 - u * 0.14);
    pushVfx(vfx, "sparkle", anchor, Math.cos(a) * dist, -10 + Math.sin(a) * dist * 0.82, s, s,
      tick * 0.09 + i * 0.7, (0.9 + twinkle * 0.1) * fade, palette[i % palette.length] ?? 0xffe066);
  }
}

/** Emits a tool-tinted First-Strike starburst on `critter` during `intro` (`phaseTicks < 36`). */
export function emitFirstStrikeVfx(
  vfx: BattleVfxParticle[], battle: Pick<Battle, "firstStrike" | "phase" | "phaseTicks">,
  tick: number, reducedMotion = false,
): void {
  if (battle.phase !== "intro" || battle.firstStrike === undefined) return;
  emitOpeningStarburst(vfx, "critter", FIRST_STRIKE_VFX_TINTS[battle.firstStrike],
    battle.phaseTicks, tick, reducedMotion);
}

/** Emits a directional ambush starburst on `critter` (player) or `fae` (enemy) during `intro`. */
export function emitAmbushVfx(
  vfx: BattleVfxParticle[], battle: Pick<Battle, "ambush" | "phase" | "phaseTicks">,
  tick: number, reducedMotion = false,
): void {
  if (battle.phase !== "intro" || battle.ambush === undefined) return;
  const anchor: BattleVfxAnchor = battle.ambush === "player" ? "critter" : "fae";
  emitOpeningStarburst(vfx, anchor, AMBUSH_VFX_TINTS[battle.ambush],
    battle.phaseTicks, tick, reducedMotion);
}

/**
 * Emits watercolor miss/dodge stage VFX strictly when `battle.lastGrade === "miss"`
 * and `battle.phaseTicks < 24` during `"result"` (lilac-cream whiff puffs past the
 * critter) or `"burstResult"` (aqua-mint expanding ring + celebratory glints on Fae).
 */
export function emitBattleMissVfx(
  vfx: BattleVfxParticle[], battle: Pick<Battle, "phase" | "phaseTicks" | "lastGrade">,
  tick: number, reducedMotion = false,
): void {
  if (
    battle.lastGrade !== "miss" || battle.phaseTicks < 0 || battle.phaseTicks >= 24 ||
    (battle.phase !== "result" && battle.phase !== "burstResult")
  ) return;
  const fade = battle.phaseTicks < 16 ? 1 : clamp01((24 - battle.phaseTicks) / 9);
  if (fade <= 0.01) return;
  const u = clamp01(battle.phaseTicks / 23);
  if (battle.phase === "result") {
    const whiffBases = [[-20, -26], [-2, -42], [14, -56]] as const;
    for (let i = 0; i < whiffBases.length; i += 1) {
      const [bx, by] = whiffBases[i] ?? [0, -40];
      const ox = reducedMotion ? bx + 4 : bx + u * 16 + Math.sin(u * Math.PI * 2 + i * 1.4) * 2;
      const oy = reducedMotion ? by : by - u * 12;
      const sx = 0.72 + (i % 2) * 0.14 + (reducedMotion ? 0 : u * 0.22);
      const sy = 0.36 + (i % 2) * 0.08 + (reducedMotion ? 0 : u * 0.12);
      const rot = reducedMotion ? 0 : -0.18 + i * 0.14 + Math.sin(tick * 0.16 + i) * 0.12;
      pushVfx(vfx, "mistWisp", "critter", ox, oy, sx, sy, rot,
        (0.76 - i * 0.08) * fade, MISS_VFX_TINTS.whiff[i % 3] ?? 0xe6daf5);
    }
    return;
  }
  const easeOut = 1 - (1 - u) * (1 - u);
  const ringScale = reducedMotion ? 1.42 : 0.92 + easeOut * 0.96;
  pushVfx(vfx, "energyRing", "fae", 0, -44, ringScale, ringScale * 0.88,
    reducedMotion ? 0 : battle.phaseTicks * 0.05, (reducedMotion ? 0.84 : 0.92) * fade,
    MISS_VFX_TINTS.dodge[0]);
  const glints = [[-1, 30, -64], [1, 34, -46], [-1, 30, -28]] as const;
  for (let i = 0; i < glints.length; i += 1) {
    const [side, rx, by] = glints[i] ?? [1, 32, -46];
    const ox = side * (reducedMotion ? rx + 4 : rx + u * 10);
    const oy = reducedMotion ? by : by - u * 6;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.3 + i * 1.4);
    const sc = reducedMotion ? 0.68 : 0.58 + (i % 2) * 0.12 + twinkle * 0.14;
    pushVfx(
      vfx, "sparkle", "fae", ox, oy, sc, sc, reducedMotion ? 0 : tick * 0.08 + i * 0.8,
      (reducedMotion ? 0.9 : 0.86 + twinkle * 0.14) * fade,
      MISS_VFX_TINTS.dodge[i % 3] ?? 0x9be8be,
    );
  }
}
