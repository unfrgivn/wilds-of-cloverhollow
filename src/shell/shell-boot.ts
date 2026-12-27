import type { ActionFrame, Point, State, World } from "../core";
import { createAudio } from "../platform/audio";
import { combineInputFrames, GamepadInput } from "../platform/gamepad";
import { preventPinchZoom } from "../platform/gestures";
import { createHaptics } from "../platform/haptics";
import { createInputSource, type InputSource } from "../platform/input";
import { Keyboard } from "../platform/keyboard";
import { createMinigameRecords } from "../platform/minigame-records";
import type { TouchInput } from "../platform/touch";
import { subscribeCozyWeather } from "../platform/weather-prefs";
import { createTitleClock } from "../render/title-life";
import { mountTouchControls } from "../ui/touch-controls";
import { createAudioSync, type AudioSyncDeps } from "./audio-sync";
import {
  createAreaBannerTracker, createJournalNotesCache, hasOverworldTapAction,
} from "./feedback";
import { createNavPathFollower, mergeNavSteerInput, type NavPathFollower } from "./nav-steer";
import { bindOverworldPointerSteer, type OverworldPointerTarget } from "./overworld-pointer";

/** Starts pinch-zoom lock, Web Audio (pre-await per spec 3.3), and haptics at boot. */
export function createBootPlatform(qaEnabled: boolean) {
  preventPinchZoom();
  const sound = createAudio((s) => {
    if (qaEnabled) console.log(`[cloverhollow] audio ${JSON.stringify({ state: s })}`);
  });
  return { sound, haptics: createHaptics() };
}

/** Mounts inputs, records, weather sync, banner, title clock, audio sync, nav & notes cache. */
export function mountBootInputs(deps: AudioSyncDeps) {
  const touch = mountTouchControls();
  const keyboard = new Keyboard();
  const gamepad = new GamepadInput();
  const minigameRecords = createMinigameRecords(deps.invalidate);
  subscribeCozyWeather(deps.invalidate);
  const bannerTracker = createAreaBannerTracker();
  const titleClock = createTitleClock();
  const audioSync = createAudioSync(deps);
  const navFollower = createNavPathFollower(deps.world);
  const notesNow = createJournalNotesCache(deps.world);
  const clearAllTaps = (): void => { keyboard.clearTaps(); gamepad.clearTaps(); };
  const getRecords = () => minigameRecords.records();
  return {
    touch, keyboard, gamepad, minigameRecords, getRecords, bannerTracker, titleClock,
    audioSync, navFollower, notesNow, clearAllTaps,
  };
}

export type OverworldInputDeps = {
  canvas: OverworldPointerTarget; world: World;
  view: {
    playerScreenPoint: (state: State) => Point | null;
    screenToWorldPoint: (screenPoint: Point) => Point | null;
    isResting: () => boolean;
  };
  keyboard: Keyboard; touch: TouchInput; gamepad: GamepadInput; navFollower: NavPathFollower;
  getState: () => State; canSteer: () => boolean; isPhotoMode: () => boolean;
  onPhotoSnap: () => void; onPhotoExit: () => void; invalidate: () => void;
  steer?: (frame: ActionFrame, state: State) => ActionFrame;
};

/** Wires canvas pointer steering, nav-path tap-to-walk, and merged keyboard/touch/gamepad input. */
export function mountOverworldInput(deps: OverworldInputDeps): {
  overworldPointer: ReturnType<typeof bindOverworldPointerSteer>;
  releasePointer: () => void; input: InputSource;
} {
  const overworldPointer = bindOverworldPointerSteer({
    canvas: deps.canvas, canSteer: deps.canSteer,
    playerScreen: () => deps.view.playerScreenPoint(deps.getState()),
    playerWorld: () => deps.getState().player,
    onMove: (dir) => deps.touch.setPointerArrow(dir.x === 0 && dir.y === 0 ? null : dir),
    onTapNearPlayer: () => {
      if (hasOverworldTapAction(deps.world, deps.getState(), deps.view.isResting())) {
        deps.touch.tapButton("confirm");
      }
    },
    onTapGround: (screenPoint) => {
      const worldPoint = deps.view.screenToWorldPoint(screenPoint);
      if (worldPoint !== null && deps.navFollower.setTarget(deps.getState(), worldPoint)) {
        deps.invalidate();
      }
    },
    isPhotoMode: deps.isPhotoMode,
    isTouchUi: () => document.documentElement.dataset.touch === "on",
    onPhotoSnap: deps.onPhotoSnap, onPhotoExit: deps.onPhotoExit,
  });
  const releasePointer = (): void => { overworldPointer.release(); deps.navFollower.clear(); };
  const input = createInputSource(() => {
    overworldPointer.sync();
    const frame =
      combineInputFrames(deps.keyboard.frame(), deps.touch.sample(), deps.gamepad.frame());
    return mergeNavSteerInput(
      deps.steer?.(frame, deps.getState()) ?? frame,
      overworldPointer.isActive(), deps.canSteer(), deps.navFollower, deps.getState(),
    );
  });
  return { overworldPointer, releasePointer, input };
}

export type BattlePeekController = {
  isOpen: () => boolean; set: (on: boolean) => void;
  closeSilent: () => void; sync: (allowed: boolean) => void;
};

/** Tracks the Battle Field Guide Peek toggle state with card audio & haptic feedback. */
export function createBattlePeekController(deps: {
  inBattle: () => boolean; canPeek: () => boolean;
  playEffect: (effect: "card-open" | "card-close") => void;
  lightHaptic: () => void; invalidate: () => void;
}): BattlePeekController {
  let open = false;
  return {
    isOpen: () => open,
    set: (on: boolean) => {
      const next = on && deps.canPeek();
      if (next === open) return;
      open = next;
      if (deps.inBattle()) {
        deps.playEffect(next ? "card-open" : "card-close");
        if (next) deps.lightHaptic();
      }
      deps.invalidate();
    },
    closeSilent: () => { open = false; },
    sync: (allowed: boolean) => { if (open && !allowed) open = false; },
  };
}

export type ShellResetDeps = {
  getState: () => State; applyState: (next: State) => void;
  clearJukeboxTrack: () => void; closeBattlePeek: () => void; clearTitleMode: () => void;
  clearSwallowed: () => void; clearTaps: () => void; touch: { resetStick: () => void };
  releasePointer: () => void;
  saveSession: { setSuppressed: (suppressed: boolean) => void; clearDirty: () => void };
  bannerTracker: { clear: () => void }; saveToast: { hide: () => void };
  areaLoader: { reset: () => void; ensureArea: (force?: boolean) => Promise<void> };
  assets: { warmJournalAssets: (state: State) => Promise<void> };
  view: { resetCamera: () => void; clearDarkReveal: () => void };
  tickEffects: { resetTransient: () => void; resetCancelDown: () => void };
  audioSync: { reset: () => void }; sound: { clearEffects: () => void };
  ribbonSync: { reset: () => void }; discoveries: { syncBaseline: (state: State) => void };
  defeat: { reset: () => void }; vitals: { hideToast: () => void };
  clubhouseHub: { closeAll: (silent?: boolean) => void }; closeEncoreShrine: () => void;
  photo: { setMode: (active: boolean, silent?: boolean) => void };
  maddieWayfinder: { clear: () => void }; resetQa: () => void;
  inputShortcuts: { resetInputMode: () => void };
  renderNow: () => void; invalidate: () => void;
};

/** Centralizes transient chrome clearing, area reloads, harness resets, and save imports. */
export function createShellResetController(deps: ShellResetDeps) {
  const clearTransientChrome = (keepDarkReveal = false): void => {
    deps.clearJukeboxTrack(); deps.closeBattlePeek(); deps.tickEffects.resetTransient();
    deps.audioSync.reset(); deps.ribbonSync.reset(); deps.discoveries.syncBaseline(deps.getState());
    deps.defeat.reset(); deps.vitals.hideToast(); deps.clubhouseHub.closeAll(true);
    deps.closeEncoreShrine(); deps.photo.setMode(false, true); deps.maddieWayfinder.clear();
    if (!keepDarkReveal) deps.view.clearDarkReveal();
  };
  const resetTransient = (reloadArea = true, keepDarkReveal = false): void => {
    deps.saveSession.clearDirty(); deps.bannerTracker.clear(); deps.saveToast.hide();
    clearTransientChrome(keepDarkReveal); deps.releasePointer();
    deps.areaLoader.reset(); deps.view.resetCamera(); void deps.areaLoader.ensureArea(reloadArea);
    void deps.assets.warmJournalAssets(deps.getState()); deps.invalidate();
  };
  const resetTransientUi = (): void => {
    deps.clearTitleMode(); clearTransientChrome(); deps.clearSwallowed();
  };
  const applyResetState = async (next: State): Promise<void> => {
    deps.clearTaps(); deps.releasePointer(); deps.touch.resetStick();
    deps.saveSession.setSuppressed(true); deps.saveSession.clearDirty(); deps.applyState(next);
    deps.bannerTracker.clear(); deps.saveToast.hide(); deps.saveSession.setSuppressed(false);
    deps.areaLoader.reset(); deps.view.resetCamera();
    await Promise.all([
      deps.areaLoader.ensureArea(), deps.assets.warmJournalAssets(deps.getState()),
    ]);
    resetTransientUi(); deps.resetQa(); deps.sound.clearEffects();
    deps.inputShortcuts.resetInputMode(); deps.tickEffects.resetCancelDown();
  };
  const applyImportedSave = async (imported: State): Promise<void> => {
    deps.releasePointer(); deps.applyState(imported); deps.saveSession.clearDirty();
    deps.bannerTracker.clear(); deps.saveToast.hide(); deps.areaLoader.reset(); resetTransientUi();
    await Promise.all([
      deps.areaLoader.ensureArea(true), deps.assets.warmJournalAssets(deps.getState()),
    ]);
    deps.renderNow(); deps.invalidate();
  };
  return { clearTransientChrome, resetTransient, applyResetState, applyImportedSave };
}
