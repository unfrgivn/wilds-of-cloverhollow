import type { Area, Point } from "../core";

export type AreaTrigger = Area["triggers"][number];

export type PathwayBiome = "meadow" | "coast" | "mountain";

export type SteppingStone = { x: number; y: number; rx: number; ry: number; rotation: number };

export type PathwayVisual = {
  id: string; targetArea: string; label: string; centroid: Point;
  dirX: number; dirY: number; unlocked: boolean; biome: PathwayBiome;
  stones: readonly SteppingStone[]; signPos: Point;
};

export type DoorApproachCue = { id: string; centroid: Point; distance: number; proximity: number };

export const EXIT_DOOR_CUE_RANGE = 210;

export const COAST_PATHWAY_AREAS: ReadonlySet<string> = new Set([
  "bay", "boardwalk", "trail", "island", "tidal-market",
  "kelp-cove", "grotto-entry", "grotto-vault", "grotto-heart",
]);

export const MOUNTAIN_PATHWAY_AREAS: ReadonlySet<string> = new Set([
  "pass", "woods", "mist", "enchanted", "cavern", "cavern-mirrors", "cavern-resonance",
  "cavern-heart", "ancient-hollow", "canopy-bridges", "hot-springs", "root-entry",
  "starlight-nexus",
]);

export const AREA_EXIT_LABELS: Readonly<Record<string, string>> = {
  "ancient-hollow": "Ancient Hollow", bay: "Bubblegum Bay",
  boardwalk: "Boardwalk", "canopy-bridges": "Enchanted Canopy",
  cavern: "Crystal Cavern", "cavern-heart": "Crystal Heart",
  "cavern-mirrors": "Mirror Hall", "cavern-resonance": "Resonance Chamber",
  crossing: "Willowbrook", enchanted: "Enchanted Forest",
  field: "Playing Field", greenhouse: "Old Greenhouse",
  "grotto-entry": "Sea-Glass Descent", "grotto-heart": "Tide Heart",
  "grotto-vault": "Sunken Vault", hills: "Clover Hills",
  "hot-springs": "Alpine Hot Springs", island: "Starlight Island",
  "jordan-cabin": "Jordan's Cabin", "kelp-cove": "Kelp Cove",
  lane: "Sunberry Lane", "mill-gearhouse": "Mill Gearhouse",
  "mill-loft": "Mill Bell Loft", "mill-yard": "Old Mill Yard",
  "milo-house": "Milo's Loft", mist: "Misty Path",
  park: "Meadow Park", pass: "Pinecone Pass",
  playground: "Playground", plaza: "Town Plaza",
  "root-entry": "Root Labyrinth", "rosie-cottage": "Rosie's Cottage",
  sanctuary: "Sanctuary", school: "School",
  "school-basement": "Supply Cellar", "starlight-nexus": "Starlight Nexus",
  "sue-cottage": "Sue's Cottage", "tidal-market": "Coral Pier Market",
  trail: "Cliffside Trail", woods: "Whispering Woods",
};

function titleCase(text: string): string {
  return text.split(/\s+/).filter((w) => w.length > 0)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/** Returns true for triggers rendered as outdoor stepping-stone + signpost pathways. */
export function isPathwayTrigger(trigger: Pick<AreaTrigger, "kind" | "cue">): boolean {
  if (trigger.cue === "signpost") return true;
  if (trigger.cue === "ring" || trigger.cue === "none") return false;
  return trigger.kind === "pathway" || trigger.kind === "arch";
}

/** Returns true for triggers rendered with subtle proximity ground approach rings. */
export function isDoorCueTrigger(trigger: Pick<AreaTrigger, "kind" | "cue">): boolean {
  if (trigger.cue === "none" || trigger.cue === "signpost") return false;
  if (trigger.cue === "ring") return true;
  return !isPathwayTrigger(trigger);
}

/** Resolves the watercolor ground/stone biome palette for an outdoor area. */
export function pathwayBiomeForArea(areaId: string): PathwayBiome {
  if (COAST_PATHWAY_AREAS.has(areaId)) return "coast";
  if (MOUNTAIN_PATHWAY_AREAS.has(areaId)) return "mountain";
  return "meadow";
}

/** Formats concise, Title-Cased wooden trail sign text for a destination area. */
export function formatExitLabel(areaId: string, areaName: string): string {
  const curated = AREA_EXIT_LABELS[areaId];
  if (curated !== undefined) return curated;
  const trimmed = areaName.trim();
  return titleCase(trimmed.length > 0 ? trimmed : areaId.replace(/-/g, " "));
}
