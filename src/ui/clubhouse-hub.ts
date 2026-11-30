import type { State, World } from "../core";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import type { ShortcutDecorControl } from "../shell/input-shortcuts";
import {
  createDecorPicker, decorFeedbackEffect, type DecorPickerController, type DecorPickerFeedback,
} from "./decor-picker";
import {
  createWorkbench, workbenchFeedbackEffect, workbenchHapticKind, type WorkbenchController,
} from "./workbench";

export type ClubhouseHubController = {
  decorPicker: DecorPickerController;
  workbench: WorkbenchController;
  shortcuts: ShortcutDecorControl;
  isAnyOpen: () => boolean;
  closeAll: (silent?: boolean) => void;
  renderAll: (canStayOpen: boolean) => void;
};

export type RoomOverlaysDeps = {
  world: World;
  getState: () => State;
  applyState: (next: State) => void;
  playEffect: (effect: CompanionAudioEffect) => void;
  lightHaptic: () => void;
  celebrateHaptic?: () => void;
  onClose: () => void;
};

/**
 * Mounts both Clubhouse modals (Decor Picker + Fae's Inventor Workbench/Garden)
 * behind one shared shortcut/gate facade so `src/main.ts` and `input-shortcuts.ts`
 * stay lean and mutually exclusive.
 */
export function mountClubhouseHub(
  root: HTMLElement,
  deps: RoomOverlaysDeps,
): ClubhouseHubController {
  const decorPicker = createDecorPicker(root, {
    world: deps.world,
    getState: deps.getState,
    applyState: deps.applyState,
    onFeedback: (cue: DecorPickerFeedback) => {
      deps.playEffect(decorFeedbackEffect(cue));
      deps.lightHaptic();
    },
    onClose: deps.onClose,
  });
  const workbench = createWorkbench(root, {
    world: deps.world,
    getState: deps.getState,
    applyState: deps.applyState,
    onFeedback: (cue) => {
      deps.playEffect(workbenchFeedbackEffect(cue));
      if (workbenchHapticKind(cue) === "celebrate") (deps.celebrateHaptic ?? deps.lightHaptic)();
      else deps.lightHaptic();
    },
    onClose: deps.onClose,
  });

  const shortcuts: ShortcutDecorControl = {
    isOpen: () => workbench.isOpen() || decorPicker.isOpen(),
    openForArea: (area: string) => (workbench.isOpen() ? false : decorPicker.openForArea(area)),
    close: () => (workbench.isOpen() ? workbench.close(false) : decorPicker.close(false)),
    stepTab: (delta) => {
      if (workbench.isOpen()) workbench.stepTab(delta);
      else if (decorPicker.isOpen()) decorPicker.stepRecord(delta);
    },
    stepFocus: (delta) =>
      workbench.isOpen() ? workbench.stepFocus(delta) : decorPicker.stepFocus(delta),
    activateFocused: () =>
      workbench.isOpen() ? workbench.activateFocused() : decorPicker.activateFocused(),
    scrollBy: (deltaY) =>
      workbench.isOpen() ? workbench.scrollBy(deltaY) : decorPicker.scrollBy(deltaY),
    handleKeydown: (event) =>
      workbench.isOpen() ? workbench.handleKeydown(event) : decorPicker.handleKeydown(event),
  };

  return {
    decorPicker, workbench, shortcuts,
    isAnyOpen: () => workbench.isOpen() || decorPicker.isOpen(),
    closeAll: (silent = true) => { decorPicker.close(silent); workbench.close(silent); },
    renderAll: (canStayOpen: boolean) => {
      decorPicker.render(canStayOpen && !workbench.isOpen());
      workbench.render(canStayOpen && !decorPicker.isOpen());
    },
  };
}
