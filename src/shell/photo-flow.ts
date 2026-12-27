import type { State, World } from "../core";
import type { AudioController } from "../platform/audio";
import {
  getPinnedPostcardId, setPostcardFrame, subscribePostcardAlbum,
} from "../platform/postcard-album";
import { subscribePostcardStamp } from "../platform/postcard-stamps";
import { createPhotoFramePreview } from "../ui/photo-frame-preview";
import { createPhotoGrid } from "../ui/photo-grid";
import { createPhotoStampPreview } from "../ui/photo-stamp-preview";
import {
  createPhotoToast, createPhotoTouchBar, createShutterFlash, type PostcardCapture,
} from "../ui/postcard";
import { createPhotoStationeryBar } from "../ui/postcard-frame-bar";
import { canPhotoFromJournal, canPhotoMode, type OverlayGateContext } from "./input-shortcuts";
import {
  canCyclePhotoWeather, createPhotoGridToggler, createPhotoStampCycler,
  createPhotoWeatherCycler, createPostcardSnapper,
} from "./photo-actions";
import type { GameSurface } from "./surface";

export type PhotoModeControllerDeps = {
  app: Pick<GameSurface, "render" | "snapshot">; world: World; uiRoot: HTMLElement;
  view: { setPhotoMode: (on: boolean) => void };
  sound: AudioController; saveToast: { hide: () => void };
  getState: () => State; applyState: (next: State) => void;
  getOverlayContext: () => OverlayGateContext; isTitleOpen: () => boolean;
  releasePointer: () => void; lightHaptic: () => void;
  playToggleFeedback: (on: boolean) => void;
  renderNow: () => void; invalidate: () => void;
};

export type PhotoModeController = {
  isActive: () => boolean; setMode: (on: boolean, silent?: boolean) => void;
  enterFromJournal: () => void; cycleWeather: (delta?: -1 | 1) => void;
  cycleStamp: (delta?: -1 | 1) => void; toggleGrid: () => void;
  snap: (options?: { download?: boolean }) => Promise<PostcardCapture | null>;
  snapDownload: () => void;
  syncRender: (gate: OverlayGateContext, areaId: string) => boolean;
  toast: { show: (message: string) => void; hide: () => void };
};

/** Encapsulates Photo Mode state, viewfinder overlays, touch bar, weather, and postcard capture. */
export function createPhotoModeController(deps: PhotoModeControllerDeps): PhotoModeController {
  let photoMode = false;
  document.documentElement.dataset.photo = "off";
  const shutterFlash = createShutterFlash(deps.uiRoot);
  const photoToast = createPhotoToast(deps.uiRoot);
  const photoGrid = createPhotoGrid(deps.uiRoot);
  const stampPreview = createPhotoStampPreview(deps.uiRoot);
  const framePreview = createPhotoFramePreview(deps.uiRoot);
  const currentAreaTitle = (areaId = deps.getState().area): string =>
    deps.world.areas[areaId]?.name ?? "";

  let lastPinned = getPinnedPostcardId();
  subscribePostcardAlbum(() => {
    const next = getPinnedPostcardId();
    if (next !== lastPinned) { lastPinned = next; deps.playToggleFeedback(next !== null); }
    deps.invalidate();
  });

  const hidePhotoUi = (): void => {
    shutterFlash.hide(); photoToast.hide();
    photoGrid.setVisible(false); photoBar.setGridActive(false); stationeryBar.setGridActive(false);
    stampPreview.hide(); framePreview.hide();
  };

  const setMode = (on: boolean, silent = false): void => {
    const next = on && canPhotoMode(deps.getOverlayContext());
    const changed = next !== photoMode;
    photoMode = next;
    document.documentElement.dataset.photo = next ? "on" : "off";
    deps.view.setPhotoMode(next);
    if (next) {
      deps.releasePointer(); deps.saveToast.hide();
      stationeryBar.sync(); stationeryBar.setCanWeather(canCyclePhotoWeather(deps.getState().area));
      stampPreview.sync(true); framePreview.sync(true, currentAreaTitle());
    } else hidePhotoUi();
    if (changed && !silent && !deps.isTitleOpen() && deps.getState().battle === null) {
      deps.sound.playEffect(next ? "toggle-on" : "toggle-off");
      if (next) deps.lightHaptic();
    }
    deps.invalidate();
  };

  const enterFromJournal = (): void => {
    const current = deps.getState();
    if (!current.journalOpen || !canPhotoFromJournal(deps.getOverlayContext())) return;
    deps.applyState({ ...current, journalOpen: false }); setMode(true);
  };

  const cycleWeather = createPhotoWeatherCycler({
    getArea: () => deps.getState().area, sound: deps.sound, lightHaptic: deps.lightHaptic,
    photoToast, invalidate: deps.invalidate,
  });
  const cycleStamp = createPhotoStampCycler({ invalidate: deps.invalidate });
  subscribePostcardStamp(() => {
    if (!photoMode) return;
    deps.sound.playEffect("sticker-peel"); deps.lightHaptic(); deps.invalidate();
  });
  const toggleGrid = createPhotoGridToggler({
    photoGrid, playToggleFeedback: deps.playToggleFeedback, photoToast,
    setGridActive: (active) => {
      photoBar.setGridActive(active); stationeryBar.setGridActive(active);
    },
  });
  const snap = createPostcardSnapper({
    app: deps.app, world: deps.world, getState: deps.getState, isPhotoMode: () => photoMode,
    canPhotoMode: () => canPhotoMode(deps.getOverlayContext()), sound: deps.sound,
    lightHaptic: deps.lightHaptic, shutterFlash, photoToast, renderNow: deps.renderNow,
  });
  const snapDownload = (): void => { void snap({ download: true }); };
  const stationeryBar = createPhotoStationeryBar(deps.uiRoot, {
    onSelectFrame: (f) => {
      setPostcardFrame(f); deps.sound.playEffect("title-move"); deps.invalidate();
    },
    onCycleStamp: () => cycleStamp(1),
    onGrid: toggleGrid,
    onCycleWeather: () => cycleWeather(1),
    onSnap: () => { void snap(); },
    onClose: () => setMode(false),
  });
  const photoBar = createPhotoTouchBar(deps.uiRoot, {
    onSnap: snapDownload, onClose: () => setMode(false),
    onCycleWeather: cycleWeather, onCycleStamp: () => cycleStamp(1),
  });
  photoBar.onGrid(toggleGrid);

  const syncRender = (gate: OverlayGateContext, areaId: string): boolean => {
    if (photoMode && !canPhotoMode(gate)) {
      photoMode = false; document.documentElement.dataset.photo = "off";
      deps.view.setPhotoMode(false); hidePhotoUi();
    }
    if (photoMode) framePreview.sync(true, currentAreaTitle(areaId));
    const canWeather = canCyclePhotoWeather(areaId);
    const gridOn = photoGrid.isVisible();
    photoBar.setCanWeather(canWeather); stationeryBar.setCanWeather(canWeather);
    photoBar.setGridActive(gridOn); stationeryBar.setGridActive(gridOn);
    return photoMode;
  };

  return {
    isActive: () => photoMode, setMode, enterFromJournal, cycleWeather, cycleStamp, toggleGrid,
    snap, snapDownload, syncRender, toast: photoToast,
  };
}
