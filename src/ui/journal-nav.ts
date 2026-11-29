export type JournalNavDirection = "up" | "down" | "left" | "right";
export type JournalNavPage = "notes" | "map" | "options";

export type ModalScrollAction = { mode: "delta" | "top" | "bottom"; amount: number };

/** Maps a keyboard scroll key to a modal vertical scroll action, or null for non-scroll keys. */
export function modalScrollDelta(key: string, pageHeight: number): ModalScrollAction | null {
  const safeHeight = Number.isFinite(pageHeight) ? pageHeight : 0;
  const pageStep = Math.max(120, Math.round(safeHeight * 0.75));
  switch (key) {
    case "ArrowDown": return { mode: "delta", amount: 72 };
    case "ArrowUp": return { mode: "delta", amount: -72 };
    case "PageDown": return { mode: "delta", amount: pageStep };
    case "PageUp": return { mode: "delta", amount: -pageStep };
    case "Home": return { mode: "top", amount: 0 };
    case "End": return { mode: "bottom", amount: 0 };
    default: return null;
  }
}

/** Applies a scroll key to the first overflowing modal container (or first non-null). */
export function applyModalScrollKey(
  containers: readonly (HTMLElement | null)[],
  key: string,
): boolean {
  let target: HTMLElement | null = null;
  for (const container of containers) {
    if (container === null) continue;
    if (container.scrollHeight > container.clientHeight + 1) {
      target = container;
      break;
    }
    if (target === null) target = container;
  }
  if (target === null) return false;
  const action = modalScrollDelta(key, target.clientHeight);
  if (action === null) return false;
  const maxScroll = Math.max(0, target.scrollHeight - target.clientHeight);
  if (action.mode === "top") target.scrollTop = 0;
  else if (action.mode === "bottom") target.scrollTop = maxScroll;
  else target.scrollTop = Math.max(0, Math.min(maxScroll, target.scrollTop + action.amount));
  return true;
}

/** Steps an index forward or backward across a list with wrap-around. */
export function cycleIndex(current: number, length: number, delta: -1 | 1): number {
  if (length <= 0) return -1;
  if (current < 0 || current >= length) return delta > 0 ? 0 : length - 1;
  return (((current + delta) % length) + length) % length;
}

/** Steps a 2D grid card index across Arrow/Home/End keys with clean wrap-around, or null. */
export function stepGridCardIndex(
  currentIndex: number, count: number, key: string, cols: number,
): number | null {
  if (count <= 0) return null;
  const wrap = (n: number): number => ((n % count) + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (key === "ArrowRight") return currentIndex === -1 ? 0 : wrap(currentIndex + 1);
  if (key === "ArrowLeft") return currentIndex === -1 ? count - 1 : wrap(currentIndex - 1);
  if (key === "ArrowDown") return currentIndex === -1 ? 0 : wrap(currentIndex + cols);
  if (key === "ArrowUp") return currentIndex === -1 ? count - 1 : wrap(currentIndex - cols);
  return null;
}

export type ModalDigitKeyEvent = {
  code: string; key?: string;
  ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; shiftKey?: boolean;
};

/** Maps unmodified Digit1..Digit9 (or "1".."9") to a 0-based index in [0, max), or -1. */
export function modalDigitIndex(event: ModalDigitKeyEvent, max: number): number {
  if (
    max <= 0 || event.ctrlKey === true || event.metaKey === true ||
    event.altKey === true || event.shiftKey === true
  ) return -1;
  const digit = event.code.startsWith("Digit")
    ? Number(event.code.slice(5))
    : event.key !== undefined && /^[1-9]$/.test(event.key) ? Number(event.key) : 0;
  return digit >= 1 && digit <= max ? digit - 1 : -1;
}

/** Maps unmodified `,`/`.` (`Comma`/`Period`) or hardware media keys to `-1 | 1`, else `0`. */
export function optionsTrackStep(event: ModalDigitKeyEvent): -1 | 0 | 1 {
  if (event.ctrlKey === true || event.metaKey === true || event.altKey === true) return 0;
  if (
    (event.shiftKey !== true && event.code === "Comma") ||
    event.key === "," ||
    event.key === "MediaTrackPrevious"
  ) {
    return -1;
  }
  if (
    (event.shiftKey !== true && event.code === "Period") ||
    event.key === "." ||
    event.key === "MediaTrackNext"
  ) {
    return 1;
  }
  return 0;
}

/** Converts a right-stick vertical axis reading into a smooth per-tick pixel scroll delta. */
export function computeJournalScrollDelta(
  axisY: number,
  deadZone = 0.25,
  maxPixelsPerTick = 9,
): number {
  if (maxPixelsPerTick <= 0 || deadZone >= 1) return 0;
  const magnitude = Math.abs(axisY);
  if (magnitude <= deadZone) return 0;
  const scaled = ((magnitude - deadZone) / (1 - deadZone)) * maxPixelsPerTick;
  const clamped = Math.min(maxPixelsPerTick, scaled);
  return axisY < 0 ? -clamped : clamped;
}

/** Picks whether vertical scrolling on the NOTES spread targets notes or stickers. */
export function pickNotesScrollTarget(options: {
  deltaY: number; notesFocused: boolean; notesScrollTop: number; notesMaxScroll: number;
  stickersScrollTop: number; stickersMaxScroll: number;
}): "notes" | "stickers" | null {
  const {
    deltaY, notesFocused, notesScrollTop, notesMaxScroll, stickersScrollTop, stickersMaxScroll,
  } = options;
  if (deltaY === 0) return null;
  const canScroll = (top: number, max: number, dy: number): boolean =>
    max > 0 && (dy > 0 ? top < max - 1 : top > 1);
  const canNotes = canScroll(notesScrollTop, notesMaxScroll, deltaY);
  const canStickers = canScroll(stickersScrollTop, stickersMaxScroll, deltaY);
  if (notesFocused) {
    if (canNotes) return "notes";
    return canStickers ? "stickers" : null;
  }
  if (canStickers) return "stickers";
  return canNotes ? "notes" : null;
}

/** Returns true when a Journal DOM control is visible and enabled for focus cycling. */
export function isElementVisible(node: HTMLElement): boolean {
  if (
    node.hidden ||
    node.closest("[hidden]") !== null ||
    node.getAttribute("aria-disabled") === "true" ||
    (node instanceof HTMLButtonElement && node.disabled)
  ) {
    return false;
  }
  return (
    typeof window === "undefined" ||
    !node.isConnected ||
    window.getComputedStyle(node).display !== "none"
  );
}

export type JournalNavHost = {
  book: HTMLElement;
  notesPage: HTMLElement;
  stickersPage: HTMLElement;
  optionsPage: HTMLElement;
  soundPage: HTMLElement;
  playPage: HTMLElement;
  jukebox: HTMLElement;
  mapRoot: HTMLElement;
  sliderSteppers: ReadonlyMap<EventTarget, (direction: -1 | 1) => void>;
  getPage: () => JournalNavPage;
  setPage: (page: JournalNavPage) => void;
  hasOpenOverlay: () => boolean;
  handleOverlayKeydown: (event: KeyboardEvent) => boolean;
  stepMapLandFocus: (delta: -1 | 1) => boolean;
  focusStoryObjectiveLand?: () => boolean;
  openFullscreenMap?: () => boolean;
  selectMapFilterByIndex?: (index: number) => boolean;
  stepTrack: (delta: -1 | 1) => void;
  togglePins?: () => boolean;
};

const navPages: readonly JournalNavPage[] = ["notes", "map", "options"];

/** Interactive controls on the Journal NOTES spread owning horizontal Arrow focus stepping. */
export const JOURNAL_NOTES_HORIZONTAL_SELECTOR =
  ".journal-slot.is-inspectable, .journal-camp-target, .journal-camp-btn, .journal-treat-pill, " +
  "button.journal-gems, button.journal-bestiary-banner, " +
  "button.journal-ribbons-banner, button.journal-pins-banner";

function scrollPane(pane: HTMLElement, dy: number): boolean {
  if (pane.scrollHeight <= pane.clientHeight + 1) return false;
  const before = pane.scrollTop;
  const maxScroll = Math.max(0, pane.scrollHeight - pane.clientHeight);
  pane.scrollTop = Math.max(0, Math.min(maxScroll, before + dy));
  return pane.scrollTop !== before;
}

function focusControl(target: HTMLElement | undefined): boolean {
  if (target === undefined) return false;
  target.focus();
  target.scrollIntoView({ block: "nearest" });
  return true;
}

/** Creates the keyboard and gamepad navigation controller for an open Journal book. */
export function createJournalNavController(host: JournalNavHost): {
  scrollActivePage: (deltaY: number) => boolean;
  navigateFocus: (direction: JournalNavDirection) => boolean;
  activateFocused: () => boolean;
  handleKeydown: (event: KeyboardEvent) => void;
} {
  const optionsControls = (): HTMLElement[] =>
    [
      ...host.optionsPage.querySelectorAll<HTMLElement>("button:not([hidden]):not(:disabled)"),
    ].filter(isElementVisible);

  const inspectableSlots = (): HTMLElement[] =>
    [
      ...host.notesPage.querySelectorAll<HTMLElement>(
        "button.journal-gems:not([hidden]), " +
          ".journal-camp-target:not([hidden]):not(:disabled), " +
          ".journal-camp-btn:not([hidden]):not(:disabled), " +
          ".journal-treat-pill:not([hidden]):not(:disabled)",
      ),
      ...host.stickersPage.querySelectorAll<HTMLElement>(
        ".journal-slot.is-inspectable, " +
          "button.journal-bestiary-banner:not([hidden]), " +
          "button.journal-ribbons-banner:not([hidden]), " +
          "button.journal-pins-banner:not([hidden])",
      ),
    ].filter(isElementVisible);

  const scrollActivePage = (deltaY: number): boolean => {
    if (host.book.hidden || host.hasOpenOverlay() || deltaY === 0) return false;
    const page = host.getPage();
    const active = document.activeElement;
    if (page === "notes") {
      const notesFocused = active instanceof Node && host.notesPage.contains(active);
      const target = pickNotesScrollTarget({
        deltaY,
        notesFocused,
        notesScrollTop: host.notesPage.scrollTop,
        notesMaxScroll: Math.max(0, host.notesPage.scrollHeight - host.notesPage.clientHeight),
        stickersScrollTop: host.stickersPage.scrollTop,
        stickersMaxScroll: Math.max(
          0,
          host.stickersPage.scrollHeight - host.stickersPage.clientHeight,
        ),
      });
      if (target === "notes") return scrollPane(host.notesPage, deltaY);
      if (target === "stickers") return scrollPane(host.stickersPage, deltaY);
      return false;
    }
    if (page === "options") {
      const focusInPlay = active instanceof Node && host.playPage.contains(active);
      const primary = focusInPlay ? host.playPage : host.soundPage;
      const fallback = focusInPlay ? host.soundPage : host.playPage;
      if (primary.scrollHeight > primary.clientHeight + 1) return scrollPane(primary, deltaY);
      return scrollPane(fallback, deltaY);
    }
    return false;
  };

  const navigateFocus = (direction: JournalNavDirection): boolean => {
    if (host.book.hidden || host.hasOpenOverlay()) return false;
    const page = host.getPage();
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (page === "options") {
      const delta: -1 | 1 = direction === "right" || direction === "down" ? 1 : -1;
      if ((direction === "left" || direction === "right") && active !== null) {
        const stepSlider = host.sliderSteppers.get(active);
        if (stepSlider !== undefined) {
          stepSlider(delta);
          return true;
        }
        if (host.jukebox.contains(active)) {
          host.stepTrack(delta);
          return true;
        }
      }
      const controls = optionsControls();
      const currentIndex = active === null ? -1 : controls.indexOf(active);
      return focusControl(controls[cycleIndex(currentIndex, controls.length, delta)]);
    }
    if (page === "map") {
      const delta: -1 | 1 = direction === "right" || direction === "down" ? 1 : -1;
      return host.stepMapLandFocus(delta);
    }
    if (page === "notes") {
      const slotFocused =
        active !== null &&
        host.stickersPage.contains(active) &&
        active.matches(".journal-slot.is-inspectable");
      if ((direction === "up" || direction === "down") && !slotFocused) {
        return scrollActivePage(direction === "down" ? 72 : -72);
      }
      const inspectables = inspectableSlots();
      if (inspectables.length === 0) return false;
      const delta: -1 | 1 = direction === "right" || direction === "down" ? 1 : -1;
      const currentIndex = active === null ? -1 : inspectables.indexOf(active);
      return focusControl(inspectables[cycleIndex(currentIndex, inspectables.length, delta)]);
    }
    return false;
  };

  const activateFocused = (): boolean => {
    if (host.book.hidden || host.hasOpenOverlay()) return false;
    const active = document.activeElement;
    if (active instanceof HTMLElement && host.book.contains(active) && isElementVisible(active)) {
      if (
        active instanceof HTMLButtonElement ||
        active.matches(".journal-slot.is-inspectable, .journal-map-land.is-revealed")
      ) {
        active.click();
        return true;
      }
    } else if (host.getPage() === "options") {
      return focusControl(optionsControls()[0]);
    }
    return false;
  };

  const ownsArrowHorizontal = (target: EventTarget | null): boolean => {
    const page = host.getPage();
    if (page === "map" && target instanceof Node && host.mapRoot.contains(target)) return true;
    return (
      page === "notes" &&
      target instanceof HTMLElement &&
      target.matches(JOURNAL_NOTES_HORIZONTAL_SELECTOR)
    );
  };

  const handleKeydown = (event: KeyboardEvent): void => {
    if (host.book.hidden) return;
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("input, textarea") !== null
    ) {
      return;
    }
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return;
    if (host.handleOverlayKeydown(event)) return;
    if (
      !event.repeat &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      event.code === "KeyB" &&
      host.togglePins?.() === true
    ) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const page = host.getPage();
    if (page === "options" && !host.hasOpenOverlay()) {
      const trackDelta = optionsTrackStep(event);
      if (trackDelta !== 0) {
        event.preventDefault();
        event.stopPropagation();
        host.stepTrack(trackDelta);
        return;
      }
    }
    if (event.target !== null && host.sliderSteppers.has(event.target)) return;
    if (
      page === "map" && !host.hasOpenOverlay() &&
      !event.ctrlKey && !event.metaKey && !event.altKey
    ) {
      if (event.code === "KeyH" && host.focusStoryObjectiveLand?.() === true) {
        event.preventDefault(); event.stopPropagation(); return;
      }
      if (!event.repeat && event.code === "KeyF" && host.openFullscreenMap?.() === true) {
        event.preventDefault(); event.stopPropagation(); return;
      }
    }
    if (page === "map" && !host.hasOpenOverlay()) {
      const digitIdx = modalDigitIndex(event, 4);
      if (digitIdx !== -1 && host.selectMapFilterByIndex?.(digitIdx) === true) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (
      page === "notes" &&
      !host.hasOpenOverlay() &&
      (event.key === "ArrowDown" || event.key === "ArrowUp") &&
      (event.shiftKey || document.activeElement === host.notesPage)
    ) {
      scrollPane(host.notesPage, event.key === "ArrowDown" ? 72 : -72);
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (
      event.target instanceof Node &&
      host.jukebox.contains(event.target) &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight")
    ) {
      return;
    }
    if (
      (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
      ownsArrowHorizontal(event.target)
    ) {
      return;
    }
    if (
      !event.defaultPrevented &&
      (event.key === "Enter" || event.key === " ") &&
      document.activeElement instanceof HTMLElement &&
      host.book.contains(document.activeElement) &&
      activateFocused()
    ) {
      event.preventDefault();
      return;
    }
    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") {
      event.preventDefault();
      const next = navPages[Math.min(navPages.length - 1, navPages.indexOf(page) + 1)];
      if (next !== undefined) host.setPage(next);
    } else if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") {
      event.preventDefault();
      const prev = navPages[Math.max(0, navPages.indexOf(page) - 1)];
      if (prev !== undefined) host.setPage(prev);
    }
  };

  return { scrollActivePage, navigateFocus, activateFocused, handleKeydown };
}

/** True for Escape or unmodified Backspace / X / B modal dismiss keys. */
export function isModalDismissKey(event: ModalDigitKeyEvent): boolean {
  const key = event.key ?? "";
  if (key === "Escape" || event.code === "Escape") return true;
  if (event.ctrlKey === true || event.metaKey === true || event.altKey === true) return false;
  return (
    key === "Backspace" || event.code === "Backspace" ||
    key === "x" || key === "X" || event.code === "KeyX" ||
    key === "b" || key === "B" || event.code === "KeyB"
  );
}
