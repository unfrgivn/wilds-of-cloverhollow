import type { GamepadInput } from "../platform/gamepad";
import { stepPostcardFrame } from "../platform/postcard-album";
import { stepPostcardStamp } from "../platform/postcard-stamps";
import { computeJournalScrollDelta, type JournalNavDirection } from "../ui/journal-nav";
import {
  canBattlePeek, canPhotoMode, isJournalShortcutActive,
  type OverlayGateContext, type ShortcutKeyEvent,
} from "./overlay-gates";

export type ShortcutJournalControl = {
  hasOpenOverlay: () => boolean; dismissOverlay: () => boolean;
  stepOverlay: (delta: -1 | 1) => boolean;
  navigateOverlay?: (direction: JournalNavDirection) => boolean;
  activateOverlay?: () => boolean; scrollOverlay?: (deltaY: number) => boolean;
  stepPage: (delta: -1 | 1) => void; scrollActivePage: (deltaY: number) => boolean;
  navigateFocus: (direction: JournalNavDirection) => boolean; activateFocused: () => boolean;
  focusStoryObjectiveLand?: () => boolean;
};

export type ShortcutGamepadSource = Pick<GamepadInput, "poll" | "consumeActivity" |
  "consumePhotoAction" | "consumeBumperStep" | "consumeNavStep" | "consumeConfirmEdge" |
  "rightStickY" | "clearTaps"> & { consumeWayfinderEdge?: () => boolean };

export type ShortcutEncoreControl = {
  isOpen: () => boolean; close: () => void; stepNav: (dx: number, dy: number) => void;
  cycleModifier: (delta: -1 | 1) => void; activateLaunch: () => void;
  handleKeydown: (event: ShortcutKeyEvent) => boolean;
};

export type ShortcutDecorControl = {
  isOpen: () => boolean; openForArea: (area: string) => boolean; close: () => void;
  stepTab?: (delta: -1 | 1) => void; stepFocus?: (delta: -1 | 1) => void;
  activateFocused?: () => void; scrollBy?: (deltaY: number) => boolean;
  handleKeydown: (event: ShortcutKeyEvent) => boolean;
};

export type GamepadShortcutsDeps = {
  getContext: () => OverlayGateContext;
  getBattlePeekOpen: () => boolean; setBattlePeek: (open: boolean) => void;
  stepBattleTarget?: (delta: -1 | 1) => boolean;
  setPhotoMode: (open: boolean) => void; snapPostcard: () => void;
  onCyclePhotoWeather?: (delta?: -1 | 1) => void; onCyclePhotoFrame?: (delta?: -1 | 1) => void;
  onTogglePhotoGrid?: () => void; onCyclePhotoStamp?: (delta?: -1 | 1) => void;
  journal: ShortcutJournalControl; encoreShrine?: ShortcutEncoreControl;
  gamepad: ShortcutGamepadSource; swallow: (button: "confirm" | "cancel" | "menu") => void;
  playChoiceMove: () => void; invalidate: () => void;
  decorPicker?: ShortcutDecorControl; scrollCredits?: (delta: -1 | 1) => void;
  onAskMaddie?: () => void;
};

export type GamepadShortcutsOptions = {
  deps: GamepadShortcutsDeps; canAskMaddie: (ctx: OverlayGateContext) => boolean;
  onGamepadActivity: () => void; stepDecorTab?: (bumperStep: -1 | 1) => boolean;
};

/** Creates the per-frame gamepad shortcut poller for overlays, journal, credits, and photo mode. */
export function createGamepadShortcutsPoller(options: GamepadShortcutsOptions): () => void {
  const { deps, canAskMaddie, onGamepadActivity, stepDecorTab } = options;
  const { gamepad, journal, invalidate, playChoiceMove } = deps;
  const swallowPad = (button: "confirm" | "cancel" | "menu"): void => {
    deps.swallow(button); gamepad.clearTaps();
  };
  const stepAndPing = (): void => { gamepad.clearTaps(); playChoiceMove(); invalidate(); };

  return () => {
    gamepad.poll();
    if (gamepad.consumeActivity()) onGamepadActivity();
    const ctx = deps.getContext();
    const photoAction = gamepad.consumePhotoAction();
    if (photoAction === "toggle") {
      if (canBattlePeek(ctx)) deps.setBattlePeek(!deps.getBattlePeekOpen());
      else if (canPhotoMode(ctx) && ctx.state.transition === null)
        deps.setPhotoMode(!ctx.photoMode);
    } else if (photoAction === "snap" && ctx.photoMode && canPhotoMode(ctx)) {
      swallowPad("confirm"); deps.snapPostcard();
    } else if (photoAction === "grid" && ctx.photoMode && canPhotoMode(ctx)) {
      gamepad.clearTaps(); deps.onTogglePhotoGrid?.();
    } else if (photoAction === "frame" && ctx.photoMode && canPhotoMode(ctx)) {
      swallowPad("menu"); (deps.onCyclePhotoFrame ?? stepPostcardFrame)(1);
      playChoiceMove(); invalidate();
    } else if (photoAction === "exit") {
      if (ctx.photoMode) { deps.setPhotoMode(false); swallowPad("cancel"); }
      else if (deps.getBattlePeekOpen()) { deps.setBattlePeek(false); swallowPad("cancel"); }
    }

    const bumperStep =
      ctx.discoveryOpen === true || ctx.titleMode !== null ? 0 : gamepad.consumeBumperStep();
    const navStep = gamepad.consumeNavStep();
    const journalConfirmEdge = gamepad.consumeConfirmEdge();
    const wayfinderEdge = gamepad.consumeWayfinderEdge?.() === true;
    if (wayfinderEdge && canAskMaddie(ctx)) {
      gamepad.clearTaps(); deps.onAskMaddie?.(); invalidate(); return;
    }
    if (ctx.state.finale === "credits" && ctx.titleMode === null &&
        !ctx.qaMenuOpen && !ctx.qaConsoleOpen) {
      if (bumperStep !== 0) { stepPostcardFrame(bumperStep); stepAndPing(); return; }
      if (navStep === "left" || navStep === "right") {
        stepPostcardStamp(navStep === "right" ? 1 : -1); stepAndPing(); return;
      }
      const creditScroll = computeJournalScrollDelta(gamepad.rightStickY());
      const creditStep = navStep === "up" || navStep === "down"
        ? (navStep === "down" ? 1 : -1) : creditScroll !== 0 ? (creditScroll > 0 ? 1 : -1) : 0;
      if (creditStep !== 0 && deps.scrollCredits !== undefined) {
        deps.scrollCredits(creditStep); invalidate(); return;
      }
    }
    if (ctx.photoMode && canPhotoMode(ctx)) {
      if (bumperStep !== 0) { gamepad.clearTaps(); deps.onCyclePhotoWeather?.(bumperStep); return; }
      if (navStep === "left" || navStep === "right") {
        (deps.onCyclePhotoStamp ?? stepPostcardStamp)(navStep === "right" ? 1 : -1);
        stepAndPing(); return;
      }
      if (navStep === "up" || navStep === "down") {
        (deps.onCyclePhotoFrame ?? stepPostcardFrame)(navStep === "down" ? 1 : -1);
        stepAndPing(); return;
      }
    }
    if (canBattlePeek(ctx)) {
      const peekDelta: -1 | 0 | 1 = bumperStep !== 0 ? bumperStep
        : deps.getBattlePeekOpen() ? (navStep === "right" ? 1 : navStep === "left" ? -1 : 0) : 0;
      if (peekDelta !== 0 && deps.stepBattleTarget?.(peekDelta) === true) {
        gamepad.clearTaps(); invalidate(); return;
      }
    }
    if (deps.encoreShrine?.isOpen() === true) {
      if (photoAction === "exit") {
        deps.encoreShrine.close(); swallowPad("cancel"); invalidate(); return;
      }
      if (bumperStep !== 0) { deps.encoreShrine.cycleModifier(bumperStep); invalidate(); }
      if (navStep !== null) {
        const dx = navStep === "left" ? -1 : navStep === "right" ? 1 : 0;
        const dy = navStep === "up" ? -1 : navStep === "down" ? 1 : 0;
        deps.encoreShrine.stepNav(dx, dy); invalidate();
      }
      if (journalConfirmEdge) {
        swallowPad("confirm"); deps.encoreShrine.activateLaunch(); invalidate();
      }
      return;
    }
    if (ctx.decorPickerOpen === true || deps.decorPicker?.isOpen() === true) {
      if (photoAction === "exit") {
        deps.decorPicker?.close(); swallowPad("cancel"); invalidate(); return;
      }
      if (bumperStep !== 0) {
        const stepped = stepDecorTab !== undefined ? stepDecorTab(bumperStep)
          : (deps.decorPicker?.stepTab?.(bumperStep), deps.decorPicker?.stepTab !== undefined);
        if (stepped) { gamepad.clearTaps(); invalidate(); return; }
      }
      const stickScroll = computeJournalScrollDelta(gamepad.rightStickY());
      if (stickScroll !== 0 && deps.decorPicker?.scrollBy?.(stickScroll) === true) invalidate();
      if (navStep !== null) {
        const delta: -1 | 1 = navStep === "left" || navStep === "up" ? -1 : 1;
        deps.decorPicker?.stepFocus?.(delta); playChoiceMove(); invalidate();
      }
      if (journalConfirmEdge) {
        swallowPad("confirm"); deps.decorPicker?.activateFocused?.(); invalidate();
      }
      return;
    }
    const journalActive = isJournalShortcutActive(ctx);
    const overlayOpen = journalActive && journal.hasOpenOverlay();
    if (bumperStep !== 0 && journalActive && !overlayOpen) {
      journal.stepPage(bumperStep); invalidate();
    }
    const scrollDelta = journalActive ? computeJournalScrollDelta(gamepad.rightStickY()) : 0;
    if (wayfinderEdge && journalActive && journal.focusStoryObjectiveLand?.() === true) {
      gamepad.clearTaps(); invalidate(); return;
    }
    if (overlayOpen) {
      if (bumperStep !== 0 && journal.stepOverlay(bumperStep)) {
        gamepad.clearTaps(); invalidate();
      }
      if (scrollDelta !== 0 && journal.scrollOverlay?.(scrollDelta) === true) invalidate();
      if (navStep !== null) {
        if (journal.navigateOverlay !== undefined) {
          if (journal.navigateOverlay(navStep)) { playChoiceMove(); invalidate(); }
        } else if ((navStep === "left" || navStep === "right") &&
          journal.stepOverlay(navStep === "right" ? 1 : -1)) invalidate();
      }
      if (journalConfirmEdge && journal.activateOverlay?.() === true) {
        swallowPad("confirm"); invalidate();
      }
    } else if (journalActive) {
      if (scrollDelta !== 0 && journal.scrollActivePage(scrollDelta)) invalidate();
      if (navStep !== null && journal.navigateFocus(navStep)) { playChoiceMove(); invalidate(); }
      if (journalConfirmEdge && journal.activateFocused()) { playChoiceMove(); invalidate(); }
    }
  };
}
