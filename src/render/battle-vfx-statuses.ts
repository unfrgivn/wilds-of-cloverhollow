import type { Battle, BattleStatusId } from "../core";
import type { BattleVfxParticle } from "./battle-vfx";
import { pushVfx } from "./battle-vfx-openers";

export {
  AMBUSH_VFX_TINTS,
  emitAmbushVfx,
  emitBattleMissVfx,
  emitFirstStrikeVfx,
  FIRST_STRIKE_VFX_TINTS,
  MISS_VFX_TINTS,
} from "./battle-vfx-openers";

export const STATUS_VFX_TINTS: Readonly<Record<BattleStatusId, readonly number[]>> = {
  sleepy: [0xa684e4, 0xcab2ff, 0xe8e0ff],
  tangled: [0xe86b58, 0xffb38a, 0x5ad4a4],
  bubbled: [0x6cc4e4, 0xa8ecff, 0xffb8dc],
  giddy: [0xffcf4d, 0xe8709a, 0xffa6c6],
  distracted: [0xf4c43f, 0xffe26b, 0xffa93d],
};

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
  vfx: BattleVfxParticle[], battle: Pick<Battle, "statuses" | "phase">,
  tick: number, reducedMotion = false,
): void {
  if (battle.phase === "soothed" || battle.phase === "reward" ||
    battle.phase === "rest" || battle.phase === "run") return;
  const statuses = battle.statuses;
  if (statuses === undefined) return;
  if ((statuses.sleepy ?? 0) > 0) emitSleepyStatus(vfx, tick, reducedMotion);
  if ((statuses.tangled ?? 0) > 0) emitTangledStatus(vfx, tick, reducedMotion);
  if ((statuses.bubbled ?? 0) > 0) emitBubbledStatus(vfx, tick, reducedMotion);
  if ((statuses.giddy ?? 0) > 0) emitGiddyStatus(vfx, tick, reducedMotion);
  if ((statuses.distracted ?? 0) > 0) emitDistractedStatus(vfx, tick, reducedMotion);
}
