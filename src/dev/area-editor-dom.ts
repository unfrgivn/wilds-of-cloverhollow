import type { Area, World } from "../core";
import type { EditorLayers } from "./area-editor-model";
import type { PanelHandlers } from "./area-editor-panel-types";

/** Creates a DOM element with an optional class name and text content. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, className?: string, text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Layer toggle order and labels for the sidebar's layer card. */
export const LAYER_LABELS: readonly [keyof EditorLayers, string][] = [
  ["walkable", "Walkable"],
  ["blockers", "Blockers"],
  ["props", "Props"],
  ["triggers", "Triggers"],
  ["spawns", "Spawns"],
  ["interactables", "Interactables"],
  ["partySlots", "Party Slots"],
  ["signTethers", "Sign Tethers"],
];

/** Fills the area picker with one option group per land, sorted by area id. */
export function populateAreaSelect(select: HTMLSelectElement, world: World): void {
  select.replaceChildren();
  const byLand = new Map<string, Area[]>();
  const landNames = new Map<string, string>(world.lands.map((l) => [l.id, l.name]));
  const areas = Object.values(world.areas)
    .filter((a) => a.id !== "harness")
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const area of areas) {
    const key = area.land ?? "_other";
    const list = byLand.get(key) ?? [];
    list.push(area);
    byLand.set(key, list);
  }
  const order = [...world.lands.map((l) => l.id), "_other"];
  for (const landId of order) {
    const groupAreas = byLand.get(landId);
    if (groupAreas === undefined || groupAreas.length === 0) continue;
    const group = el("optgroup");
    group.label = landNames.get(landId) ?? "Interiors & Other";
    for (const area of groupAreas) {
      const opt = el(
        "option",
        undefined,
        `${area.name} (${area.id}) · ${area.triggers.length}T ${area.interactables.length}I`,
      );
      opt.value = area.id;
      group.append(opt);
    }
    select.append(group);
  }
}

/** The toolbar's live element handles, re-read by the panel's `sync`. */
export type EditorToolbar = {
  toolbar: HTMLElement;
  areaSelect: HTMLSelectElement;
  unsavedBadge: HTMLElement;
  undoBtn: HTMLButtonElement;
  redoBtn: HTMLButtonElement;
  snapCb: HTMLInputElement;
  modeBtn: HTMLButtonElement;
  zoomResetBtn: HTMLButtonElement;
};

/** Builds the story-knot datalist plus the top toolbar and wires it to the handlers. */
export function createEditorToolbar(
  root: HTMLElement,
  world: World,
  storyKnots: readonly string[],
  handlers: PanelHandlers,
): EditorToolbar {
  const datalist = el("datalist");
  datalist.id = "editor-story-knots";
  for (const knot of storyKnots) {
    const opt = el("option");
    opt.value = knot;
    datalist.append(opt);
  }
  root.append(datalist);

  const toolbar = el("header", "ed-toolbar");
  const areaSelect = el("select", "ed-area-select");
  areaSelect.dataset.testid = "area-select";
  areaSelect.setAttribute("aria-label", "Select area");
  populateAreaSelect(areaSelect, world);
  areaSelect.addEventListener("change", () => handlers.onSelectArea(areaSelect.value));

  const unsavedBadge = el("span", "ed-unsaved", "● Unsaved");
  unsavedBadge.dataset.testid = "unsaved-badge";
  unsavedBadge.hidden = true;

  const undoBtn = el("button", "ed-btn", "Undo (⌘Z)");
  undoBtn.type = "button";
  undoBtn.addEventListener("click", handlers.onUndo);

  const redoBtn = el("button", "ed-btn", "Redo (⇧⌘Z)");
  redoBtn.type = "button";
  redoBtn.addEventListener("click", handlers.onRedo);

  const snapLabel = el("label", "ed-toggle");
  const snapCb = el("input");
  snapCb.type = "checkbox";
  snapCb.addEventListener("change", () => handlers.onToggleSnap(snapCb.checked));
  snapLabel.append(snapCb, el("span", undefined, "Snap 5u"));

  const modeBtn = el("button", "ed-btn ed-btn-accent", "Test Walk (P)");
  modeBtn.type = "button";
  modeBtn.dataset.testid = "mode-toggle";
  modeBtn.addEventListener("click", handlers.onToggleMode);

  const zoomOutBtn = el("button", "ed-btn ed-btn-sm", "-");
  zoomOutBtn.type = "button";
  zoomOutBtn.addEventListener("click", () => handlers.onZoomStep("out"));
  const zoomResetBtn = el("button", "ed-btn ed-btn-sm", "100%");
  zoomResetBtn.type = "button";
  zoomResetBtn.addEventListener("click", () => handlers.onZoomStep("reset"));
  const zoomInBtn = el("button", "ed-btn ed-btn-sm", "+");
  zoomInBtn.type = "button";
  zoomInBtn.addEventListener("click", () => handlers.onZoomStep("in"));

  const saveBtn = el("button", "ed-btn ed-btn-primary", "Save JSON (⌘S)");
  saveBtn.type = "button";
  saveBtn.dataset.testid = "save-btn";
  saveBtn.addEventListener("click", handlers.onSave);

  const copyBtn = el("button", "ed-btn", "Copy JSON");
  copyBtn.type = "button";
  copyBtn.addEventListener("click", handlers.onCopyJson);

  toolbar.append(
    areaSelect, unsavedBadge, undoBtn, redoBtn, snapLabel, modeBtn,
    zoomOutBtn, zoomResetBtn, zoomInBtn, saveBtn, copyBtn,
  );

  return { toolbar, areaSelect, unsavedBadge, undoBtn, redoBtn, snapCb, modeBtn, zoomResetBtn };
}
