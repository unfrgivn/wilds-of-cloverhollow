import type { Area, Direction, Point, Polygon, State } from "./types";
import { distance, pointInPolygon } from "./geometry";
import { lanternTierBonuses } from "./workbench";

export const DEFAULT_PUSHABLE_RADIUS = 20;
export const DEFAULT_LANTERN_RANGE = 240;
const DEFAULT_RECEIVER_RADIUS = 28;
const PRISM_MAX_BOUNCES = 8;
const PRISM_MIRROR_HIT_RADIUS = 20;

export type PushableKind = "rock" | "crate" | "snowball";
export type PushableDef = {
  id: string; kind: PushableKind; x: number; y: number;
  radius?: number; slides?: boolean; lassoable?: boolean;
};

export type PressurePlateDef = {
  id: string; x: number; y: number; radius?: number;
  companionHold?: boolean; preferredCompanion?: string; requiredCompanion?: string;
};

export type PrismOrientation = "ne" | "se" | "sw" | "nw";
export type PrismEmitterDef = {
  id: string; x: number; y: number; direction: Direction;
  requiresLantern?: boolean; lanternRange?: number;
};
export type PrismMirrorDef = { id: string; x: number; y: number; orientation: PrismOrientation };
export type PrismReceiverDef = { id: string; x: number; y: number; radius?: number };

export type ResonanceBellStyle = "bell" | "seashell" | "shrine";
export type ResonanceBellDef = {
  id: string; x: number; y: number; sequence: Direction[];
  hintLabel?: string; radius?: number; style?: ResonanceBellStyle;
};

export type GrapplePostKind = "post" | "lever" | "swing";
export type GrapplePostDef = {
  id: string; kind: GrapplePostKind; x: number; y: number;
  range?: number; requiresLasso?: boolean; landA?: Point; landB?: Point;
};

export type VineBridgeStyle = "vine" | "barrier";
export type VineBridgeDef = {
  id: string; style?: VineBridgeStyle; opensOn: string;
  polygon: Polygon; visualPoint?: Point;
};

export type SteppingStoneGroupDef = {
  id: string; gapPolygon: Polygon; stones: Point[];
  lanternRange?: number; permanentOnPuzzle?: string; overridesCrossing?: string;
};

export type PuzzleGoalDef = {
  id: string;
  requirePlates?: string[]; requireReceivers?: string[]; requireBells?: string[];
  requireLevers?: string[]; requireSteppingStones?: string[]; requirePuzzles?: string[];
  minPartySize?: number;
  inkVariable?: string; rewardCoins?: number;
  rewardSnacks?: number; rewardScraps?: number;
};

export type AreaPuzzles = {
  pushables?: PushableDef[];
  plates?: PressurePlateDef[];
  emitters?: PrismEmitterDef[];
  mirrors?: PrismMirrorDef[];
  receivers?: PrismReceiverDef[];
  bells?: ResonanceBellDef[];
  grapples?: GrapplePostDef[];
  bridges?: VineBridgeDef[];
  steppingStones?: SteppingStoneGroupDef[];
  goals?: PuzzleGoalDef[];
};

export type PushableLiveState = { x: number; y: number; sliding?: { dx: number; dy: number } };

export type LassoArcState = {
  from: Point;
  to: Point;
  tick: number;
  duration: number;
  kind: "swing" | "pull" | "rotate" | "yank" | "miss";
  targetId?: string;
  landFrom?: Point;
  landTo?: Point;
};

export type FluteWheelState = {
  bellId: string;
  entered: Direction[];
  status: "listening" | "matched" | "wrong";
  statusTicks: number;
  lastNote?: Direction;
  noteSeq: number;
};

export type AreaPuzzleState = {
  pushables?: Record<string, PushableLiveState>;
  mirrors?: Record<string, PrismOrientation>;
  pulledLevers?: string[];
  heldPlates?: Record<string, string>;
  solvedBells?: string[];
  steppedGroups?: string[];
  lasso?: LassoArcState;
  fluteWheel?: FluteWheelState;
  recentChime?: { note: Direction; tick: number };
  lastSolved?: { id: string; tick: number };
};

export type PrismBeamSegment = { from: Point; to: Point; requiresLantern?: boolean };

export type PuzzleActionTarget = {
  kind: "rotate-mirror" | "hold-plate" | "release-plate" | "play-bell" | "reset-pushable";
  id: string;
  point: Point;
  prompt: string;
};

export function directionVector(dir: Direction): Point {
  if (dir === "up") return { x: 0, y: -1 };
  if (dir === "down") return { x: 0, y: 1 };
  if (dir === "left") return { x: -1, y: 0 };
  return { x: 1, y: 0 };
}

export function facingBetween(from: Point, to: Point): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "up" : "down";
}

export function rotateOrientation(orientation: PrismOrientation): PrismOrientation {
  if (orientation === "ne") return "se";
  if (orientation === "se") return "sw";
  if (orientation === "sw") return "nw";
  return "ne";
}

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

export function pushablePosition(area: Area, state: State, def: PushableDef): Point {
  const live = state.area === area.id ? state.puzzleArea?.pushables?.[def.id] : undefined;
  return live === undefined ? { x: def.x, y: def.y } : { x: live.x, y: live.y };
}

export function mirrorOrientation(
  area: Area,
  state: State,
  def: PrismMirrorDef,
): PrismOrientation {
  const live = state.area === area.id ? state.puzzleArea?.mirrors?.[def.id] : undefined;
  return live ?? def.orientation;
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
