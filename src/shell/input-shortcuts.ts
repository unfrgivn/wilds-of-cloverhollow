import type { GamepadInput } from "../platform/gamepad";
import {
  POSTCARD_FRAME_IDS, setPostcardFrame, stepPostcardFrame, type PostcardFrameId,
} from "../platform/postcard-album";
import { stepPostcardStamp } from "../platform/postcard-stamps";
import type { HudInputMode } from "../ui/hud-hints";
import {
  JOURNAL_NOTES_HORIZONTAL_SELECTOR, computeJournalScrollDelta, modalDigitIndex,
  type JournalNavDirection,
} from "../ui/journal-nav";
import {
  QA_HOLD_MS, canBattleDigitPick, canBattlePeek, canDialogueDigitPick, canPhotoMode,
  isJournalShortcutActive, isOverworldFree, matchesClosest, photoKeyAction,
  type OverlayGateContext, type ShortcutKeyEvent,
} from "./overlay-gates";

export * from "./overlay-gates";

export type ShortcutTimer = {
  now: () => number;
  set: (callback: () => void, ms: number) => ReturnType<typeof globalThis.setTimeout>;
  clear: (handle: ReturnType<typeof globalThis.setTimeout>) => void;
};

export type ShortcutJournalControl = {
  hasOpenOverlay: () => boolean;
  dismissOverlay: () => boolean;
  stepOverlay: (delta: -1 | 1) => boolean;
  navigateOverlay?: (direction: JournalNavDirection) => boolean;
  activateOverlay?: () => boolean;
  scrollOverlay?: (deltaY: number) => boolean;
  stepPage: (delta: -1 | 1) => void;
  scrollActivePage: (deltaY: number) => boolean;
  navigateFocus: (direction: JournalNavDirection) => boolean;
  activateFocused: () => boolean;
  focusStoryObjectiveLand?: () => boolean;
};

export type ShortcutGamepadSource = Pick<
  GamepadInput,
  | "poll" | "consumeActivity" | "consumePhotoAction" | "consumeBumperStep"
  | "consumeNavStep" | "consumeConfirmEdge" | "rightStickY" | "clearTaps"
> & {
  consumeWayfinderEdge?: () => boolean;
};

export type ShortcutQaControl = {
  openMenu: () => void;
  isConsoleOpen: () => boolean;
  setConsoleOpen: (open: boolean) => void;
  openConsole: (options?: { allowFromMenu?: boolean }) => void;
};

export type ShortcutEncoreControl = {
  isOpen: () => boolean;
  close: () => void;
  stepNav: (dx: number, dy: number) => void;
  cycleModifier: (delta: -1 | 1) => void;
  activateLaunch: () => void;
  handleKeydown: (event: ShortcutKeyEvent) => boolean;
};

export type ShortcutDecorControl = {
  isOpen: () => boolean;
  openForArea: (area: string) => boolean;
  close: () => void;
  stepTab?: (delta: -1 | 1) => void;
  stepFocus?: (delta: -1 | 1) => void;
  activateFocused?: () => void;
  handleKeydown: (event: ShortcutKeyEvent) => boolean;
};

export type InputShortcutsDeps = {
  getContext: () => OverlayGateContext;
  getBattlePeekOpen: () => boolean;
  setBattlePeek: (open: boolean) => void;
  stepBattleTarget?: (delta: -1 | 1) => boolean;
  pickBattleMenuByIndex?: (index: number) => boolean;
  pickDialogueChoiceByIndex?: (index: number) => boolean;
  setPhotoMode: (open: boolean) => void;
  snapPostcard: () => void;
  onCyclePhotoWeather?: (delta?: -1 | 1) => void;
  onCyclePhotoFrame?: (delta?: -1 | 1) => void;
  onCyclePhotoStamp?: (delta?: -1 | 1) => void;
  onSelectPhotoFrame?: (frame: PostcardFrameId) => void;
  onTogglePhotoGrid?: () => void;
  journal: ShortcutJournalControl;
  encoreShrine?: ShortcutEncoreControl;
  gamepad: ShortcutGamepadSource;
  clearKeyboardTaps: () => void;
  swallow: (button: "confirm" | "cancel" | "menu") => void;
  playChoiceMove: () => void;
  invalidate: () => void;
  decorPicker?: ShortcutDecorControl;
  scrollCredits?: (delta: -1 | 1) => void;
  onToggleMute?: () => void;
  onAskMaddie?: () => void;
  qa?: ShortcutQaControl;
  qaTimer?: ShortcutTimer;
};

export type ShortcutBindTarget = {
  addEventListener: {
    (type: "keydown" | "keyup", listener: (event: ShortcutKeyEvent) => void): void;
    (type: "blur", listener: () => void): void;
  };
};

export type InputShortcutsController = {
  inputMode: () => HudInputMode;
  resetInputMode: () => void;
  handleKeydown: (event: ShortcutKeyEvent) => void;
  handleQaKeydown: (event: ShortcutKeyEvent) => void;
  handleQaKeyup: (event: ShortcutKeyEvent) => void;
  handleQaBlur: () => void;
  handleCancelEdge: (cancelSwallowed: boolean) => "none" | "swallow" | "consume-tick";
  pollGamepad: () => void;
  bind: (target?: ShortcutBindTarget) => void;
};

/**
 * Orchestrates shell keyboard shortcuts, optional QA shortcuts, and per-frame
 * gamepad overlay/journal shortcuts alongside active keyboard/gamepad HUD mode.
 */
export function createInputShortcuts(deps: InputShortcutsDeps): InputShortcutsController {
  let lastInputMode: HudInputMode = "keyboard";
  const timer: ShortcutTimer = deps.qaTimer ?? {
    now: () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
    set: (callback, ms) => globalThis.setTimeout(callback, ms),
    clear: (handle) => globalThis.clearTimeout(handle),
  };
  let qHold: { startedAt: number; handle: ReturnType<typeof globalThis.setTimeout> } | null = null;
  const cancelQHold = (): void => {
    if (qHold !== null) { timer.clear(qHold.handle); qHold = null; }
  };

  const canAskMaddie = (ctx: OverlayGateContext): boolean =>
    deps.onAskMaddie !== undefined && isOverworldFree(ctx, false) &&
    !ctx.photoMode && ctx.state.transition === null && ctx.state.playground?.active === undefined;

  const handleKeydown = (event: ShortcutKeyEvent): void => {
    if (matchesClosest(event.target, "input, textarea")) return;
    if (lastInputMode !== "keyboard") { lastInputMode = "keyboard"; deps.invalidate(); }
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!event.repeat && noMod && event.code === "KeyM" && deps.onToggleMute !== undefined) {
      event.preventDefault(); deps.onToggleMute(); deps.invalidate(); return;
    }
    const ctx = deps.getContext();
    if (deps.encoreShrine?.isOpen() === true) {
      if (!event.repeat && deps.encoreShrine.handleKeydown(event)) {
        deps.clearKeyboardTaps(); deps.invalidate();
      }
      return;
    }
    if (deps.decorPicker?.isOpen() === true) {
      if (deps.decorPicker.handleKeydown(event)) {
        if (!deps.decorPicker.isOpen()) { deps.swallow("confirm"); deps.swallow("cancel"); }
        deps.clearKeyboardTaps(); deps.invalidate();
      }
      return;
    }
    const journalActive = isJournalShortcutActive(ctx);
    if (journalActive && !deps.journal.hasOpenOverlay()) {
      const inSlider = matchesClosest(event.target, ".journal-opt-slider, .journal-volume-slider");
      if ((event.code === "ArrowUp" || event.code === "ArrowDown") && !inSlider) {
        if (deps.journal.navigateFocus(event.code === "ArrowUp" ? "up" : "down")) {
          event.preventDefault(); deps.invalidate();
        }
        return;
      }
      if (
        !event.repeat &&
        (event.code === "ArrowLeft" || event.code === "ArrowRight") &&
        !inSlider &&
        !matchesClosest(event.target, ".journal-jukebox") &&
        matchesClosest(event.target, `.journal-map-page, ${JOURNAL_NOTES_HORIZONTAL_SELECTOR}`)
      ) {
        if (deps.journal.navigateFocus(event.code === "ArrowLeft" ? "left" : "right")) {
          event.preventDefault(); deps.invalidate();
        }
        return;
      }
    }
    if (event.repeat) return;
    if (journalActive && !deps.journal.hasOpenOverlay()) {
      const pageDelta = event.code === "BracketLeft" || event.code === "PageUp" ? -1
        : event.code === "BracketRight" || event.code === "PageDown" ? 1 : 0;
      if (pageDelta !== 0) {
        event.preventDefault(); deps.journal.stepPage(pageDelta); deps.invalidate(); return;
      }
    }
    if (event.code === "KeyH" && canAskMaddie(ctx)) {
      event.preventDefault(); deps.clearKeyboardTaps(); deps.onAskMaddie?.(); deps.invalidate();
      return;
    }
    if (
      event.code === "KeyB" && deps.decorPicker !== undefined && isOverworldFree(ctx, false) &&
      !ctx.photoMode && ctx.state.transition === null && ctx.state.area !== undefined &&
      deps.decorPicker.openForArea(ctx.state.area)
    ) {
      event.preventDefault(); deps.clearKeyboardTaps(); deps.invalidate(); return;
    }
    if (event.code === "KeyI" && canBattlePeek(ctx)) {
      event.preventDefault(); deps.setBattlePeek(!deps.getBattlePeekOpen()); return;
    }
    if (
      deps.getBattlePeekOpen() &&
      (event.code === "Escape" || (noMod && (event.code === "KeyB" || event.code === "KeyX")))
    ) {
      event.preventDefault(); event.stopPropagation();
      deps.setBattlePeek(false); deps.swallow("cancel"); deps.clearKeyboardTaps(); return;
    }
    if (deps.getBattlePeekOpen() && canBattlePeek(ctx)) {
      const d: -1 | 0 | 1 =
        event.code === "ArrowRight" || (noMod && event.code === "BracketRight") ? 1
        : event.code === "ArrowLeft" || (noMod && event.code === "BracketLeft") ? -1 : 0;
      if (d !== 0) {
        event.preventDefault(); event.stopPropagation();
        if (deps.stepBattleTarget?.(d) === true) { deps.clearKeyboardTaps(); deps.invalidate(); }
        return;
      }
    }
    const peek = deps.getBattlePeekOpen();
    const pick = deps.pickBattleMenuByIndex !== undefined && canBattleDigitPick(ctx, peek)
      ? deps.pickBattleMenuByIndex
      : deps.pickDialogueChoiceByIndex !== undefined && canDialogueDigitPick(ctx, peek)
        ? deps.pickDialogueChoiceByIndex : null;
    if (pick !== null) {
      const idx = modalDigitIndex(event, 6);
      if (idx !== -1 && pick(idx)) {
        event.preventDefault(); event.stopPropagation(); deps.invalidate(); return;
      }
    }
    const photoAction = photoKeyAction(event.code);
    if (photoAction === "toggle") {
      if (!canPhotoMode(ctx)) return;
      event.preventDefault(); deps.setPhotoMode(!ctx.photoMode); return;
    }
    if (ctx.photoMode && canPhotoMode(ctx)) {
      if (photoAction === "snap") {
        event.preventDefault(); deps.swallow("confirm");
        deps.clearKeyboardTaps(); deps.snapPostcard(); return;
      }
      if (photoAction === "weather") {
        event.preventDefault(); deps.clearKeyboardTaps();
        deps.onCyclePhotoWeather?.(event.shiftKey === true ? -1 : 1); return;
      }
      if (photoAction === "grid") {
        event.preventDefault(); deps.clearKeyboardTaps(); deps.onTogglePhotoGrid?.(); return;
      }
      if (photoAction === "frame") {
        event.preventDefault(); deps.clearKeyboardTaps();
        const delta: -1 | 1 = event.shiftKey === true ? -1 : 1;
        if (deps.onCyclePhotoFrame !== undefined) deps.onCyclePhotoFrame(delta);
        else stepPostcardFrame(delta);
        deps.playChoiceMove(); deps.invalidate(); return;
      }
      if (photoAction === "stamp") {
        event.preventDefault(); deps.clearKeyboardTaps();
        const delta: -1 | 1 = event.shiftKey === true ? -1 : 1;
        if (deps.onCyclePhotoStamp !== undefined) deps.onCyclePhotoStamp(delta);
        else stepPostcardStamp(delta);
        deps.invalidate(); return;
      }
      const frameIdx = modalDigitIndex(event, POSTCARD_FRAME_IDS.length);
      const frameId = frameIdx === -1 ? undefined : POSTCARD_FRAME_IDS[frameIdx];
      if (frameId !== undefined) {
        event.preventDefault(); deps.clearKeyboardTaps();
        if (deps.onSelectPhotoFrame !== undefined) deps.onSelectPhotoFrame(frameId);
        else setPostcardFrame(frameId);
        deps.playChoiceMove(); deps.invalidate(); return;
      }
      const bracket = event.code === "BracketLeft" ? -1 : event.code === "BracketRight" ? 1 : 0;
      if (noMod && !event.shiftKey && bracket !== 0) {
        event.preventDefault(); deps.clearKeyboardTaps();
        deps.onCyclePhotoWeather?.(bracket); return;
      }
    }
    if (photoAction === "exit" && ctx.photoMode) {
      event.preventDefault(); deps.setPhotoMode(false);
    }
  };

  const handleQaKeydown = (event: ShortcutKeyEvent): void => {
    const qa = deps.qa;
    if (qa === undefined) return;
    if (event.code === "KeyQ") {
      if (matchesClosest(event.target, "input, textarea") || qa.isConsoleOpen()) return;
      event.preventDefault();
      if (event.repeat) return;
      qa.openMenu(); cancelQHold();
      const startedAt = event.timeStamp ?? timer.now();
      const handle = timer.set(() => {
        qHold = null;
        if (qa.isConsoleOpen()) return;
        qa.openConsole({ allowFromMenu: true });
        deps.invalidate();
      }, QA_HOLD_MS);
      qHold = { startedAt, handle };
      return;
    }
    if (event.code === "Backquote") {
      cancelQHold(); event.preventDefault();
      if (qa.isConsoleOpen()) qa.setConsoleOpen(false); else qa.openConsole();
      deps.invalidate(); return;
    }
    if (event.code === "Escape" && qa.isConsoleOpen()) {
      cancelQHold(); event.preventDefault(); qa.setConsoleOpen(false); deps.invalidate();
    }
  };

  const handleQaKeyup = (event: ShortcutKeyEvent): void => {
    const qa = deps.qa;
    if (qa === undefined || event.code !== "KeyQ" || qHold === null) return;
    const elapsed = (event.timeStamp ?? timer.now()) - qHold.startedAt;
    cancelQHold();
    if (elapsed >= QA_HOLD_MS && !qa.isConsoleOpen()) {
      qa.openConsole({ allowFromMenu: true }); deps.invalidate();
    }
  };

  const handleQaBlur = (): void => { cancelQHold(); };

  const pollGamepad = (): void => {
    deps.gamepad.poll();
    if (deps.gamepad.consumeActivity() && lastInputMode !== "gamepad") {
      lastInputMode = "gamepad"; deps.invalidate();
    }
    const ctx = deps.getContext();
    const swallowPad = (button: "confirm" | "cancel" | "menu"): void => {
      deps.swallow(button); deps.gamepad.clearTaps();
    };
    const photoAction = deps.gamepad.consumePhotoAction();
    if (photoAction === "toggle") {
      if (canBattlePeek(ctx)) deps.setBattlePeek(!deps.getBattlePeekOpen());
      else if (canPhotoMode(ctx) && ctx.state.transition === null) {
        deps.setPhotoMode(!ctx.photoMode);
      }
    } else if (photoAction === "snap" && ctx.photoMode && canPhotoMode(ctx)) {
      swallowPad("confirm"); deps.snapPostcard();
    } else if (photoAction === "grid" && ctx.photoMode && canPhotoMode(ctx)) {
      deps.gamepad.clearTaps(); deps.onTogglePhotoGrid?.();
    } else if (photoAction === "frame" && ctx.photoMode && canPhotoMode(ctx)) {
      swallowPad("menu");
      if (deps.onCyclePhotoFrame !== undefined) deps.onCyclePhotoFrame(1);
      else stepPostcardFrame(1);
      deps.playChoiceMove(); deps.invalidate();
    } else if (photoAction === "exit") {
      if (ctx.photoMode) { deps.setPhotoMode(false); swallowPad("cancel"); }
      else if (deps.getBattlePeekOpen()) { deps.setBattlePeek(false); swallowPad("cancel"); }
    }

    const bumperStep =
      ctx.discoveryOpen === true || ctx.titleMode !== null ? 0 : deps.gamepad.consumeBumperStep();
    const navStep = deps.gamepad.consumeNavStep();
    const journalConfirmEdge = deps.gamepad.consumeConfirmEdge();
    const wayfinderEdge = deps.gamepad.consumeWayfinderEdge?.() === true;
    if (wayfinderEdge && canAskMaddie(ctx)) {
      deps.gamepad.clearTaps(); deps.onAskMaddie?.(); deps.invalidate(); return;
    }
    if (ctx.state.finale === "credits" && ctx.titleMode === null &&
        !ctx.qaMenuOpen && !ctx.qaConsoleOpen) {
      if (bumperStep !== 0) {
        stepPostcardFrame(bumperStep); deps.gamepad.clearTaps();
        deps.playChoiceMove(); deps.invalidate(); return;
      }
      if ((navStep === "up" || navStep === "down") && deps.scrollCredits !== undefined) {
        deps.scrollCredits(navStep === "down" ? 1 : -1); deps.invalidate(); return;
      }
    }
    if (ctx.photoMode && canPhotoMode(ctx) && bumperStep !== 0) {
      deps.gamepad.clearTaps(); deps.onCyclePhotoWeather?.(bumperStep); return;
    }
    if (deps.getBattlePeekOpen() && canBattlePeek(ctx)) {
      const peekDelta: -1 | 0 | 1 =
        bumperStep !== 0 ? bumperStep : navStep === "right" ? 1 : navStep === "left" ? -1 : 0;
      if (peekDelta !== 0) {
        deps.stepBattleTarget?.(peekDelta); deps.gamepad.clearTaps(); deps.invalidate(); return;
      }
    }
    if (deps.encoreShrine?.isOpen() === true) {
      if (photoAction === "exit") {
        deps.encoreShrine.close(); swallowPad("cancel"); deps.invalidate(); return;
      }
      if (bumperStep !== 0) { deps.encoreShrine.cycleModifier(bumperStep); deps.invalidate(); }
      if (navStep !== null) {
        const dx = navStep === "left" ? -1 : navStep === "right" ? 1 : 0;
        const dy = navStep === "up" ? -1 : navStep === "down" ? 1 : 0;
        deps.encoreShrine.stepNav(dx, dy); deps.invalidate();
      }
      if (journalConfirmEdge) {
        swallowPad("confirm"); deps.encoreShrine.activateLaunch(); deps.invalidate();
      }
      return;
    }
    if (ctx.decorPickerOpen === true || deps.decorPicker?.isOpen() === true) {
      if (photoAction === "exit") {
        deps.decorPicker?.close(); swallowPad("cancel"); deps.invalidate(); return;
      }
      if (bumperStep !== 0 && deps.decorPicker?.stepTab !== undefined) {
        deps.decorPicker.stepTab(bumperStep);
        deps.gamepad.clearTaps(); deps.invalidate(); return;
      }
      if (navStep !== null) {
        const delta: -1 | 1 = navStep === "left" || navStep === "up" ? -1 : 1;
        deps.decorPicker?.stepFocus?.(delta); deps.playChoiceMove(); deps.invalidate();
      }
      if (journalConfirmEdge) {
        swallowPad("confirm"); deps.decorPicker?.activateFocused?.(); deps.invalidate();
      }
      return;
    }
    const journalActive = isJournalShortcutActive(ctx);
    const overlayOpen = journalActive && deps.journal.hasOpenOverlay();
    if (bumperStep !== 0 && journalActive && !overlayOpen) {
      deps.journal.stepPage(bumperStep); deps.invalidate();
    }
    if (overlayOpen) {
      if (bumperStep !== 0 && deps.journal.stepOverlay(bumperStep)) {
        deps.gamepad.clearTaps(); deps.invalidate();
      }
      const scrollDelta = computeJournalScrollDelta(deps.gamepad.rightStickY());
      if (scrollDelta !== 0 && deps.journal.scrollOverlay?.(scrollDelta) === true) {
        deps.invalidate();
      }
      if (navStep !== null) {
        if (deps.journal.navigateOverlay !== undefined) {
          if (deps.journal.navigateOverlay(navStep)) {
            deps.playChoiceMove(); deps.invalidate();
          }
        } else if (
          (navStep === "left" || navStep === "right") &&
          deps.journal.stepOverlay(navStep === "right" ? 1 : -1)
        ) {
          deps.invalidate();
        }
      }
      if (journalConfirmEdge && deps.journal.activateOverlay?.() === true) {
        swallowPad("confirm"); deps.invalidate();
      }
    } else if (journalActive) {
      if (wayfinderEdge && deps.journal.focusStoryObjectiveLand?.() === true) {
        deps.gamepad.clearTaps(); deps.invalidate(); return;
      }
      const scrollDelta = computeJournalScrollDelta(deps.gamepad.rightStickY());
      if (scrollDelta !== 0 && deps.journal.scrollActivePage(scrollDelta)) deps.invalidate();
      if (navStep !== null && deps.journal.navigateFocus(navStep)) {
        deps.playChoiceMove(); deps.invalidate();
      }
      if (journalConfirmEdge && deps.journal.activateFocused()) {
        deps.playChoiceMove(); deps.invalidate();
      }
    }
  };

  const handleCancelEdge: InputShortcutsController["handleCancelEdge"] = (cancelSwallowed) => {
    if (cancelSwallowed) return "none";
    if (deps.encoreShrine?.isOpen() === true) {
      deps.encoreShrine.close(); deps.swallow("cancel"); deps.invalidate(); return "consume-tick";
    }
    const ctx = deps.getContext();
    if (deps.decorPicker?.isOpen() === true) {
      deps.decorPicker.close(); deps.swallow("cancel"); deps.invalidate(); return "consume-tick";
    }
    if (ctx.state.journalOpen && deps.journal.hasOpenOverlay()) {
      deps.journal.dismissOverlay(); deps.swallow("cancel"); deps.invalidate(); return "swallow";
    }
    if (
      deps.getBattlePeekOpen() && ctx.titleMode === null &&
      !ctx.qaMenuOpen && !ctx.qaConsoleOpen
    ) {
      deps.setBattlePeek(false); deps.swallow("cancel"); return "consume-tick";
    }
    return "none";
  };

  const bind: InputShortcutsController["bind"] = (target) => {
    const host: ShortcutBindTarget | undefined =
      target ?? (typeof window === "undefined" ? undefined : window);
    if (host === undefined) return;
    host.addEventListener("keydown", handleKeydown);
    if (deps.qa !== undefined) {
      host.addEventListener("keydown", handleQaKeydown);
      host.addEventListener("keyup", handleQaKeyup);
      host.addEventListener("blur", handleQaBlur);
    }
  };

  return {
    inputMode: () => lastInputMode,
    resetInputMode: () => { lastInputMode = "keyboard"; },
    handleKeydown, handleQaKeydown, handleQaKeyup, handleQaBlur,
    handleCancelEdge, pollGamepad, bind,
  };
}
