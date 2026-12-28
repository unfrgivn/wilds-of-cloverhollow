import type { Area, AreaTrigger, Direction, Point, Polygon } from "../core";
import { record } from "./parsers";
import {
  interactableErrors, triggerErrors, type PortalCheckContext,
} from "./portal-trigger-checks";
import { storyTags } from "./story-checks";

const FACING_WARNING_RANGE = 180;
const FACING_WARNING_DOT = 0.7;

export type PortalLinkRef = {
  fromArea: string;
  triggerId: string;
  label?: string;
  oneWay: boolean;
};

export type PortalGraphSummary = {
  areaCount: number;
  triggerCount: number;
  pathwayCount: number;
  doorCount: number;
  oneWayCount: number;
  interactableCount: number;
  incomingBySpawn: Record<string, PortalLinkRef[]>;
  facingWarnings: string[];
};

const FACING_VECTORS: Readonly<Record<Direction, Point>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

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

function isPathwayMeta(trigger: Pick<AreaTrigger, "kind" | "cue">): boolean {
  if (trigger.cue === "signpost") return true;
  if (trigger.cue === "ring" || trigger.cue === "none") return false;
  return trigger.kind === "pathway" || trigger.kind === "arch";
}

function isDoorMeta(trigger: Pick<AreaTrigger, "kind" | "cue">): boolean {
  if (trigger.cue === "none" || trigger.cue === "signpost") return false;
  if (trigger.cue === "ring") return true;
  return !isPathwayMeta(trigger);
}

/** Collects all top-level knot names from compiled Ink JSON (`story.root`). */
export function collectStoryKnots(story: Record<string, unknown>): ReadonlySet<string> {
  const knots = new Set<string>();
  const root = story.root;
  if (!Array.isArray(root) || root.length === 0) return knots;
  const named: unknown = root[root.length - 1];
  if (!record(named) || Array.isArray(named)) return knots;
  for (const key of Object.keys(named)) {
    if (key === "global decl" || key.startsWith("#")) continue;
    knots.add(key);
  }
  return knots;
}

function collectTravelDestinationAreas(story: Record<string, unknown>): ReadonlySet<string> {
  const destinations = new Set<string>();
  for (const tag of storyTags(story)) {
    const [, raw] = /^(?:travel|swing|hop):(.*)$/.exec(tag) ?? [];
    const [areaId] = raw?.trim().split(".") ?? [];
    if (areaId !== undefined && areaId.length > 0) destinations.add(areaId);
  }
  return destinations;
}

/** Conversations a puzzle opens: on solving a goal, or looking at a bell without a flute. */
function puzzleKnotErrors(area: Area, knots: ReadonlySet<string>): string[] {
  const named = [
    ...(area.puzzles?.goals ?? []).map((goal) => [goal.id, goal.knot] as const),
    ...(area.puzzles?.bells ?? []).map((bell) => [bell.id, bell.fluteless] as const),
  ];
  return named.flatMap(([id, knot]) => knot === undefined || knots.has(knot)
    ? [] : [`${area.id}: puzzle "${id}" names a missing knot "${knot}"`]);
}

/**
 * Validates world portal geometry, sign positions, interactables, Ink knot references,
 * and cross-area trigger reciprocity.
 */
export function portalGraphErrors(
  areas: Record<string, Area>,
  story?: Record<string, unknown>,
): string[] {
  const errors: string[] = [];
  const knots = story === undefined ? null : collectStoryKnots(story);
  const travelAreas =
    story === undefined ? new Set<string>() : collectTravelDestinationAreas(story);

  const outgoingByArea = new Map<string, Set<string>>();
  for (const area of Object.values(areas)) {
    const targets = new Set<string>();
    for (const trigger of area.triggers) targets.add(trigger.target.area);
    outgoingByArea.set(area.id, targets);
  }

  const ctx: PortalCheckContext = { knots, travelAreas, outgoingByArea };
  const sortedAreas = Object.values(areas).sort((a, b) => a.id.localeCompare(b.id));
  for (const area of sortedAreas) {
    const seenTriggers = new Set<string>();
    for (const trigger of area.triggers) {
      if (seenTriggers.has(trigger.id)) {
        errors.push(`${area.id}: duplicate trigger id "${trigger.id}"`);
      }
      seenTriggers.add(trigger.id);
      errors.push(...triggerErrors(area, trigger, ctx));
    }

    const seenInteractables = new Set<string>();
    for (const item of area.interactables) {
      if (seenInteractables.has(item.id)) {
        errors.push(`${area.id}: duplicate interactable id "${item.id}"`);
      }
      seenInteractables.add(item.id);
      errors.push(...interactableErrors(area, item, knots));
    }
    if (knots !== null) errors.push(...puzzleKnotErrors(area, knots));
  }

  return errors;
}

/** Summarizes portal counts, incoming links per arrival spawn, and spawn-facing advisories. */
export function portalGraphSummary(areas: Record<string, Area>): PortalGraphSummary {
  const sortedAreas = Object.values(areas).sort((a, b) => a.id.localeCompare(b.id));
  const incomingBySpawn: Record<string, PortalLinkRef[]> = {};
  let triggerCount = 0;
  let pathwayCount = 0;
  let doorCount = 0;
  let oneWayCount = 0;
  let interactableCount = 0;

  for (const area of sortedAreas) {
    interactableCount += area.interactables.length;
    for (const trigger of area.triggers) {
      triggerCount += 1;
      if (isPathwayMeta(trigger)) pathwayCount += 1;
      if (isDoorMeta(trigger)) doorCount += 1;
      if (trigger.oneWay === true) oneWayCount += 1;

      const key = `${trigger.target.area}.${trigger.target.spawn}`;
      const list = incomingBySpawn[key] ?? [];
      list.push({
        fromArea: area.id,
        triggerId: trigger.id,
        ...(trigger.label === undefined ? {} : { label: trigger.label }),
        oneWay: trigger.oneWay === true,
      });
      incomingBySpawn[key] = list;
    }
  }

  const facingWarnings: string[] = [];
  for (const area of sortedAreas) {
    for (const [spawnId, spawn] of Object.entries(area.spawns)) {
      const incoming = incomingBySpawn[`${area.id}.${spawnId}`];
      if (incoming === undefined || incoming.length === 0) continue;
      const facing = FACING_VECTORS[spawn.facing];
      for (const trigger of area.triggers) {
        if (trigger.target.area === area.id) continue;
        const centroid = polygonCentroid(trigger.polygon);
        if (centroid === null) continue;
        const dx = centroid.x - spawn.x;
        const dy = centroid.y - spawn.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 0 || dist > FACING_WARNING_RANGE) continue;
        const dot = (dx / dist) * facing.x + (dy / dist) * facing.y;
        if (dot > FACING_WARNING_DOT) {
          facingWarnings.push(
            `${area.id}.${spawnId} (facing ${spawn.facing}) faces trigger "${trigger.id}" ` +
              `-> ${trigger.target.area} (${Math.round(dist)}u, dot=${dot.toFixed(2)})`,
          );
        }
      }
    }
  }

  return {
    areaCount: sortedAreas.length,
    triggerCount,
    pathwayCount,
    doorCount,
    oneWayCount,
    interactableCount,
    incomingBySpawn,
    facingWarnings,
  };
}
