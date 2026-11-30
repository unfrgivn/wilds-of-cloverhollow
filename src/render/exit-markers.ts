import { distance, type Area, type Point, type Polygon, type State, type World } from "../core";

export type AreaTrigger = Area["triggers"][number];

export type PathwayBiome = "meadow" | "coast" | "mountain";

export type SteppingStone = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rotation: number;
};

export type PathwayVisual = {
  id: string;
  targetArea: string;
  label: string;
  centroid: Point;
  dirX: number;
  dirY: number;
  unlocked: boolean;
  biome: PathwayBiome;
  stones: readonly SteppingStone[];
  signPos: Point;
};

export type DoorApproachCue = {
  id: string;
  centroid: Point;
  distance: number;
  proximity: number;
};

export const EXIT_DOOR_CUE_RANGE = 210;

const EDGE_TOUCH_MARGIN = 65;
const NEAREST_SPAWN_RANGE = 260;
const SIGN_MARGIN_X = 56;
const SIGN_MARGIN_TOP = 50;
const SIGN_MARGIN_BOTTOM = 28;
const STONE_EDGE_MARGIN = 14;

/** Outdoor screen-transition pathway triggers (excludes buildings, cottages, ladders, indoors). */
const OUTDOOR_PATHWAY_TRIGGERS: Readonly<Record<string, ReadonlySet<string>>> = {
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

const COAST_PATHWAY_AREAS: ReadonlySet<string> = new Set([
  "bay", "boardwalk", "trail", "island", "tidal-market",
  "kelp-cove", "grotto-entry", "grotto-vault", "grotto-heart",
]);
const MOUNTAIN_PATHWAY_AREAS: ReadonlySet<string> = new Set([
  "pass", "woods", "mist", "enchanted", "cavern", "cavern-mirrors", "cavern-resonance",
  "cavern-heart", "ancient-hollow", "canopy-bridges", "hot-springs", "root-entry",
  "starlight-nexus",
]);

const AREA_EXIT_LABELS: Readonly<Record<string, string>> = {
  "ancient-hollow": "Ancient Hollow",
  bay: "Bubblegum Bay",
  boardwalk: "Boardwalk",
  "canopy-bridges": "Enchanted Canopy",
  cavern: "Crystal Cavern",
  "cavern-heart": "Crystal Heart",
  "cavern-mirrors": "Mirror Hall",
  "cavern-resonance": "Resonance Chamber",
  crossing: "Willowbrook",
  enchanted: "Enchanted Forest",
  field: "Playing Field",
  greenhouse: "Old Greenhouse",
  "grotto-entry": "Sea-Glass Descent",
  "grotto-heart": "Tide Heart",
  "grotto-vault": "Sunken Vault",
  hills: "Clover Hills",
  "hot-springs": "Alpine Hot Springs",
  island: "Starlight Island",
  "jordan-cabin": "Jordan's Cabin",
  "kelp-cove": "Kelp Cove",
  lane: "Sunberry Lane",
  "mill-gearhouse": "Mill Gearhouse",
  "mill-loft": "Mill Bell Loft",
  "mill-yard": "Old Mill Yard",
  "milo-house": "Milo's Loft",
  mist: "Misty Path",
  park: "Meadow Park",
  pass: "Pinecone Pass",
  playground: "Playground",
  plaza: "Town Plaza",
  "root-entry": "Root Labyrinth",
  "rosie-cottage": "Rosie's Cottage",
  sanctuary: "Sanctuary",
  school: "School",
  "school-basement": "Supply Cellar",
  "starlight-nexus": "Starlight Nexus",
  "sue-cottage": "Sue's Cottage",
  "tidal-market": "Coral Pier Market",
  trail: "Cliffside Trail",
  woods: "Whispering Woods",
};

/** Hand-tuned verge positions so wooden trail signs sit naturally clear of painted props. */
const SIGN_POS_OVERRIDES: Readonly<Record<string, Point>> = {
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

function clamp(value: number, min: number, max: number): number {
  if (min > max) return (min + max) / 2;
  return Math.max(min, Math.min(max, value));
}

function normalize(dx: number, dy: number): Point | null {
  const len = Math.hypot(dx, dy);
  if (len <= 1e-6) return null;
  return { x: dx / len, y: dy / len };
}

function polygonCentroid(polygon: Polygon): Point | null {
  if (polygon.length === 0) return null;
  let sumX = 0;
  let sumY = 0;
  for (const [x, y] of polygon) {
    sumX += x;
    sumY += y;
  }
  return { x: sumX / polygon.length, y: sumY / polygon.length };
}

function titleCase(text: string): string {
  return text
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function hashSeed(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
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
  const base = trimmed.length > 0 ? trimmed : areaId.replace(/-/g, " ");
  return titleCase(base);
}

/** Returns true when a trigger has no story gate or its required variable is true. */
export function isExitUnlocked(
  trigger: Pick<AreaTrigger, "requires">,
  world: Pick<World, "storyVariable">,
  state: Pick<State, "ink">,
): boolean {
  if (trigger.requires === undefined) return true;
  return world.storyVariable(state.ink, trigger.requires.variable) === true;
}

/** Computes a normalized outward direction vector pointing through an exit trigger. */
export function computeExitOutwardDirection(
  area: Pick<Area, "width" | "height" | "spawns" | "walkable">,
  trigger: Pick<AreaTrigger, "id" | "polygon">,
  centroid: Point,
): Point {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of trigger.polygon) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  let edgeX = 0;
  let edgeY = 0;
  if (minX <= EDGE_TOUCH_MARGIN) edgeX -= 1;
  if (maxX >= area.width - EDGE_TOUCH_MARGIN) edgeX += 1;
  if (minY <= EDGE_TOUCH_MARGIN) edgeY -= 1;
  if (maxY >= area.height - EDGE_TOUCH_MARGIN) edgeY += 1;
  const edgeDir = normalize(edgeX, edgeY);
  if (edgeDir !== null) return edgeDir;

  let spawn: Point | undefined = area.spawns[trigger.id];
  if (spawn === undefined) {
    let bestDist = NEAREST_SPAWN_RANGE;
    for (const candidate of Object.values(area.spawns)) {
      const d = distance(centroid, candidate);
      if (d <= bestDist) {
        bestDist = d;
        spawn = candidate;
      }
    }
  }
  if (spawn !== undefined) {
    const spawnDir = normalize(centroid.x - spawn.x, centroid.y - spawn.y);
    if (spawnDir !== null) return spawnDir;
  }

  const walkCenter = polygonCentroid(area.walkable);
  if (walkCenter !== null) {
    const walkDir = normalize(centroid.x - walkCenter.x, centroid.y - walkCenter.y);
    if (walkDir !== null) return walkDir;
  }
  return { x: 0, y: 1 };
}

function maxOutwardStep(area: Pick<Area, "width" | "height">, centroid: Point, dir: Point): number {
  let maxT = -4;
  if (dir.x < -1e-4) maxT = Math.min(maxT, (centroid.x - STONE_EDGE_MARGIN) / -dir.x);
  if (dir.x > 1e-4) maxT = Math.min(maxT, (area.width - STONE_EDGE_MARGIN - centroid.x) / dir.x);
  if (dir.y < -1e-4) maxT = Math.min(maxT, (centroid.y - STONE_EDGE_MARGIN) / -dir.y);
  if (dir.y > 1e-4) maxT = Math.min(maxT, (area.height - STONE_EDGE_MARGIN - centroid.y) / dir.y);
  return Math.max(-14, maxT);
}

function buildSteppingStones(
  area: Pick<Area, "id" | "width" | "height">,
  triggerId: string,
  centroid: Point,
  dir: Point,
): SteppingStone[] {
  const seed = hashSeed(`${area.id}:${triggerId}`);
  const outerT = maxOutwardStep(area, centroid, dir);
  const offsets = [outerT - 54, outerT - 35, outerT - 17, outerT];
  const perpX = -dir.y;
  const perpY = dir.x;
  const stones: SteppingStone[] = [];

  for (let i = 0; i < offsets.length; i += 1) {
    const t = offsets[i] ?? 0;
    const h = hashSeed(`${seed}:${i}`);
    const weave = (i % 2 === 0 ? -1 : 1) * (3.2 + (h % 3));
    const jitter = ((h >>> 4) % 5) - 2;
    const rawX = centroid.x + dir.x * (t + jitter * 0.4) + perpX * weave;
    const rawY = centroid.y + dir.y * (t + jitter * 0.4) + perpY * weave;
    const rx = 12.2 + ((h >>> 8) % 4) * 0.9;
    const ry = 7.2 + ((h >>> 12) % 3) * 0.7;
    const angleJitter = (((h >>> 16) % 7) - 3) * 0.05;
    stones.push({
      x: Math.round(clamp(rawX, STONE_EDGE_MARGIN, area.width - STONE_EDGE_MARGIN) * 10) / 10,
      y: Math.round(clamp(rawY, STONE_EDGE_MARGIN, area.height - STONE_EDGE_MARGIN) * 10) / 10,
      rx: Math.round(rx * 10) / 10,
      ry: Math.round(ry * 10) / 10,
      rotation: Math.round(angleJitter * 100) / 100,
    });
  }
  return stones;
}

function computeSignPosition(
  area: Pick<Area, "id" | "width" | "height">,
  triggerId: string,
  centroid: Point,
  dir: Point,
): Point {
  const override = SIGN_POS_OVERRIDES[`${area.id}:${triggerId}`];
  const raw =
    override ??
    (() => {
      const mostlyHorizontal = Math.abs(dir.x) >= Math.abs(dir.y);
      if (mostlyHorizontal) {
        const inward = Math.min(72, Math.max(46, Math.abs(dir.x) * 64));
        const x = centroid.x - dir.x * inward;
        const vergeY = centroid.y < 140 ? centroid.y + 52 : centroid.y - 46;
        return { x, y: vergeY };
      }
      const xShift = centroid.x > area.width - 150 ? -56 : 56;
      const y = centroid.y - dir.y * 46;
      return { x: centroid.x + xShift, y };
    })();

  return {
    x: Math.round(clamp(raw.x, SIGN_MARGIN_X, area.width - SIGN_MARGIN_X)),
    y: Math.round(clamp(raw.y, SIGN_MARGIN_TOP, area.height - SIGN_MARGIN_BOTTOM)),
  };
}

/** Computes world-space stepping stones and wooden signpost layouts for outdoor pathway exits. */
export function computePathwayVisuals(
  area: Area,
  world: Pick<World, "areas" | "storyVariable">,
  state: Pick<State, "ink">,
): PathwayVisual[] {
  const visuals: PathwayVisual[] = [];
  const biome = pathwayBiomeForArea(area.id);

  for (const trigger of area.triggers) {
    if (!isPathwayExit(area.id, trigger.id)) continue;
    const centroid = polygonCentroid(trigger.polygon);
    if (centroid === null) continue;
    const targetArea = trigger.target.area;
    const targetName = world.areas[targetArea]?.name ?? targetArea;
    const label = formatExitLabel(targetArea, targetName);
    const dir = computeExitOutwardDirection(area, trigger, centroid);
    const unlocked = isExitUnlocked(trigger, world, state);
    const stones = buildSteppingStones(area, trigger.id, centroid, dir);
    const signPos = computeSignPosition(area, trigger.id, centroid, dir);
    visuals.push({
      id: trigger.id,
      targetArea,
      label,
      centroid,
      dirX: dir.x,
      dirY: dir.y,
      unlocked,
      biome,
      stones,
      signPos,
    });
  }
  return visuals;
}

/** Computes subtle proximity-only ground cues for non-pathway building and indoor door exits. */
export function computeDoorApproachCues(
  area: Area,
  state: Pick<State, "player">,
): DoorApproachCue[] {
  const cues: DoorApproachCue[] = [];
  for (const trigger of area.triggers) {
    if (isPathwayExit(area.id, trigger.id)) continue;
    const centroid = polygonCentroid(trigger.polygon);
    if (centroid === null) continue;
    const dist = distance(state.player, centroid);
    if (dist >= EXIT_DOOR_CUE_RANGE) continue;
    const proximity = clamp(1 - dist / EXIT_DOOR_CUE_RANGE, 0, 1);
    cues.push({
      id: trigger.id,
      centroid,
      distance: dist,
      proximity,
    });
  }
  return cues;
}
