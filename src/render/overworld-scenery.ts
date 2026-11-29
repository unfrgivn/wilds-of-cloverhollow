import {
  CLUBHOUSE_VISITORS,
  formationPartnersForArea,
  type Area,
  type Point,
  type World,
} from "../core";
import { assetUrl } from "../platform/assets";
import type { AmbientFlyer } from "../content/ambient";

export const INDOOR_AREAS = new Set([
  "bedroom",
  "kitchen",
  "school",
  "east-hall",
  "classroom",
  "gym",
  "music",
  "art-room",
  "arcade",
  "lodge",
  "clubhouse",
  "cafe",
  "market",
  "parlor",
  "sue-cottage",
  "jordan-cabin",
  "milo-house",
  "rosie-cottage",
  "school-basement",
  "greenhouse",
  "mill-gearhouse",
  "mill-loft",
  "cavern-mirrors",
  "cavern-resonance",
  "cavern-heart",
  "grotto-entry",
  "grotto-vault",
  "grotto-heart",
]);

export const ADULT_NPCS = new Set([
  "mom",
  "dad",
  "teacher",
  "nurse",
  "coach",
  "music-teacher",
  "fern",
  "chef",
  "barnaby",
  "bree",
  "buster",
  "bay-keeper",
  "pass-keeper",
  "pippin",
  "penny",
]);

export type EntityAtlas = { alias: string; src: string };

export type ShadowTransform = {
  x: number;
  y: number;
  width: number;
  height: number;
  alpha: number;
};

export type FlyerGlowTransform = {
  x: number;
  y: number;
  width: number;
  height: number;
  alpha: number;
  tint: number;
};

export type FlyerVisual = {
  shadow: ShadowTransform | null;
  glow: FlyerGlowTransform | null;
};

function flyerPhase(id: string): number {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index += 1) {
    hash = Math.imul(hash ^ id.charCodeAt(index), 16777619);
  }
  return ((hash >>> 0) / 0x100000000) * Math.PI * 2;
}

export function computeFlyerVisual(
  flyer: Pick<AmbientFlyer, "id" | "animation" | "size">,
  position: Point,
  tick: number,
  reducedMotion: boolean,
): FlyerVisual {
  if (flyer.animation.startsWith("butterfly")) {
    return {
      shadow: {
        x: position.x,
        y: position.y + 18,
        width: flyer.size * 0.72,
        height: flyer.size * 0.28,
        alpha: 0.16,
      },
      glow: null,
    };
  }
  if (flyer.animation === "fairy_light") {
    const phase = flyerPhase(flyer.id);
    const alpha = reducedMotion
      ? 0.44
      : 0.34 + 0.24 * (0.5 + 0.5 * Math.sin(tick * 0.08 + phase));
    return {
      shadow: null,
      glow: {
        x: position.x,
        y: position.y,
        width: flyer.size * 2.6,
        height: flyer.size * 2.6,
        alpha,
        tint: 0xffe484,
      },
    };
  }
  return { shadow: null, glow: null };
}

export function liftShadowScale(offsetY: number): number {
  const lift = Math.max(0, -offsetY);
  return Math.max(0.76, 1 - lift * 0.02);
}

export function warmFlashTint(flash: number): number {
  if (flash <= 0.005) return 0xffffff;
  const t = Math.min(1, Math.max(0, flash));
  const r = 255;
  const g = Math.round(255 - (255 - 0xb4) * t);
  const b = Math.round(255 - (255 - 0xa2) * t);
  return (r << 16) | (g << 8) | b;
}

/**
 * Unique per-area NPC and critter spritesheets, excluding party members
 * (which stay resident across areas). Loaded with the area and evicted on the
 * same current + previous residency window as AreaView textures (spec 4).
 */
export function areaEntityAtlases(world: World, area: Area): EntityAtlas[] {
  const seen = new Set<string>();
  const result: EntityAtlas[] = [];
  const add = (alias: string, atlas: string): void => {
    if (seen.has(alias)) return;
    seen.add(alias);
    result.push({ alias, src: assetUrl(atlas) });
  };
  for (const npc of area.npcs) {
    if (world.party[npc.id] !== undefined) continue;
    if (npc.visibleWhenCalmed !== undefined) {
      const critter = world.critters[npc.visibleWhenCalmed];
      if (critter !== undefined) add(critter.atlas, critter.atlas);
      continue;
    }
    const character = world.characters[npc.id];
    if (character !== undefined) add(`${npc.id}-sheet`, character.atlas);
  }
  if (area.id === "clubhouse") {
    for (const visitor of CLUBHOUSE_VISITORS) {
      if (world.party[visitor.id] !== undefined) continue;
      const character = world.characters[visitor.id];
      if (character !== undefined) add(`${visitor.id}-sheet`, character.atlas);
    }
  }
  const critterIds = [
    ...area.critters.map((piece) => piece.id),
    ...(area.recurring?.dens ?? []).flatMap((den) => den.kinds),
    ...formationPartnersForArea(area.id).flatMap((formation) => formation.critterIds),
  ];
  for (const id of critterIds) {
    const critter = world.critters[id];
    if (critter !== undefined) add(critter.atlas, critter.atlas);
  }
  return result;
}
