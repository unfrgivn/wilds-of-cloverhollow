import type { World } from "../core";
import type { EditorLayers } from "./area-editor-model";
import { createEditorToolbar, el, LAYER_LABELS } from "./area-editor-dom";
import { renderSelectedInspector } from "./area-editor-inspector";
import type {
  EditorPanelController, PanelHandlers, PanelRenderState,
} from "./area-editor-panel-types";

export type {
  EditorPanelController, PanelHandlers, PanelRenderState,
} from "./area-editor-panel-types";

export function createEditorPanel(
  root: HTMLElement,
  world: World,
  storyKnots: readonly string[],
  handlers: PanelHandlers,
): EditorPanelController {
  root.className = "ed-shell";
  const {
    toolbar, areaSelect, unsavedBadge, undoBtn, redoBtn, snapCb, modeBtn, zoomResetBtn,
  } = createEditorToolbar(root, world, storyKnots, handlers);

  const body = el("div", "ed-body");
  const stageSlot = el("div", "ed-stage");
  const toastEl = el("div", "ed-toast");
  toastEl.hidden = true;
  const walkBannerEl = el("div", "ed-walk-banner");
  walkBannerEl.hidden = true;
  const promptPillEl = el("div", "ed-prompt-pill");
  promptPillEl.hidden = true;
  stageSlot.append(toastEl, walkBannerEl, promptPillEl);

  const sidebar = el("aside", "ed-sidebar");
  const addSection = el("section", "ed-card");
  addSection.append(el("h3", "ed-sec-title", "Quick Add"));
  const addGrid = el("div", "ed-add-grid");
  const addKinds: readonly ["trigger" | "spawn" | "interactable" | "blocker", string][] = [
    ["trigger", "+ Trigger"],
    ["spawn", "+ Spawn"],
    ["interactable", "+ Interactable"],
    ["blocker", "+ Blocker"],
  ];
  for (const [kind, label] of addKinds) {
    const btn = el("button", "ed-btn ed-btn-sm", label);
    btn.type = "button";
    btn.dataset.testid = `add-${kind}`;
    btn.addEventListener("click", () => handlers.onAdd(kind));
    addGrid.append(btn);
  }
  addSection.append(addGrid);

  const layerSection = el("section", "ed-card");
  layerSection.append(el("h3", "ed-sec-title", "Layers"));
  const layerGrid = el("div", "ed-layer-grid");
  const layerCheckboxes = new Map<keyof EditorLayers, HTMLInputElement>();
  for (const [key, label] of LAYER_LABELS) {
    const wrap = el("label", "ed-check-row");
    const cb = el("input");
    cb.type = "checkbox";
    cb.checked = true;
    cb.addEventListener("change", () => handlers.onToggleLayer(key, cb.checked));
    layerCheckboxes.set(key, cb);
    wrap.append(cb, el("span", undefined, label));
    layerGrid.append(wrap);
  }
  layerSection.append(layerGrid);

  const inspectorSection = el("section", "ed-card ed-inspector");
  inspectorSection.dataset.testid = "inspector";

  const validationSection = el("section", "ed-card ed-validation");
  validationSection.dataset.testid = "validation-drawer";
  const valHeader = el("div", "ed-val-head");
  const valTitle = el("h3", "ed-sec-title", "Live Validation");
  const valBadge = el("span", "ed-badge is-ok", "✓ 0 errors");
  valBadge.dataset.testid = "validation-badge";
  valHeader.append(valTitle, valBadge);
  const valList = el("ul", "ed-val-list");
  validationSection.append(valHeader, valList);

  sidebar.append(addSection, layerSection, inspectorSection, validationSection);
  body.append(stageSlot, sidebar);
  root.append(toolbar, body);

  let toastTimer: number | null = null;
  const showToast = (text: string, tone: "ok" | "err" | "info" = "info"): void => {
    toastEl.textContent = text;
    toastEl.className = `ed-toast is-${tone}`;
    toastEl.hidden = false;
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.hidden = true;
      toastTimer = null;
    }, 3400);
  };

  let lastInspectorKey = "";
  const sync = (s: PanelRenderState): void => {
    if (areaSelect.value !== s.area.id) areaSelect.value = s.area.id;
    unsavedBadge.hidden = !s.dirty;
    undoBtn.disabled = !s.canUndo;
    redoBtn.disabled = !s.canRedo;
    snapCb.checked = s.snap;
    modeBtn.textContent = s.mode === "edit" ? "Test Walk (P)" : "Back to Edit (P)";
    modeBtn.classList.toggle("is-walking", s.mode === "walk");
    zoomResetBtn.textContent = `${s.zoomPct}%`;
    for (const [key, cb] of layerCheckboxes) cb.checked = s.layers[key];

    const inspKey = JSON.stringify({
      area: s.area.id,
      sel: s.selection,
      patch: s.patch,
      slots: s.selection?.kind === "spawn"
        ? s.validation.partySlotsBySpawn[s.selection.id]
        : null,
      incoming: s.selection?.kind === "spawn"
        ? s.validation.incomingBySpawn[s.selection.id]
        : null,
    });
    if (inspKey !== lastInspectorKey) {
      lastInspectorKey = inspKey;
      renderSelectedInspector(inspectorSection, {
        world: s.world,
        area: s.area,
        patch: s.patch,
        selection: s.selection,
        validation: s.validation,
        knotSet: s.knotSet,
        onSelect: handlers.onSelectEntity,
        onPatch: handlers.onPatch,
        onJump: handlers.onJump,
      });
    }

    const errCount = s.validation.errors.length;
    const warnCount = s.validation.facingWarnings.length;
    valBadge.className = `ed-badge ${errCount === 0 ? "is-ok" : "is-err"}`;
    valBadge.textContent = errCount === 0
      ? `✓ 0 errors${warnCount > 0 ? ` · ${warnCount} warn` : ""}`
      : `✗ ${errCount} error${errCount === 1 ? "" : "s"}`;
    valList.replaceChildren();
    for (const err of s.validation.errors) {
      valList.append(el("li", "ed-val-err", err));
    }
    for (const warn of s.validation.facingWarnings) {
      valList.append(el("li", "ed-val-warn", `Facing: ${warn}`));
    }
    if (errCount === 0 && warnCount === 0) {
      valList.append(el("li", "ed-val-ok", "All connections, spawns, slots & portals clean."));
    }
  };

  const setWalkBanner = (
    door: { area: string; spawn: string } | null,
    onFollow: () => void,
    onReturn: () => void,
  ): void => {
    walkBannerEl.replaceChildren();
    if (door === null) {
      walkBannerEl.hidden = true;
      return;
    }
    const followBtn = el("button", "ed-btn ed-btn-primary ed-btn-sm", `Follow into ${door.area}`);
    followBtn.type = "button";
    followBtn.addEventListener("click", onFollow);
    const backBtn = el("button", "ed-btn ed-btn-sm", "Return to Spawn");
    backBtn.type = "button";
    backBtn.addEventListener("click", onReturn);
    walkBannerEl.append(
      el("span", undefined, `Door triggered -> ${door.area}.${door.spawn}`),
      followBtn,
      backBtn,
    );
    walkBannerEl.hidden = false;
  };

  return { toolbar, sidebar, stageSlot, toastEl, promptPillEl, sync, showToast, setWalkBanner };
}
