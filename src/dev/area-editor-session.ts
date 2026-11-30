import { type Area, type Point, type State, type World } from "../core";
import {
  addBlocker,
  addInteractable,
  addSpawn,
  addTrigger,
  applyPatchToArea,
  createHistory,
  DEFAULT_EDITOR_LAYERS,
  effectiveSignPos,
  moveInteractable,
  moveSignPos,
  moveSpawn,
  patchFromArea,
  pushHistory,
  redoHistory,
  serializeAreaPatch,
  translatePolygon,
  undoHistory,
  type EditorHistory,
  type EditorLayers,
  type EditorPatch,
  type EditorSelection,
} from "./area-editor-model";
import type { AreaEditorSaveResponse } from "./area-editor-api";
import {
  computeSpawnPartySlots,
  validateEditedArea,
  type AreaValidationReport,
} from "./area-editor-validate";

export type EditorSession = {
  getAreaId: () => string;
  setAreaId: (id: string, initialSelection?: EditorSelection) => boolean;
  getArea: () => Area;
  getHistory: () => EditorHistory;
  getPatch: () => EditorPatch;
  getSelection: () => EditorSelection;
  setSelection: (sel: EditorSelection) => void;
  getSnap: () => boolean;
  setSnap: (v: boolean) => void;
  getLayers: () => EditorLayers;
  setLayer: (key: keyof EditorLayers, v: boolean) => void;
  isDirty: () => boolean;
  getValidation: () => AreaValidationReport;
  refreshValidation: (full?: boolean) => void;
  applyPatch: (patch: EditorPatch, commit: boolean, nextSel?: EditorSelection) => void;
  undo: () => boolean;
  redo: () => boolean;
  addEntity: (kind: "trigger" | "spawn" | "interactable" | "blocker") => string;
  moveSelected: (dx: number, dy: number) => boolean;
  markSaved: (serialized: EditorPatch) => void;
};

export function createEditorSession(
  world: World,
  initialAreaId: string,
  knotSet: ReadonlySet<string>,
  sortedKnots: readonly string[],
  onMutated: () => void,
): EditorSession {
  const originalAreas: Record<string, Area> = { ...world.areas };
  const histories = new Map<string, EditorHistory>();
  const baselines = new Map<string, string>();
  for (const [id, area] of Object.entries(originalAreas)) {
    const initial = patchFromArea(area);
    histories.set(id, createHistory(initial));
    baselines.set(id, JSON.stringify(serializeAreaPatch(initial)));
  }

  let areaId = originalAreas[initialAreaId] !== undefined ? initialAreaId : "plaza";
  let selection: EditorSelection = null;
  let snap = false;
  let layers: EditorLayers = { ...DEFAULT_EDITOR_LAYERS };

  const getArea = (): Area => {
    const area = world.areas[areaId] ?? originalAreas[areaId];
    if (area === undefined) throw new Error(`Unknown area: ${areaId}`);
    return area;
  };

  const getHistory = (): EditorHistory => {
    const existing = histories.get(areaId);
    if (existing !== undefined) return existing;
    const fresh = createHistory(patchFromArea(getArea()));
    histories.set(areaId, fresh);
    return fresh;
  };

  const getPatch = (): EditorPatch => getHistory().present;
  const isDirty = (): boolean =>
    JSON.stringify(serializeAreaPatch(getPatch())) !== baselines.get(areaId);

  let validation = validateEditedArea(world, areaId, getArea(), knotSet);

  const refreshValidation = (full = true): void => {
    if (full) {
      validation = validateEditedArea(world, areaId, getArea(), knotSet);
    } else {
      validation = {
        ...validation,
        partySlotsBySpawn: computeSpawnPartySlots(world, getArea()),
      };
    }
    onMutated();
  };

  const syncAreaFromPatch = (patch: EditorPatch): void => {
    const base = originalAreas[areaId];
    if (base !== undefined) world.areas[areaId] = applyPatchToArea(base, patch);
  };

  const applyPatch = (patch: EditorPatch, commit: boolean, nextSel?: EditorSelection): void => {
    const cur = getHistory();
    histories.set(areaId, commit ? pushHistory(cur, patch) : { ...cur, present: patch });
    syncAreaFromPatch(patch);
    if (nextSel !== undefined) selection = nextSel;
    refreshValidation(commit);
  };

  const undo = (): boolean => {
    const cur = getHistory();
    if (cur.past.length === 0) return false;
    const prev = undoHistory(cur);
    histories.set(areaId, prev);
    syncAreaFromPatch(prev.present);
    refreshValidation(true);
    return true;
  };

  const redo = (): boolean => {
    const cur = getHistory();
    if (cur.future.length === 0) return false;
    const next = redoHistory(cur);
    histories.set(areaId, next);
    syncAreaFromPatch(next.present);
    refreshValidation(true);
    return true;
  };

  const addEntity = (kind: "trigger" | "spawn" | "interactable" | "blocker"): string => {
    const patch = getPatch();
    const area = getArea();
    if (kind === "trigger") {
      const dest = Object.keys(originalAreas).find((k) => k !== areaId && k !== "harness")
        ?? areaId;
      const destSpawn = Object.keys(originalAreas[dest]?.spawns ?? {})[0] ?? "door";
      const res = addTrigger(patch, area, dest, destSpawn);
      applyPatch(res.patch, true, { kind: "trigger", id: res.id });
      return res.id;
    }
    if (kind === "spawn") {
      const res = addSpawn(patch, area);
      applyPatch(res.patch, true, { kind: "spawn", id: res.id });
      return res.id;
    }
    if (kind === "interactable") {
      const res = addInteractable(patch, area, sortedKnots[0] ?? "notice_board");
      applyPatch(res.patch, true, { kind: "interactable", id: res.id });
      return res.id;
    }
    const res = addBlocker(patch, area);
    applyPatch(res.patch, true, { kind: "blocker", index: res.index });
    return `blocker-${res.index}`;
  };

  const moveSelected = (dx: number, dy: number): boolean => {
    const patch = getPatch();
    if (selection === null) return false;
    if (selection.kind === "spawn") {
      const s = patch.spawns[selection.id];
      if (s === undefined) return false;
      applyPatch(moveSpawn(patch, selection.id, { x: s.x + dx, y: s.y + dy }, snap), true);
      return true;
    }
    if (selection.kind === "interactable") {
      const targetId = selection.id;
      const item = patch.interactables.find((i) => i.id === targetId);
      if (item === undefined) return false;
      const pt: Point = { x: item.point.x + dx, y: item.point.y + dy };
      applyPatch(moveInteractable(patch, item.id, pt, snap), true);
      return true;
    }
    if (selection.kind === "signPos") {
      const targetTrigId = selection.triggerId;
      const trig = patch.triggers.find((t) => t.id === targetTrigId);
      if (trig === undefined) return false;
      const cur = effectiveSignPos(getArea(), trig);
      applyPatch(moveSignPos(patch, trig.id, { x: cur.x + dx, y: cur.y + dy }, snap), true);
      return true;
    }
    if (selection.kind === "trigger") {
      applyPatch(
        translatePolygon(patch, { target: "trigger", id: selection.id }, dx, dy, snap), true,
      );
      return true;
    }
    if (selection.kind === "blocker") {
      applyPatch(
        translatePolygon(patch, { target: "blocker", index: selection.index }, dx, dy, snap), true,
      );
      return true;
    }
    return false;
  };

  return {
    getAreaId: () => areaId,
    setAreaId: (id, initialSelection = null) => {
      if (originalAreas[id] === undefined) return false;
      areaId = id;
      selection = initialSelection;
      return true;
    },
    getArea,
    getHistory,
    getPatch,
    getSelection: () => selection,
    setSelection: (sel) => { selection = sel; onMutated(); },
    getSnap: () => snap,
    setSnap: (v) => { snap = v; onMutated(); },
    getLayers: () => layers,
    setLayer: (key, v) => { layers = { ...layers, [key]: v }; onMutated(); },
    isDirty,
    getValidation: () => validation,
    refreshValidation,
    applyPatch,
    undo,
    redo,
    addEntity,
    moveSelected,
    markSaved: (serialized) => {
      baselines.set(areaId, JSON.stringify(serialized));
      onMutated();
    },
  };
}
