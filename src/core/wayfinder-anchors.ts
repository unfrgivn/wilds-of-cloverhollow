import type { StarGemId } from "./journal-progress";
import type { Area, Point, Polygon, State, World } from "./types";

export type WayfinderEdgeKind = "door" | "transit";
export type WayfinderEdge = {
  from: string; to: string; point: Point; kind: WayfinderEdgeKind;
  triggerId: string; label: string;
};

export type WayfinderObjective = {
  area: string;
  targetPoint: Point;
  label: string;
  maddieHint: string;
  complete: boolean;
};

export type WayfinderResult = {
  objective: WayfinderObjective;
  currentArea: string;
  targetArea: string;
  nextPoint: Point;
  label: string;
  maddieHint: string;
  path: readonly string[];
  via: WayfinderEdgeKind | "here" | "complete" | "unreachable";
  reachable: boolean;
  complete: boolean;
};

export type GraphWorld = Pick<World, "areas" | "storyVariable">;
export type GraphState = Pick<State, "critters" | "ink">;

export type AnchorKind = "npc" | "interactable" | "critter" | "glow";
export type AnchorSpec = { kind: AnchorKind; id: string };

export type StarGemAnchor = {
  area: string;
  anchor: AnchorSpec;
  gemName: string;
  areaName: string;
};

export const STAR_GEM_ANCHORS: Readonly<Record<StarGemId, StarGemAnchor>> = {
  gem_park: {
    area: "park",
    anchor: { kind: "glow", id: "park-gem-glow" },
    gemName: "Amethyst Star Gem",
    areaName: "Meadow Park",
  },
  gem_bay: {
    area: "bay",
    anchor: { kind: "interactable", id: "bay-gem" },
    gemName: "Aqua Star Gem",
    areaName: "Bubblegum Bay",
  },
  gem_trail: {
    area: "trail",
    anchor: { kind: "interactable", id: "trail-gem" },
    gemName: "Citrine Star Gem",
    areaName: "Cliffside Trail",
  },
  gem_pass: {
    area: "pass",
    anchor: { kind: "interactable", id: "pass-gem" },
    gemName: "Frost Star Gem",
    areaName: "Pinecone Pass",
  },
  gem_cavern: {
    area: "cavern",
    anchor: { kind: "glow", id: "cavern-gem-glow" },
    gemName: "Prism Star Gem",
    areaName: "Crystal Cavern",
  },
  gem_woods: {
    area: "woods",
    anchor: { kind: "interactable", id: "woods-gem" },
    gemName: "Amber Star Gem",
    areaName: "Whispering Woods",
  },
  gem_hills: {
    area: "hills",
    anchor: { kind: "interactable", id: "hills-gem" },
    gemName: "Clover Star Gem",
    areaName: "Clover Hills",
  },
};

/** Pure arithmetic centroid of a polygon's vertices (`{ x: 0, y: 0 }` if empty). */
export function polygonCentroid(polygon: Polygon): Point {
  if (polygon.length === 0) return { x: 0, y: 0 };
  let sumX = 0;
  let sumY = 0;
  for (const [x, y] of polygon) {
    sumX += x;
    sumY += y;
  }
  return { x: sumX / polygon.length, y: sumY / polygon.length };
}

export function npcPoint(area: Area, id: string): Point | null {
  const found = area.npcs.find((npc) => npc.id === id);
  return found !== undefined ? { x: found.point.x, y: found.point.y } : null;
}

export function interactablePoint(area: Area, id: string): Point | null {
  const found = area.interactables.find((item) => item.id === id);
  return found !== undefined ? { x: found.point.x, y: found.point.y } : null;
}

export function critterPoint(area: Area, id: string): Point | null {
  const found = area.critters.find((item) => item.id === id);
  if (found !== undefined) return { x: found.point.x, y: found.point.y };
  const den = area.recurring?.dens.find((item) => item.kinds.includes(id));
  return den !== undefined ? { x: den.point.x, y: den.point.y } : null;
}

export function glowPoint(area: Area, id: string): Point | null {
  const found = area.glows.find((item) => item.id === id);
  return found !== undefined ? { x: found.point.x, y: found.point.y } : null;
}

export function lookupAnchor(area: Area, anchor: AnchorSpec): Point | null {
  if (anchor.kind === "npc") return npcPoint(area, anchor.id);
  if (anchor.kind === "interactable") return interactablePoint(area, anchor.id);
  if (anchor.kind === "critter") return critterPoint(area, anchor.id);
  return glowPoint(area, anchor.id);
}
