import type { Area, ExitCue, ExitKind, World } from "../core";
import type { EditorInteractable, EditorPatch, EditorSelection } from "./area-editor-model";
import type { AreaValidationReport } from "./area-editor-validate";
import { el } from "./area-editor-dom";

export type InspectorContext = {
  world: World;
  area: Area;
  patch: EditorPatch;
  selection: EditorSelection;
  validation: AreaValidationReport;
  knotSet: ReadonlySet<string>;
  onSelect: (sel: EditorSelection) => void;
  onPatch: (next: EditorPatch, nextSelection?: EditorSelection) => void;
  onJump: (targetArea: string, targetSelection: EditorSelection) => void;
};

export function isExitKind(v: string): v is ExitKind {
  return v === "door" || v === "pathway" || v === "stairs" || v === "arch";
}

export function isExitCueOrAuto(v: string): v is ExitCue | "auto" {
  return v === "auto" || v === "signpost" || v === "ring" || v === "none";
}

export function isPromptKind(v: string): v is EditorInteractable["prompt"] {
  return v === "Look" || v === "Talk" || v === "Play" || v === "Open";
}

export function fieldRow(labelText: string, control: HTMLElement): HTMLElement {
  const row = el("label", "ed-field");
  row.append(el("span", "ed-label", labelText), control);
  return row;
}

export function textInput(
  value: string, onCommit: (val: string) => void, listId?: string,
): HTMLInputElement {
  const input = el("input", "ed-input");
  input.type = "text";
  input.value = value;
  if (listId !== undefined) input.setAttribute("list", listId);
  input.addEventListener("change", () => onCommit(input.value));
  return input;
}

export function numInput(value: number, onCommit: (val: number) => void): HTMLInputElement {
  const input = el("input", "ed-input ed-num");
  input.type = "number";
  input.value = String(Math.round(value));
  input.addEventListener("change", () => {
    const parsed = Number(input.value);
    if (Number.isFinite(parsed)) onCommit(parsed);
  });
  return input;
}

export function selectInput(
  options: readonly { value: string; label: string }[],
  value: string,
  onChange: (val: string) => void,
): HTMLSelectElement {
  const select = el("select", "ed-input");
  for (const opt of options) {
    const o = el("option", undefined, opt.label);
    o.value = opt.value;
    if (opt.value === value) o.selected = true;
    select.append(o);
  }
  select.addEventListener("change", () => onChange(select.value));
  return select;
}

