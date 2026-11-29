import type { Battle, BattleAmbush, BattleStatusId, FirstStrikeTool } from "../core";
import type { BattleVfxAnchor, BattleVfxParticle, BattleVfxTexture } from "./battle-vfx";

function clamp01(value: number): number { return Math.max(0, Math.min(1, value)); }

function pushVfx(
  vfx: BattleVfxParticle[], texture: BattleVfxTexture, anchor: BattleVfxAnchor,
  offsetX: number, offsetY: number, scaleX: number, scaleY: number,
  rotation: number, alpha: number, tint: number,
): void {
  vfx.push({
    texture, blend: "normal", anchor, offsetX, offsetY, scaleX, scaleY, rotation, alpha, tint,
  });
}

export const STATUS_VFX_TINTS: Readonly<Record<BattleStatusId, readonly number[]>> = {
  sleepy: [0xa684e4, 0xcab2ff, 0xe8e0ff],
  tangled: [0xe86b58, 0xffb38a, 0x5ad4a4],
  bubbled: [0x6cc4e4, 0xa8ecff, 0xffb8dc],
  giddy: [0xffcf4d, 0xe8709a, 0xffa6c6],
  distracted: [0xf4c43f, 0xffe26b, 0xffa93d],
};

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

function emitSleepyStatus(vfx: BattleVfxParticle[], tick: number, reducedMotion: boolean): void {
  const tints = STATUS_VFX_TINTS.sleepy;
  const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.12);
  pushVfx(
    vfx, "softGlow", "critter", 0, -86,
    1.24 + pulse * 0.14, 0.68 + pulse * 0.08, 0, 0.42 + pulse * 0.08, tints[0] ?? 0xb89ce8,
  );
  const lanes: readonly number[] = [-48, 2, 50];
  for (let i = 0; i < 3; i += 1) {
    const cycle = reducedMotion ? 0.22 + i * 0.26 : ((tick + i * 16) % 48) / 48;
    const sway = reducedMotion ? 0 : Math.sin(cycle * Math.PI * 2 + i * 1.4) * 7;
    const wave = reducedMotion ? 0.5 : Math.sin(cycle * Math.PI);
    const scale = 0.56 + (i % 2) * 0.12 + wave * 0.1;
    pushVfx(
      vfx, "sparkle", "critter", (lanes[i] ?? 0) + sway, -64 - cycle * 40, scale, scale,
      reducedMotion ? 0 : tick * 0.05 + i * 0.8,
      reducedMotion ? 0.9 : 0.44 + 0.54 * wave,
      tints[(i + 1) % tints.length] ?? 0xd8c6ff,
    );
  }
}

function emitTangledStatus(vfx: BattleVfxParticle[], tick: number, reducedMotion: boolean): void {
  const tints = STATUS_VFX_TINTS.tangled;
  const shiftX = reducedMotion ? 0 : Math.sin(tick * 0.12) * 4;
  const tilt = reducedMotion ? 0 : Math.sin(tick * 0.14) * 0.05;
  pushVfx(
    vfx, "mistWisp", "critter", -8 + shiftX, 8, 1.38, 0.36,
    reducedMotion ? 0 : -0.22 + tilt,
    reducedMotion ? 0.92 : 0.88 + 0.1 * Math.sin(tick * 0.14),
    tints[0] ?? 0xf08c7a,
  );
  pushVfx(
    vfx, "mistWisp", "critter", 8 - shiftX, 16, 1.38, 0.36,
    reducedMotion ? 0 : 0.22 - tilt,
    reducedMotion ? 0.92 : 0.88 + 0.1 * Math.cos(tick * 0.14),
    tints[2] ?? 0x9be8be,
  );
  for (let i = 0; i < 2; i += 1) {
    const side = i === 0 ? -1 : 1;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.24 + i * 1.7);
    const scale = 0.62 + twinkle * 0.16;
    pushVfx(
      vfx, "sparkle", "critter",
      side * 60 + (reducedMotion ? 0 : Math.sin(tick * 0.16 + i * 1.6) * 4),
      8 + i * 10 + (reducedMotion ? 0 : Math.cos(tick * 0.18 + i) * 3),
      scale, scale, reducedMotion ? 0 : tick * 0.07 + i * 0.9,
      0.88 + twinkle * 0.12, tints[i + 1] ?? 0xffcaa4,
    );
  }
}

function emitBubbledStatus(vfx: BattleVfxParticle[], tick: number, reducedMotion: boolean): void {
  const tints = STATUS_VFX_TINTS.bubbled;
  const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.14);
  pushVfx(
    vfx, "softGlow", "fae", 0, -24,
    1.24 + pulse * 0.12, 1.18 + pulse * 0.1, 0, 0.24 + pulse * 0.06, tints[0] ?? 0x7ecce6,
  );
  const bubbles: readonly { x: number; y: number; scale: number }[] = [
    { x: -36, y: -52, scale: 0.35 },
    { x: 38, y: -36, scale: 0.4 },
    { x: -34, y: -24, scale: 0.31 },
  ];
  for (let i = 0; i < bubbles.length; i += 1) {
    const bubble = bubbles[i];
    if (bubble === undefined) continue;
    const driftX = reducedMotion ? 0 : Math.sin(tick * 0.11 + i * 2.1) * 5;
    const driftY = reducedMotion ? 0 : Math.cos(tick * 0.13 + i * 1.9) * 7;
    const shimmer = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.18 + i * 1.4);
    const scale = bubble.scale + shimmer * 0.04;
    pushVfx(
      vfx, "energyRing", "fae", bubble.x + driftX, bubble.y + driftY, scale, scale,
      reducedMotion ? 0 : Math.sin(tick * 0.08 + i) * 0.15,
      reducedMotion ? 0.88 : 0.8 + shimmer * 0.16,
      tints[i % tints.length] ?? 0x7ecce6,
    );
  }
}

function emitGiddyStatus(vfx: BattleVfxParticle[], tick: number, reducedMotion: boolean): void {
  const tints = STATUS_VFX_TINTS.giddy;
  const motes: readonly {
    x: number;
    y: number;
    texture: "heart" | "sparkle";
    tintIndex: number;
  }[] = [
    { x: -38, y: -80, texture: "heart", tintIndex: 1 },
    { x: 44, y: -68, texture: "sparkle", tintIndex: 0 },
    { x: 46, y: -34, texture: "heart", tintIndex: 2 },
  ];
  for (let i = 0; i < motes.length; i += 1) {
    const mote = motes[i];
    if (mote === undefined) continue;
    const swayX = reducedMotion ? 0 : Math.cos(tick * 0.16 + i * 2.1) * 4;
    const bobY = reducedMotion ? 0 : Math.sin(tick * 0.2 + i * 1.7) * 5;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.28 + i * 1.3);
    const scale = (mote.texture === "heart" ? 0.48 : 0.58) + twinkle * 0.14;
    pushVfx(
      vfx, mote.texture, "fae", mote.x + swayX, mote.y + bobY, scale, scale,
      reducedMotion ? 0 : Math.sin(tick * 0.14 + i * 1.1) * 0.2,
      0.86 + twinkle * 0.14, tints[mote.tintIndex] ?? 0xffd866,
    );
  }
}

function emitDistractedStatus(
  vfx: BattleVfxParticle[], tick: number, reducedMotion: boolean,
): void {
  const tints = STATUS_VFX_TINTS.distracted;
  const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.15);
  pushVfx(
    vfx, "softGlow", "critter", 0, -84,
    1.16 + pulse * 0.14, 0.68 + pulse * 0.1, 0, 0.36 + pulse * 0.08, tints[0] ?? 0xf4cd56,
  );
  const orbitPhase = reducedMotion ? 0 : tick * 0.09;
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + orbitPhase;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.26 + i * 1.8);
    const scale = 0.54 + twinkle * 0.18;
    pushVfx(
      vfx, "sparkle", "critter", Math.cos(angle) * 48, -84 + Math.sin(angle) * 11, scale, scale,
      reducedMotion ? 0 : tick * 0.06 + i * 0.9,
      0.86 + twinkle * 0.14, tints[i % tints.length] ?? 0xf4cd56,
    );
  }
}

/**
 * Emits reduced-motion-aware stage VFX for all active Cozy Battle Statuses
 * (`sleepy`, `tangled`, `bubbled`, `giddy`, `distracted`). Emits zero particles
 * during settled/exit phases or when no statuses are active.
 */
export function emitBattleStatusVfx(
  vfx: BattleVfxParticle[],
  battle: Pick<Battle, "statuses" | "phase">,
  tick: number,
  reducedMotion = false,
): void {
  if (
    battle.phase === "soothed" ||
    battle.phase === "reward" ||
    battle.phase === "rest" ||
    battle.phase === "run"
  ) {
    return;
  }
  const statuses = battle.statuses;
  if (statuses === undefined) return;
  if ((statuses.sleepy ?? 0) > 0) emitSleepyStatus(vfx, tick, reducedMotion);
  if ((statuses.tangled ?? 0) > 0) emitTangledStatus(vfx, tick, reducedMotion);
  if ((statuses.bubbled ?? 0) > 0) emitBubbledStatus(vfx, tick, reducedMotion);
  if ((statuses.giddy ?? 0) > 0) emitGiddyStatus(vfx, tick, reducedMotion);
  if ((statuses.distracted ?? 0) > 0) emitDistractedStatus(vfx, tick, reducedMotion);
}

function emitOpeningStarburst(
  vfx: BattleVfxParticle[],
  anchor: BattleVfxAnchor,
  palette: readonly number[],
  phaseTicks: number,
  tick: number,
  reducedMotion: boolean,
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
  vfx: BattleVfxParticle[],
  battle: Pick<Battle, "phase" | "phaseTicks" | "lastGrade">,
  tick: number,
  reducedMotion = false,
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
      pushVfx(
        vfx, "mistWisp", "critter", ox, oy, sx, sy, rot,
        (0.76 - i * 0.08) * fade, MISS_VFX_TINTS.whiff[i % 3] ?? 0xe6daf5,
      );
    }
    return;
  }
  const easeOut = 1 - (1 - u) * (1 - u);
  const ringScale = reducedMotion ? 1.42 : 0.92 + easeOut * 0.96;
  pushVfx(
    vfx, "energyRing", "fae", 0, -44, ringScale, ringScale * 0.88,
    reducedMotion ? 0 : battle.phaseTicks * 0.05, (reducedMotion ? 0.84 : 0.92) * fade,
    MISS_VFX_TINTS.dodge[0],
  );
  const glints = [[-1, 30, -64], [1, 34, -46], [-1, 30, -28]] as const;
  for (let i = 0; i < glints.length; i += 1) {
    const [side, rx, by] = glints[i] ?? [1, 32, -46];
    const ox = side * (reducedMotion ? rx + 4 : rx + u * 10);
    const oy = reducedMotion ? by : by - u * 6;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.3 + i * 1.4);
    const sc = reducedMotion ? 0.68 : 0.58 + (i % 2) * 0.12 + twinkle * 0.14;
    pushVfx(
      vfx, "sparkle", "fae", ox, oy, sc, sc, reducedMotion ? 0 : tick * 0.08 + i * 0.8,
      (reducedMotion ? 0.9 : 0.86 + twinkle * 0.14) * fade, MISS_VFX_TINTS.dodge[i % 3] ?? 0x9be8be,
    );
  }
}
