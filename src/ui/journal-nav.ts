import {
  applyModalScrollKey, cycleIndex, isElementVisible, isModalActivateKey, isModalDismissKey,
  mapLandStepDelta, modalDigitIndex, optionsTrackStep, pickNotesScrollTarget,
  type JournalNavDirection, type JournalNavPage,
} from "./journal-nav-keys";

export {
  applyModalScrollKey, computeJournalScrollDelta, cycleIndex, isElementVisible, isModalActivateKey,
  isModalDismissKey, mapLandStepDelta, modalBracketDelta, modalDigitIndex, modalScrollDelta,
  optionsTrackStep, pickNotesScrollTarget, stepGridCardIndex, type JournalNavDirection,
  type JournalNavPage, type ModalDigitKeyEvent, type ModalScrollAction,
} from "./journal-nav-keys";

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
  focusCurrentLand?: () => boolean;
  focusStoryObjectiveLand?: () => boolean;
  openFullscreenMap?: () => boolean;
  selectMapFilterByIndex?: (index: number) => boolean;
  stepTrack: (delta: -1 | 1) => void;
  resetJukebox?: () => boolean;
  togglePins?: () => boolean;
};

const navPages: readonly JournalNavPage[] = ["notes", "map", "options"];

/** Interactive controls on the Journal NOTES spread owning horizontal Arrow focus stepping. */
export const JOURNAL_NOTES_HORIZONTAL_SELECTOR =
  ".journal-slot.is-inspectable, .journal-camp-target, .journal-camp-btn, .journal-treat-pill, " +
  "button.journal-gems, button.journal-audio, button.journal-bestiary-banner, " +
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
  target.scrollIntoView?.({ block: "nearest" });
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
          "button.journal-audio:not([hidden]), " +
          "button.journal-volume-slider:not([hidden]), " +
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
        if (stepSlider !== undefined) { stepSlider(delta); return true; }
        if (host.jukebox.contains(active)) { host.stepTrack(delta); return true; }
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
      event.target.closest("input, textarea, select") !== null
    ) return;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return;
    if (event.repeat && isModalDismissKey(event)) {
      event.preventDefault(); event.stopPropagation(); return;
    }
    if (host.handleOverlayKeydown(event)) return;
    if (
      !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey &&
      event.code === "KeyB" && host.togglePins?.() === true
    ) {
      event.preventDefault(); event.stopPropagation(); return;
    }
    const page = host.getPage();
    if (page === "options" && !host.hasOpenOverlay()) {
      const trackDelta = optionsTrackStep(event);
      if (trackDelta !== 0) {
        event.preventDefault(); event.stopPropagation(); host.stepTrack(trackDelta); return;
      }
      if (
        !event.repeat && !event.shiftKey &&
        (event.code === "KeyR" || event.key === "r" || event.key === "R") &&
        host.resetJukebox?.() === true
      ) {
        event.preventDefault(); event.stopPropagation(); return;
      }
    }
    if (event.target !== null && host.sliderSteppers.has(event.target)) return;
    if (
      page === "map" && !host.hasOpenOverlay() &&
      !event.ctrlKey && !event.metaKey && !event.altKey
    ) {
      const freshUnshifted = !event.repeat && !event.shiftKey;
      const stopMap = (): void => { event.preventDefault(); event.stopPropagation(); };
      if (
        (freshUnshifted && event.code === "KeyH" && host.focusStoryObjectiveLand?.() === true) ||
        (freshUnshifted && event.code === "End" && host.focusStoryObjectiveLand?.() === true) ||
        (freshUnshifted && event.code === "KeyC" && host.focusCurrentLand?.() === true) ||
        (freshUnshifted && event.code === "Home" && host.focusCurrentLand?.() === true) ||
        (!event.repeat && event.code === "KeyF" && host.openFullscreenMap?.() === true)
      ) { stopMap(); return; }
      const landDelta = mapLandStepDelta(event);
      if (landDelta !== 0 && host.stepMapLandFocus(landDelta)) { stopMap(); return; }
      const digitIdx = modalDigitIndex(event, 4);
      if (digitIdx !== -1 && host.selectMapFilterByIndex?.(digitIdx) === true) {
        stopMap(); return;
      }
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if ((page === "notes" || page === "options") && !host.hasOpenOverlay()) {
      const active = typeof document !== "undefined" ? document.activeElement : null;
      const inStickers =
        typeof Node !== "undefined" && active instanceof Node && host.stickersPage.contains(active);
      const inPlay =
        typeof Node !== "undefined" && active instanceof Node && host.playPage.contains(active);
      const scrollContainers: readonly HTMLElement[] =
        page === "notes"
          ? inStickers ? [host.stickersPage, host.notesPage] : [host.notesPage, host.stickersPage]
          : inPlay
            ? [host.playPage, host.soundPage, host.optionsPage]
            : [host.soundPage, host.playPage, host.optionsPage];
      if (event.key === "PageUp" || event.key === "PageDown") {
        const before = scrollContainers.map((pane) => pane.scrollTop);
        if (
          scrollContainers.some((pane) => pane.scrollHeight > pane.clientHeight + 1) &&
          applyModalScrollKey(scrollContainers, event.key) &&
          scrollContainers.some((pane, i) => pane.scrollTop !== before[i])
        ) {
          event.preventDefault(); event.stopPropagation(); return;
        }
      }
      if (!event.repeat && !event.shiftKey && (event.key === "Home" || event.key === "End")) {
        const list = page === "notes" ? inspectableSlots() : optionsControls();
        if (list.length > 0) {
          const target = event.key === "Home" ? list[0] : list[list.length - 1];
          if (event.key === "Home") {
            for (const pane of scrollContainers) pane.scrollTop = 0;
          }
          focusControl(target);
          event.preventDefault(); event.stopPropagation(); return;
        }
        if (applyModalScrollKey(scrollContainers, event.key)) {
          event.preventDefault(); event.stopPropagation(); return;
        }
      }
    }
    if (
      page === "notes" &&
      !host.hasOpenOverlay() &&
      (event.key === "ArrowDown" || event.key === "ArrowUp") &&
      (event.shiftKey || document.activeElement === host.notesPage)
    ) {
      scrollPane(host.notesPage, event.key === "ArrowDown" ? 72 : -72);
      event.preventDefault(); event.stopPropagation(); return;
    }
    if (
      event.target instanceof Node &&
      host.jukebox.contains(event.target) &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight")
    ) return;
    if (
      (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
      ownsArrowHorizontal(event.target)
    ) return;
    if (
      !event.defaultPrevented &&
      isModalActivateKey(event) &&
      document.activeElement instanceof HTMLElement &&
      host.book.contains(document.activeElement) &&
      activateFocused()
    ) {
      event.preventDefault(); return;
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
