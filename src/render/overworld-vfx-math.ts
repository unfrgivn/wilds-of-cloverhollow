import { faeBox, type Point } from "../core";
import {
  PET_REACTION_DURATION,
  PET_SPARKLE_TINTS,
  type CompanionEmoteSpec,
} from "./overworld-vfx-puffs";

export {
  computeBackdropTransform,
  computeGlowTransform,
  computeLanternBlend,
  computeOverworldEmoteInputs,
  evaluateStarGemGlints,
  type BackdropTransform,
  type StarGemGlint,
} from "./overworld-vfx-glints";

export {
  computeLanternMote,
  facingBackVector,
  LANTERN_MOTE_COUNT,
  LANTERN_MOTE_TINTS,
  PET_REACTION_DURATION,
  PET_SPARKLE_TINTS,
  spawnFootstepPuffs,
  spawnNpcFootstepPuff,
  SURFACE_PUFFS,
  type CompanionEmoteSpec,
  type FootstepPuff,
} from "./overworld-vfx-puffs";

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
