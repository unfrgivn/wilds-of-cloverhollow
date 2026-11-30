import type { Area, World } from "../core";
import type { EditorLayers, EditorPatch, EditorSelection } from "./area-editor-model";
import type { AreaValidationReport } from "./area-editor-validate";

/** Callbacks the editor shell wires into the panel's toolbar and inspector controls. */
export type PanelHandlers = {
  onSelectArea: (areaId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleSnap: (snap: boolean) => void;
  onToggleMode: () => void;
  onZoomStep: (action: "in" | "out" | "reset") => void;
  onSave: () => void;
  onCopyJson: () => void;
  onAdd: (kind: "trigger" | "spawn" | "interactable" | "blocker") => void;
  onToggleLayer: (key: keyof EditorLayers, visible: boolean) => void;
  onSelectEntity: (sel: EditorSelection) => void;
  onPatch: (next: EditorPatch, nextSelection?: EditorSelection) => void;
  onJump: (targetArea: string, targetSelection: EditorSelection) => void;
};

/** Everything the panel needs to repaint one editor frame. */
export type PanelRenderState = {
  world: World;
  area: Area;
  patch: EditorPatch;
  dirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  snap: boolean;
  mode: "edit" | "walk";
  zoomPct: number;
  layers: EditorLayers;
  selection: EditorSelection;
  validation: AreaValidationReport;
  knotSet: ReadonlySet<string>;
};

/** The mounted editor chrome plus the imperative handles the shell drives. */
export type EditorPanelController = {
  toolbar: HTMLElement;
  sidebar: HTMLElement;
  stageSlot: HTMLElement;
  toastEl: HTMLElement;
  promptPillEl: HTMLElement;
  sync: (state: PanelRenderState) => void;
  showToast: (text: string, tone?: "ok" | "err" | "info") => void;
  setWalkBanner: (
    door: { area: string; spawn: string } | null,
    onFollow: () => void,
    onReturn: () => void,
  ) => void;
};
