import type { ActiveSkillView, Battle, BattleView, SkillVfxStyle } from "../core";
import { composePose, type MotionPose } from "./motion";
import type {
  BattleVfxAnchor, BattleVfxBlend, BattleVfxParticle, BattleVfxTexture,
} from "./battle-vfx";
import {
  emitTier3UltimateVfx, isTier3SkillId, TIER3_SIGNATURE_SKILL_IDS, TIER3_SKILL_PALETTES,
  type Tier3SkillId,
} from "./battle-skill-vfx-tier3";

export {
  emitTier3UltimateVfx, isTier3SkillId, TIER3_SIGNATURE_SKILL_IDS, TIER3_SKILL_PALETTES,
  type Tier3SkillId,
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export const SKILL_VFX_PALETTES: Readonly<Record<SkillVfxStyle, readonly number[]>> = {
  lullaby: [0xd4b6fa, 0xffe07d, 0xebe1ff, 0xfff3b8],
  brush: [0xff9bb0, 0x9be6c8, 0x9ecaf2, 0xffe28a],
  shield: [0x95de8c, 0xffe27a, 0xc9f2be, 0xf6cf4f],
  starlight: [0xffe074, 0xb89ef5, 0x8be3e0, 0xfff4bd],
  pounce: [0xffc292, 0xffe074, 0xffd7b0, 0xf7a872],
  purr: [0xf7a3bc, 0xe8b08a, 0xffd1df, 0xffe2b5],
  yarn: [0xff9ec4, 0xd4b6fa, 0x9de8c8, 0xffd2e5],
  moonbeam: [0xc9b4f7, 0xe4ecff, 0xdfd3ff, 0xf5f7ff],
  bubble: [0x8be2f7, 0xffaad0, 0xcaf3ff, 0xffd4ea],
  skip: [0x7ed9d0, 0xf5f2e6, 0xb2ebe4, 0xd8f6f2],
  wave: [0x6ad6d6, 0xebfaff, 0x9be6ec, 0xcdf6fa],
  net: [0xff9bb8, 0xffdf80, 0x9ce3b4, 0x9acdff, 0xd6b5ff],
  lob: [0xe5a45c, 0xffe074, 0xd48f48, 0xf5cb7a],
  breeze: [0x98e3b8, 0xbbe8ff, 0xcdf5dc, 0xdcf3ff],
  campfire: [0xf7aa5e, 0xffc694, 0xffe074, 0xffb370],
  comet: [0xe3a858, 0xffe274, 0xfff3b8, 0xc792e8],
};

export type LearnedSkillChoreographyInput = {
  battle: Battle;
  view: BattleView | null;
  skill: ActiveSkillView;
  tick: number;
  reducedMotion: boolean;
  fae: MotionPose;
  applyParty: (actorId: string | null, delta: MotionPose) => void;
  vfx: BattleVfxParticle[];
};

type EmitSpec = {
  texture: BattleVfxTexture;
  blend?: BattleVfxBlend;
  anchor: BattleVfxAnchor;
  actorId?: string;
  t?: number;
  offsetX: number;
  offsetY: number;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  alpha: number;
  tint: number;
};

function emit(vfx: BattleVfxParticle[], spec: EmitSpec): void {
  const scale = spec.scale ?? 1;
  const particle: BattleVfxParticle = {
    texture: spec.texture, blend: spec.blend ?? "normal", anchor: spec.anchor,
    offsetX: spec.offsetX, offsetY: spec.offsetY,
    scaleX: spec.scaleX ?? scale, scaleY: spec.scaleY ?? scale,
    rotation: spec.rotation ?? 0, alpha: spec.alpha, tint: spec.tint,
  };
  if (spec.actorId !== undefined) particle.actorId = spec.actorId;
  if (spec.t !== undefined) particle.t = spec.t;
  vfx.push(particle);
}

function offensiveTextureFor(style: SkillVfxStyle): BattleVfxTexture {
  if (style === "lullaby" || style === "moonbeam" || style === "breeze" || style === "wave") {
    return "mistWisp";
  }
  if (style === "brush" || style === "yarn" || style === "net") return "petal";
  if (style === "pounce" || style === "starlight") return "heart";
  return "sparkle";
}

function emitCasterAura(
  vfx: BattleVfxParticle[], anchor: BattleVfxAnchor, actorId: string | undefined,
  palette: readonly number[], tick: number, reducedMotion: boolean,
): void {
  const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.16);
  const tag = actorId === undefined ? {} : { actorId };
  emit(vfx, {
    texture: "softGlow", anchor, ...tag, offsetX: 0, offsetY: -10,
    scaleX: 1.35 + pulse * 0.18, scaleY: 1.4 + pulse * 0.18, rotation: 0,
    alpha: 0.28 + pulse * 0.1, tint: palette[0] ?? 0xffe07d,
  });
  for (let i = 0; i < 3; i += 1) {
    const tint = palette[i % palette.length] ?? 0xffe07d;
    if (reducedMotion) {
      emit(vfx, {
        texture: "sparkle", blend: "add", anchor, ...tag,
        offsetX: (i - 1) * 24, offsetY: -22 - (i % 2) * 16,
        scale: 0.44, rotation: 0, alpha: 0.78, tint,
      });
      continue;
    }
    const cycle = (((tick + i * 12) % 36) + 0.5) / 36;
    emit(vfx, {
      texture: "sparkle", blend: "add", anchor, ...tag,
      offsetX: (i - 1) * 22 + Math.sin(cycle * Math.PI * 2 + i) * 7,
      offsetY: 12 - cycle * 64, scale: 0.36 + (i % 2) * 0.1,
      rotation: cycle * 1.8 + i * 0.6, alpha: 0.88 * Math.sin(cycle * Math.PI), tint,
    });
  }
}

function emitSupportSkillVfx(
  vfx: BattleVfxParticle[], style: SkillVfxStyle, anchor: BattleVfxAnchor,
  actorId: string | undefined, palette: readonly number[],
  phaseTicks: number, tick: number, reducedMotion: boolean,
): void {
  const tag = actorId === undefined ? {} : { actorId };
  const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.14);
  emit(vfx, {
    texture: "softGlow", anchor, ...tag, offsetX: 0, offsetY: -10,
    scaleX: 1.75 + pulse * 0.22, scaleY: 1.8 + pulse * 0.22, rotation: 0,
    alpha: 0.44 + pulse * 0.12, tint: palette[0] ?? 0x95de8c,
  });
  const isWard = style === "shield" || style === "bubble";
  if (isWard) {
    for (let i = 0; i < 2; i += 1) {
      const u = reducedMotion ? 0.32 + i * 0.28 : clamp01((phaseTicks + 4 - i * 6) / 28);
      if (u <= 0 || u >= 1) continue;
      const scale = 0.7 + u * 1.15;
      emit(vfx, {
        texture: "energyRing", blend: "add", anchor, ...tag, offsetX: 0, offsetY: -8,
        scaleX: scale, scaleY: scale * 0.92, rotation: 0,
        alpha: reducedMotion ? 0.74 : (1 - u * 0.55) * 0.9,
        tint: palette[i % palette.length] ?? 0x95de8c,
      });
    }
  }
  const haloTexture: BattleVfxTexture = isWard ? "sparkle" : "heart";
  for (let i = 0; i < 5; i += 1) {
    const tint = palette[i % palette.length] ?? 0xffe074;
    const texture: BattleVfxTexture = i % 2 === 0 ? haloTexture : "sparkle";
    const blend: BattleVfxBlend = texture === "sparkle" ? "add" : "normal";
    if (reducedMotion) {
      emit(vfx, {
        texture, blend, anchor, ...tag, offsetX: (i - 2) * 22,
        offsetY: -28 - (i % 2) * 16, scale: 0.54, rotation: 0, alpha: 0.82, tint,
      });
      continue;
    }
    const su = clamp01((phaseTicks + 10 - i * 2) / 36);
    if (su <= 0 || su >= 1) continue;
    emit(vfx, {
      texture, blend, anchor, ...tag,
      offsetX: (i - 2) * 24 + Math.sin(su * Math.PI * 2 + i) * 8,
      offsetY: 16 - su * 108 - (i % 2) * 14, scale: 0.52 + (i % 3) * 0.08,
      rotation: texture === "heart" ? Math.sin(su * 4 + i) * 0.18 : su * 1.6 + i * 0.5,
      alpha: 0.94 * Math.sin(su * Math.PI), tint,
    });
  }
  if (style === "bubble") {
    for (let i = 0; i < 4; i += 1) {
      const tint = palette[i % palette.length] ?? 0x8be2f7;
      const u = reducedMotion ? 0.2 + i * 0.2 : clamp01((phaseTicks + 8 - i * 3) / 28);
      if (u <= 0 || u >= 1) continue;
      emit(vfx, {
        texture: i % 2 === 0 ? "energyRing" : "sparkle", blend: "add", anchor: "between",
        t: 0.12 + u * 0.8, offsetX: reducedMotion ? 0 : Math.sin(u * 5 + i) * 8,
        offsetY: -Math.sin(u * Math.PI) * 44 + ((i % 2) * 12 - 6),
        scale: i % 2 === 0 ? 0.52 : 0.44, rotation: reducedMotion ? 0 : u * 1.8 + i,
        alpha: reducedMotion ? 0.78 : (1 - u * 0.4) * 0.9, tint,
      });
    }
  }
}

function emitOffenseSkillVfx(
  vfx: BattleVfxParticle[], style: SkillVfxStyle, palette: readonly number[],
  phaseTicks: number, isGreat: boolean, reducedMotion: boolean,
): void {
  const accent = offensiveTextureFor(style);
  const ringCount = isGreat ? 3 : 2;
  for (let i = 0; i < ringCount; i += 1) {
    const u = reducedMotion
      ? 0.24 + (i / Math.max(1, ringCount - 1)) * 0.54
      : clamp01((phaseTicks + 5 - i * 4) / 24);
    if (u <= 0 || u >= 1) continue;
    const scale = 0.5 + u * 1.1;
    emit(vfx, {
      texture: "energyRing", blend: "add", anchor: "between", t: 0.16 + u * 0.76,
      offsetX: 0, offsetY: -Math.sin(u * Math.PI) * 24,
      scaleX: scale * 0.78, scaleY: scale, rotation: 0,
      alpha: reducedMotion ? 0.76 : (1 - u * 0.5) * 0.9,
      tint: palette[i % palette.length] ?? 0xffe074,
    });
  }
  const arcCount = isGreat ? 6 : 4;
  for (let i = 0; i < arcCount; i += 1) {
    const tint = palette[i % palette.length] ?? 0xffe074;
    const texture: BattleVfxTexture = i % 2 === 0 ? accent : "sparkle";
    const u = reducedMotion
      ? 0.14 + (i / Math.max(1, arcCount - 1)) * 0.72
      : clamp01((phaseTicks + 6 - i * 2) / 26);
    if (u <= 0 || u >= 1) continue;
    emit(vfx, {
      texture, blend: texture === "sparkle" ? "add" : "normal", anchor: "between",
      t: 0.12 + u * 0.82, offsetX: reducedMotion ? 0 : Math.sin(u * 6 + i) * 10,
      offsetY: -Math.sin(u * Math.PI) * 46 + ((i % 3) - 1) * 13,
      scale: (0.44 + (i % 3) * 0.08) * (reducedMotion ? 1 : 1 - u * 0.25),
      rotation: reducedMotion ? 0 : u * 2.1 + i * 0.7,
      alpha: reducedMotion ? 0.82 : (1 - u * 0.4) * 0.94, tint,
    });
  }
  const bloomCount = isGreat ? 4 : 2;
  for (let i = 0; i < bloomCount; i += 1) {
    const angle = -Math.PI * 0.85 + (i / Math.max(1, bloomCount - 1)) * Math.PI * 0.7;
    const u = reducedMotion ? 0.55 : clamp01((phaseTicks + 2) / 26);
    const dist = 28 + u * 48;
    emit(vfx, {
      texture: i % 2 === 0 ? accent : "sparkle",
      blend: i % 2 === 0 ? "normal" : "add", anchor: "critter",
      offsetX: Math.cos(angle) * dist, offsetY: Math.sin(angle) * dist * 0.75 - 12,
      scale: 0.48 + (i % 2) * 0.1, rotation: reducedMotion ? 0 : u * 1.6 + i * 0.5,
      alpha: reducedMotion ? 0.78 : (1 - u * 0.65) * 0.9,
      tint: palette[(i + 1) % palette.length] ?? 0xffe074,
    });
  }
}

/**
 * Applies per-character learned skill check & result poses and palette-matched
 * watercolor VFX across all 16 `SkillVfxStyle` flavours. Pure and Pixi-free.
 */
export function applyLearnedSkillChoreography(input: LearnedSkillChoreographyInput): MotionPose {
  const { battle, view, skill, tick, reducedMotion, applyParty, vfx } = input;
  let { fae } = input;
  const applyCaster = (delta: MotionPose): void => {
    if (skill.actorId === "fae") fae = composePose(fae, delta);
    else applyParty(skill.actorId, delta);
  };
  const anchor: BattleVfxAnchor = skill.actorId === "fae" ? "fae" : "party";
  const actorId = skill.actorId === "fae" ? undefined : skill.actorId;
  const palette = SKILL_VFX_PALETTES[skill.vfxStyle];

  if (battle.phase === "check" && battle.check !== null && battle.check.side === "critter") {
    const check = battle.check;
    if (check.kind === "ring") {
      const hop = reducedMotion ? 0 : Math.abs(Math.sin(battle.phaseTicks / 8));
      applyCaster({
        offsetX: reducedMotion ? 10 : 14, offsetY: -6 * hop,
        scaleX: 1 - 0.03 * hop, scaleY: 1 + 0.04 * hop, rotation: 0,
      });
    } else if (check.kind === "charge") {
      const fill = view?.check?.kind === "charge"
        ? view.check.fill : clamp01(check.held / Math.max(1, check.spec.maxTicks));
      applyCaster({
        offsetX: -10 * fill, offsetY: 0,
        scaleX: 1 + 0.03 * fill, scaleY: 1 - 0.02 * fill,
        rotation: reducedMotion ? 0 : -0.15 * fill,
      });
    } else if (check.kind === "chain") {
      const hitPop = check.results.some((res, idx) => {
        if (res !== "hit") return false;
        const age = check.tick - (check.spec.arrivals[idx] ?? -100);
        return age >= -4 && age <= 10;
      });
      const wave = reducedMotion ? 0 : Math.abs(Math.sin(check.tick / 5));
      const lift = reducedMotion ? 0 : wave * 6 + (hitPop ? 6 : 0);
      applyCaster({
        offsetX: 8, offsetY: -lift,
        scaleX: 1 - (hitPop ? 0.04 : 0.02) * wave,
        scaleY: 1 + (hitPop ? 0.06 : 0.03) * wave, rotation: 0,
      });
    } else if (check.kind === "spin-snag") {
      applyCaster({
        offsetX: reducedMotion ? 10 : 10 + Math.sin(tick * 0.25) * 4,
        offsetY: reducedMotion ? 0 : -Math.abs(Math.sin(tick * 0.2)) * 6,
        scaleX: 1, scaleY: 1, rotation: reducedMotion ? 0 : Math.sin(tick * 0.35) * 0.14,
      });
    }
    emitCasterAura(vfx, anchor, actorId, palette, tick, reducedMotion);
    return fae;
  }

  if (battle.phase === "result" && skill.role === "support") {
    const arc = reducedMotion ? 0 : Math.sin(clamp01(battle.phaseTicks / 24) * Math.PI);
    applyCaster({
      offsetX: reducedMotion ? 6 : 6 * arc, offsetY: -8 * arc,
      scaleX: 1 - 0.025 * arc, scaleY: 1 + 0.04 * arc, rotation: 0,
    });
    if (isTier3SkillId(skill.id)) {
      emitTier3UltimateVfx(
        vfx, skill.id, anchor, actorId, battle.phaseTicks, true, tick, reducedMotion,
      );
    } else {
      emitSupportSkillVfx(
        vfx, skill.vfxStyle, anchor, actorId, palette, battle.phaseTicks, tick, reducedMotion,
      );
    }
    return fae;
  }

  if (battle.phase === "result" && skill.role === "offense") {
    const arc = reducedMotion ? 0.45 : Math.sin(clamp01(battle.phaseTicks / 22) * Math.PI);
    applyCaster({
      offsetX: (reducedMotion ? 12 : 20) * arc, offsetY: reducedMotion ? 0 : -12 * arc,
      scaleX: reducedMotion ? 1 : 1 - 0.04 * arc, scaleY: reducedMotion ? 1 : 1 + 0.05 * arc,
      rotation: reducedMotion ? 0 : 0.07 * arc,
    });
    if (battle.lastGrade === "great" || battle.lastGrade === "good") {
      const isGreat = battle.lastGrade === "great";
      if (isTier3SkillId(skill.id)) {
        emitTier3UltimateVfx(
          vfx, skill.id, "critter", undefined, battle.phaseTicks, isGreat, tick, reducedMotion,
        );
      } else {
        emitOffenseSkillVfx(
          vfx, skill.vfxStyle, palette, battle.phaseTicks, isGreat, reducedMotion,
        );
      }
    }
  }
  return fae;
}
