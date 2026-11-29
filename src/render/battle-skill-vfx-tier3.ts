import type {
  BattleVfxAnchor, BattleVfxBlend, BattleVfxParticle, BattleVfxTexture,
} from "./battle-vfx";

export const TIER3_SIGNATURE_SKILL_IDS = [
  "skill:prism-lullaby",
  "skill:sunbeam-nap",
  "skill:bubble-reef-chorus",
  "skill:trailblazer-campfire",
] as const;

export type Tier3SkillId = (typeof TIER3_SIGNATURE_SKILL_IDS)[number];

export function isTier3SkillId(id: string): id is Tier3SkillId {
  return (
    id === "skill:prism-lullaby" ||
    id === "skill:sunbeam-nap" ||
    id === "skill:bubble-reef-chorus" ||
    id === "skill:trailblazer-campfire"
  );
}

export const TIER3_SKILL_PALETTES: Readonly<Record<Tier3SkillId, readonly number[]>> = {
  "skill:prism-lullaby": [0xff9ec4, 0xffe074, 0x9be8be, 0x8be2f7, 0xc9b4f7, 0xfff5cc],
  "skill:sunbeam-nap": [0xffe484, 0xffc692, 0xffb3cc, 0xfff6cc],
  "skill:bubble-reef-chorus": [0x7ce6f7, 0xff9ec6, 0x9bf0d8, 0xd4f7ff, 0xffe394],
  "skill:trailblazer-campfire": [0xffae66, 0xffe074, 0x8be6a8, 0xffd1a8, 0xfff5c4],
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

type EmitTarget = { vfx: BattleVfxParticle[]; anchor: BattleVfxAnchor; actorId?: string };

function push(
  target: EmitTarget, texture: BattleVfxTexture, blend: BattleVfxBlend,
  offsetX: number, offsetY: number, scaleX: number, scaleY: number,
  rotation: number, alpha: number, tint: number,
): void {
  const particle: BattleVfxParticle = {
    texture, blend, anchor: target.anchor, offsetX, offsetY, scaleX, scaleY, rotation, alpha, tint,
  };
  if (target.actorId !== undefined) particle.actorId = target.actorId;
  target.vfx.push(particle);
}

function pushRing(
  target: EmitTarget, offsetY: number, scale: number, ratioY: number, alpha: number, tint: number,
): void {
  push(target, "energyRing", "normal", 0, offsetY, scale, scale * ratioY, 0, alpha, tint);
}

/**
 * Emits bespoke multi-layered watercolor battle stage VFX for the 4 Lv 9-12
 * Tier-3 Signature Ultimates. Pure, Pixi-free, DOM-free, and Reduced-Motion safe.
 */
export function emitTier3UltimateVfx(
  vfx: BattleVfxParticle[], skillId: Tier3SkillId, anchor: BattleVfxAnchor,
  actorId: string | undefined, phaseTicks: number, isGreat: boolean,
  tick: number, reducedMotion: boolean,
): void {
  if (phaseTicks < 0 || phaseTicks >= 30) return;
  const pal = TIER3_SKILL_PALETTES[skillId];
  const u = reducedMotion ? 0.5 : clamp01(phaseTicks / 29);
  const fade = phaseTicks >= 20 ? clamp01((30 - phaseTicks) / 10) : 1;
  const target: EmitTarget = actorId === undefined ? { vfx, anchor } : { vfx, anchor, actorId };

  if (skillId === "skill:prism-lullaby") {
    push(target, "softGlow", "normal", 0, -12, 2.2, 2.05, 0, 0.42 * fade, pal[5] ?? 0xfff5cc);
    pushRing(
      target, -10, reducedMotion ? 1.5 : 0.92 + u * 1.48, 0.86,
      (reducedMotion ? 0.84 : (1 - u * 0.36) * 0.94) * fade, pal[0] ?? 0xff9ec4,
    );
    for (let i = 0; i < 6; i += 1) {
      const base = -Math.PI * 0.5 + (i / 6) * Math.PI * 2;
      const angle = reducedMotion ? base : base + u * 1.15 + tick * 0.03;
      const dist = reducedMotion ? 78 : 56 + u * 44;
      const sc = 0.74 + (i % 2) * 0.14;
      push(
        target, "sparkle", "normal", Math.cos(angle) * dist, Math.sin(angle) * dist * 0.74 - 14,
        sc, sc, reducedMotion ? 0 : angle * 0.75, 0.98 * fade, pal[i % pal.length] ?? 0xffe074,
      );
    }
    if (isGreat) {
      pushRing(target, -12, reducedMotion ? 1.92 : 1.24 + u * 1.8, 0.84, 0.86 * fade, pal[3] ?? 0);
      for (let i = 0; i < 3; i += 1) {
        const sc = 0.68 + (i === 1 ? 0.16 : 0);
        const y = (reducedMotion ? -82 : -68 - u * 24) - (i === 1 ? 14 : 0);
        push(
          target, "sparkle", "normal", (i - 1) * 52, y, sc, sc,
          reducedMotion ? 0 : u * 1.6 + i * 0.8, 0.96 * fade,
          pal[(i * 2 + 1) % pal.length] ?? 0xffe074,
        );
      }
    }
    return;
  }

  if (skillId === "skill:sunbeam-nap") {
    push(target, "softGlow", "normal", 0, -10, 2.2, 1.95, 0, 0.42 * fade, pal[0] ?? 0xffe484);
    for (let i = 0; i < 2; i += 1) {
      const sc = reducedMotion ? 1.24 + i * 0.44 : 0.86 + i * 0.36 + u * 1.22;
      pushRing(target, -8, sc, 0.88, 0.86 * fade, i === 0 ? (pal[0] ?? 0) : (pal[2] ?? 0));
    }
    for (let i = 0; i < 4; i += 1) {
      const hSc = 0.62 + (i % 2) * 0.1;
      const hx = (i - 1.5) * 44 + (reducedMotion ? 0 : Math.sin(u * 4 + i) * 7);
      const hy = reducedMotion ? -52 - (i % 2) * 18 : 6 - u * 92 - (i % 2) * 16;
      push(
        target, "heart", "normal", hx, hy, hSc, hSc,
        reducedMotion ? 0 : Math.sin(u * 3.5 + i) * 0.2, 0.96 * fade,
        pal[(i + 1) % pal.length] ?? 0xffb3cc,
      );
      const sSc = 0.64 + (i % 2) * 0.1;
      const sy = reducedMotion ? -70 - (i % 2) * 14 : -26 - u * 54 - (i % 2) * 14;
      push(
        target, "sparkle", "normal", (i - 1.5) * 52, sy, sSc, sSc,
        reducedMotion ? 0 : u * 1.4 + i * 0.6, 0.94 * fade, pal[i % pal.length] ?? 0xfff6cc,
      );
    }
    if (isGreat) {
      pushRing(target, -12, reducedMotion ? 1.9 : 1.28 + u * 1.62, 0.84, 0.84 * fade, pal[3] ?? 0);
    }
    return;
  }

  if (skillId === "skill:bubble-reef-chorus") {
    push(target, "softGlow", "normal", 0, -10, 2.1, 1.98, 0, 0.42 * fade, pal[0] ?? 0x7ce6f7);
    pushRing(target, -8, reducedMotion ? 1.46 : 0.88 + u * 1.46, 0.82, 0.88 * fade, pal[0] ?? 0);
    for (let i = 0; i < 6; i += 1) {
      const isSparkle = i % 2 === 1;
      const sc = (isSparkle ? 0.68 : 0.74) + (i % 2) * 0.1;
      const x = (i - 2.5) * 34 + (reducedMotion ? 0 : Math.sin(u * 5 + i) * 9);
      const y = reducedMotion ? -48 - (i % 3) * 16 : 16 - u * 96 - (i % 3) * 14;
      push(
        target, isSparkle ? "sparkle" : "mistWisp", "normal", x, y, sc, sc,
        reducedMotion ? 0 : u * 1.5 + i * 0.5, 0.94 * fade, pal[i % pal.length] ?? 0x9bf0d8,
      );
    }
    if (isGreat) {
      pushRing(target, -12, reducedMotion ? 1.84 : 1.18 + u * 1.72, 0.84, 0.86 * fade, pal[1] ?? 0);
      for (let i = 0; i < 2; i += 1) {
        push(
          target, "sparkle", "normal", i === 0 ? -58 : 58, reducedMotion ? -70 : -56 - u * 26,
          0.74, 0.74, reducedMotion ? 0 : u * 1.8 + i, 0.96 * fade,
          pal[i === 0 ? 4 : 3] ?? 0xffe394,
        );
      }
    }
    return;
  }

  push(target, "softGlow", "normal", 0, -8, 2.1, 1.95, 0, 0.42 * fade, pal[0] ?? 0xffae66);
  pushRing(target, -8, reducedMotion ? 1.42 : 0.88 + u * 1.42, 0.85, 0.88 * fade, pal[1] ?? 0);
  for (let i = 0; i < 5; i += 1) {
    const base = -Math.PI * 0.85 + (i / 4) * Math.PI * 0.7;
    const angle = reducedMotion ? base : base + u * 0.9 + tick * 0.03;
    const dist = reducedMotion ? 72 : 48 + u * 48;
    const sc = 0.68 + (i % 2) * 0.12;
    push(
      target, "sparkle", "normal", Math.cos(angle) * dist,
      Math.sin(angle) * dist * 0.78 - (reducedMotion ? 16 : 10 + u * 24), sc, sc,
      reducedMotion ? 0 : u * 1.9 + i * 0.7, 0.96 * fade, pal[i % pal.length] ?? 0xffe074,
    );
  }
  for (let i = 0; i < 3; i += 1) {
    const sc = 0.62 + (i === 1 ? 0.1 : 0);
    const y = reducedMotion ? -62 - (i === 1 ? 14 : 0) : -8 - u * 84;
    push(
      target, "heart", "normal", (i - 1) * 46, y, sc, sc,
      reducedMotion ? 0 : Math.sin(u * 4 + i) * 0.2, 0.94 * fade,
      pal[(i + 2) % pal.length] ?? 0x8be6a8,
    );
  }
  if (isGreat) {
    pushRing(target, -10, reducedMotion ? 1.84 : 1.24 + u * 1.68, 0.84, 0.84 * fade, pal[4] ?? 0);
  }
}
