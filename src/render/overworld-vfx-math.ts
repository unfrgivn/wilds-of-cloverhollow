import {
  faeBox,
  type Direction,
  type Point,
  type Surface,
} from "../core";

export {
  computeBackdropTransform,
  computeGlowTransform,
  computeLanternBlend,
  computeOverworldEmoteInputs,
  evaluateStarGemGlints,
  type BackdropTransform,
  type StarGemGlint,
} from "./overworld-vfx-glints";

export const PET_REACTION_DURATION = 42;
export const PET_SPARKLE_TINTS: readonly number[] = [0xff9ebc, 0xf6c94c, 0x67d5c4];
export const LANTERN_MOTE_COUNT = 12;
export const LANTERN_MOTE_TINTS: readonly number[] = [0xd4b0ff, 0xe9d8ff, 0xb69eff];

export const SURFACE_PUFFS: Record<Surface, { tint: number; alpha: number }> = {
  sand: { tint: 0xebd7b8, alpha: 0.45 },
  stone: { tint: 0xebd7b8, alpha: 0.45 },
  snow: { tint: 0xffffff, alpha: 0.55 },
  grass: { tint: 0xd3e8a8, alpha: 0.42 },
  wood: { tint: 0xefe2cc, alpha: 0.2 },
  tile: { tint: 0xefe2cc, alpha: 0.2 },
  carpet: { tint: 0xefe2cc, alpha: 0.2 },
};

export type FootstepPuff = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bornTick: number;
  life: number;
  tint: number;
  baseAlpha: number;
  baseScale: number;
  rotation: number;
};

export type CompanionEmoteSpec = {
  textureKey: "emoteHeart" | "sparkle" | "emoteNote";
  x: number;
  y: number;
  scale: number;
  alpha: number;
  rotation: number;
  tint: number;
  blend: "normal" | "add";
};

export function facingBackVector(facing: Direction): Point {
  if (facing === "left") return { x: 1, y: 0 };
  if (facing === "right") return { x: -1, y: 0 };
  if (facing === "up") return { x: 0, y: 1 };
  return { x: 0, y: -1 };
}

export function spawnFootstepPuffs(
  playerPos: Point,
  facing: Direction,
  surface: Surface,
  stride: number,
  tick: number,
): FootstepPuff[] {
  const style = SURFACE_PUFFS[surface];
  const back = facingBackVector(facing);
  const side = stride % 2 === 0 ? 1 : -1;
  const perpX = -back.y;
  const perpY = back.x;
  return [
    {
      x: playerPos.x + back.x * 8 + perpX * side * 6,
      y: playerPos.y - 2 + back.y * 5 + perpY * side * 3,
      vx: back.x * 0.45 + perpX * side * 0.25,
      vy: back.y * 0.25 - 0.35,
      bornTick: tick,
      life: 18,
      tint: style.tint,
      baseAlpha: style.alpha,
      baseScale: 0.24,
      rotation: (stride * 0.7) % (Math.PI * 2),
    },
    {
      x: playerPos.x + back.x * 14 - perpX * side * 5,
      y: playerPos.y - 1 + back.y * 7 - perpY * side * 3,
      vx: back.x * 0.6 - perpX * side * 0.18,
      vy: back.y * 0.2 - 0.45,
      bornTick: tick,
      life: 18,
      tint: style.tint,
      baseAlpha: style.alpha * 0.85,
      baseScale: 0.18,
      rotation: (stride * 1.3 + 1.1) % (Math.PI * 2),
    },
  ];
}

export function spawnNpcFootstepPuff(
  pos: Point,
  facing: Direction,
  surface: Surface,
  stride: number,
  tick: number,
): FootstepPuff {
  const style = SURFACE_PUFFS[surface];
  const back = facingBackVector(facing);
  const side = stride % 2 === 0 ? 1 : -1;
  const perpX = -back.y;
  const perpY = back.x;
  return {
    x: pos.x + back.x * 7 + perpX * side * 5,
    y: pos.y - 1 + back.y * 4 + perpY * side * 2.5,
    vx: back.x * 0.32 + perpX * side * 0.18,
    vy: back.y * 0.18 - 0.25,
    bornTick: tick,
    life: 16,
    tint: style.tint,
    baseAlpha: style.alpha * 0.72,
    baseScale: 0.19,
    rotation: (stride * 0.9 + 0.5) % (Math.PI * 2),
  };
}

export function computeLanternMote(
  index: number,
  count: number,
  centerX: number,
  centerY: number,
  tick: number,
  blend: number,
  reducedMotion = false,
): { x: number; y: number; scale: number; alpha: number } {
  const baseRadius = 46 + ((index * 53) % 165);
  if (reducedMotion) {
    const angle = (index / count) * Math.PI * 2;
    return {
      x: centerX + Math.cos(angle) * baseRadius,
      y: centerY + Math.sin(angle) * baseRadius * 0.72,
      scale: 0.24 + (index % 3) * 0.11,
      alpha: 0.42 * blend,
    };
  }
  const speed = 0.012 + (index % 4) * 0.004;
  const angle = (index / count) * Math.PI * 2 + tick * speed * (index % 2 === 0 ? 1 : -1);
  const radius = baseRadius + Math.sin(tick * 0.03 + index * 1.7) * 16;
  const twinkle = 0.5 + 0.5 * Math.sin(tick * 0.08 + index * 1.9);
  return {
    x: centerX + Math.cos(angle) * radius,
    y: centerY + Math.sin(angle) * radius * 0.72,
    scale: 0.24 + (index % 3) * 0.11,
    alpha: (0.24 + 0.36 * twinkle) * blend,
  };
}

export function computeCompanionEmoteSpecs(
  petPos: Point | null,
  petHeight: number,
  petElapsed: number | null,
  playerPos: Point,
  restElapsed: number | null,
  reducedMotion = false,
): CompanionEmoteSpec[] {
  const items: CompanionEmoteSpec[] = [];
  if (petPos !== null && petElapsed !== null) {
    const offsets: readonly [number, number, number][] = [
      [-16, 0, 0.72],
      [0, 7, 0.82],
      [16, 14, 0.68],
    ];
    offsets.forEach(([dx, delay, baseScale], idx) => {
      const age = petElapsed - delay;
      const life = PET_REACTION_DURATION - delay;
      if (age < 0 || age >= life) return;
      const fadeIn = Math.min(1, (age + 1) / 5);
      const fadeOut = Math.min(1, (life - age) / 10);
      if (reducedMotion) {
        items.push({
          textureKey: "emoteHeart",
          x: petPos.x + dx,
          y: petPos.y - petHeight - 18,
          scale: baseScale,
          alpha: 0.96 * fadeIn * fadeOut,
          rotation: 0,
          tint: 0xffffff,
          blend: "normal",
        });
        items.push({
          textureKey: "sparkle",
          x: petPos.x - dx * 1.1,
          y: petPos.y - petHeight - 8,
          scale: 0.5,
          alpha: 0.94 * fadeIn * fadeOut,
          rotation: 0,
          tint: PET_SPARKLE_TINTS[idx % PET_SPARKLE_TINTS.length] ?? 0xff9ebc,
          blend: "normal",
        });
        return;
      }
      const progress = age / life;
      items.push({
        textureKey: "emoteHeart",
        x: petPos.x + dx + Math.sin(progress * Math.PI * 2 + idx) * 4,
        y: petPos.y - petHeight - 14 - age * 1.15,
        scale: baseScale * (0.72 + 0.28 * fadeIn),
        alpha: 0.96 * fadeIn * fadeOut,
        rotation: Math.sin(progress * Math.PI * 2 + idx) * 0.14,
        tint: 0xffffff,
        blend: "normal",
      });
      items.push({
        textureKey: "sparkle",
        x: petPos.x - dx * 1.1 + Math.cos(progress * Math.PI * 2 + idx) * 6,
        y: petPos.y - petHeight - 4 - age * 0.95,
        scale: 0.46 + 0.18 * (1 - progress),
        alpha: 0.94 * fadeIn * fadeOut,
        rotation: age * 0.08 + idx,
        tint: PET_SPARKLE_TINTS[idx % PET_SPARKLE_TINTS.length] ?? 0xff9ebc,
        blend: "normal",
      });
    });
  }
  if (restElapsed !== null) {
    if (reducedMotion) {
      items.push({
        textureKey: "emoteNote",
        x: playerPos.x + 12,
        y: playerPos.y - faeBox.height - 22,
        scale: 0.66,
        alpha: 0.85,
        rotation: 0,
        tint: 0xffffff,
        blend: "normal",
      });
    } else {
      const cycle = (restElapsed % 90) / 90;
      const envelope = Math.sin(cycle * Math.PI);
      items.push({
        textureKey: "emoteNote",
        x: playerPos.x + 12 + Math.sin(cycle * Math.PI * 2) * 6,
        y: playerPos.y - faeBox.height - 18 - cycle * 22,
        scale: 0.56 + 0.18 * envelope,
        alpha: 0.9 * envelope,
        rotation: Math.sin(cycle * Math.PI * 2) * 0.14,
        tint: 0xffffff,
        blend: "normal",
      });
    }
  }
  return items;
}
