import "./journal.css";
import { setAttribute, setText } from "./dom";
import { type JournalBadgesRenderView } from "./journal-badges";
import { createJournalBestiary, type JournalBestiaryRenderView } from "./journal-bestiary";
import { createJournalCampSection, type JournalCampHandlers, type JournalMemberVitalsView,
  type JournalVitalsView } from "./journal-camp";
import { createJournalHeaderChrome, createSupplyPill, stepJournalPage, syncJournalMembers,
  syncJournalNotes, type JournalMemberEntry, type JournalPage } from "./journal-chrome";
import { createJournalFieldOverlays, type JournalFieldNoteFish } from "./journal-field-note";
import { createJournalMapPage, type JournalMapView } from "./journal-map";
import { createFullscreenMapOverlay } from "./map-fullscreen";
import { createJournalNavController, type JournalNavDirection } from "./journal-nav";
import { activateOverlayButton, scrollOverlayContainer, stepOverlayFocus }
  from "./journal-overlay-nav";
import { createJournalOptionsPage, syncSlider, wireSlider, type JournalOptionsHandlers,
  type JournalOptionsView } from "./journal-options";
import { createJournalShelves, type JournalShelfSticker } from "./journal-shelves";
import type { MinigameRecords } from "../platform/minigame-records";
import type { AtlasFilter, CarriedTreat, JournalKeepsake, StarGemEntry } from "../core/journal";
import type { CozyWeatherMode } from "../core/weather";

export {
  bindOptionsCallbacks, defaultOptionsCallbacks, formatJukeboxLabel, journalControlsLines,
  textSpeedLabel, type JournalControlsLines, type JournalControlsTools, type JournalControlTools,
  type JournalInputMode, type JournalOptionsCallbacks, type JukeboxMeta,
} from "./journal-options";
export { stepJournalPage, type JournalPage } from "./journal-chrome";

export type JournalSticker = JournalShelfSticker; export type JournalPrize = JournalSticker;
export type JournalFishEntry = JournalFieldNoteFish;
export type { JournalMemberVitalsView, JournalVitalsView };

export type JournalView = JournalOptionsView & JournalMapView & {
  visible: boolean; notes: string[]; vitals?: JournalVitalsView; treats?: CarriedTreat[];
  stickers: JournalSticker[]; prizes: JournalPrize[]; arcadeRecords?: MinigameRecords;
  fish?: JournalFishEntry[]; keepsakes?: JournalKeepsake[];
  coins: number; tickets: number; snacks: number;
  gems?: { found: number; total: number }; starGems?: StarGemEntry[];
  badges?: JournalBadgesRenderView; bestiary?: JournalBestiaryRenderView;
  members: JournalMemberEntry[];
};

export type JournalControl = JournalOptionsHandlers & JournalCampHandlers & {
  render: (view: JournalView) => void;
  setPage: (page: JournalPage) => void; stepPage: (delta: -1 | 1) => void;
  scrollActivePage: (deltaY: number) => boolean;
  navigateFocus: (direction: JournalNavDirection) => boolean; activateFocused: () => boolean;
  focusStoryObjectiveLand: () => boolean; hasOpenOverlay: () => boolean;
  dismissOverlay: () => boolean; stepOverlay: (delta: -1 | 1) => boolean;
  navigateOverlay: (direction: JournalNavDirection) => boolean;
  activateOverlay: () => boolean; scrollOverlay: (deltaY: number) => boolean;
  openPins: () => void; onPageChange: (callback: (page: JournalPage) => void) => void;
  onMapSelect: (callback: (selected: boolean) => void) => void;
  onMapFilter: (callback: (filter: AtlasFilter) => void) => void;
  onOverlayChange: (callback: (open: boolean) => void) => void;
  onOverlayStep: (callback: () => void) => void;
  onWeatherSelect: (callback: (mode: CozyWeatherMode) => void) => void;
  onJukeboxFilter: (callback: () => void) => void; onBadgesFilter: (callback: () => void) => void;
  onToggleBadge: (callback: (id: string) => void) => void;
  onBuyBadge: (callback: (id: string) => void) => void; onClose: (callback: () => void) => void;
};

export function createJournal(root: HTMLElement): JournalControl {
  const {
    book, label, close, notesPage, notesHead, coins, snacks, gems, audio, volume,
    notes, empty, members, tabs, notesTab, mapTab, optionsTab,
  } = createJournalHeaderChrome();
  const camp = createJournalCampSection();
  notesPage.append(notesHead, camp.campBar, camp.treatsStrip, members, notes, empty);

  let latestView: JournalView | null = null;
  let onPageChange: (page: JournalPage) => void = () => undefined;
  let onMapSelect: (selected: boolean) => void = () => undefined;
  let onMapFilter: (filter: AtlasFilter) => void = () => undefined;
  let onOverlayChange: (open: boolean) => void = () => undefined;
  let onOverlayStep: () => void = () => undefined;
  let onWeatherSelect: (mode: CozyWeatherMode) => void = () => undefined;
  let onJukeboxFilter: () => void = () => undefined;
  let onBadgesFilter: () => void = () => undefined;
  let onToggleBadge: (id: string) => void = () => undefined;
  let onBuyBadge: (id: string) => void = () => undefined;
  let onClose: () => void = () => undefined;

  const sliderSteppers = new Map<EventTarget, (direction: -1 | 1) => void>();
  const optionsPage = createJournalOptionsPage({
    sliderSteppers, onMirrorAudioLevel: (next) => syncSlider(volume.button, volume.value, next),
  });
  const bestiary = createJournalBestiary({
    onBeforeOpen: () => { fieldOverlays.closeAll(); fullscreenMap.close(); },
    onVisibilityChange: (open) =>
      onOverlayChange(open || fieldOverlays.hasOpen() || fullscreenMap.isOpen()),
    onStep: () => onOverlayStep(), onFilterChange: () => onOverlayStep(),
  });
  const fieldOverlays = createJournalFieldOverlays({
    focusRoot: book,
    onVisibilityChange: (open) => {
      if (open) { bestiary.clear(); fullscreenMap.close(); }
      onOverlayChange(open || bestiary.isOpen() || fullscreenMap.isOpen());
    },
    onStep: () => onOverlayStep(), onWeatherSelect: (mode) => onWeatherSelect(mode),
    onSelectTrack: optionsPage.selectTrack, onResetTrack: optionsPage.resetJukebox,
    onJukeboxFilter: () => onJukeboxFilter(), onBadgesFilter: () => onBadgesFilter(),
    onToggleBadge: (id) => onToggleBadge(id), onBuyBadge: (id) => onBuyBadge(id),
  });
  const fullscreenMap = createFullscreenMapOverlay({
    onVisibilityChange: (open) =>
      onOverlayChange(open || bestiary.isOpen() || fieldOverlays.hasOpen()),
    onSelectLand: (landId) => onMapSelect(landId !== null),
    onFilterChange: (filter) => onMapFilter(filter),
  });
  const openFullscreenMap = (trigger?: HTMLElement | null): boolean => {
    if (latestView === null) return false;
    bestiary.clear(); fieldOverlays.closeAll();
    fullscreenMap.open(latestView, trigger); return true;
  };
  const inspectField = (kind: "sticker" | "fish" | "keepsake", id: string): void => {
    bestiary.clear(); fieldOverlays.inspect({ kind, id }, latestView);
  };
  const shelves = createJournalShelves({
    ticketsPill: createSupplyPill("tickets", "Tickets"),
    onInspectSticker: (id) => inspectField("sticker", id),
    onInspectUnknownSticker: (id) => {
      const target = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      bestiary.open(latestView?.bestiary, id, target);
    },
    onInspectPrize: (prize) => { bestiary.clear(); fieldOverlays.openPrize(prize, latestView); },
    onInspectFish: (id) => inspectField("fish", id),
    onInspectKeepsake: (id) => inspectField("keepsake", id),
  });
  const mapPage = createJournalMapPage(() => {
    bestiary.clear(); fieldOverlays.openTreasures(latestView);
  }, {
    onSelectLand: (landId) => onMapSelect(landId !== null),
    onFilterChange: (filter) => onMapFilter(filter),
    onOpenFullscreen: (trigger) => { openFullscreenMap(trigger); },
  });

  book.append(label, close, notesPage, shelves.root, mapPage.root, optionsPage.root, tabs,
    fieldOverlays.fieldBackdrop, fieldOverlays.treasuresBackdrop, fieldOverlays.gemsOverlay,
    fieldOverlays.ribbonsOverlay, fieldOverlays.pinsOverlay, bestiary.overlay);
  root.append(book, fullscreenMap.root);

  let page: JournalPage = "notes"; let wasVisible = false;

  const applyPage = (next: JournalPage, notify: boolean): void => {
    bestiary.clear(); fieldOverlays.closeAll(); fullscreenMap.close();
    const changed = page !== next;
    if (!changed && book.getAttribute("data-journal-page") === next) return;
    page = next;
    setAttribute(book, "data-journal-page", page);
    setAttribute(notesTab, "aria-selected", String(page === "notes"));
    setAttribute(mapTab, "aria-selected", String(page === "map"));
    setAttribute(optionsTab, "aria-selected", String(page === "options"));
    notesPage.hidden = page !== "notes"; shelves.root.hidden = page !== "notes";
    mapPage.root.hidden = page !== "map"; optionsPage.root.hidden = page !== "options";
    if (notify && changed) onPageChange(page);
  };

  const setPage = (next: JournalPage): void => applyPage(next, true);
  const stepPage = (delta: -1 | 1): void => setPage(stepJournalPage(page, delta));
  notesTab.addEventListener("click", () => setPage("notes"));
  mapTab.addEventListener("click", () => setPage("map"));
  optionsTab.addEventListener("click", () => setPage("options"));

  const hasOpenOverlay = (): boolean =>
    fullscreenMap.isOpen() || bestiary.isOpen() || fieldOverlays.hasOpen();
  const nav = createJournalNavController({
    book, notesPage, stickersPage: shelves.root, optionsPage: optionsPage.root,
    soundPage: optionsPage.soundPage, playPage: optionsPage.playPage,
    jukebox: optionsPage.jukebox, mapRoot: mapPage.root, sliderSteppers,
    getPage: () => page, setPage, hasOpenOverlay,
    handleOverlayKeydown: (event) =>
      fullscreenMap.handleKeydown(event) || bestiary.handleKeydown(event) ||
      fieldOverlays.handleKeydown(event),
    stepMapLandFocus: (delta) => mapPage.stepLandFocus(delta),
    focusCurrentLand: mapPage.focusCurrentLand,
    focusStoryObjectiveLand: mapPage.focusStoryObjectiveLand, openFullscreenMap,
    selectMapFilterByIndex: mapPage.selectAtlasFilterByIndex,
    stepTrack: (delta) => optionsPage.stepTrack(delta),
    resetJukebox: optionsPage.resetJukeboxIfBrowsing,
    togglePins: () => {
      if (fieldOverlays.isPinsOpen()) { fieldOverlays.closePins(); return true; }
      if (hasOpenOverlay() || latestView?.badges === undefined) return false;
      fieldOverlays.openPins(latestView); return true;
    },
  });
  document.addEventListener("keydown", nav.handleKeydown);
  applyPage("notes", false);

  close.addEventListener("click", () => onClose());
  gems.root.addEventListener("click", () => {
    bestiary.clear(); fieldOverlays.openGems(latestView, gems.root);
  });
  audio.addEventListener("click", () => optionsPage.toggleAudio());
  sliderSteppers.set(volume.button, wireSlider(volume.button, volume.value,
    () => optionsPage.setAudioLevel));

  return {
    setPage, stepPage, hasOpenOverlay, scrollActivePage: nav.scrollActivePage,
    navigateFocus: nav.navigateFocus, activateFocused: nav.activateFocused,
    focusStoryObjectiveLand: () => fullscreenMap.isOpen()
      ? fullscreenMap.centerOnGoal()
      : page === "map" && !hasOpenOverlay() && mapPage.focusStoryObjectiveLand(),
    dismissOverlay: () => {
      if (fullscreenMap.isOpen()) { fullscreenMap.close(); return true; }
      if (bestiary.isOpen()) { bestiary.close(); return true; }
      return fieldOverlays.dismiss();
    },
    stepOverlay: (delta) => fullscreenMap.isOpen()
      ? fullscreenMap.zoomStep(delta)
      : bestiary.isOpen() ? bestiary.stepEntry(delta) : fieldOverlays.stepFieldNote(delta),
    navigateOverlay: (dir) => {
      if (fullscreenMap.isOpen()) return fullscreenMap.panDirection(dir);
      if (bestiary.isOpen()) return dir === "left" || dir === "right"
        ? bestiary.stepEntry(dir === "right" ? 1 : -1) : stepOverlayFocus(bestiary.overlay, dir);
      return fieldOverlays.navigateOverlay(dir);
    },
    activateOverlay: () => fullscreenMap.isOpen() ? activateOverlayButton(fullscreenMap.root)
      : bestiary.isOpen() ? activateOverlayButton(bestiary.overlay)
        : fieldOverlays.activateOverlay(),
    scrollOverlay: (dy) => fullscreenMap.isOpen() ? fullscreenMap.zoomStep(dy < 0 ? 1 : -1)
      : bestiary.isOpen() ? scrollOverlayContainer(bestiary.overlay, dy)
        : fieldOverlays.scrollOverlay(dy),
    openPins: () => { bestiary.clear(); fieldOverlays.openPins(latestView); },
    onPageChange: (cb) => { onPageChange = cb; }, onMapSelect: (cb) => { onMapSelect = cb; },
    onMapFilter: (cb) => { onMapFilter = cb; }, onOverlayChange: (cb) => { onOverlayChange = cb; },
    onOverlayStep: (cb) => { onOverlayStep = cb; }, onClose: (cb) => { onClose = cb; },
    onWeatherSelect: (cb) => { onWeatherSelect = cb; },
    onJukeboxFilter: (cb) => { onJukeboxFilter = cb; },
    onBadgesFilter: (cb) => { onBadgesFilter = cb; },
    onToggleBadge: (cb) => { onToggleBadge = cb; }, onBuyBadge: (cb) => { onBuyBadge = cb; },
    onCastRecover: camp.onCastRecover, onUseSnack: camp.onUseSnack, onUseTreat: camp.onUseTreat,
    ...optionsPage.handlers,
    render: (view) => {
      latestView = view; book.hidden = !view.visible;
      if (!view.visible && wasVisible) {
        bestiary.clear(); fieldOverlays.closeAll(); fullscreenMap.close();
        applyPage("notes", false); mapPage.resetSelection(); camp.clearStatus();
      }
      wasVisible = view.visible;
      if (!view.visible) return;
      setText(coins.count, String(view.coins)); setText(snacks.count, String(view.snacks));
      const showGems = view.gems !== undefined && view.gems.found > 0;
      if (showGems && view.gems !== undefined) {
        if (!gems.root.isConnected) snacks.root.after(gems.root);
        setText(gems.count, `${view.gems.found}/${view.gems.total}`);
        setAttribute(gems.root, "aria-label",
          `Inspect Star Gem Ledger, ${view.gems.found} of ${view.gems.total} found`);
      } else if (gems.root.isConnected) gems.root.remove();
      notesHead.classList.toggle("has-gems", showGems);
      setText(audio, view.muted ? "♪ off" : "♪ on"); audio.classList.toggle("is-muted", view.muted);
      syncSlider(volume.button, volume.value, view.level);
      optionsPage.render(view); camp.render(view.vitals, view.snacks, view.treats ?? []);
      syncJournalNotes(notes, empty, view.notes);
      syncJournalMembers(members, view.members);
      const shelvesResult = shelves.render(view);
      bestiary.sync(view.bestiary, shelvesResult.lastAnchor);
      fieldOverlays.syncAll(view,
        bestiary.banner.isConnected ? bestiary.banner : shelvesResult.lastAnchor);
      mapPage.render(view, {
        fishOwned: shelvesResult.fishOwned, fishTotal: shelvesResult.fishTotal,
        keepsakesOwned: shelvesResult.keepsakesOwned, keepsakesTotal: shelvesResult.keepsakesTotal,
      });
      fullscreenMap.sync(view);
    },
  };
}
