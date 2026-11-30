import type { Area, Point, Polygon } from "../core";
import { clonePatch, polygonCentroid, roundCoord, type EditorPatch } from "./area-editor-core";

function uniqueId(base: string, existing: ReadonlySet<string>): string {
  if (!existing.has(base)) return base;
  for (let n = 2; n < 1000; n += 1) {
    const candidate = `${base}-${n}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
}

function defaultCenter(area: Pick<Area, "width" | "height" | "walkable">, center?: Point): Point {
  if (center !== undefined) return { x: roundCoord(center.x), y: roundCoord(center.y) };
  const c = polygonCentroid(area.walkable);
  return {
    x: roundCoord(Math.max(80, Math.min(area.width - 80, c.x || area.width / 2))),
    y: roundCoord(Math.max(80, Math.min(area.height - 80, c.y || area.height / 2))),
  };
}

export function addTrigger(
  patch: EditorPatch,
  area: Pick<Area, "width" | "height" | "walkable">,
  targetArea: string,
  targetSpawn: string,
  center?: Point,
): { patch: EditorPatch; id: string } {
  const next = clonePatch(patch);
  const id = uniqueId("new-exit", new Set(next.triggers.map((t) => t.id)));
  const c = defaultCenter(area, center);
  const poly: Polygon = [
    [c.x - 40, c.y - 25], [c.x + 40, c.y - 25],
    [c.x + 40, c.y + 25], [c.x - 40, c.y + 25],
  ];
  next.triggers.push({
    id,
    polygon: poly,
    target: { area: targetArea, spawn: targetSpawn },
    kind: "door",
  });
  return { patch: next, id };
}

export function deleteTrigger(patch: EditorPatch, id: string): EditorPatch {
  const next = clonePatch(patch);
  next.triggers = next.triggers.filter((t) => t.id !== id);
  return next;
}

export function addSpawn(
  patch: EditorPatch,
  area: Pick<Area, "width" | "height" | "walkable">,
  center?: Point,
): { patch: EditorPatch; id: string } {
  const next = clonePatch(patch);
  const id = uniqueId("new-spawn", new Set(Object.keys(next.spawns)));
  const c = defaultCenter(area, center);
  next.spawns[id] = { x: c.x, y: c.y, facing: "down" };
  return { patch: next, id };
}

export function deleteSpawn(patch: EditorPatch, id: string): EditorPatch {
  const next = clonePatch(patch);
  delete next.spawns[id];
  return next;
}

export function addInteractable(
  patch: EditorPatch,
  area: Pick<Area, "width" | "height" | "walkable">,
  defaultKnot: string,
  center?: Point,
): { patch: EditorPatch; id: string } {
  const next = clonePatch(patch);
  const id = uniqueId("new-spot", new Set(next.interactables.map((i) => i.id)));
  const c = defaultCenter(area, center);
  next.interactables.push({ id, knot: defaultKnot, point: c, prompt: "Look" });
  return { patch: next, id };
}

export function deleteInteractable(patch: EditorPatch, id: string): EditorPatch {
  const next = clonePatch(patch);
  next.interactables = next.interactables.filter((i) => i.id !== id);
  return next;
}

export function addBlocker(
  patch: EditorPatch,
  area: Pick<Area, "width" | "height" | "walkable">,
  center?: Point,
): { patch: EditorPatch; index: number } {
  const next = clonePatch(patch);
  const c = defaultCenter(area, center);
  const index = next.blockers.push([
    [c.x - 35, c.y - 25], [c.x + 35, c.y - 25],
    [c.x + 35, c.y + 25], [c.x - 35, c.y + 25],
  ]) - 1;
  return { patch: next, index };
}

export function deleteBlocker(patch: EditorPatch, index: number): EditorPatch {
  const next = clonePatch(patch);
  next.blockers = next.blockers.filter((_, i) => i !== index);
  return next;
}
