import {
  blankInput, journalProgress, valleyCompletion, type ActionFrame, type State, type World,
} from "../core";
import { evaluateMeritRibbons } from "../core/ribbons";
import type { CompanionAudioEffect } from "../platform/audio";
import type { MinigameRecords } from "../platform/minigame-records";
import type { AtlasImage } from "../ui/atlas";
import { modalDigitIndex } from "../ui/journal-nav";
import type { PortraitExpression } from "../ui/portraits";
import {
  createSaveBookmarks, saveBookmarkFeedbackEffect, type SaveBookmarkCardView,
  type SaveBookmarksView,
} from "../ui/save-bookmarks";
import type { createTitleScreen, TitleChoiceId } from "../ui/title";
import type { SaveSlotManager, SlotIndex } from "./save-slots";

export type TitleMode = "fresh" | "continue" | "confirm";
export type TitleAction = "continue" | "new-game" | null;
export type TitleInput = {
  up: boolean; down: boolean; left: boolean; right: boolean;
  confirm: boolean; cancel: boolean; choose?: TitleChoiceId;
};
export type TitleResult = { mode: TitleMode | null; selected: TitleChoiceId; action: TitleAction };

/** Maps a title screen transition to its storybook UI foley effect, or null on no-op. */
export function titleEffectForTransition(
  before: { mode: TitleMode; selected: TitleChoiceId },
  after: { mode: TitleMode | null; selected: TitleChoiceId; action: TitleAction },
): CompanionAudioEffect | null {
  if (after.action === "continue" || after.action === "new-game") return "title-start";
  if (before.mode !== after.mode) return after.mode === "confirm" ? "card-open" : "card-close";
  if (before.selected !== after.selected) return "title-move";
  return null;
}

export function titleFlow(
  mode: TitleMode,
  selected: TitleChoiceId,
  input: TitleInput,
): TitleResult {
  if (input.choose !== undefined) {
    if (
      mode === "confirm" &&
      (input.choose === "confirm-yes" || input.choose === "confirm-no")
    )
      return input.choose === "confirm-yes"
        ? { mode: null, selected, action: "new-game" }
        : { mode: "continue", selected: "continue", action: null };
    if (
      (mode === "continue" && input.choose === "continue") ||
      (mode !== "confirm" && input.choose === "new-game")
    )
      return input.choose === "continue"
        ? { mode: null, selected, action: "continue" }
        : {
            mode: mode === "fresh" ? null : "confirm",
            selected: mode === "fresh" ? selected : "confirm-no",
            action: mode === "fresh" ? "new-game" : null,
          };
  }
  if (mode === "confirm") {
    const picked =
      input.left || input.up
        ? "confirm-yes"
        : input.right || input.down
          ? "confirm-no"
          : selected;
    if (input.cancel)
      return { mode: "continue", selected: "continue", action: null };
    if (input.confirm)
      return picked === "confirm-yes"
        ? { mode: null, selected: picked, action: "new-game" }
        : { mode: "continue", selected: "continue", action: null };
    return { mode, selected: picked, action: null };
  }
  const picked =
    mode === "fresh"
      ? "new-game"
      : input.up || input.left
        ? "continue"
        : input.down || input.right
          ? "new-game"
          : selected;
  if (input.confirm)
    return picked === "continue"
      ? { mode: null, selected: picked, action: "continue" }
      : mode === "fresh"
        ? { mode: null, selected: picked, action: "new-game" }
        : { mode: "confirm", selected: "confirm-no", action: null };
  return { mode, selected: picked, action: null };
}

// The line under Continue: where Fae is, sticker count, and up to two highlights,
// the 100% Valley Explorer crown once every valley collectible is complete,
// or the Valley Legend crown once all Valley Merit Ribbons are stitched.
export function continueDetail(world: World, state: State, records?: MinigameRecords): string {
  const area = world.areas[state.area]?.name ?? state.area;
  const progress = journalProgress(world, state);
  if (valleyCompletion(progress).complete) {
    if (records !== undefined) {
      const ribbons = evaluateMeritRibbons(world, state, records);
      if (ribbons.complete) {
        return `${area} · ★ ${ribbons.total}/${ribbons.total} Valley Legend`;
      }
    }
    return `${area} · ★ 100% Valley Explorer`;
  }
  const count = state.stickers.length;
  const parts = [`${area} · ${count} sticker${count === 1 ? "" : "s"}`];
  const highlights: string[] = [];
  if (progress.gems.owned > 0) {
    highlights.push(`${progress.gems.owned}/${progress.gems.total} gems`);
  }
  if (progress.keepsakes.owned > 0) {
    highlights.push(
      `${progress.keepsakes.owned} keepsake${progress.keepsakes.owned === 1 ? "" : "s"}`,
    );
  }
  if (progress.fish.owned > 0) {
    highlights.push(`${progress.fish.owned} fish`);
  }
  parts.push(...highlights.slice(0, 2));
  return parts.join(" · ");
}

/** Projects consecutive input frames into edge-triggered Title Screen navigation input. */
export function titleInputFromFrames(frame: ActionFrame, previous: ActionFrame): TitleInput {
  return {
    up: frame.move.y < -0.5 && previous.move.y >= -0.5,
    down: frame.move.y > 0.5 && previous.move.y <= 0.5,
    left: frame.move.x < -0.5 && previous.move.x >= -0.5,
    right: frame.move.x > 0.5 && previous.move.x <= 0.5,
    confirm: frame.confirm && !previous.confirm,
    cancel: frame.cancel && !previous.cancel,
  };
}

export type TitleSlotControllerDeps = {
  world: World;
  uiRoot: HTMLElement;
  title: ReturnType<typeof createTitleScreen>;
  slotManager: SaveSlotManager;
  initialMode: TitleMode | null;
  getState: () => State;
  createFreshState: () => State;
  applyState: (next: State) => void;
  onStartNewGame: (clearActiveSlot?: boolean) => void;
  onPlaySlot: (loaded: State) => void;
  onPreviewAreaChanged: () => void;
  minigameRecords: () => MinigameRecords;
  speakerPortrait: (speaker: string | null, expression?: PortraitExpression) => AtlasImage | null;
  warmPortraits: () => void;
  isQaOpen: () => boolean;
  isQaRestricted: () => boolean;
  playEffect: (effect: CompanionAudioEffect) => void;
  lightHaptic: () => void;
  clearKeyboardTaps: () => void;
  swallow: (button: "confirm" | "cancel" | "menu") => void;
  invalidate: () => void;
};

export type TitleSlotController = {
  mode: () => TitleMode | null;
  setMode: (mode: TitleMode | null) => void;
  isBookmarksOpen: () => boolean;
  closeBookmarksSilent: () => void;
  openFromOverlay: (mode: Exclude<TitleMode, "confirm">, frame: ActionFrame) => void;
  stepTick: (frame: ActionFrame, previousFrame: ActionFrame) => void;
  pollGamepad: (padFrame: ActionFrame, bumperStep?: -1 | 0 | 1) => void;
  render: (options: {
    qaMenuOpen: boolean;
    inputMode: "keyboard" | "gamepad";
    touchActive: boolean;
  }) => void;
  bindKeyboard: () => void;
};

function partyMemberName(world: World, memberId: string): string {
  if (memberId === "fae") return "Fae";
  return world.party[memberId]?.name ?? memberId;
}

/**
 * Coordinates Title Screen mode/selection with the 3-slot Save Bookmarks modal,
 * keyboard/gamepad shortcuts, and Play / Start Fresh / Copy / Erase workflows.
 */
export function createTitleSlotController(deps: TitleSlotControllerDeps): TitleSlotController {
  let mode: TitleMode | null = deps.initialMode;
  let selected: TitleChoiceId = deps.initialMode === "continue" ? "continue" : "new-game";
  let lastInputMode: "keyboard" | "gamepad" = "keyboard";
  let lastTouchActive = false;
  let prevPadFrame: ActionFrame = blankInput();
  let padSeeded = false;
  let busy = false;

  const buildBookmarksView = (open: boolean): SaveBookmarksView => {
    const activeSlot = deps.slotManager.activeSlot();
    const summaries = deps.slotManager.summaries(deps.world, deps.minigameRecords());
    const toCard = (summary: (typeof summaries)[number]): SaveBookmarkCardView => {
      const expression: PortraitExpression = summary.crown !== "none" ? "happy" : "neutral";
      return {
        summary,
        active: summary.slot === activeSlot,
        portraits: summary.partyMemberIds.slice(0, 4).map((id) => ({
          id,
          name: partyMemberName(deps.world, id),
          image: deps.speakerPortrait(id, expression),
        })),
      };
    };
    return {
      open,
      activeSlot,
      slots: [toCard(summaries[0]), toCard(summaries[1]), toCard(summaries[2])],
      inputMode: lastInputMode,
      touchActive: lastTouchActive,
    };
  };

  const closeBookmarksSilent = (): void => {
    if (bookmarks.isOpen()) bookmarks.close({ restoreFocus: false });
    padSeeded = false;
    prevPadFrame = blankInput();
  };

  const closeBookmarksInteractive = (): void => {
    if (!bookmarks.isOpen()) return;
    bookmarks.close({ restoreFocus: true });
    const active = document.activeElement;
    if (
      active === null ||
      active === document.body ||
      (active instanceof HTMLElement && active.offsetParent === null)
    ) {
      deps.title.focusBookmarksTrigger();
    }
    padSeeded = false;
    prevPadFrame = blankInput();
    deps.playEffect(saveBookmarkFeedbackEffect("close"));
    deps.swallow("cancel");
    deps.clearKeyboardTaps();
    deps.invalidate();
  };

  const runBusy = async (fn: () => Promise<void>): Promise<void> => {
    if (busy) return;
    busy = true;
    try { await fn(); } finally { busy = false; }
  };

  const launchBookmarkState = (next: State, after: () => void): void => {
    closeBookmarksSilent();
    mode = null;
    deps.swallow("confirm");
    deps.clearKeyboardTaps();
    deps.playEffect("title-start");
    deps.lightHaptic();
    deps.applyState(next);
    after();
    deps.invalidate();
  };

  const startFreshSlot = async (slot: SlotIndex): Promise<void> => {
    await deps.slotManager.setActiveSlot(slot);
    await deps.slotManager.eraseSlot(slot);
    launchBookmarkState(deps.createFreshState(), () => deps.onStartNewGame(false));
  };

  const handlePlaySlot = (slot: SlotIndex): Promise<void> => runBusy(async () => {
    await deps.slotManager.setActiveSlot(slot);
    const loaded = deps.slotManager.getState(slot);
    if (loaded === null) { await startFreshSlot(slot); return; }
    launchBookmarkState(loaded, () => deps.onPlaySlot(loaded));
  });

  const handleStartFresh = (slot: SlotIndex): Promise<void> =>
    runBusy(() => startFreshSlot(slot));

  const handleCopySlot = (from: SlotIndex, to: SlotIndex): Promise<void> => runBusy(async () => {
    const ok = await deps.slotManager.copySlot(from, to);
    if (!ok) return;
    deps.playEffect(saveBookmarkFeedbackEffect("copy"));
    deps.lightHaptic();
    bookmarks.announce(`Copied Bookmark ${from} to Bookmark ${to}!`);
    if (to === deps.slotManager.activeSlot()) {
      const copied = deps.slotManager.getState(to);
      if (copied !== null) {
        deps.applyState(copied);
        mode = "continue";
        selected = "continue";
        deps.onPreviewAreaChanged();
      }
    }
    deps.invalidate();
  });

  const handleEraseSlot = (slot: SlotIndex): Promise<void> => runBusy(async () => {
    await deps.slotManager.eraseSlot(slot);
    deps.playEffect(saveBookmarkFeedbackEffect("erase"));
    deps.lightHaptic();
    bookmarks.announce(`Cleared Bookmark ${slot}.`);
    if (slot === deps.slotManager.activeSlot()) {
      deps.applyState(deps.createFreshState());
      mode = "fresh";
      selected = "new-game";
      deps.onPreviewAreaChanged();
    }
    deps.invalidate();
  });

  const bookmarks = createSaveBookmarks(deps.uiRoot, {
    onPlay: (slot) => { void handlePlaySlot(slot); },
    onStartFresh: (slot) => { void handleStartFresh(slot); },
    onCopy: (from, to) => { void handleCopySlot(from, to); },
    onErase: (slot) => { void handleEraseSlot(slot); },
    onClose: closeBookmarksInteractive,
    onFeedback: (cue) => {
      deps.playEffect(saveBookmarkFeedbackEffect(cue));
      if (cue === "prompt-open" || cue === "prompt-close") deps.lightHaptic();
    },
  });

  const openBookmarks = (): void => {
    if (mode === null || mode === "confirm" || deps.isQaRestricted() || deps.isQaOpen()) return;
    if (bookmarks.isOpen()) return;
    const trigger = document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
      ? document.activeElement
      : null;
    deps.warmPortraits();
    deps.playEffect(saveBookmarkFeedbackEffect("open"));
    deps.lightHaptic();
    padSeeded = false;
    bookmarks.open(trigger);
    bookmarks.render(buildBookmarksView(true));
    deps.clearKeyboardTaps();
    deps.invalidate();
  };

  const applyTitle = (input: TitleInput): void => {
    if (mode === null || deps.isQaRestricted() || bookmarks.isOpen()) return;
    const before = { mode, selected };
    const result = titleFlow(mode, selected, input);
    mode = result.mode;
    selected = result.selected;
    const effect = titleEffectForTransition(before, result);
    if (effect !== null) {
      deps.playEffect(effect);
      if (effect === "title-start") deps.lightHaptic();
    }
    if (result.action === "new-game") {
      deps.applyState(deps.createFreshState());
      deps.onStartNewGame(true);
    }
    if (effect !== null || result.action !== null) deps.invalidate();
  };

  const chooseTitle = (choose: TitleChoiceId): void => applyTitle({
    up: false, down: false, left: false, right: false, confirm: false, cancel: false, choose,
  });

  deps.title.onChoose(chooseTitle);
  deps.title.onOpenBookmarks(openBookmarks);

  return {
    mode: () => mode,
    setMode: (nextMode) => {
      mode = nextMode;
      if (nextMode === null) {
        closeBookmarksSilent();
      } else if (nextMode === "continue") {
        selected = "continue";
      } else if (nextMode === "fresh") {
        selected = "new-game";
      } else {
        selected = "confirm-no";
        closeBookmarksSilent();
      }
    },
    isBookmarksOpen: () => bookmarks.isOpen(),
    closeBookmarksSilent,
    openFromOverlay: (nextMode, _frame) => {
      mode = nextMode;
      selected = nextMode === "continue" ? "continue" : "new-game";
      closeBookmarksSilent();
    },
    stepTick: (frame, previousFrame) => {
      if (mode === null) return;
      if (bookmarks.isOpen()) return;
      if (frame.menu && !previousFrame.menu && mode !== "confirm") {
        openBookmarks();
        return;
      }
      applyTitle(titleInputFromFrames(frame, previousFrame));
    },
    pollGamepad: (padFrame, bumperStep = 0) => {
      if (!bookmarks.isOpen()) {
        padSeeded = false;
        return;
      }
      if (!padSeeded) {
        prevPadFrame = padFrame;
        padSeeded = true;
        if (bumperStep !== 0 && bookmarks.stepGamepad(padFrame, prevPadFrame, bumperStep)) {
          deps.invalidate();
        }
        return;
      }
      const handled = bookmarks.stepGamepad(padFrame, prevPadFrame, bumperStep);
      prevPadFrame = padFrame;
      if (handled) deps.invalidate();
    },
    render: ({ qaMenuOpen, inputMode, touchActive }) => {
      lastInputMode = inputMode;
      lastTouchActive = touchActive;
      if (qaMenuOpen && bookmarks.isOpen()) closeBookmarksSilent();
      const activeSlot = deps.slotManager.activeSlot();
      deps.title.render({
        visible: mode !== null && !qaMenuOpen,
        mode: mode ?? "fresh",
        selected,
        continueDetail: continueDetail(deps.world, deps.getState(), deps.minigameRecords()),
        bookmarks: {
          activeSlot,
          occupiedSlots: deps.slotManager.occupiedFlags(),
          inputMode,
          touchActive,
        },
      });
      if (bookmarks.isOpen()) {
        bookmarks.render(buildBookmarksView(true));
      }
    },
    bindKeyboard: () => {
      window.addEventListener("keydown", (event) => {
        if (deps.isQaOpen()) return;
        if (bookmarks.isOpen()) {
          if (bookmarks.handleKeydown(event)) { deps.clearKeyboardTaps(); deps.invalidate(); }
          return;
        }
        if (
          mode === null || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
          event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement
        ) return;
        if (event.code === "KeyB") {
          event.preventDefault();
          event.stopPropagation();
          if (mode === "confirm") {
            applyTitle({
              up: false, down: false, left: false, right: false, confirm: false, cancel: true,
            });
          } else openBookmarks();
          return;
        }
        if (mode === "continue") {
          const idx = modalDigitIndex(event, 2);
          if (idx !== -1) {
            event.preventDefault();
            event.stopPropagation();
            chooseTitle(idx === 0 ? "continue" : "new-game");
          }
          return;
        }
        if (mode === "fresh" && modalDigitIndex(event, 1) === 0) {
          event.preventDefault();
          event.stopPropagation();
          chooseTitle("new-game");
        }
      });
    },
  };
}
