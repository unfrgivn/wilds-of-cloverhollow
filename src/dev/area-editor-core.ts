import type {
  Area, AreaTrigger, Direction, ExitCue, ExitKind, Point, Polygon, Spawn,
} from "../core";
import { computeExitOutwardDirection, computeSignPosition } from "../render/exit-markers";

export type EditorInteractable = Area["interactables"][number];
export type EditorPatch = {
  walkable: Polygon;
  blockers: Polygon[];
  triggers: AreaTrigger[];
  spawns: Record<string, Spawn>;
  interactables: EditorInteractable[];
};
export type EditorSelection =
  | null
  | { kind: "walkable"; vertex?: number }
  | { kind: "blocker"; index: number; vertex?: number }
  | { kind: "trigger"; id: string; vertex?: number }
  | { kind: "signPos"; triggerId: string }
  | { kind: "spawn"; id: string }
  | { kind: "interactable"; id: string };
export type EditorLayers = {
  walkable: boolean;
  blockers: boolean;
  props: boolean;
  triggers: boolean;
  spawns: boolean;
  interactables: boolean;
  partySlots: boolean;
  signTethers: boolean;
};
export type EditorHistory = {
  past: EditorPatch[];
  present: EditorPatch;
  future: EditorPatch[];
};
export type PolygonTarget =
  | { target: "walkable" }
  | { target: "blocker"; index: number }
  | { target: "trigger"; id: string };
export type EditorDragHandle =
  | ({ kind: "vertex"; vertex: number } & PolygonTarget)
  | ({ kind: "midpoint"; afterVertex: number } & PolygonTarget)
  | { kind: "polygon"; target: "blocker"; index: number }
  | { kind: "polygon"; target: "trigger"; id: string }
  | { kind: "signPos"; triggerId: string }
  | { kind: "spawn"; id: string }
  | { kind: "interactable"; id: string };
export type EditorHit = { selection: EditorSelection; handle: EditorDragHandle };
export type TriggerUpdate = {
  id?: string;
  kind?: ExitKind | "";
  cue?: ExitCue | "auto";
  label?: string;
  target?: { area: string; spawn: string };
  oneWay?: boolean;
  requires?: { variable: string; knot: string } | null;
  signPos?: Point | null;
};
export type InteractableUpdate = {
  id?: string;
  point?: Point;
  prompt?: EditorInteractable["prompt"];
  knot?: string;
};

export const DEFAULT_EDITOR_LAYERS: EditorLayers = {
  walkable: true, blockers: true, props: true, triggers: true,
  spawns: true, interactables: true, partySlots: true, signTethers: true,
};
export const MAX_HISTORY_STEPS = 80;
export const FACINGS: readonly Direction[] = ["up", "right", "down", "left"];

export function roundCoord(value: number, snap = false): number {
  return snap ? Math.round(value / 5) * 5 : Math.round(value);
}

function clonePoly(poly: Polygon): Polygon {
  return poly.map(([x, y]) => [x, y]);
}

function cloneTrigger(t: AreaTrigger): AreaTrigger {
  return {
    id: t.id,
    polygon: clonePoly(t.polygon),
    target: { area: t.target.area, spawn: t.target.spawn },
    ...(t.requires === undefined ? {} : { requires: { ...t.requires } }),
    ...(t.requiresAfterBoss === undefined ? {} : { requiresAfterBoss: { ...t.requiresAfterBoss } }),
    ...(t.kind === undefined ? {} : { kind: t.kind }),
    ...(t.label === undefined ? {} : { label: t.label }),
    ...(t.signPos === undefined ? {} : { signPos: { x: t.signPos.x, y: t.signPos.y } }),
    ...(t.cue === undefined ? {} : { cue: t.cue }),
    ...(t.oneWay === undefined ? {} : { oneWay: t.oneWay }),
  };
}

export function clonePatch(patch: EditorPatch): EditorPatch {
  const spawns: Record<string, Spawn> = {};
  for (const [id, s] of Object.entries(patch.spawns)) {
    spawns[id] = { x: s.x, y: s.y, facing: s.facing };
  }
  return {
    walkable: clonePoly(patch.walkable),
    blockers: patch.blockers.map(clonePoly),
    triggers: patch.triggers.map(cloneTrigger),
    spawns,
    interactables: patch.interactables.map((item) => ({
      id: item.id,
      knot: item.knot,
      point: { x: item.point.x, y: item.point.y },
      prompt: item.prompt,
    })),
  };
}

export function patchFromArea(area: Area): EditorPatch {
  return clonePatch({
    walkable: area.walkable,
    blockers: area.blockers,
    triggers: area.triggers,
    spawns: area.spawns,
    interactables: area.interactables,
  });
}

export function applyPatchToArea(area: Area, patch: EditorPatch): Area {
  return { ...area, ...clonePatch(patch) };
}

export function serializeAreaPatch(patch: EditorPatch): EditorPatch {
  const roundPoly = (poly: Polygon): Polygon =>
    poly.map(([x, y]) => [roundCoord(x), roundCoord(y)]);
  const spawns: Record<string, Spawn> = {};
  for (const [id, s] of Object.entries(patch.spawns)) {
    spawns[id] = { x: roundCoord(s.x), y: roundCoord(s.y), facing: s.facing };
  }
  return {
    walkable: roundPoly(patch.walkable),
    blockers: patch.blockers.map(roundPoly),
    triggers: patch.triggers.map((t): AreaTrigger => {
      const label = t.label?.trim();
      const req = t.requires && t.requires.variable.trim() && t.requires.knot.trim()
        ? { variable: t.requires.variable.trim(), knot: t.requires.knot.trim() }
        : undefined;
      return {
        id: t.id,
        polygon: roundPoly(t.polygon),
        target: { area: t.target.area, spawn: t.target.spawn },
        ...(req === undefined ? {} : { requires: req }),
        ...(t.requiresAfterBoss === undefined
          ? {}
          : { requiresAfterBoss: { ...t.requiresAfterBoss } }),
        ...(t.kind === undefined ? {} : { kind: t.kind }),
        ...(label === undefined || label.length === 0 ? {} : { label }),
        ...(t.signPos === undefined
          ? {}
          : { signPos: { x: roundCoord(t.signPos.x), y: roundCoord(t.signPos.y) } }),
        ...(t.cue === undefined ? {} : { cue: t.cue }),
        ...(t.oneWay === true ? { oneWay: true } : {}),
      };
    }),
    spawns,
    interactables: patch.interactables.map((item) => ({
      id: item.id,
      knot: item.knot,
      point: { x: roundCoord(item.point.x), y: roundCoord(item.point.y) },
      prompt: item.prompt,
    })),
  };
}

export function createHistory(initial: EditorPatch): EditorHistory {
  return { past: [], present: clonePatch(initial), future: [] };
}

export function pushHistory(history: EditorHistory, next: EditorPatch): EditorHistory {
  const past = [...history.past, clonePatch(history.present)];
  const trimmed = past.length > MAX_HISTORY_STEPS
    ? past.slice(past.length - MAX_HISTORY_STEPS)
    : past;
  return { past: trimmed, present: clonePatch(next), future: [] };
}

export function undoHistory(history: EditorHistory): EditorHistory {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  if (previous === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: clonePatch(previous),
    future: [clonePatch(history.present), ...history.future].slice(0, MAX_HISTORY_STEPS),
  };
}

export function redoHistory(history: EditorHistory): EditorHistory {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  if (next === undefined) return history;
  return {
    past: [...history.past, clonePatch(history.present)].slice(-MAX_HISTORY_STEPS),
    present: clonePatch(next),
    future: history.future.slice(1),
  };
}

export function polygonCentroid(poly: Polygon): Point {
  if (poly.length === 0) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  for (const [x, y] of poly) {
    sx += x;
    sy += y;
  }
  return { x: sx / poly.length, y: sy / poly.length };
}

export function effectiveSignPos(
  area: Pick<Area, "width" | "height" | "spawns" | "walkable">,
  trigger: AreaTrigger,
): Point {
  const centroid = polygonCentroid(trigger.polygon);
  const dir = computeExitOutwardDirection(area, trigger, centroid);
  return computeSignPosition(area, trigger, centroid, dir);
}
