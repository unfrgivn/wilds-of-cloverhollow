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

/** Outdoor screen-transition pathway triggers (excludes buildings, cottages, ladders, indoors). */
export const OUTDOOR_PATHWAY_TRIGGERS: Readonly<Record<string, ReadonlySet<string>>> = {
  park: new Set(["plaza-path", "hills", "milo-house", "rosie-cottage", "greenhouse"]),
  plaza: new Set(["park-path", "school-path", "bay-road", "playground-path"]),
  hills: new Set(["park", "woods", "sanctuary"]),
  woods: new Set(["pass", "hills", "ancient-hollow"]),
  bay: new Set(["plaza-road", "trail", "tidal-market", "kelp-cove", "sue-cottage"]),
  boardwalk: new Set(["crossing", "bay"]),
  crossing: new Set(["lane", "boardwalk"]),
  lane: new Set(["plaza", "crossing"]),
  trail: new Set(["bay", "pass"]),
  pass: new Set(["trail", "woods", "hot-springs", "jordan-cabin"]),
  field: new Set(["mist", "mill-yard"]),
  mist: new Set(["field", "forest", "root-arch"]),
  enchanted: new Set(["mist-door"]),
  playground: new Set(["plaza-path"]),
  sanctuary: new Set(["hills"]),
  island: new Set(["grotto-entry"]),
  cavern: new Set(["pass", "deep-cavern"]),
  "ancient-hollow": new Set(["woods"]),
  "canopy-bridges": new Set(["root-exit", "nexus-arch"]),
  "cavern-mirrors": new Set(["cavern", "cavern-resonance"]),
  "cavern-resonance": new Set(["cavern-mirrors", "cavern-heart"]),
  "cavern-heart": new Set(["cavern-resonance", "cavern-warp"]),
  "hot-springs": new Set(["pass"]),
  "kelp-cove": new Set(["bay"]),
  "mill-yard": new Set(["field"]),
  "root-entry": new Set(["mist-exit", "canopy-arch"]),
  "starlight-nexus": new Set(["canopy-exit", "enchanted-arch", "mist-shortcut"]),
  "tidal-market": new Set(["bay"]),
  "grotto-entry": new Set(["island", "grotto-vault"]),
  "grotto-vault": new Set(["grotto-entry", "grotto-heart"]),
  "grotto-heart": new Set(["grotto-vault"]),
};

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

/** Hand-tuned verge positions so wooden trail signs sit naturally clear of painted props. */
export const SIGN_POS_OVERRIDES: Readonly<Record<string, Point>> = {
  "park:plaza-path": { x: 295, y: 920 }, "park:milo-house": { x: 196, y: 432 },
  "park:rosie-cottage": { x: 544, y: 304 }, "park:hills": { x: 1288, y: 286 },
  "plaza:bay-road": { x: 1556, y: 616 }, "plaza:playground-path": { x: 548, y: 322 },
  "hills:park": { x: 112, y: 622 }, "bay:plaza-road": { x: 96, y: 608 },
  "bay:tidal-market": { x: 1410, y: 765 }, "bay:kelp-cove": { x: 1435, y: 905 },
  "bay:sue-cottage": { x: 355, y: 122 }, "field:mill-yard": { x: 1405, y: 278 },
  "pass:trail": { x: 1445, y: 902 }, "pass:hot-springs": { x: 1335, y: 925 },
  "pass:jordan-cabin": { x: 262, y: 618 }, "mist:forest": { x: 1280, y: 520 },
  "mist:root-arch": { x: 1320, y: 740 }, "woods:ancient-hollow": { x: 245, y: 472 },
  "island:grotto-entry": { x: 318, y: 410 }, "canopy-bridges:nexus-arch": { x: 1205, y: 315 },
  "cavern:deep-cavern": { x: 1310, y: 465 }, "root-entry:canopy-arch": { x: 1185, y: 365 },
  "cavern-mirrors:cavern": { x: 495, y: 468 },
  "cavern-resonance:cavern-heart": { x: 1355, y: 855 },
  "cavern-heart:cavern-warp": { x: 1020, y: 405 },
  "ancient-hollow:woods": { x: 1340, y: 472 },
  "kelp-cove:bay": { x: 616, y: 965 },
};

function titleCase(text: string): string {
  return text.split(/\s+/).filter((w) => w.length > 0)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/** Returns true strictly for outdoor trail/pathway screen transitions. */
export function isPathwayExit(areaId: string, triggerId: string): boolean {
  return OUTDOOR_PATHWAY_TRIGGERS[areaId]?.has(triggerId) ?? false;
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
