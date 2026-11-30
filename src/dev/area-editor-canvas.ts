import type { Area, Point } from "../core";
import type { SceneCameraOverride } from "../render/scene-camera";
import {
  deleteVertex,
  hitTestEditor,
  insertVertex,
  moveInteractable,
  moveSignPos,
  moveSpawn,
  moveVertex,
  rotateSpawn,
  translatePolygon,
  type EditorDragHandle,
  type EditorLayers,
  type EditorPatch,
  type EditorSelection,
  type PolygonTarget,
} from "./area-editor-model";
import { screenToEditorWorld } from "./area-editor-draw";

export {
  drawEditorOverlay,
  screenToEditorWorld,
  type EditorOverlayDrawParams,
} from "./area-editor-draw";

export type CanvasControllerCallbacks = {
  getMode: () => "edit" | "walk";
  getArea: () => Area;
  getPatch: () => EditorPatch;
  getLayers: () => EditorLayers;
  getSelection: () => EditorSelection;
  getSnap: () => boolean;
  getTransform: () => SceneCameraOverride;
  onSelect: (sel: EditorSelection) => void;
  onPreviewPatch: (patch: EditorPatch) => void;
  onCommitPatch: (patch: EditorPatch) => void;
  onPanBy: (dxCss: number, dyCss: number) => void;
  onZoomAt: (factor: number, anchorCss: Point) => void;
  onWalkClick: (worldPoint: Point) => void;
};

type DragState =
  | { kind: "pan"; lastX: number; lastY: number }
  | {
      kind: "edit";
      handle: EditorDragHandle;
      startWorld: Point;
      basePatch: EditorPatch;
      moved: boolean;
    };

export function attachEditorCanvasController(
  canvas: HTMLCanvasElement,
  cb: CanvasControllerCallbacks,
): () => void {
  let spaceHeld = false;
  let dragging: DragState | null = null;

  const localPoint = (ev: PointerEvent | WheelEvent): Point => {
    const rect = canvas.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  };

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (ev.target instanceof HTMLElement && ev.target.closest("input, textarea, select") !== null) {
      return;
    }
    if (cb.getMode() !== "edit") return;
    if (ev.code === "Space") {
      spaceHeld = true;
      canvas.style.cursor = "grab";
      ev.preventDefault();
      return;
    }
    if (ev.code === "Escape") {
      cb.onSelect(null);
      return;
    }
    const sel = cb.getSelection();
    if ((ev.code === "Delete" || ev.code === "Backspace") && sel !== null) {
      let target: PolygonTarget | null = null;
      let vertex: number | undefined;
      if (sel.kind === "walkable" && sel.vertex !== undefined) {
        target = { target: "walkable" };
        vertex = sel.vertex;
      } else if (sel.kind === "blocker" && sel.vertex !== undefined) {
        target = { target: "blocker", index: sel.index };
        vertex = sel.vertex;
      } else if (sel.kind === "trigger" && sel.vertex !== undefined) {
        target = { target: "trigger", id: sel.id };
        vertex = sel.vertex;
      }
      if (target !== null && vertex !== undefined) {
        const next = deleteVertex(cb.getPatch(), target, vertex);
        if (next !== cb.getPatch()) {
          cb.onCommitPatch(next);
          const nextSel: EditorSelection = target.target === "walkable"
            ? { kind: "walkable" }
            : target.target === "blocker"
              ? { kind: "blocker", index: target.index }
              : { kind: "trigger", id: target.id };
          cb.onSelect(nextSel);
          ev.preventDefault();
        }
      }
      return;
    }
    if ((ev.code === "KeyQ" || ev.code === "KeyE") && sel?.kind === "spawn") {
      const next = rotateSpawn(cb.getPatch(), sel.id, ev.code === "KeyE" ? 1 : -1);
      cb.onCommitPatch(next);
      ev.preventDefault();
    }
  };

  const onKeyUp = (ev: KeyboardEvent): void => {
    if (ev.code === "Space") {
      spaceHeld = false;
      canvas.style.cursor = "";
    }
  };

  const onPointerDown = (ev: PointerEvent): void => {
    const pt = localPoint(ev);
    const t = cb.getTransform();
    const worldPt = screenToEditorWorld(pt, t);
    if (cb.getMode() === "walk") {
      if (ev.button === 0) cb.onWalkClick(worldPt);
      return;
    }
    if (ev.button === 1 || (ev.button === 0 && spaceHeld)) {
      dragging = { kind: "pan", lastX: ev.clientX, lastY: ev.clientY };
      try {
        canvas.setPointerCapture(ev.pointerId);
      } catch {
        // Synthetic or detached pointer events cannot be captured.
      }
      canvas.style.cursor = "grabbing";
      ev.preventDefault();
      return;
    }
    if (ev.button !== 0) return;
    const hitRadius = 11 / Math.max(0.25, t.scale);
    const patch = cb.getPatch();
    const hit = hitTestEditor(
      patch, cb.getArea(), worldPt, cb.getLayers(), hitRadius, cb.getSelection(),
    );
    if (hit === null) {
      cb.onSelect(null);
      return;
    }
    cb.onSelect(hit.selection);
    let activePatch = patch;
    let handle = hit.handle;
    if (handle.kind === "midpoint") {
      const target: PolygonTarget = handle.target === "walkable"
        ? { target: "walkable" }
        : handle.target === "blocker"
          ? { target: "blocker", index: handle.index }
          : { target: "trigger", id: handle.id };
      activePatch = insertVertex(patch, target, handle.afterVertex, worldPt, cb.getSnap());
      cb.onPreviewPatch(activePatch);
      handle = { kind: "vertex", ...target, vertex: handle.afterVertex + 1 };
    }
    dragging = {
      kind: "edit",
      handle,
      startWorld: worldPt,
      basePatch: activePatch,
      moved: hit.handle.kind === "midpoint",
    };
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch {
      // Synthetic or detached pointer events cannot be captured.
    }
  };

  const onPointerMove = (ev: PointerEvent): void => {
    if (dragging === null) return;
    if (dragging.kind === "pan") {
      cb.onPanBy(ev.clientX - dragging.lastX, ev.clientY - dragging.lastY);
      dragging.lastX = ev.clientX;
      dragging.lastY = ev.clientY;
      return;
    }
    const worldPt = screenToEditorWorld(localPoint(ev), cb.getTransform());
    const snap = cb.getSnap();
    const h = dragging.handle;
    let next = dragging.basePatch;
    if (h.kind === "vertex") next = moveVertex(next, h, h.vertex, worldPt, snap);
    else if (h.kind === "polygon") {
      const dx = worldPt.x - dragging.startWorld.x;
      const dy = worldPt.y - dragging.startWorld.y;
      next = translatePolygon(next, h, dx, dy, snap);
    } else if (h.kind === "signPos") next = moveSignPos(next, h.triggerId, worldPt, snap);
    else if (h.kind === "spawn") next = moveSpawn(next, h.id, worldPt, snap);
    else if (h.kind === "interactable") next = moveInteractable(next, h.id, worldPt, snap);
    dragging.moved = true;
    cb.onPreviewPatch(next);
  };

  const onPointerUp = (ev: PointerEvent): void => {
    if (dragging === null) return;
    if (canvas.hasPointerCapture(ev.pointerId)) canvas.releasePointerCapture(ev.pointerId);
    if (dragging.kind === "edit" && dragging.moved) cb.onCommitPatch(cb.getPatch());
    dragging = null;
    canvas.style.cursor = spaceHeld ? "grab" : "";
  };

  const onWheel = (ev: WheelEvent): void => {
    if (cb.getMode() !== "edit") return;
    ev.preventDefault();
    const factor = ev.deltaY < 0 ? 1.12 : 1 / 1.12;
    cb.onZoomAt(factor, localPoint(ev));
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerUp);
    canvas.removeEventListener("wheel", onWheel);
  };
}
