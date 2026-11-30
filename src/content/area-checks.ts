import {
  distanceToPolygon, pointInPolygon, type Area, type Point, type Polygon,
} from "../core";
import {
  bodyCoverage, GRID, hidersOf, possibleStates, propBlockerErrors, propDrawingErrors, scenarios,
  type HiddenPosition, type Hiders, type Scenario,
} from "./area-prop-checks";
export { areaConnectionErrors, navigationQualityErrors } from "./area-connection-checks";
export {
  collectStoryKnots,
  portalGraphErrors,
  portalGraphSummary,
  type PortalGraphSummary,
  type PortalLinkRef,
} from "./portal-checks";
export {
  bodyCoverage, hidersOf, possibleStates, propBlockerErrors, propDrawingErrors,
  type HiddenPosition, type Hiders, type Scenario,
};

/**
 * Authoring check: can Fae stand somewhere scenery hides most of her?
 *
 * Fae's body is approximated by a box 50 units wide and 140 tall, standing on
 * her feet point. A prop draws over her where its picture overlaps her body
 * box and her feet are north of its front edge. We flood-fill every position
 * the core would allow from each spawn, on a 5-unit grid, and report positions
 * where props cover at least `maxCoverage` of the sampled body box. Canopies
 * don't count: they fade while she's behind them (spec 6).
 *
 *        x-25   x+25
 *   y-140 +------+   <- sampled every 5 units
 *         | Fae  |
 *       y +--*---+   <- feet point (the collision circle centre)
 */
const BODY_HALF_WIDTH = 25;
const BODY_HEIGHT = 140;

// Solid wherever someone or something may be under `scenario`: every person,
// the shut crossings, and every footprint its props' states can have.
export function solidOf(area: Area, scenario: Scenario): Area["blockers"] {
  return [
    ...area.blockers,
    ...(area.crossings ?? []).filter((crossing) => !scenario.open.has(crossing.opens))
      .map((crossing) => crossing.polygon),
    ...area.props.flatMap((prop) =>
      possibleStates(prop, scenario).flatMap((state) => state.footprint)),
    ...area.npcs.map((npc) => npc.footprint),
  ];
}

// A point more than `radius` outside a polygon's bounding box is neither inside
// it nor within `radius` of it, so the exact tests only run near the polygon.
// Flood fills ask this of every solid polygon at every grid point.
type Box = { minX: number; minY: number; maxX: number; maxY: number };
const boxes = new WeakMap<Polygon, Box>();

function boxOf(polygon: Polygon): Box {
  const known = boxes.get(polygon);
  if (known !== undefined) return known;
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const [x, y] of polygon) {
    box.minX = Math.min(box.minX, x);
    box.minY = Math.min(box.minY, y);
    box.maxX = Math.max(box.maxX, x);
    box.maxY = Math.max(box.maxY, y);
  }
  boxes.set(polygon, box);
  return box;
}

type BoundedPolygon = { polygon: Polygon; box: Box };

function clearOfBounded(item: BoundedPolygon, radius: number, point: Point): boolean {
  const { box } = item;
  if (point.x < box.minX - radius || point.x > box.maxX + radius ||
      point.y < box.minY - radius || point.y > box.maxY + radius)
    return true;
  return !pointInPolygon(point, item.polygon) && distanceToPolygon(point, item.polygon) >= radius;
}

function walkableBounded(
  walkArea: BoundedPolygon,
  solid: readonly BoundedPolygon[],
  radius: number,
  point: Point,
): boolean {
  const { box } = walkArea;
  if (point.x < box.minX + radius || point.x > box.maxX - radius ||
      point.y < box.minY + radius || point.y > box.maxY - radius ||
      !pointInPolygon(point, walkArea.polygon) ||
      distanceToPolygon(point, walkArea.polygon) < radius)
    return false;
  return solid.every((item) => clearOfBounded(item, radius, point));
}

export function walkable(
  area: Area,
  solid: Area["blockers"],
  radius: number,
  point: Point,
): boolean {
  return walkableBounded(
    { polygon: area.walkable, box: boxOf(area.walkable) },
    solid.map((polygon) => ({ polygon, box: boxOf(polygon) })),
    radius,
    point,
  );
}

const KEY_OFFSET = 32768;
const KEY_STRIDE = 65536;
const partsCache = new WeakMap<Area, Map<string, { spawns: string[]; points: Point[] }[]>>();

function gridKey(x: number, y: number): number {
  return (x + KEY_OFFSET) * KEY_STRIDE + (y + KEY_OFFSET);
}

/*
 * Every grid point Fae's feet can reach from a spawn, flooded on the 5-unit
 * grid, grouped into the floor's connected parts: each part lists the spawns
 * it holds. A room is one part; a room split in two (by furniture walling off
 * a door) has a spawn whose part holds no other door.
 */
export function reachableParts(
  area: Area,
  radius: number,
  scenario: Scenario,
): { spawns: string[]; points: Point[] }[] {
  const openKey = `${radius}|${[...scenario.open].sort().join(",")}`;
  let byScenario = partsCache.get(area);
  const cached = byScenario?.get(openKey);
  if (cached !== undefined) return cached;
  const walkArea: BoundedPolygon = { polygon: area.walkable, box: boxOf(area.walkable) };
  const solid: BoundedPolygon[] = solidOf(area, scenario).map((polygon) => ({
    polygon,
    box: boxOf(polygon),
  }));
  const seen = new Map<number, number>();
  const parts: { spawns: string[]; points: Point[] }[] = [];
  for (const [name, spawn] of Object.entries(area.spawns)) {
    const start = {
      x: Math.round(spawn.x / GRID) * GRID,
      y: Math.round(spawn.y / GRID) * GRID,
    };
    const key = gridKey(start.x, start.y);
    const known = seen.get(key);
    if (known !== undefined) {
      if (known >= 0) parts[known]?.spawns.push(name);
      continue;
    }
    if (!walkableBounded(walkArea, solid, radius, start)) {
      seen.set(key, -1);
      continue;
    }
    const points: Point[] = [];
    const part = { spawns: [name], points };
    const index = parts.push(part) - 1;
    seen.set(key, index);
    const queue = [start];
    for (let head = 0; head < queue.length; head += 1) {
      const point = queue[head];
      if (point === undefined) continue;
      part.points.push(point);
      for (const dx of [-GRID, 0, GRID]) {
        for (const dy of [-GRID, 0, GRID]) {
          if (dx === 0 && dy === 0) continue;
          const nx = point.x + dx;
          const ny = point.y + dy;
          const nextKey = gridKey(nx, ny);
          if (seen.has(nextKey)) continue;
          const next = { x: nx, y: ny };
          if (!walkableBounded(walkArea, solid, radius, next)) {
            seen.set(nextKey, -1);
            continue;
          }
          seen.set(nextKey, index);
          queue.push(next);
        }
      }
    }
  }
  if (byScenario === undefined) {
    byScenario = new Map();
    partsCache.set(area, byScenario);
  }
  byScenario.set(openKey, parts);
  return parts;
}

// Every spot Fae's feet can reach in some scenario.
export function reachablePositions(area: Area, radius: number): Point[] {
  const seen = new Set<number>();
  return scenarios(area).flatMap((scenario) => reachableParts(area, radius, scenario))
    .flatMap((part) => part.points).filter((point) => {
      const key = gridKey(point.x, point.y);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function hiddenPositions(
  area: Area,
  radius: number,
  maxCoverage = 0.75,
): HiddenPosition[] {
  const box = { half: BODY_HALF_WIDTH, height: BODY_HEIGHT };
  const found = new Map<number, HiddenPosition>();
  for (const scenario of scenarios(area)) {
    const hiders = hidersOf(area, scenario);
    if (hiders.props.length === 0) continue;
    for (const point of reachableParts(area, radius, scenario).flatMap((part) => part.points)) {
      const key = gridKey(point.x, point.y);
      if (found.has(key)) continue;
      const { coverage, by } = bodyCoverage(hiders, point, box);
      if (coverage >= maxCoverage) found.set(key, { ...point, coverage, by });
    }
  }
  return [...found.values()];
}
