import type { Area, Direction, Point, Polygon, State } from "./types";
import { distance, pointInPolygon } from "./geometry";
import {
  DEFAULT_LANTERN_RANGE, DEFAULT_PUSHABLE_RADIUS, directionVector, mirrorOrientation,
  pushablePosition,
  type PrismBeamSegment, type PrismMirrorDef, type PrismOrientation, type PrismReceiverDef,
} from "./puzzles-defs";
import { lanternTierBonuses } from "./workbench";

export * from "./puzzles-defs";

const DEFAULT_RECEIVER_RADIUS = 28;
const PRISM_MAX_BOUNCES = 8;
const PRISM_MIRROR_HIT_RADIUS = 20;

export function reflectDirection(
  incoming: Direction,
  orientation: PrismOrientation,
): Direction | null {
  if (orientation === "ne") {
    if (incoming === "down") return "right";
    if (incoming === "left") return "up";
    return null;
  }
  if (orientation === "se") {
    if (incoming === "up") return "right";
    if (incoming === "left") return "down";
    return null;
  }
  if (orientation === "sw") {
    if (incoming === "up") return "left";
    if (incoming === "right") return "down";
    return null;
  }
  if (incoming === "down") return "left";
  if (incoming === "right") return "up";
  return null;
}

function rayPolygonHits(origin: Point, vec: Point, polygon: Polygon): number[] {
  const hits: number[] = [];
  for (let index = 0; index < polygon.length; index += 1) {
    const start = polygon[index];
    const end = polygon[(index + 1) % polygon.length];
    if (start === undefined || end === undefined) continue;
    const ex = end[0] - start[0];
    const ey = end[1] - start[1];
    const denom = vec.x * ey - vec.y * ex;
    if (Math.abs(denom) <= 0.0000001) continue;
    const dx = start[0] - origin.x;
    const dy = start[1] - origin.y;
    const t = (dx * ey - dy * ex) / denom;
    const s = (dx * vec.y - dy * vec.x) / denom;
    if (t > 0.001 && s >= -0.0001 && s <= 1.0001) hits.push(t);
  }
  return hits;
}

function rayWallDistance(area: Area, state: State, origin: Point, vec: Point): number {
  const candidates = rayPolygonHits(origin, vec, area.walkable);
  for (const blocker of area.blockers) {
    candidates.push(...rayPolygonHits(origin, vec, blocker));
  }
  candidates.sort((a, b) => a - b);
  let wallT = Math.max(area.width, area.height);
  for (const hitT of candidates) {
    const probe = {
      x: origin.x + vec.x * (hitT + 0.75),
      y: origin.y + vec.y * (hitT + 0.75),
    };
    const blocked =
      !pointInPolygon(probe, area.walkable) ||
      area.blockers.some((blocker) => pointInPolygon(probe, blocker));
    if (blocked) {
      wallT = hitT;
      break;
    }
  }
  for (const def of area.puzzles?.pushables ?? []) {
    const pos = pushablePosition(area, state, def);
    const radius = def.radius ?? DEFAULT_PUSHABLE_RADIUS;
    const dx = pos.x - origin.x;
    const dy = pos.y - origin.y;
    const along = dx * vec.x + dy * vec.y;
    const perp = Math.abs(dx * -vec.y + dy * vec.x);
    if (along > 0.001 && perp <= radius) {
      const chord = Math.sqrt(Math.max(0, radius * radius - perp * perp));
      const hitT = Math.max(0.001, along - chord);
      if (hitT < wallT) wallT = hitT;
    }
  }
  return wallT;
}

export function tracePrismBeams(
  area: Area,
  state: State,
): { segments: PrismBeamSegment[]; energizedReceivers: string[]; activeEmitters: string[] } {
  const puzzles = area.puzzles;
  const emitters = puzzles?.emitters ?? [];
  if (puzzles === undefined || emitters.length === 0) {
    return { segments: [], energizedReceivers: [], activeEmitters: [] };
  }
  const mirrors = puzzles.mirrors ?? [];
  const receivers = puzzles.receivers ?? [];
  const segments: PrismBeamSegment[] = [];
  const energizedSet = new Set<string>();
  const activeEmitters: string[] = [];
  const lanternBonus = lanternTierBonuses(state);
  const mirrorHitRadius = PRISM_MIRROR_HIT_RADIUS + lanternBonus.beamHitBonus;

  for (const emitter of emitters) {
    const lanternNeeded = emitter.requiresLantern === true;
    const range = (emitter.lanternRange ?? DEFAULT_LANTERN_RANGE) * lanternBonus.rangeScale;
    const active =
      !lanternNeeded ||
      (state.lantern && state.area === area.id && distance(state.player, emitter) <= range);
    if (!active) continue;
    activeEmitters.push(emitter.id);

    let origin: Point = { x: emitter.x, y: emitter.y };
    let dir: Direction = emitter.direction;
    let lastMirrorId: string | undefined;

    for (let bounce = 0; bounce <= PRISM_MAX_BOUNCES; bounce += 1) {
      const vec = directionVector(dir);
      const wallT = rayWallDistance(area, state, origin, vec);

      let nearestMirror: { def: PrismMirrorDef; along: number } | undefined;
      for (const mirror of mirrors) {
        if (mirror.id === lastMirrorId) continue;
        const dx = mirror.x - origin.x;
        const dy = mirror.y - origin.y;
        const along = dx * vec.x + dy * vec.y;
        const perp = Math.abs(dx * -vec.y + dy * vec.x);
        if (along > 4 && along <= wallT && perp <= mirrorHitRadius) {
          if (nearestMirror === undefined || along < nearestMirror.along) {
            nearestMirror = { def: mirror, along };
          }
        }
      }

      let nearestReceiver: { def: PrismReceiverDef; along: number } | undefined;
      for (const receiver of receivers) {
        const radius = (receiver.radius ?? DEFAULT_RECEIVER_RADIUS) + lanternBonus.beamHitBonus;
        const dx = receiver.x - origin.x;
        const dy = receiver.y - origin.y;
        const along = dx * vec.x + dy * vec.y;
        const perp = Math.abs(dx * -vec.y + dy * vec.x);
        if (along > 4 && along <= wallT && perp <= radius) {
          if (nearestReceiver === undefined || along < nearestReceiver.along) {
            nearestReceiver = { def: receiver, along };
          }
        }
      }

      if (
        nearestReceiver !== undefined &&
        (nearestMirror === undefined || nearestReceiver.along <= nearestMirror.along)
      ) {
        segments.push({
          from: origin,
          to: {
            x: origin.x + vec.x * nearestReceiver.along,
            y: origin.y + vec.y * nearestReceiver.along,
          },
          requiresLantern: lanternNeeded,
        });
        energizedSet.add(nearestReceiver.def.id);
        break;
      }

      if (nearestMirror !== undefined) {
        const hitPoint = { x: nearestMirror.def.x, y: nearestMirror.def.y };
        segments.push({ from: origin, to: hitPoint, requiresLantern: lanternNeeded });
        const nextDir = reflectDirection(dir, mirrorOrientation(area, state, nearestMirror.def));
        if (nextDir === null) break;
        origin = hitPoint;
        dir = nextDir;
        lastMirrorId = nearestMirror.def.id;
        continue;
      }

      segments.push({
        from: origin,
        to: { x: origin.x + vec.x * wallT, y: origin.y + vec.y * wallT },
        requiresLantern: lanternNeeded,
      });
      break;
    }
  }

  return { segments, energizedReceivers: [...energizedSet], activeEmitters };
}
