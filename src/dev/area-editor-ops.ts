import type { Point, Polygon, Spawn } from "../core";
import {
  clonePatch,
  FACINGS,
  roundCoord,
  type EditorPatch,
  type InteractableUpdate,
  type PolygonTarget,
  type TriggerUpdate,
} from "./area-editor-core";

function mapPolygon(
  patch: EditorPatch,
  target: PolygonTarget,
  fn: (poly: Polygon) => Polygon,
): EditorPatch {
  const next = clonePatch(patch);
  if (target.target === "walkable") next.walkable = fn(next.walkable);
  else if (target.target === "blocker") {
    const poly = next.blockers[target.index];
    if (poly !== undefined) next.blockers[target.index] = fn(poly);
  } else {
    const trig = next.triggers.find((t) => t.id === target.id);
    if (trig !== undefined) trig.polygon = fn(trig.polygon);
  }
  return next;
}

export function moveVertex(
  patch: EditorPatch, target: PolygonTarget, vertex: number, point: Point, snap = false,
): EditorPatch {
  const x = roundCoord(point.x, snap);
  const y = roundCoord(point.y, snap);
  return mapPolygon(patch, target, (poly) => poly.map((pt, i) => (i === vertex ? [x, y] : pt)));
}

export function insertVertex(
  patch: EditorPatch, target: PolygonTarget, afterVertex: number, point: Point, snap = false,
): EditorPatch {
  const x = roundCoord(point.x, snap);
  const y = roundCoord(point.y, snap);
  return mapPolygon(patch, target, (poly) => [
    ...poly.slice(0, afterVertex + 1),
    [x, y],
    ...poly.slice(afterVertex + 1),
  ]);
}

export function deleteVertex(
  patch: EditorPatch, target: PolygonTarget, vertex: number,
): EditorPatch {
  return mapPolygon(patch, target, (poly) =>
    poly.length <= 3 ? poly : poly.filter((_, i) => i !== vertex),
  );
}

export function translatePolygon(
  patch: EditorPatch,
  target: Exclude<PolygonTarget, { target: "walkable" }>,
  dx: number,
  dy: number,
  snap = false,
): EditorPatch {
  return mapPolygon(patch, target, (poly) =>
    poly.map(([x, y]) => [roundCoord(x + dx, snap), roundCoord(y + dy, snap)]),
  );
}

export function moveSpawn(
  patch: EditorPatch, id: string, point: Point, snap = false,
): EditorPatch {
  const spawn = patch.spawns[id];
  if (spawn === undefined) return patch;
  const next = clonePatch(patch);
  next.spawns[id] = {
    x: roundCoord(point.x, snap),
    y: roundCoord(point.y, snap),
    facing: spawn.facing,
  };
  return next;
}

export function rotateSpawn(patch: EditorPatch, id: string, step: 1 | -1): EditorPatch {
  const spawn = patch.spawns[id];
  if (spawn === undefined) return patch;
  const idx = FACINGS.indexOf(spawn.facing);
  const nextFacing = FACINGS[(idx + step + FACINGS.length) % FACINGS.length] ?? "down";
  const next = clonePatch(patch);
  next.spawns[id] = { ...spawn, facing: nextFacing };
  return next;
}

export function renameSpawn(patch: EditorPatch, oldId: string, newId: string): EditorPatch {
  const trimmed = newId.trim();
  if (trimmed.length === 0 || trimmed === oldId || patch.spawns[oldId] === undefined) return patch;
  if (patch.spawns[trimmed] !== undefined) return patch;
  const next = clonePatch(patch);
  const rebuilt: Record<string, Spawn> = {};
  for (const [key, value] of Object.entries(next.spawns)) {
    rebuilt[key === oldId ? trimmed : key] = value;
  }
  next.spawns = rebuilt;
  return next;
}

export function moveSignPos(
  patch: EditorPatch, triggerId: string, point: Point, snap = false,
): EditorPatch {
  const next = clonePatch(patch);
  const trig = next.triggers.find((t) => t.id === triggerId);
  if (trig === undefined) return patch;
  trig.signPos = { x: roundCoord(point.x, snap), y: roundCoord(point.y, snap) };
  return next;
}

export function clearSignPos(patch: EditorPatch, triggerId: string): EditorPatch {
  const next = clonePatch(patch);
  const trig = next.triggers.find((t) => t.id === triggerId);
  if (trig === undefined) return patch;
  delete trig.signPos;
  return next;
}

export function moveInteractable(
  patch: EditorPatch, id: string, point: Point, snap = false,
): EditorPatch {
  const next = clonePatch(patch);
  const item = next.interactables.find((entry) => entry.id === id);
  if (item === undefined) return patch;
  item.point = { x: roundCoord(point.x, snap), y: roundCoord(point.y, snap) };
  return next;
}

export function updateTrigger(
  patch: EditorPatch, id: string, updates: TriggerUpdate,
): EditorPatch {
  const next = clonePatch(patch);
  const trig = next.triggers.find((t) => t.id === id);
  if (trig === undefined) return patch;
  if (updates.id !== undefined) {
    const trimmed = updates.id.trim();
    if (trimmed.length > 0 && trimmed !== id && !next.triggers.some((t) => t.id === trimmed)) {
      trig.id = trimmed;
    }
  }
  if (updates.kind !== undefined) {
    if (updates.kind === "") delete trig.kind;
    else trig.kind = updates.kind;
  }
  if (updates.cue !== undefined) {
    if (updates.cue === "auto") delete trig.cue;
    else trig.cue = updates.cue;
  }
  if (updates.label !== undefined) {
    const trimmed = updates.label.trim();
    if (trimmed.length === 0) delete trig.label;
    else trig.label = trimmed;
  }
  if (updates.target !== undefined) trig.target = { ...updates.target };
  if (updates.oneWay !== undefined) {
    if (updates.oneWay) trig.oneWay = true;
    else delete trig.oneWay;
  }
  if (updates.requires !== undefined) {
    if (updates.requires === null) delete trig.requires;
    else trig.requires = { ...updates.requires };
  }
  if (updates.signPos !== undefined) {
    if (updates.signPos === null) delete trig.signPos;
    else trig.signPos = { x: roundCoord(updates.signPos.x), y: roundCoord(updates.signPos.y) };
  }
  return next;
}

export function updateInteractable(
  patch: EditorPatch, id: string, updates: InteractableUpdate,
): EditorPatch {
  const next = clonePatch(patch);
  const item = next.interactables.find((entry) => entry.id === id);
  if (item === undefined) return patch;
  if (updates.id !== undefined) {
    const trimmed = updates.id.trim();
    if (trimmed.length > 0 && trimmed !== id && !next.interactables.some((i) => i.id === trimmed)) {
      item.id = trimmed;
    }
  }
  if (updates.point !== undefined) {
    item.point = { x: roundCoord(updates.point.x), y: roundCoord(updates.point.y) };
  }
  if (updates.prompt !== undefined) item.prompt = updates.prompt;
  if (updates.knot !== undefined) item.knot = updates.knot;
  return next;
}
