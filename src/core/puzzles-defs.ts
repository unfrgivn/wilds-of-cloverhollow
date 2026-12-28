import type { Area, Direction, Point, Polygon, State } from "./types";

export const DEFAULT_PUSHABLE_RADIUS = 20;
export const DEFAULT_LANTERN_RANGE = 240;

export type PushableKind = "rock" | "crate" | "snowball";
export type PushableDef = {
  id: string; kind: PushableKind; x: number; y: number;
  radius?: number; slides?: boolean; lassoable?: boolean;
  /** Where it is found once goal `after` is solved, so a solved room stays solved. */
  settled?: { after: string; x: number; y: number };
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
export type PrismMirrorDef = {
  id: string; x: number; y: number; orientation: PrismOrientation;
  settled?: { after: string; orientation: PrismOrientation };
};
export type PrismReceiverDef = { id: string; x: number; y: number; radius?: number };

export type ResonanceBellStyle = "bell" | "seashell" | "shrine";
export type ResonanceBellDef = {
  id: string; x: number; y: number; sequence: Direction[];
  hintLabel?: string; radius?: number; style?: ResonanceBellStyle;
  /** The wheel hides the melody until this goal is solved. */
  clueFrom?: string;
  /** What "Look" opens here before Fae has the flute. */
  fluteless?: string;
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
  /** Ground the closed gate shuts in. Anyone found there is put back at the door. */
  encloses?: Polygon;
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
  /** A conversation opened once, when the goal is solved in play. */
  knot?: string;
};

export type AreaPuzzles = {
  pushables?: PushableDef[]; plates?: PressurePlateDef[]; emitters?: PrismEmitterDef[];
  mirrors?: PrismMirrorDef[]; receivers?: PrismReceiverDef[]; bells?: ResonanceBellDef[];
  grapples?: GrapplePostDef[]; bridges?: VineBridgeDef[];
  steppingStones?: SteppingStoneGroupDef[]; goals?: PuzzleGoalDef[];
};

export type PushableLiveState = { x: number; y: number; sliding?: { dx: number; dy: number } };

export type LassoArcState = {
  from: Point; to: Point; tick: number; duration: number;
  kind: "swing" | "pull" | "rotate" | "yank" | "miss";
  targetId?: string; landFrom?: Point; landTo?: Point;
};

export type FluteWheelState = {
  bellId: string; entered: Direction[]; status: "listening" | "matched" | "wrong";
  statusTicks: number; lastNote?: Direction; noteSeq: number;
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
  /** Opened as soon as nothing else is on screen. Never saved. */
  pendingKnot?: string;
};

export type PrismBeamSegment = { from: Point; to: Point; requiresLantern?: boolean };

export type PuzzleActionTarget = {
  kind:
    | "rotate-mirror" | "hold-plate" | "release-plate" | "play-bell" | "look-bell"
    | "reset-pushable";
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

export function pushableRest(state: State, def: PushableDef): Point {
  const { settled } = def;
  return settled !== undefined && state.puzzles?.[settled.after] === true
    ? { x: settled.x, y: settled.y } : { x: def.x, y: def.y };
}

export function pushablePosition(area: Area, state: State, def: PushableDef): Point {
  const live = state.area === area.id ? state.puzzleArea?.pushables?.[def.id] : undefined;
  return live === undefined ? pushableRest(state, def) : { x: live.x, y: live.y };
}

export function mirrorOrientation(
  area: Area,
  state: State,
  def: PrismMirrorDef,
): PrismOrientation {
  const live = state.area === area.id ? state.puzzleArea?.mirrors?.[def.id] : undefined;
  const { settled } = def;
  return live ?? (settled !== undefined && state.puzzles?.[settled.after] === true
    ? settled.orientation : def.orientation);
}
