import type { Battle } from "../core";
import { composePose, type MotionPose } from "./motion";
import type {
  BattleVfxAnchor, BattleVfxBlend, BattleVfxParticle, BattleVfxTexture,
} from "./battle-vfx";

export const RAINBOW_HEARTS: readonly number[] = [
  0xff9bb8, 0xffc491, 0xfff099, 0xa8e6cf, 0xa8dcff, 0xd8b8ff,
];
export const SPARKLE_TINTS: readonly number[] = [0xfff099, 0xffe074, 0xd4fcf2, 0xffd2e6];
const SNACK_SPARKLE_TINTS: readonly number[] = [0x9be38a, 0xffe58a];
const FAVOURITE_HEART_TINTS: readonly number[] = [
  0xffd859, 0xf27ea3, 0xf5b82e, 0xf69a5c, 0x6bc7b4, 0xb68cf0,
];
const FAVOURITE_TREAT_RE = /favou?rite|dream dish|clubhouse feast|Golden Sunberry/i;
const SPECIALTY_TREAT_RE = new RegExp(
  "\\b(?:treat|apple|fish crackers?|cone|sundae|taffy|brittle|sunberry|tea|" +
    "mac\\s*&\\s*cheese|cocoa|shortbread|nuggets)\\b",
  "i",
);

export type SnackTheaterKind = "none" | "snack" | "treat" | "favourite";
export type VfxSpec = {
  texture: BattleVfxTexture; anchor: BattleVfxAnchor; offsetX: number; offsetY: number;
  scale?: number; scaleX?: number; scaleY?: number; rotation?: number;
  alpha: number; tint: number; blend?: BattleVfxBlend; actorId?: string; t?: number;
};

export const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

export function emitVfx(vfx: BattleVfxParticle[], spec: VfxSpec): void {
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

export function radialBurst(
  vfx: BattleVfxParticle[], anchor: BattleVfxAnchor, phaseTicks: number,
  heartCount: number, sparkleCount: number, radius: number, duration: number,
): void {
  const u = clamp01((phaseTicks + 3) / duration);
  const fade = Math.max(0, 1 - u * u);
  if (fade <= 0.02) return;
  for (let i = 0; i < heartCount; i += 1) {
    const angle = -Math.PI * 0.9 + (i / Math.max(1, heartCount - 1)) * Math.PI * 0.8 +
      (i % 2 === 0 ? -0.1 : 0.1);
    const dist = radius * (0.28 + u * 0.72) * (0.85 + (i % 3) * 0.12);
    const scale = (0.48 + (i % 3) * 0.12) * (0.75 + Math.sin(u * Math.PI) * 0.35);
    emitVfx(vfx, {
      texture: "heart", anchor, offsetX: Math.cos(angle) * dist,
      offsetY: Math.sin(angle) * dist - u * 24, scale,
      rotation: Math.sin(u * 4 + i) * 0.22, alpha: 0.92 * fade,
      tint: RAINBOW_HEARTS[i % RAINBOW_HEARTS.length] ?? 0xff9bb8,
    });
  }
  for (let i = 0; i < sparkleCount; i += 1) {
    const angle = (i / Math.max(1, sparkleCount)) * Math.PI * 2 + u * 0.4;
    const dist = radius * (0.35 + u * 0.8) * (0.8 + (i % 2) * 0.25);
    const scale = (0.42 + (i % 3) * 0.14) * (1 - u * 0.3);
    emitVfx(vfx, {
      texture: "sparkle", blend: "add", anchor, offsetX: Math.cos(angle) * dist,
      offsetY: Math.sin(angle) * dist * 0.8 - u * 14, scale, rotation: u * 1.2 + i * 0.7,
      alpha: 0.95 * fade, tint: SPARKLE_TINTS[i % SPARKLE_TINTS.length] ?? 0xfff099,
    });
  }
}

export function classifySnackTheater(
  battle: Pick<Battle, "phase" | "command" | "message"> & { lastGrade?: Battle["lastGrade"] },
): SnackTheaterKind {
  if (battle.phase !== "result" || battle.command === "recover" ||
      (battle.command !== null && battle.command.startsWith("skill:"))) return "none";
  // Core snack and specialty treat results never run a check, so `lastGrade` is always `null`
  // while `command` stays null (turn 1) or holds the prior turn's command.
  const isSnackResult = battle.command === "snack" ||
    (battle.lastGrade === null && (battle.command === null || battle.message.length > 0));
  if (!isSnackResult) return "none";
  if (FAVOURITE_TREAT_RE.test(battle.message)) return "favourite";
  return SPECIALTY_TREAT_RE.test(battle.message) ? "treat" : "snack";
}

export function applySnackTheater(
  snackKind: Exclude<SnackTheaterKind, "none">, phaseTicks: number, reducedMotion: boolean,
  faeIn: MotionPose, critterIn: MotionPose, vfx: BattleVfxParticle[],
): { fae: MotionPose; critter: MotionPose } {
  let fae = faeIn; let critter = critterIn;
  if (snackKind === "snack") {
    const arc = Math.sin(clamp01(phaseTicks / 22) * Math.PI);
    if (!reducedMotion) {
      fae = composePose(fae, {
        offsetX: 0, offsetY: -8 * arc, scaleX: 1 - 0.03 * arc, scaleY: 1 + 0.04 * arc, rotation: 0,
      });
    }
    emitVfx(vfx, {
      texture: "softGlow", anchor: "fae", offsetX: 0, offsetY: -6,
      scale: reducedMotion ? 1.35 : 1.25 + arc * 0.3,
      alpha: reducedMotion ? 0.34 : 0.42 * (0.4 + 0.6 * arc), tint: 0xffe58a,
    });
    for (let i = 0; i < 5; i += 1) {
      const tint = SNACK_SPARKLE_TINTS[i % SNACK_SPARKLE_TINTS.length] ?? 0x9be38a;
      if (reducedMotion) {
        emitVfx(vfx, {
          texture: "sparkle", anchor: "fae", offsetX: (i - 2) * 20, offsetY: -24 - (i % 2) * 14,
          scale: 0.52, alpha: 0.78, tint,
        });
        continue;
      }
      const su = clamp01((phaseTicks + 10 - i * 2) / 36);
      if (su <= 0 || su >= 1) continue;
      emitVfx(vfx, {
        texture: "sparkle", anchor: "fae",
        offsetX: (i - 2) * 22 + Math.sin(su * Math.PI * 2 + i) * 7,
        offsetY: 18 - su * 82 - (i % 2) * 10,
        scale: (0.44 + (i % 3) * 0.1) * (0.7 + Math.sin(su * Math.PI) * 0.4),
        rotation: su * 1.6 + i * 0.5, alpha: 0.94 * Math.sin(su * Math.PI), tint,
      });
    }
    return { fae, critter };
  }

  const isFav = snackKind === "favourite";
  const arc = Math.sin(clamp01(phaseTicks / 24) * Math.PI);
  const munchArc = arc;
  if (!reducedMotion) {
    fae = composePose(fae, {
      offsetX: 10 * arc, offsetY: -6 * arc, scaleX: 1 - 0.03 * arc, scaleY: 1 + 0.04 * arc,
      rotation: 0.06 * arc,
    });
    critter = composePose(critter, {
      offsetX: 0, offsetY: -(isFav ? 12 : 7) * munchArc,
      scaleX: 1 - (isFav ? 0.05 : 0.03) * munchArc, scaleY: 1 + (isFav ? 0.06 : 0.04) * munchArc,
      rotation: 0,
    });
  }
  const arcCount = isFav ? 7 : 4;
  for (let i = 0; i < arcCount; i += 1) {
    const isHeart = i % 2 === 0;
    const tint = isFav
      ? isHeart ? (FAVOURITE_HEART_TINTS[i % FAVOURITE_HEART_TINTS.length] ?? 0xffd859)
        : i % 4 === 1 ? 0xffe474 : 0xfff4b8
      : isHeart ? (RAINBOW_HEARTS[i % RAINBOW_HEARTS.length] ?? 0xff9bb8)
        : (SPARKLE_TINTS[i % SPARKLE_TINTS.length] ?? 0xfff099);
    const texture: BattleVfxTexture = isHeart ? "heart" : "sparkle";
    if (reducedMotion) {
      const frac = arcCount <= 1 ? 0.5 : i / (arcCount - 1);
      emitVfx(vfx, {
        texture, anchor: "between", t: 0.18 + frac * 0.64, offsetX: 0,
        offsetY: -Math.sin(((i + 0.5) / arcCount) * Math.PI) * (isFav ? 54 : 40),
        scale: isFav ? 0.62 : 0.52, alpha: 0.85, tint,
      });
      continue;
    }
    const progress = clamp01((phaseTicks + 12 - i * 2) / 36);
    if (progress <= 0 || progress >= 1) continue;
    const baseScale = isHeart ? (isFav ? 0.66 : 0.54) : isFav ? 0.58 : 0.48;
    emitVfx(vfx, {
      texture, anchor: "between", t: 0.1 + progress * 0.82,
      offsetX: Math.sin(progress * 5 + i) * 8,
      offsetY: -Math.sin(progress * Math.PI) * (isFav ? 62 : 44) + ((i % 3) - 1) * 12,
      scale: baseScale * (0.72 + Math.sin(progress * Math.PI) * 0.35),
      rotation: isHeart ? Math.sin(progress * 4 + i) * 0.22 : progress * 2.2 + i,
      alpha: 0.96 * Math.sin(progress * Math.PI), tint,
    });
  }
  if (isFav) {
    emitVfx(vfx, {
      texture: "softGlow", anchor: "critter", offsetX: 0, offsetY: -10,
      scale: reducedMotion ? 1.5 : 1.4 + munchArc * 0.25,
      alpha: reducedMotion ? 0.34 : 0.38 * (0.35 + 0.65 * munchArc), tint: 0xffe484,
    });
    if (reducedMotion) {
      for (let i = 0; i < 6; i += 1) {
        const angle = -Math.PI * 0.88 + (i / 5) * Math.PI * 0.76;
        emitVfx(vfx, {
          texture: "heart", anchor: "critter", offsetX: Math.cos(angle) * 62,
          offsetY: Math.sin(angle) * 52 - 14, scale: 0.56, alpha: 0.82,
          tint: FAVOURITE_HEART_TINTS[i % FAVOURITE_HEART_TINTS.length] ?? 0xffd859,
        });
      }
    } else radialBurst(vfx, "critter", phaseTicks, 6, 6, 84, 34);
  }
  return { fae, critter };
}
