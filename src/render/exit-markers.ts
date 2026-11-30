import { distance, type Area, type Point, type Polygon, type State, type World } from "../core";
import {
  EXIT_DOOR_CUE_RANGE, formatExitLabel, isPathwayExit, pathwayBiomeForArea, SIGN_POS_OVERRIDES,
  type AreaTrigger, type DoorApproachCue, type PathwayVisual, type SteppingStone,
} from "./exit-markers-catalog";

export {
  AREA_EXIT_LABELS, COAST_PATHWAY_AREAS, EXIT_DOOR_CUE_RANGE, formatExitLabel, isPathwayExit,
  MOUNTAIN_PATHWAY_AREAS, OUTDOOR_PATHWAY_TRIGGERS, pathwayBiomeForArea, SIGN_POS_OVERRIDES,
  type AreaTrigger, type DoorApproachCue, type PathwayBiome, type PathwayVisual,
  type SteppingStone,
} from "./exit-markers-catalog";

const EDGE_TOUCH_MARGIN = 65;
const NEAREST_SPAWN_RANGE = 260;
const SIGN_MARGIN_X = 56;
const SIGN_MARGIN_TOP = 50;
const SIGN_MARGIN_BOTTOM = 28;
const STONE_EDGE_MARGIN = 14;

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

function hashSeed(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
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
