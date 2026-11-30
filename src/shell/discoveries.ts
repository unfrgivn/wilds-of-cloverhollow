import { blankInput, type ActionFrame, type SoundCue, type State } from "../core";
import type { CompanionAudioEffect } from "../platform/audio";
import { createPreferenceStore, type PreferenceAdapter } from "../platform/preference-store";
import { createDiscoveryCard, type DiscoveryCardOverlay } from "../ui/discovery-card";
import { modalDigitIndex } from "../ui/journal-nav";
import {
  captureSnapshot, detectUnlockedDiscoveries, diffNewDiscoveries, snapshotMatches,
  type DiscoveryWorld, type ObserveSnapshot,
} from "./discoveries-detect";
import {
  buildDiscoveryCardView, DISCOVERY_CATALOG, DISCOVERY_PREFS_KEY, parseSeenDiscoveries,
  resolveDiscoverySteps, serializeSeenDiscoveries, type DiscoveryId, type DiscoveryInputContext,
} from "./discovery-catalog";
import type { ShortcutKeyEvent } from "./overlay-gates";

export * from "./discovery-catalog";
export {
  detectUnlockedDiscoveries,
  diffNewDiscoveries,
  type DiscoveryWorld,
} from "./discoveries-detect";

const NAV_AXIS_THRESHOLD = 0.5;

export type DiscoveryControllerDeps = (
  | { uiRoot: HTMLElement; card?: undefined }
  | { uiRoot?: HTMLElement; card: DiscoveryCardOverlay }
) & {
  world: DiscoveryWorld;
  initialState: State;
  playCue: (cue: SoundCue, tick: number) => void;
  playEffect?: (effect: CompanionAudioEffect) => void;
  lightHaptic: () => void;
  swallow: (button: "confirm" | "cancel" | "menu") => void;
  clearTaps: () => void;
  invalidate: () => void;
  preferenceAdapter?: PreferenceAdapter;
  autoBindKeyboard?: boolean;
};

export type DiscoveryShortcutsAdapter = {
  isOpen: () => boolean;
  handleKeydown: (event: ShortcutKeyEvent) => boolean;
  dismiss: () => boolean;
};

export type DiscoveryController = {
  isOpen: () => boolean;
  activeId: () => DiscoveryId | null;
  activeTitle: () => string | null;
  activeStepIndex: () => number;
  activeStepCount: () => number;
  nextStep: () => boolean;
  prevStep: () => boolean;
  selectStep: (index: number) => boolean;
  observe: (state: State, live: boolean) => void;
  syncBaseline: (state: State) => void;
  syncPresentation: (params: {
    canShow: boolean;
    inputMode: "keyboard" | "gamepad";
    touchActive: boolean;
    tick: number;
  }) => void;
  stepTick: (frame: ActionFrame) => boolean;
  pollGamepad: (padFrame: ActionFrame, bumperStep?: -1 | 0 | 1) => void;
  bindKeyboard: () => void;
  dismiss: () => boolean;
  shortcuts: () => DiscoveryShortcutsAdapter;
};

type StepSource = "ui" | "tick" | "pad";

/**
 * Shell lifecycle coordinator for celebratory "New Discovery!" cards and
 * 3-step explorer-tool walkthroughs: tracks live unlock diffs, persists seen
 * IDs via `createPreferenceStore`, queues simultaneous unlocks cleanly,
 * suppresses competing overlays via `data-discovery="open"`, and bypasses
 * paused harness stepping cleanly.
 */
export function createDiscoveryController(deps: DiscoveryControllerDeps): DiscoveryController {
  const card = deps.card !== undefined ? deps.card : createDiscoveryCard(deps.uiRoot);
  const store = createPreferenceStore(DISCOVERY_PREFS_KEY, deps.preferenceAdapter);
  const seenIds = new Set<DiscoveryId>();
  let lastUnlocked = new Set<DiscoveryId>(
    detectUnlockedDiscoveries(deps.world, deps.initialState),
  );
  let lastSnap: ObserveSnapshot | null = captureSnapshot(deps.initialState);
  const queue: DiscoveryId[] = [];
  let activeId: DiscoveryId | null = null;
  let stepIndex = 0;
  let lastPresentation: DiscoveryInputContext & { tick: number } = {
    inputMode: "keyboard",
    touchActive: false,
    tick: deps.initialState.tick,
  };
  let tickSeeded = false;
  let prevTickFrame: ActionFrame = blankInput();
  let padSeeded = false;
  let prevPadFrame: ActionFrame = blankInput();

  void store.load((raw) => {
    for (const id of parseSeenDiscoveries(raw)) seenIds.add(id);
  });

  const setDomFlag = (open: boolean): void => {
    if (typeof document === "undefined") return;
    if (open) document.documentElement.dataset.discovery = "open";
    else delete document.documentElement.dataset.discovery;
  };

  const stepCountFor = (id: DiscoveryId | null): number => {
    if (id === null) return 0;
    const steps = resolveDiscoverySteps(id, lastPresentation);
    return steps.length > 1 ? steps.length : 1;
  };

  const resetFrameSeeds = (source: StepSource | "all"): void => {
    if (source === "all" || source === "ui" || source === "pad") {
      tickSeeded = false;
      prevTickFrame = blankInput();
    }
    if (source === "all" || source === "ui" || source === "tick") {
      padSeeded = false;
      prevPadFrame = blankInput();
    }
  };

  const dismiss = (): boolean => {
    if (activeId === null) return false;
    activeId = null;
    stepIndex = 0;
    resetFrameSeeds("all");
    card.close({ restoreFocus: true });
    setDomFlag(false);
    deps.playEffect?.("card-close");
    deps.lightHaptic();
    deps.swallow("confirm");
    deps.swallow("cancel");
    deps.clearTaps();
    deps.invalidate();
    return true;
  };

  const applyStep = (nextIndex: number, source: StepSource): boolean => {
    if (activeId === null) return false;
    const total = stepCountFor(activeId);
    if (total <= 1) return false;
    if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= total) return false;
    if (nextIndex === stepIndex) return false;
    stepIndex = nextIndex;
    resetFrameSeeds(source);
    card.render(buildDiscoveryCardView(activeId, lastPresentation, stepIndex));
    deps.playCue("choice-move", lastPresentation.tick);
    deps.playEffect?.("page-turn");
    deps.lightHaptic();
    deps.clearTaps();
    deps.invalidate();
    return true;
  };

  const nextStep = (source: StepSource = "ui"): boolean => applyStep(stepIndex + 1, source);
  const prevStep = (source: StepSource = "ui"): boolean => applyStep(stepIndex - 1, source);
  const selectStep = (index: number): boolean => applyStep(index, "ui");

  const primaryAction = (source: StepSource = "ui"): boolean => {
    if (activeId === null) return false;
    const total = stepCountFor(activeId);
    if (total > 1 && stepIndex < total - 1) return nextStep(source);
    return dismiss();
  };

  card.onDismiss(() => { dismiss(); });
  card.onPrimary?.(() => { primaryAction("ui"); });
  card.onBack?.(() => { prevStep("ui"); });
  card.onSelectStep?.((index) => { selectStep(index); });

  const syncBaseline = (state: State): void => {
    if (activeId !== null) {
      activeId = null;
      stepIndex = 0;
      resetFrameSeeds("all");
      card.close({ restoreFocus: false });
      setDomFlag(false);
    }
    queue.length = 0;
    lastUnlocked = new Set(detectUnlockedDiscoveries(deps.world, state));
    lastSnap = captureSnapshot(state);
  };

  const observe = (state: State, live: boolean): void => {
    if (snapshotMatches(lastSnap, state)) return;
    lastSnap = captureSnapshot(state);
    const nextUnlocked = detectUnlockedDiscoveries(deps.world, state);
    if (!live) {
      lastUnlocked = new Set(nextUnlocked);
      return;
    }
    const newlyUnlocked = diffNewDiscoveries(lastUnlocked, nextUnlocked, seenIds, { live: true });
    lastUnlocked = new Set(nextUnlocked);
    for (const id of newlyUnlocked) {
      if (id !== activeId && !queue.includes(id)) queue.push(id);
    }
    if (newlyUnlocked.length > 0) deps.invalidate();
  };

  const syncPresentation = (params: {
    canShow: boolean;
    inputMode: "keyboard" | "gamepad";
    touchActive: boolean;
    tick: number;
  }): void => {
    lastPresentation = {
      inputMode: params.inputMode,
      touchActive: params.touchActive,
      tick: params.tick,
    };
    if (activeId === null && queue.length > 0 && params.canShow) {
      while (queue.length > 0 && activeId === null) {
        const next = queue.shift();
        if (next === undefined || seenIds.has(next)) continue;
        seenIds.add(next);
        void store.save(serializeSeenDiscoveries(seenIds));
        activeId = next;
        stepIndex = 0;
        resetFrameSeeds("all");
        const view = buildDiscoveryCardView(next, params, 0);
        card.open(view);
        setDomFlag(true);
        deps.playCue(DISCOVERY_CATALOG[next].cue, params.tick);
        deps.lightHaptic();
      }
      return;
    }
    if (activeId !== null) {
      card.render(buildDiscoveryCardView(activeId, params, stepIndex));
      setDomFlag(true);
    } else {
      setDomFlag(false);
    }
  };

  const consume = (event: ShortcutKeyEvent, run?: () => void): true => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) run?.();
    return true;
  };

  const handleKeydown = (event: ShortcutKeyEvent): boolean => {
    if (activeId === null) return false;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!noMod && event.code !== "Escape") return false;
    if (event.code === "Tab") { event.preventDefault(); return true; }
    if (
      event.code === "Escape" ||
      (noMod && (event.code === "Backspace" || event.code === "KeyX" || event.code === "KeyB"))
    ) {
      return consume(event, dismiss);
    }
    if (event.code === "Enter" || event.code === "Space" || event.code === "KeyZ") {
      return consume(event, () => primaryAction("ui"));
    }
    if (
      event.code === "ArrowRight" || event.code === "PageDown" ||
      (!event.shiftKey && (event.code === "KeyD" || event.code === "BracketRight"))
    ) return consume(event, () => nextStep("ui"));
    if (
      event.code === "ArrowLeft" || event.code === "PageUp" ||
      (!event.shiftKey && (event.code === "KeyA" || event.code === "BracketLeft"))
    ) return consume(event, () => prevStep("ui"));
    if (!event.shiftKey && event.code === "Home") {
      return consume(event, () => selectStep(0));
    }
    if (!event.shiftKey && event.code === "End") {
      return consume(event, () => selectStep(stepCountFor(activeId) - 1));
    }
    const digitIdx = modalDigitIndex(event, 9);
    if (digitIdx !== -1) return consume(event, () => selectStep(digitIdx));
    return true;
  };

  const handleFrameEdges = (
    frame: ActionFrame,
    previous: ActionFrame,
    source: "tick" | "pad",
  ): void => {
    const confirmEdge = frame.confirm && !previous.confirm;
    const cancelEdge = frame.cancel && !previous.cancel;
    const rightEdge =
      frame.move.x >= NAV_AXIS_THRESHOLD && previous.move.x < NAV_AXIS_THRESHOLD;
    const leftEdge =
      frame.move.x <= -NAV_AXIS_THRESHOLD && previous.move.x > -NAV_AXIS_THRESHOLD;
    if (cancelEdge) dismiss();
    else if (confirmEdge) primaryAction(source);
    else if (rightEdge) nextStep(source);
    else if (leftEdge) prevStep(source);
  };

  const stepTick = (frame: ActionFrame): boolean => {
    if (activeId === null) return false;
    if (!tickSeeded) {
      tickSeeded = true;
      prevTickFrame = frame;
      return true;
    }
    const previous = prevTickFrame;
    prevTickFrame = frame;
    handleFrameEdges(frame, previous, "tick");
    return true;
  };

  const pollGamepad = (padFrame: ActionFrame, bumperStep: -1 | 0 | 1 = 0): void => {
    if (activeId === null) return;
    if (!padSeeded) {
      padSeeded = true;
      prevPadFrame = padFrame;
      if (bumperStep === 1) nextStep("pad");
      else if (bumperStep === -1) prevStep("pad");
      return;
    }
    const previous = prevPadFrame;
    prevPadFrame = padFrame;
    if (bumperStep === 1) nextStep("pad");
    else if (bumperStep === -1) prevStep("pad");
    else handleFrameEdges(padFrame, previous, "pad");
  };

  const bindKeyboard = (): void => {
    if (typeof window === "undefined") return;
    window.addEventListener(
      "keydown",
      (event: KeyboardEvent) => {
        if (activeId === null) return;
        if (handleKeydown(event)) event.stopImmediatePropagation();
      },
      true,
    );
  };
  if (deps.autoBindKeyboard !== false) bindKeyboard();

  return {
    isOpen: () => activeId !== null,
    activeId: () => activeId,
    activeTitle: () => (activeId === null ? null : DISCOVERY_CATALOG[activeId].title),
    activeStepIndex: () => (activeId === null ? 0 : stepIndex),
    activeStepCount: () => stepCountFor(activeId),
    nextStep: () => nextStep("ui"),
    prevStep: () => prevStep("ui"),
    selectStep,
    observe,
    syncBaseline,
    syncPresentation,
    stepTick,
    pollGamepad,
    bindKeyboard,
    dismiss,
    shortcuts: () => ({ isOpen: () => activeId !== null, handleKeydown, dismiss }),
  };
}
