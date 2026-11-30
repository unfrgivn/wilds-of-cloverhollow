import type { State } from "../core";
import type { EditorPatch, EditorSelection } from "./area-editor-model";
import type { AreaValidationReport } from "./area-editor-validate";

export type AreaEditorSaveResponse = {
  ok: boolean;
  file?: string;
  bytes?: number;
  error?: string;
};

export type AreaEditorInfo = {
  ready: boolean;
  areaId: string;
  mode: "edit" | "walk";
  dirty: boolean;
  selection: EditorSelection;
  zoom: number;
  player: { x: number; y: number; facing: State["facing"] };
  counts: { triggers: number; spawns: number; interactables: number; blockers: number };
  patch: EditorPatch;
};

export type AreaEditorHook = {
  selectArea: (id: string) => Promise<void>;
  setMode: (mode: "edit" | "walk") => void;
  select: (sel: EditorSelection) => void;
  getInfo: () => AreaEditorInfo;
  getValidation: () => AreaValidationReport;
  undo: () => boolean;
  redo: () => boolean;
  addTrigger: () => string;
  addSpawn: () => string;
  addInteractable: () => string;
  moveSelected: (dx: number, dy: number) => boolean;
  save: () => Promise<AreaEditorSaveResponse>;
};

export function isSaveResponse(val: unknown): val is AreaEditorSaveResponse {
  return typeof val === "object" && val !== null && "ok" in val && typeof val.ok === "boolean";
}

export async function postAreaPatch(
  areaId: string,
  serialized: EditorPatch,
): Promise<AreaEditorSaveResponse> {
  try {
    const resp = await fetch(`/__area-editor/area/${encodeURIComponent(areaId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(serialized),
    });
    const fallback = { ok: false, error: resp.statusText };
    const parsed: unknown = await resp.json().catch(() => fallback);
    if (!resp.ok || !isSaveResponse(parsed) || !parsed.ok) {
      const msg = isSaveResponse(parsed) && parsed.error ? parsed.error : `HTTP ${resp.status}`;
      return { ok: false, error: msg };
    }
    return parsed;
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

