import type { Point } from "./types";
import {
  interactablePoint, lookupAnchor, npcPoint, polygonCentroid,
  type AnchorSpec, type GraphState, type GraphWorld, type WayfinderEdge,
} from "./wayfinder-anchors";

export {
  critterPoint, glowPoint, interactablePoint, lookupAnchor, npcPoint, polygonCentroid,
  STAR_GEM_ANCHORS, type AnchorKind, type AnchorSpec, type GraphState, type GraphWorld,
  type StarGemAnchor, type WayfinderEdge, type WayfinderEdgeKind, type WayfinderObjective,
  type WayfinderResult,
} from "./wayfinder-anchors";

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
