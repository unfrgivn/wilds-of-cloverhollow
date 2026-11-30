import "./area-editor.css";
import { Application } from "pixi.js";
import { collectStoryKnots } from "../content/area-checks";
import { loadBrowserContent } from "../content/load";
import { Keyboard } from "../platform/keyboard";
import { GameView } from "../render/view";
import { attachEditorCanvasController, drawEditorOverlay } from "./area-editor-canvas";
import { serializeAreaPatch, type EditorSelection } from "./area-editor-model";
import { createEditorPanel } from "./area-editor-panel";
import {
  type AreaEditorHook,
} from "./area-editor-api";
import { createEditorSession } from "./area-editor-session";
import { createEditorViewport } from "./area-editor-viewport";
import { createWalkController } from "./area-editor-walk";
import { createWalkBanner } from "./area-editor-walk-banner";
import { saveArea } from "./area-editor-save";
import { bindEditorShortcuts } from "./area-editor-shortcuts";
import { createAreaEditorHook } from "./area-editor-hook";

export type { AreaEditorHook, AreaEditorInfo, AreaEditorSaveResponse } from "./area-editor-api";

declare global {
  interface Window {
    __areaEditor?: AreaEditorHook;
  }
}

async function boot(): Promise<void> {
  const root = document.querySelector<HTMLElement>("#editor-root");
  if (root === null) throw new Error("Missing #editor-root");
  const { world, fixtures } = await loadBrowserContent();
  const baseFixture = fixtures["new-game"];
  if (baseFixture === undefined) throw new Error("Missing new-game fixture");

  const knotSet = collectStoryKnots(world.story);
  const sortedKnots = [...knotSet].sort();
  const params = new URLSearchParams(window.location.search);
  const initialArea = params.get("area") ?? "plaza";

  let mode: "edit" | "walk" = "edit";
  let ready = false;
  let needsPanelSync = true;

  const viewport = createEditorViewport();
  const session = createEditorSession(world, initialArea, knotSet, sortedKnots, () => {
    walk.resetNav();
    needsPanelSync = true;
  });

  const panel = createEditorPanel(root, world, sortedKnots, {
    onSelectArea: (id) => { void selectArea(id); },
    onUndo: () => { session.undo(); },
    onRedo: () => { session.redo(); },
    onToggleSnap: (v) => { session.setSnap(v); },
    onToggleMode: () => { setMode(mode === "edit" ? "walk" : "edit"); },
    onZoomStep: (action) => {
      if (action === "reset") viewport.fitToArea(session.getArea());
      else {
        viewport.zoomAt(
          action === "in" ? 1.2 : 1 / 1.2,
          { x: viewport.stageWidth() / 2, y: viewport.stageHeight() / 2 },
        );
      }
      needsPanelSync = true;
    },
    onSave: () => { void saveArea(session, panel); },
    onCopyJson: () => {
      const json = JSON.stringify(serializeAreaPatch(session.getPatch()), null, 2);
      void navigator.clipboard?.writeText(json)
        .then(() => panel.showToast("Copied area patch JSON to clipboard", "ok"))
        .catch(() => panel.showToast("Clipboard unavailable; use Save JSON", "err"));
    },
    onAdd: (kind) => { session.addEntity(kind); },
    onToggleLayer: (key, visible) => { session.setLayer(key, visible); },
    onSelectEntity: (sel) => { session.setSelection(sel); },
    onPatch: (next, nextSel) => { session.applyPatch(next, true, nextSel); },
    onJump: (targetArea, targetSel) => {
      void selectArea(targetArea, undefined, targetSel);
    },
  });

  const app = new Application();
  const rect = panel.stageSlot.getBoundingClientRect();
  viewport.setStageSize(
    Math.max(320, Math.floor(rect.width || window.innerWidth - 344)),
    Math.max(240, Math.floor(rect.height || window.innerHeight - 48)),
  );
  await app.init({
    width: viewport.stageWidth(), height: viewport.stageHeight(),
    background: "#efe0bc", antialias: true,
    resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true,
  });
  panel.stageSlot.prepend(app.canvas);
  const overlayCanvas = document.createElement("canvas");
  overlayCanvas.className = "ed-overlay-canvas";
  panel.stageSlot.insertBefore(overlayCanvas, panel.toastEl);

  const view = new GameView(world, { debugLabel: false, renderer: app.renderer });
  app.stage.addChild(view.root);
  await view.ready;
  const keyboard = new Keyboard();

  const walk = createWalkController({
    world,
    baseFixture,
    initialAreaId: session.getAreaId(),
    keyboard,
    getArea: session.getArea,
    getSelection: session.getSelection,
    onPartyFallback: () => {
      panel.showToast("Maddie has no heel slot here; walking solo", "info");
    },
    onPrompt: (text) => {
      panel.promptPillEl.hidden = text === null;
      if (text !== null) panel.promptPillEl.textContent = text;
    },
    onTransition: () => { renderWalkBanner(); },
  });

  const renderWalkBanner = createWalkBanner({
    panel,
    walk,
    isWalkMode: () => mode === "walk",
    currentAreaId: session.getAreaId,
    onSelectArea: (areaId, spawn) => { void selectArea(areaId, spawn); },
  });

  const selectArea = async (
    id: string, spawnOverride?: string, initialSel: EditorSelection = null,
  ): Promise<void> => {
    if (!session.setAreaId(id, initialSel)) return;
    walk.setPendingDoor(null);
    walk.resetNav();
    await view.setArea(session.getArea());
    walk.enter(id, spawnOverride);
    viewport.fitToArea(session.getArea());
    session.refreshValidation(true);
    renderWalkBanner();
  };

  const setMode = (nextMode: "edit" | "walk"): void => {
    if (mode === nextMode) return;
    mode = nextMode;
    walk.setPendingDoor(null);
    keyboard.clearAll();
    walk.resetNav();
    if (mode === "walk") {
      const sel = session.getSelection();
      walk.enter(session.getAreaId(), sel?.kind === "spawn" ? sel.id : undefined);
      view.resetCamera();
    } else {
      panel.promptPillEl.hidden = true;
    }
    renderWalkBanner();
    needsPanelSync = true;
  };

  attachEditorCanvasController(overlayCanvas, {
    getMode: () => mode,
    getArea: session.getArea,
    getPatch: session.getPatch,
    getLayers: session.getLayers,
    getSelection: session.getSelection,
    getSnap: session.getSnap,
    getTransform: () => (mode === "edit" ? viewport.transform() : view.sceneTransform()),
    onSelect: session.setSelection,
    onPreviewPatch: (next) => session.applyPatch(next, false),
    onCommitPatch: (next) => session.applyPatch(next, true),
    onPanBy: (dx, dy) => { viewport.panBy(dx, dy); },
    onZoomAt: (factor, anchor) => { viewport.zoomAt(factor, anchor); needsPanelSync = true; },
    onWalkClick: (worldPt) => { walk.nav().setTarget(walk.state(), worldPt); },
  });

  bindEditorShortcuts(window, {
    save: () => { void saveArea(session, panel); },
    undo: () => { session.undo(); },
    redo: () => { session.redo(); },
    toggleMode: () => { setMode(mode === "edit" ? "walk" : "edit"); },
  });

  new ResizeObserver(() => {
    const box = panel.stageSlot.getBoundingClientRect();
    const nw = Math.max(320, Math.floor(box.width));
    const nh = Math.max(240, Math.floor(box.height));
    if (nw !== viewport.stageWidth() || nh !== viewport.stageHeight()) {
      viewport.setStageSize(nw, nh);
      app.renderer.resize(nw, nh);
      if (mode === "edit") viewport.fitToArea(session.getArea());
    }
  }).observe(panel.stageSlot);

  await selectArea(session.getAreaId());

  let lastTime = performance.now();
  const frameLoop = (now: number): void => {
    const dtMs = Math.min(100, Math.max(0, now - lastTime));
    lastTime = now;
    walk.advance(dtMs, mode === "walk" && walk.pendingDoor() === null);

    const alpha = mode === "walk" ? walk.alpha() : 1;
    const stageW = viewport.stageWidth();
    const stageH = viewport.stageHeight();
    view.render(walk.state(), stageW, stageH, app.renderer.resolution, {
      paused: mode === "edit", alpha, previousState: walk.previous(),
      ...(mode === "edit" ? { cameraOverride: viewport.transform() } : {}),
    });
    const activeTransform = mode === "edit" ? viewport.transform() : view.sceneTransform();
    drawEditorOverlay(overlayCanvas, stageW, stageH, activeTransform, {
      area: session.getArea(), patch: session.getPatch(), layers: session.getLayers(),
      selection: session.getSelection(),
      partySlotsBySpawn: session.getValidation().partySlotsBySpawn,
      playerRadius: world.tunables.playerRadius,
      interactRange: world.tunables.interact.range, mode,
    });
    if (needsPanelSync) {
      needsPanelSync = false;
      const hist = session.getHistory();
      panel.sync({
        world, area: session.getArea(), patch: hist.present, dirty: session.isDirty(),
        canUndo: hist.past.length > 0, canRedo: hist.future.length > 0, snap: session.getSnap(),
        mode, zoomPct: viewport.zoomPercent(), layers: session.getLayers(),
        selection: session.getSelection(), validation: session.getValidation(), knotSet,
      });
    }
    window.requestAnimationFrame(frameLoop);
  };

  window.__areaEditor = createAreaEditorHook({
    session,
    isReady: () => ready,
    getMode: () => mode,
    getState: walk.state,
    getZoom: viewport.zoomScale,
    selectArea: (id) => selectArea(id),
    setMode,
    save: () => saveArea(session, panel),
  });

  ready = true;
  document.documentElement.dataset.areaEditorReady = "true";
  window.requestAnimationFrame(frameLoop);
}

void boot();
