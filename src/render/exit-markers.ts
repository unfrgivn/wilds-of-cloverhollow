import { distance, type Area, type Point, type Polygon, type State, type World } from "../core";
import { worldToScreen } from "./camera";

export type AreaTrigger = Area["triggers"][number];

export type ScreenInsets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type ExitMarkerWorld = {
  id: string;
  targetArea: string;
  label: string;
  centroid: Point;
  dirX: number;
  dirY: number;
  unlocked: boolean;
  distance: number;
  proximity: number;
};

export type ExitMarkerScreen = {
  id: string;
  targetArea: string;
  label: string;
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  unlocked: boolean;
  proximity: number;
};

export type ComputeExitMarkersScreenParams = {
  markers: readonly ExitMarkerWorld[];
  camera: Point;
  viewWidth: number;
  viewHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  zoom?: number;
  insets?: ScreenInsets;
};

export const EXIT_MARKER_PROXIMITY_RANGE = 210;

const EDGE_TOUCH_MARGIN = 65;
const NEAREST_SPAWN_RANGE = 260;
const OFFSCREEN_GRACE_PX = 40;
const VIEWPORT_MARGIN_X = 12;
const VIEWPORT_MARGIN_TOP = 16;
const VIEWPORT_MARGIN_BOTTOM = 16;
const PILL_CLEARANCE_X = 18;
const PILL_CLEARANCE_Y = 22;
const PILL_GAP_X = 6;
const PILL_GAP_Y = 6;
const OVERLAP_PASSES = 6;

const AREA_EXIT_LABELS: Readonly<Record<string, string>> = {
  arcade: "Arcade",
  "art-room": "Art Room",
  bay: "Bubblegum Bay",
  bedroom: "Fae's Bedroom",
  boardwalk: "Boardwalk",
  cafe: "Bon Appetit Café",
  cavern: "Crystal Cavern",
  classroom: "Classroom",
  clubhouse: "Clubhouse",
  crossing: "Willowbrook",
  "east-hall": "East Hall",
  enchanted: "Enchanted Forest",
  field: "Playing Field",
  gym: "School Gym",
  hills: "Clover Hills",
  island: "Starlight Island",
  "jordan-cabin": "Jordan's Cabin",
  kitchen: "Kitchen",
  lane: "Sunberry Lane",
  lodge: "Mountain Lodge",
  market: "Grocery Market",
  "milo-house": "Milo's Loft",
  mist: "Misty Path",
  music: "Music Room",
  park: "Meadow Park",
  parlor: "Ice Cream Parlor",
  pass: "Pinecone Pass",
  playground: "Playground",
  plaza: "Town Plaza",
  "rosie-cottage": "Rosie's Cottage",
  sanctuary: "Wildlife Sanctuary",
  school: "School Hallway",
  "sue-cottage": "Sue's Cottage",
  summit: "Alpine Summit",
  trail: "Cliffside Trail",
  woods: "Whispering Woods",
};

const ZERO_INSETS: ScreenInsets = { top: 0, right: 0, bottom: 0, left: 0 };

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

/** Formats a concise, Title-Cased destination label for a target area. */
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

/** Computes world-space exit marker metadata for every transition trigger in an area. */
export function computeExitMarkersWorld(
  area: Area,
  world: Pick<World, "areas" | "storyVariable">,
  state: Pick<State, "player" | "ink">,
): ExitMarkerWorld[] {
  const markers: ExitMarkerWorld[] = [];
  for (const trigger of area.triggers) {
    const centroid = polygonCentroid(trigger.polygon);
    if (centroid === null) continue;
    const targetArea = trigger.target.area;
    const targetName = world.areas[targetArea]?.name ?? targetArea;
    const label = formatExitLabel(targetArea, targetName);
    const dir = computeExitOutwardDirection(area, trigger, centroid);
    const unlocked = isExitUnlocked(trigger, world, state);
    const dist = distance(state.player, centroid);
    const proximity = clamp(1 - dist / EXIT_MARKER_PROXIMITY_RANGE, 0, 1);
    markers.push({
      id: trigger.id,
      targetArea,
      label,
      centroid,
      dirX: dir.x,
      dirY: dir.y,
      unlocked,
      distance: dist,
      proximity,
    });
  }
  return markers;
}

type PlacedMarker = {
  marker: ExitMarkerWorld;
  x: number;
  y: number;
  width: number;
  height: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

function estimatePillSize(label: string, compact: boolean): { width: number; height: number } {
  if (compact) {
    return {
      width: Math.max(60, Math.min(160, Math.round(32 + label.length * 6.0))),
      height: 22,
    };
  }
  return {
    width: Math.max(70, Math.min(184, Math.round(38 + label.length * 6.8))),
    height: 26,
  };
}

/**
 * Projects world-space exit markers to clamped, non-overlapping screen coordinates.
 * Markers well outside the viewport are skipped; edge-adjacent exits are nudged
 * slightly inward and clamped inside safe viewport insets.
 */
export function computeExitMarkersScreen(
  params: ComputeExitMarkersScreenParams,
): ExitMarkerScreen[] {
  const {
    markers,
    camera,
    viewWidth,
    viewHeight,
    viewportWidth,
    viewportHeight,
    zoom = 1,
    insets = ZERO_INSETS,
  } = params;
  if (markers.length === 0 || viewportWidth <= 0 || viewportHeight <= 0) return [];

  const compact = viewportHeight <= 500;
  const clearanceX = compact ? PILL_CLEARANCE_X - 4 : PILL_CLEARANCE_X;
  const clearanceY = compact ? PILL_CLEARANCE_Y - 4 : PILL_CLEARANCE_Y;
  const placed: PlacedMarker[] = [];

  for (const marker of markers) {
    const projected = worldToScreen(
      marker.centroid,
      camera,
      viewWidth,
      viewHeight,
      viewportWidth,
      viewportHeight,
      zoom,
    );
    if (
      projected.x < -OFFSCREEN_GRACE_PX ||
      projected.x > viewportWidth + OFFSCREEN_GRACE_PX ||
      projected.y < -OFFSCREEN_GRACE_PX ||
      projected.y > viewportHeight + OFFSCREEN_GRACE_PX
    ) {
      continue;
    }

    const { width, height } = estimatePillSize(marker.label, compact);
    const halfW = width / 2;
    const halfH = height / 2;
    const minX = insets.left + VIEWPORT_MARGIN_X + halfW;
    const maxX = viewportWidth - insets.right - VIEWPORT_MARGIN_X - halfW;
    const minY = insets.top + VIEWPORT_MARGIN_TOP + halfH;
    const maxY = viewportHeight - insets.bottom - VIEWPORT_MARGIN_BOTTOM - halfH;

    // Offset inward along (-dirX, -dirY) scaled by pill half-extents so the pill
    // sits cleanly beside the ground medallion rather than covering its chevron.
    const rawX = projected.x - marker.dirX * (halfW + clearanceX);
    const rawY = projected.y - marker.dirY * (halfH + clearanceY);

    placed.push({
      marker,
      x: clamp(rawX, minX, maxX),
      y: clamp(rawY, minY, maxY),
      width,
      height,
      minX,
      maxX,
      minY,
      maxY,
    });
  }

  for (let pass = 0; pass < OVERLAP_PASSES; pass += 1) {
    let moved = false;
    for (let i = 0; i < placed.length; i += 1) {
      const a = placed[i];
      if (a === undefined) continue;
      for (let j = i + 1; j < placed.length; j += 1) {
        const b = placed[j];
        if (b === undefined) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const overlapX = (a.width + b.width) / 2 + PILL_GAP_X - Math.abs(dx);
        const overlapY = (a.height + b.height) / 2 + PILL_GAP_Y - Math.abs(dy);
        if (overlapX <= 0 || overlapY <= 0) continue;

        moved = true;
        if (overlapY <= overlapX) {
          const sign = dy >= 0 ? 1 : -1;
          const halfShift = overlapY / 2;
          const nextAY = clamp(a.y - sign * halfShift, a.minY, a.maxY);
          const nextBY = clamp(b.y + sign * halfShift, b.minY, b.maxY);
          const remaining = overlapY - Math.abs(nextAY - a.y) - Math.abs(nextBY - b.y);
          a.y = nextAY;
          b.y = nextBY;
          if (remaining > 0.5) {
            const extraB = clamp(b.y + sign * remaining, b.minY, b.maxY);
            const usedB = Math.abs(extraB - b.y);
            b.y = extraB;
            const leftOver = remaining - usedB;
            if (leftOver > 0.5) {
              a.y = clamp(a.y - sign * leftOver, a.minY, a.maxY);
            }
          }
        } else {
          const sign = dx >= 0 ? 1 : -1;
          const halfShift = overlapX / 2;
          const nextAX = clamp(a.x - sign * halfShift, a.minX, a.maxX);
          const nextBX = clamp(b.x + sign * halfShift, b.minX, b.maxX);
          const remaining = overlapX - Math.abs(nextAX - a.x) - Math.abs(nextBX - b.x);
          a.x = nextAX;
          b.x = nextBX;
          if (remaining > 0.5) {
            const extraB = clamp(b.x + sign * remaining, b.minX, b.maxX);
            const usedB = Math.abs(extraB - b.x);
            b.x = extraB;
            const leftOver = remaining - usedB;
            if (leftOver > 0.5) {
              a.x = clamp(a.x - sign * leftOver, a.minX, a.maxX);
            }
          }
        }
      }
    }
    if (!moved) break;
  }

  return placed.map((entry) => ({
    id: entry.marker.id,
    targetArea: entry.marker.targetArea,
    label: entry.marker.label,
    x: Math.round(entry.x * 2) / 2,
    y: Math.round(entry.y * 2) / 2,
    dirX: entry.marker.dirX,
    dirY: entry.marker.dirY,
    unlocked: entry.marker.unlocked,
    proximity: entry.marker.proximity,
  }));
}

/** Projects all visible exit markers for the active area when the overworld is open. */
export function resolveExitMarkersScreen(params: {
  world: Pick<World, "areas" | "storyVariable">;
  state: State;
  loadedAreaId: string;
  photoMode: boolean;
  camera: Point | undefined;
  viewWidth: number;
  viewHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  zoom: number;
  insets?: ScreenInsets;
}): ExitMarkerScreen[] {
  const { world, state, loadedAreaId, photoMode, camera } = params;
  if (
    camera === undefined ||
    photoMode ||
    state.area === "harness" ||
    loadedAreaId !== state.area ||
    state.battle !== null ||
    state.arcade !== null ||
    state.dialogue !== null ||
    state.transition !== null ||
    state.journalOpen ||
    state.finale !== null ||
    state.cutscene !== undefined
  ) {
    return [];
  }
  const area = world.areas[state.area];
  if (area === undefined || area.triggers.length === 0) return [];
  return computeExitMarkersScreen({
    markers: computeExitMarkersWorld(area, world, state),
    camera,
    viewWidth: params.viewWidth,
    viewHeight: params.viewHeight,
    viewportWidth: params.viewportWidth,
    viewportHeight: params.viewportHeight,
    zoom: params.zoom,
    insets: params.insets,
  });
}
