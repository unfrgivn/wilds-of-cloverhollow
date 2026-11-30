import { distance, pointInPolygon, type Area, type Point, type Polygon } from "../core";
import { isPathwayTrigger } from "../render/exit-markers";
import {
  effectiveSignPos,
  type EditorHit,
  type EditorLayers,
  type EditorPatch,
  type EditorSelection,
  type PolygonTarget,
} from "./area-editor-core";

export * from "./area-editor-core";
export * from "./area-editor-ops";
export * from "./area-editor-ops-add";

function pointToSegmentDist(p: Point, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  const proj = lenSq === 0 ? 0 : ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / lenSq;
  const t = Math.max(0, Math.min(1, proj));
  return Math.hypot(p.x - (a[0] + t * dx), p.y - (a[1] + t * dy));
}

function selectedPolygon(
  patch: EditorPatch,
  selection: EditorSelection,
): { poly: Polygon; target: PolygonTarget } | null {
  if (selection === null) return null;
  if (selection.kind === "walkable") {
    return { poly: patch.walkable, target: { target: "walkable" } };
  }
  if (selection.kind === "blocker") {
    const poly = patch.blockers[selection.index];
    if (poly === undefined) return null;
    return { poly, target: { target: "blocker", index: selection.index } };
  }
  if (selection.kind === "trigger") {
    const trig = patch.triggers.find((t) => t.id === selection.id);
    if (trig === undefined) return null;
    return { poly: trig.polygon, target: { target: "trigger", id: trig.id } };
  }
  return null;
}

function selectionForTarget(target: PolygonTarget, vertex?: number): EditorSelection {
  if (target.target === "walkable") {
    return vertex === undefined ? { kind: "walkable" } : { kind: "walkable", vertex };
  }
  if (target.target === "blocker") {
    return vertex === undefined
      ? { kind: "blocker", index: target.index }
      : { kind: "blocker", index: target.index, vertex };
  }
  return vertex === undefined
    ? { kind: "trigger", id: target.id }
    : { kind: "trigger", id: target.id, vertex };
}

export function hitTestEditor(
  patch: EditorPatch,
  area: Pick<Area, "width" | "height" | "spawns" | "walkable">,
  worldPoint: Point,
  layers: EditorLayers,
  hitRadius: number,
  selection: EditorSelection = null,
): EditorHit | null {
  const selPoly = selectedPolygon(patch, selection);
  if (selPoly !== null) {
    for (let i = 0; i < selPoly.poly.length; i += 1) {
      const pt = selPoly.poly[i];
      if (pt !== undefined && distance(worldPoint, { x: pt[0], y: pt[1] }) <= hitRadius) {
        return {
          selection: selectionForTarget(selPoly.target, i),
          handle: { kind: "vertex", ...selPoly.target, vertex: i },
        };
      }
    }
  }
  if (layers.triggers) {
    const areaRef = {
      width: area.width,
      height: area.height,
      spawns: patch.spawns,
      walkable: patch.walkable,
    };
    for (const trigger of patch.triggers) {
      if (!isPathwayTrigger(trigger)) continue;
      const sign = effectiveSignPos(areaRef, trigger);
      if (distance(worldPoint, sign) <= hitRadius * 1.15) {
        return {
          selection: { kind: "signPos", triggerId: trigger.id },
          handle: { kind: "signPos", triggerId: trigger.id },
        };
      }
    }
  }
  if (layers.spawns) {
    for (const [id, spawn] of Object.entries(patch.spawns)) {
      if (distance(worldPoint, spawn) <= Math.max(hitRadius, 16)) {
        return { selection: { kind: "spawn", id }, handle: { kind: "spawn", id } };
      }
    }
  }
  if (layers.interactables) {
    for (const item of patch.interactables) {
      if (distance(worldPoint, item.point) <= Math.max(hitRadius, 15)) {
        return {
          selection: { kind: "interactable", id: item.id },
          handle: { kind: "interactable", id: item.id },
        };
      }
    }
  }
  if (selPoly !== null) {
    for (let i = 0; i < selPoly.poly.length; i += 1) {
      const a = selPoly.poly[i];
      const b = selPoly.poly[(i + 1) % selPoly.poly.length];
      if (a === undefined || b === undefined) continue;
      const mid = { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
      if (distance(worldPoint, mid) <= hitRadius * 0.9) {
        return {
          selection: selectionForTarget(selPoly.target, i + 1),
          handle: { kind: "midpoint", ...selPoly.target, afterVertex: i },
        };
      }
    }
  }
  if (layers.triggers) {
    for (let i = patch.triggers.length - 1; i >= 0; i -= 1) {
      const trigger = patch.triggers[i];
      if (trigger !== undefined && pointInPolygon(worldPoint, trigger.polygon)) {
        return {
          selection: { kind: "trigger", id: trigger.id },
          handle: { kind: "polygon", target: "trigger", id: trigger.id },
        };
      }
    }
  }
  if (layers.blockers) {
    for (let i = patch.blockers.length - 1; i >= 0; i -= 1) {
      const poly = patch.blockers[i];
      if (poly !== undefined && pointInPolygon(worldPoint, poly)) {
        return {
          selection: { kind: "blocker", index: i },
          handle: { kind: "polygon", target: "blocker", index: i },
        };
      }
    }
  }
  if (layers.walkable) {
    for (let i = 0; i < patch.walkable.length; i += 1) {
      const a = patch.walkable[i];
      const b = patch.walkable[(i + 1) % patch.walkable.length];
      if (a !== undefined && b !== undefined && pointToSegmentDist(worldPoint, a, b) <= hitRadius) {
        return {
          selection: { kind: "walkable" },
          handle: { kind: "vertex", target: "walkable", vertex: i },
        };
      }
    }
  }
  return null;
}
