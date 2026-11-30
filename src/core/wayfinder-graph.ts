import type { StarGemId } from "./journal-progress";
import type { Area, Point, Polygon, State, World } from "./types";

export type WayfinderEdgeKind = "door" | "transit";

export type WayfinderEdge = {
  from: string;
  to: string;
  point: Point;
  kind: WayfinderEdgeKind;
  triggerId: string;
  label: string;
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

export function resolveAreaPoint(
  world: GraphWorld,
  areaId: string,
  anchors: readonly AnchorSpec[],
): Point {
  const area = world.areas[areaId];
  if (area === undefined) return { x: 0, y: 0 };
  for (const anchor of anchors) {
    const point = lookupAnchor(area, anchor);
    if (point !== null) return point;
  }
  return { x: area.width / 2, y: area.height / 2 };
}

export function areaLabel(world: GraphWorld, areaId: string): string {
  return world.areas[areaId]?.name ?? areaId;
}

/**
 * Deterministic outgoing area-graph edges from `areaId`:
 * 1. Unlocked door triggers in declared order (targeting existing areas).
 * 2. Unlocked transit links (Star-Line Bus, Ski Lift, Rowboat).
 */
export function areaWayfinderEdges(
  world: GraphWorld,
  state: GraphState,
  areaId: string,
): WayfinderEdge[] {
  const area = world.areas[areaId];
  if (area === undefined) return [];

  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const edges: WayfinderEdge[] = [];

  for (const trigger of area.triggers) {
    const targetAreaId = trigger.target.area;
    if (world.areas[targetAreaId] === undefined) continue;
    if (trigger.requires !== undefined && !isSet(trigger.requires.variable)) continue;
    if (
      trigger.requiresAfterBoss !== undefined &&
      state.critters[trigger.requiresAfterBoss.critter] === "calm" &&
      !isSet(trigger.requiresAfterBoss.variable)
    ) {
      continue;
    }
    edges.push({
      from: areaId,
      to: targetAreaId,
      point: polygonCentroid(trigger.polygon),
      kind: "door",
      triggerId: trigger.id,
      label: areaLabel(world, targetAreaId),
    });
  }

  const pushTransit = (to: string, point: Point | null, triggerId: string): void => {
    if (point === null || world.areas[to] === undefined) return;
    edges.push({
      from: areaId,
      to,
      point,
      kind: "transit",
      triggerId,
      label: areaLabel(world, to),
    });
  };

  const bayBusOpen = isSet("visited_bay") || isSet("sue_joined");
  const passBusOpen = isSet("visited_pass") || isSet("rode_bus");

  if (areaId === "plaza") {
    const bus = npcPoint(area, "bus-stop");
    if (bayBusOpen) pushTransit("bay", bus, "bus-stop:bay");
    if (passBusOpen) pushTransit("pass", bus, "bus-stop:pass");
  } else if (areaId === "bay") {
    const bus = npcPoint(area, "bus-stop");
    pushTransit("plaza", bus, "bus-stop:plaza");
    if (passBusOpen) pushTransit("pass", bus, "bus-stop:pass");
    if (isSet("sue_joined")) {
      pushTransit("island", interactablePoint(area, "bay-boats"), "bay-boats");
    }
  } else if (areaId === "pass") {
    const bus = interactablePoint(area, "pass-bus-stop");
    pushTransit("plaza", bus, "pass-bus-stop:plaza");
    if (bayBusOpen) pushTransit("bay", bus, "pass-bus-stop:bay");
    if (state.critters["lodge-keeper"] === "calm") {
      pushTransit("summit", interactablePoint(area, "ski-lift"), "ski-lift");
    }
  } else if (areaId === "summit") {
    pushTransit("pass", interactablePoint(area, "summit-lift"), "summit-lift");
  } else if (areaId === "island") {
    pushTransit("bay", interactablePoint(area, "island-boat"), "island-boat");
  }

  return edges;
}

/** Deterministic FIFO BFS shortest area route from `fromArea` to `toArea`, or `null`. */
export function findAreaRoute(
  world: GraphWorld,
  state: GraphState,
  fromArea: string,
  toArea: string,
): { path: string[]; firstEdge: WayfinderEdge | null } | null {
  if (world.areas[fromArea] === undefined || world.areas[toArea] === undefined) return null;
  if (fromArea === toArea) return { path: [fromArea], firstEdge: null };

  const visited = new Set<string>([fromArea]);
  const queue: { area: string; path: string[]; firstEdge: WayfinderEdge | null }[] = [
    { area: fromArea, path: [fromArea], firstEdge: null },
  ];

  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    if (current === undefined) break;

    for (const edge of areaWayfinderEdges(world, state, current.area)) {
      if (visited.has(edge.to)) continue;
      const nextPath = [...current.path, edge.to];
      const firstEdge = current.firstEdge ?? edge;
      if (edge.to === toArea) {
        return { path: nextPath, firstEdge };
      }
      visited.add(edge.to);
      queue.push({ area: edge.to, path: nextPath, firstEdge });
    }
  }

  return null;
}
