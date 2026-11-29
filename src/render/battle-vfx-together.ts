import type { Battle } from "../core";
import { composePose, type MotionPose } from "./motion";
import { clamp01, RAINBOW_HEARTS } from "./battle-theater-snack";

export type BattleVfxTexture =
  | "sparkle"
  | "heart"
  | "energyRing"
  | "puff"
  | "petal"
  | "softGlow"
  | "mistWisp"
  | "emoteZzz";
export type BattleVfxTextureKey = BattleVfxTexture;
export type BattleVfxBlend = "normal" | "add";
export type BattleVfxAnchor = "fae" | "critter" | "between" | "party";

export type BattleVfxParticle = {
  texture: BattleVfxTexture;
  blend: BattleVfxBlend;
  anchor: BattleVfxAnchor;
  actorId?: string;
  t?: number;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  alpha: number;
  tint: number;
};

const HEART_SCALES: readonly number[] = [0.56, 0.64, 0.72];

function togetherCheckPose(wave: number): MotionPose {
  return {
    offsetX: 16 * wave,
    offsetY: -18 * wave,
    scaleX: 1 - 0.05 * wave,
    scaleY: 1 + 0.07 * wave,
    rotation: 0.07 * wave,
  };
}

function togetherArcPose(arc: number): MotionPose {
  return {
    offsetX: 20 * arc,
    offsetY: -22 * arc,
    scaleX: 1 - 0.05 * arc,
    scaleY: 1 + 0.08 * arc,
    rotation: 0.08 * arc,
  };
}

export function applyTogetherReady(
  tick: number,
  partyIds: readonly string[],
  fae: MotionPose,
  applyParty: (actorId: string | null, delta: MotionPose) => void,
  vfx: BattleVfxParticle[],
  reducedMotion = false,
): MotionPose {
  const nextFae = reducedMotion
    ? fae
    : composePose(fae, {
        offsetX: 0,
        offsetY: -Math.abs(Math.sin(tick / 10)) * 2.8,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
      });
  if (!reducedMotion) {
    partyIds.forEach((id, idx) => {
      applyParty(id, {
        offsetX: 0,
        offsetY: -Math.abs(Math.sin(tick / 10 + (idx + 1) * 0.7)) * 2.8,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
      });
    });
  }
  const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.14);
  vfx.push({
    texture: "softGlow",
    blend: "normal",
    anchor: "fae",
    offsetX: -10,
    offsetY: 22,
    scaleX: 2.35 + pulse * 0.2,
    scaleY: 0.9 + pulse * 0.12,
    rotation: 0,
    alpha: 0.32 + pulse * 0.1,
    tint: 0xf5ba32,
  });
  const leftSpan = partyIds.length >= 3 ? -128 : -78;
  const rightSpan = 74;
  for (let i = 0; i < 10; i += 1) {
    const frac = i / 9;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.18 + i * 0.9);
    const scale = 0.36 + twinkle * 0.24;
    vfx.push({
      texture: "sparkle",
      blend: "normal",
      anchor: "fae",
      offsetX: leftSpan + (rightSpan - leftSpan) * frac,
      offsetY: 16 - Math.sin(frac * Math.PI) * 52 +
        (reducedMotion ? 0 : Math.sin(tick * 0.15 + i) * 5),
      scaleX: scale,
      scaleY: scale,
      rotation: reducedMotion ? 0 : tick * 0.04 + i * 0.7,
      alpha: 0.78 + twinkle * 0.2,
      tint: i % 2 === 0 ? 0xf5b324 : 0xfff08a,
    });
  }
  return nextFae;
}

export function applyTogetherActive(
  battle: Battle,
  tick: number,
  partyIds: readonly string[],
  faeIn: MotionPose,
  applyParty: (actorId: string | null, delta: MotionPose) => void,
  vfx: BattleVfxParticle[],
  reducedMotion = false,
): MotionPose {
  let fae = faeIn;
  if (reducedMotion) {
    const leanIn: MotionPose = { offsetX: 10, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0 };
    fae = composePose(fae, leanIn);
    for (const id of partyIds) applyParty(id, leanIn);
  } else if (battle.phase === "check") {
    fae = composePose(fae, togetherCheckPose(0.35 + 0.65 * Math.abs(Math.sin(tick / 6))));
    partyIds.forEach((id, idx) => {
      const wave = 0.35 + 0.65 * Math.abs(Math.sin(tick / 6 + (idx + 1) * 0.6));
      applyParty(id, togetherCheckPose(wave));
    });
  } else {
    fae = composePose(fae, togetherArcPose(Math.sin(clamp01(battle.phaseTicks / 24) * Math.PI)));
    partyIds.forEach((id, idx) => {
      const memberArc = Math.sin(clamp01((battle.phaseTicks + idx * 2) / 24) * Math.PI);
      applyParty(id, togetherArcPose(memberArc));
    });
  }
  const sunPulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.22);
  vfx.push({
    texture: "softGlow", blend: "normal", anchor: "fae",
    offsetX: -12, offsetY: -8,
    scaleX: 1.45 + sunPulse * 0.2, scaleY: 1.15 + sunPulse * 0.16,
    rotation: 0, alpha: 0.2 + sunPulse * 0.08, tint: 0xf7c33e,
  });
  for (let i = 0; i < 3; i += 1) {
    const ru = reducedMotion
      ? 0.25 + i * 0.25
      : battle.phase === "check"
        ? (((tick + i * 10 + 3) % 30) + 0.5) / 30
        : clamp01((battle.phaseTicks + 6 - i * 4) / 26);
    if (ru <= 0 || ru >= 1) continue;
    const scale = 0.65 + ru * 1.35;
    vfx.push({
      texture: "energyRing", blend: "normal", anchor: "between", t: 0.14 + ru * 0.82,
      offsetX: 0, offsetY: -Math.sin(ru * Math.PI) * 26,
      scaleX: scale * 0.78, scaleY: scale, rotation: 0,
      alpha: (1 - ru * 0.55) * 0.92, tint: i % 2 === 0 ? 0xf5b324 : 0xffe474,
    });
  }
  for (let i = 0; i < 6; i += 1) {
    if (reducedMotion) {
      const frac = (i + 0.5) / 6;
      vfx.push({
        texture: "sparkle", blend: "normal", anchor: "between", t: 0.14 + frac * 0.72,
        offsetX: 0, offsetY: -Math.sin(frac * Math.PI) * 44 + ((i % 3) - 1) * 14,
        scaleX: 0.56, scaleY: 0.56, rotation: 0, alpha: 0.82,
        tint: i % 2 === 0 ? 0xffe066 : 0xfff6c4,
      });
      continue;
    }
    const su = battle.phase === "check"
      ? (((tick + i * 5 + 2) % 30) + 0.5) / 30
      : clamp01((battle.phaseTicks + 12 - i * 2) / 30);
    if (su <= 0 || su >= 1) continue;
    const scale = (0.56 + (i % 3) * 0.14) * (1 - su * 0.2);
    vfx.push({
      texture: "sparkle", blend: "normal", anchor: "between", t: 0.1 + su * 0.86,
      offsetX: Math.sin(su * 6 + i) * 18,
      offsetY: -Math.sin(su * Math.PI) * 54 + ((i % 3) - 1) * 22,
      scaleX: scale, scaleY: scale, rotation: su * 2.4 + i,
      alpha: 0.96 * (0.45 + 0.55 * Math.sin(su * Math.PI)),
      tint: i % 2 === 0 ? 0xffe066 : 0xfff6c4,
    });
  }
  for (let i = 0; i < 6; i += 1) {
    const scale = HEART_SCALES[i % HEART_SCALES.length] ?? 0.64;
    const tint = RAINBOW_HEARTS[i % RAINBOW_HEARTS.length] ?? 0xff9bb8;
    if (reducedMotion) {
      const frac = (i + 0.5) / 6;
      vfx.push({
        texture: "heart", blend: "normal", anchor: "between", t: 0.16 + frac * 0.68,
        offsetX: 0, offsetY: -Math.sin(frac * Math.PI) * 48 + ((i % 3) - 1) * 12,
        scaleX: scale, scaleY: scale, rotation: 0, alpha: 0.84, tint,
      });
      continue;
    }
    const hu = battle.phase === "check"
      ? (((tick + i * 5 + 3) % 30) + 0.5) / 30
      : clamp01((battle.phaseTicks + 12 - i * 2) / 32);
    if (hu <= 0 || hu >= 1) continue;
    vfx.push({
      texture: "heart", blend: "normal", anchor: "between", t: 0.12 + hu * 0.82,
      offsetX: Math.cos(hu * 5 + i) * 16,
      offsetY: -Math.sin(hu * Math.PI) * 60 + ((i % 3) - 1) * 18,
      scaleX: scale, scaleY: scale, rotation: Math.sin(hu * 4 + i) * 0.24,
      alpha: 0.96 * (0.5 + 0.5 * Math.sin(hu * Math.PI)), tint,
    });
  }
  return fae;
}
