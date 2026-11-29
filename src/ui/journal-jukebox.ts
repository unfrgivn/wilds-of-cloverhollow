import "./journal-jukebox.css";
import { element, setAttribute, setText } from "./dom";
import {
  applyModalScrollKey, isModalActivateKey, isModalDismissKey, modalDigitIndex, stepGridCardIndex,
} from "./journal-nav";
import type { JukeboxMeta } from "./journal-options";
import {
  buildTrackCard, createAlbumTransportButtons, createCuratorMedallion, EMPTY_FAVORITES_COPY,
  HEADER_MUSIC_BOX_MARKUP, isFocusable, makeButton, makeEqualizer, makeSvg, MUSIC_NOTE_MARKUP,
  preloadPortraitMedallions, resolveActiveTrack, scrollTrackCard, stepAlbumPlaylist,
  syncTrackCardState,
} from "./journal-jukebox-card";
import { createStingerDeck, STINGER_FILTER_LABEL } from "./journal-jukebox-stingers";
import { createJukeboxNowEnhancer } from "./journal-jukebox-visualizer";
import {
  JUKEBOX_ALBUM, jukeboxTracks, pickShuffleTrack, trackAlbumEntry,
  type JukeboxTrack, type TrackCategory,
} from "../core/music";
import {
  getHomeRecordTrack, setHomeRecordTrack, subscribeHomeRecord,
} from "../platform/home-record-prefs";
import {
  getFavoriteTracks, subscribeFavoriteTracks, toggleFavoriteTrack,
} from "../platform/jukebox-favorites";

export { HEADER_MUSIC_BOX_MARKUP, MUSIC_NOTE_MARKUP };

export type AlbumFilter = "all" | "favorites" | "stingers" | TrackCategory;
export type JournalJukeboxSnapshot = { nowPlaying?: string; jukebox?: JukeboxMeta };
export type JournalJukeboxOptions = {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void; onClose?: () => void;
  onSelectTrack?: (track: JukeboxTrack) => void; onResetTrack?: () => void;
  onFilterChange?: () => void; onHomeRecordChange?: (track: JukeboxTrack | null) => void;
};
export type JournalJukeboxAlbum = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (snapshot: JournalJukeboxSnapshot | null, returnTarget?: HTMLElement | null) => void;
  sync: (snapshot: JournalJukeboxSnapshot) => void; close: () => void; clear: () => void;
  isOpen: () => boolean; stepTab: (delta: -1 | 1) => boolean;
  handleKeydown: (event: KeyboardEvent) => boolean;
};

const FILTER_DEFS: readonly { id: AlbumFilter; label: string }[] = [
  { id: "all", label: `All · ${JUKEBOX_ALBUM.length}` }, { id: "favorites", label: "♥ Favorites" },
  { id: "town", label: "Town" }, { id: "interiors", label: "Homes & Shops" },
  { id: "wilds", label: "Wilds" }, { id: "festive", label: "Festive" },
  { id: "story", label: "Story & Battle" }, { id: "stingers", label: STINGER_FILTER_LABEL },
];

/** Creates the interactive 40-track Storybook Soundtrack Album modal for Fae's Journal. */
export function createJournalJukeboxAlbum(options?: JournalJukeboxOptions): JournalJukeboxAlbum {
  const overlay = element("div", "journal-jukebox-overlay"); overlay.hidden = true;
  const card = element("article", "journal-jukebox-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "Soundtrack Album");
  setAttribute(card, "data-album-filter", "all");
  setAttribute(card, "data-jukebox-active", "false");

  const head = element("div", "journal-jukebox-head", card);
  const titleWrap = element("div", "journal-jukebox-title-wrap", head);
  const title = element("h3", "journal-jukebox-title"); title.textContent = "SOUNDTRACK ALBUM";
  const countPill = element("span", "journal-jukebox-count journal-jukebox-now");
  countPill.setAttribute("aria-live", "polite");
  countPill.setAttribute("aria-atomic", "true");
  const nowEq = makeEqualizer(); nowEq.hidden = true;
  const countText = element("span", "journal-jukebox-count-text");
  countText.textContent = `${JUKEBOX_ALBUM.length} Themes`;
  countPill.append(nowEq, countText);
  titleWrap.append(
    createCuratorMedallion(), makeSvg("journal-jukebox-emblem", HEADER_MUSIC_BOX_MARKUP),
    title, countPill,
  );

  const headActions = element("div", "journal-jukebox-actions", head);
  const resetBtn = makeButton("journal-album-reset", "Return to Area Theme", "Area Theme");
  resetBtn.hidden = true;
  const closeBtn = makeButton("journal-jukebox-close", "Close Soundtrack Album", "×");
  headActions.append(resetBtn, closeBtn);

  const nowEnhancer = createJukeboxNowEnhancer(card, (track) => {
    if (trackRefs.find((ref) => ref.meta.track === track)?.btn.hidden === true) {
      applyFilter("all", false);
    }
    options?.onSelectTrack?.(track); scrollTrackCard(trackRefs, track);
  });

  const filterBar = element("div", "journal-album-filters", card);
  setAttribute(filterBar, "role", "group");
  setAttribute(filterBar, "aria-label", "Filter soundtrack by category");
  const filterBtns = FILTER_DEFS.map((def) => {
    const btn = makeButton("journal-album-filter", `Filter ${def.label}`, def.label);
    setAttribute(btn, "data-album-category", def.id);
    setAttribute(btn, "aria-pressed", String(def.id === "all"));
    filterBar.append(btn);
    return { id: def.id, btn };
  });
  const favFilterBtn = filterBtns.find((item) => item.id === "favorites")?.btn ?? null;

  const toolsWrap = element("div", "journal-album-tools", filterBar);
  const { prevBtn, nextBtn } = createAlbumTransportButtons((delta) => stepPlaylist(delta));
  const favBtn = makeButton(
    "journal-jukebox-fav-btn", "Add or remove current track from Favorites (F)", "♡ Favorite",
  );
  setAttribute(favBtn, "aria-pressed", "false");
  const shuffleBtn = makeButton(
    "journal-album-shuffle", "Shuffle a track from this category", "↻ Shuffle",
  );
  const homeRecordBtn = makeButton(
    "journal-album-home-btn",
    "Pin or unpin current track as Bedroom and Clubhouse record", "☆ Home Record",
  );
  setAttribute(homeRecordBtn, "aria-pressed", "false");
  toolsWrap.append(prevBtn, nextBtn, favBtn, shuffleBtn, homeRecordBtn);

  const grid = element("div", "journal-album-grid", card);
  grid.setAttribute("role", "list");
  const emptyState = element("div", "journal-jukebox-empty", grid);
  emptyState.textContent = EMPTY_FAVORITES_COPY; emptyState.hidden = true;
  const trackRefs = JUKEBOX_ALBUM.map((meta) =>
    buildTrackCard(meta, (track) => { options?.onSelectTrack?.(track); }),
  );
  grid.append(...trackRefs.map((ref) => ref.btn));
  const stingerDeck = createStingerDeck(grid, card);
  const treasuresBtn = makeButton(
    "journal-album-btn",
    `Open Soundtrack Album, ${JUKEBOX_ALBUM.length} original themes`,
    `♫ OST · ${JUKEBOX_ALBUM.length}`,
  );

  let openState = false; let lastSig = ""; let activeFilter: AlbumFilter = "all";
  let activeTrack: JukeboxTrack | null = null; let shuffleStep = 0;
  let latestSnapshot: JournalJukeboxSnapshot = {}; let returnFocusEl: HTMLElement | null = null;

  const syncTrackVisibility = (favSet: ReadonlySet<JukeboxTrack>): void => {
    const isStingers = activeFilter === "stingers";
    grid.dataset.view = isStingers ? "stingers" : "tracks";
    stingerDeck.setVisible(isStingers);
    let visibleCount = 0;
    for (const ref of trackRefs) {
      const hidden = isStingers || (activeFilter === "favorites"
        ? !favSet.has(ref.meta.track)
        : activeFilter !== "all" && ref.meta.category !== activeFilter);
      ref.btn.hidden = hidden;
      if (!hidden) visibleCount += 1;
    }
    const empty = visibleCount === 0;
    emptyState.hidden = !(activeFilter === "favorites" && empty);
    prevBtn.disabled = empty; nextBtn.disabled = empty;
  };
  const activeTrackPool = (): readonly JukeboxTrack[] =>
    trackRefs.filter((ref) => !ref.btn.hidden).map((ref) => ref.meta.track);
  const stepPlaylist = (delta: -1 | 1): void => {
    const next = stepAlbumPlaylist(activeTrackPool(), activeTrack, delta);
    if (next === null) return;
    options?.onSelectTrack?.(next); scrollTrackCard(trackRefs, next);
  };

  const applyFilter = (next: AlbumFilter, notify = true): void => {
    const changed = next !== activeFilter;
    activeFilter = next;
    if (changed) stingerDeck.stop();
    setAttribute(card, "data-album-filter", next);
    for (const item of filterBtns) setAttribute(item.btn, "aria-pressed", String(item.id === next));
    syncTrackVisibility(new Set(getFavoriteTracks()));
    grid.scrollTop = 0;
    if (notify && changed) options?.onFilterChange?.();
  };
  for (const item of filterBtns) item.btn.addEventListener("click", () => applyFilter(item.id));
  resetBtn.addEventListener("click", () => { options?.onResetTrack?.(); });
  favBtn.addEventListener("click", () => {
    if (activeTrack === null) return;
    toggleFavoriteTrack(activeTrack);
    options?.onFilterChange?.();
    if (openState) sync(latestSnapshot);
  });
  shuffleBtn.addEventListener("click", () => {
    const favorites = getFavoriteTracks();
    const pool: readonly JukeboxTrack[] =
      activeFilter === "favorites" && favorites.length > 0
        ? favorites
        : activeFilter === "all" || activeFilter === "favorites" || activeFilter === "stingers"
          ? jukeboxTracks
          : trackRefs.filter((ref) => !ref.btn.hidden).map((ref) => ref.meta.track);
    const picked = pickShuffleTrack(pool, activeTrack, shuffleStep);
    shuffleStep += 1; if (picked === null) return;
    options?.onSelectTrack?.(picked); scrollTrackCard(trackRefs, picked);
  });
  homeRecordBtn.addEventListener("click", () => {
    if (activeTrack === null) return;
    const next: JukeboxTrack | null = getHomeRecordTrack() === activeTrack ? null : activeTrack;
    setHomeRecordTrack(next); options?.onHomeRecordChange?.(next);
    if (openState) sync(latestSnapshot);
  });

  const clear = (): void => {
    stingerDeck.stop();
    returnFocusEl = null;
    if (!openState && overlay.hidden) return;
    openState = false; overlay.hidden = true;
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl;
    clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };
  const sync = (snapshot: JournalJukeboxSnapshot): void => {
    latestSnapshot = snapshot;
    if (!openState) { if (!overlay.hidden) clear(); return; }
    overlay.hidden = false;
    activeTrack = resolveActiveTrack(snapshot);
    const homeTrack = getHomeRecordTrack();
    const favTracks = getFavoriteTracks();
    const jukeboxActive = snapshot.jukebox?.active === true;
    const titleText = activeTrack !== null
      ? trackAlbumEntry(activeTrack).title : (snapshot.nowPlaying ?? "");
    const nextSig =
      `${activeTrack ?? "none"}|${homeTrack ?? "none"}|${jukeboxActive ? 1 : 0}|` +
      `${titleText}|${favTracks.join(",")}|${activeFilter}`;
    if (nextSig === lastSig) return;
    lastSig = nextSig;
    const favSet = new Set<JukeboxTrack>(favTracks);
    const showPlaying = jukeboxActive && titleText !== "";
    setAttribute(card, "data-jukebox-active", String(jukeboxActive));
    setAttribute(card, "data-home-record", homeTrack ?? "");
    countPill.classList.toggle("is-active", jukeboxActive);
    nowEq.hidden = !showPlaying;
    setText(countText, showPlaying ? `♪ Playing: ${titleText}` : `${JUKEBOX_ALBUM.length} Themes`);
    resetBtn.hidden = !jukeboxActive;
    if (!jukeboxActive && document.activeElement === resetBtn) card.focus({ preventScroll: true });
    if (favFilterBtn !== null) {
      const favLabel = favTracks.length > 0 ? `♥ Favorites · ${favTracks.length}` : "♥ Favorites";
      setText(favFilterBtn, favLabel);
      setAttribute(favFilterBtn, "aria-label", `Filter ${favLabel}`);
    }
    const isFav = activeTrack !== null && favSet.has(activeTrack);
    favBtn.disabled = activeTrack === null;
    favBtn.classList.toggle("is-favorited", isFav);
    setAttribute(favBtn, "aria-pressed", String(isFav));
    setText(favBtn, isFav ? "♥ Favorited" : "♡ Favorite");
    const homePinned = activeTrack !== null && homeTrack === activeTrack;
    homeRecordBtn.disabled = activeTrack === null;
    homeRecordBtn.classList.toggle("is-pinned", homePinned);
    setAttribute(homeRecordBtn, "aria-pressed", String(homePinned));
    setText(homeRecordBtn, homePinned ? "★ Home Record" : "☆ Home Record");
    nowEnhancer.sync(activeTrack, homeTrack);
    syncTrackVisibility(favSet);
    for (const ref of trackRefs) syncTrackCardState(ref, activeTrack, homeTrack, favSet);
  };
  subscribeHomeRecord(() => { if (openState) sync(latestSnapshot); });
  subscribeFavoriteTracks(() => { if (openState) sync(latestSnapshot); });
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });

  const open = (
    snapshot: JournalJukeboxSnapshot | null,
    returnTarget?: HTMLElement | null,
  ): void => {
    const wasOpen = openState;
    options?.onBeforeOpen?.();
    if (!openState) {
      returnFocusEl = returnTarget ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    }
    openState = true; overlay.hidden = false;
    if (!wasOpen) applyFilter("all", false);
    void preloadPortraitMedallions();
    lastSig = "";
    sync(snapshot ?? {});
    card.focus({ preventScroll: true });
    scrollTrackCard(trackRefs, activeTrack);
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    const cur = Math.max(0, filterBtns.findIndex((item) => item.id === activeFilter));
    const target = filterBtns[(cur + delta + filterBtns.length) % filterBtns.length];
    if (target === undefined) return false;
    applyFilter(target.id, true);
    target.btn.focus({ preventScroll: true });
    return true;
  };
  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const key = event.key;
    if (isModalDismissKey(event)) { stop(); close(); return true; }
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    const filterDelta = (key === "[" || event.code === "BracketLeft") && noMod ? -1
      : (key === "]" || event.code === "BracketRight") && noMod ? 1 : 0;
    if (filterDelta !== 0) { stop(); if (!event.repeat) stepTab(filterDelta); return true; }
    const digitIdx = modalDigitIndex(event, filterBtns.length);
    const digitTarget = digitIdx === -1 ? undefined : filterBtns[digitIdx];
    if (digitTarget !== undefined) {
      stop(); applyFilter(digitTarget.id, true);
      digitTarget.btn.focus({ preventScroll: true }); return true;
    }
    if (noMod && (key === "," || key === "." ||
      key === "MediaTrackPrevious" || key === "MediaTrackNext")) {
      stop();
      if (!event.repeat) (key === "," || key === "MediaTrackPrevious" ? prevBtn : nextBtn).click();
      return true;
    }
    if ((key === "s" || key === "S") && noMod) {
      stop(); if (!event.repeat) shuffleBtn.click(); return true;
    }
    if ((key === "f" || key === "F") && noMod) {
      stop(); if (!event.repeat && activeTrack !== null) favBtn.click(); return true;
    }
    if ((key === "p" || key === "P") && noMod) {
      if (event.repeat) { stop(); return true; }
      stop(); if (activeTrack !== null) homeRecordBtn.click(); return true;
    }
    if ((event.code === "KeyR" || key === "r" || key === "R") && noMod && !event.repeat) {
      if (getHomeRecordTrack() !== null) { stop(); nowEnhancer.jumpBtn.click(); }
      return true;
    }
    if (isModalActivateKey(event) &&
      document.activeElement instanceof HTMLButtonElement && card.contains(document.activeElement)
    ) { stop(); document.activeElement.click(); return true; }
    if (key === "PageDown" || key === "PageUp") {
      stop(); applyModalScrollKey([grid, card], key); return true;
    }
    const barBtns = [
      ...filterBtns.map((item) => item.btn),
      prevBtn, nextBtn, favBtn, shuffleBtn, homeRecordBtn, nowEnhancer.jumpBtn,
    ].filter((btn) => !btn.disabled && !btn.hidden);
    const barIdx = barBtns.findIndex((btn) => btn === document.activeElement);
    if (barIdx !== -1 && (
      key === "ArrowLeft" || key === "ArrowRight" || key === "Home" || key === "End"
    )) {
      stop();
      const len = barBtns.length;
      const targetIdx = key === "Home" ? 0 : key === "End" ? len - 1
        : (barIdx + (key === "ArrowRight" ? 1 : -1) + len) % len;
      barBtns[targetIdx]?.focus({ preventScroll: true });
      return true;
    }
    const visible = activeFilter === "stingers"
      ? stingerDeck.buttons
      : trackRefs.filter((ref) => !ref.btn.hidden).map((ref) => ref.btn);
    const len = visible.length; if (len === 0) return true;
    const idx = visible.findIndex((btn) => btn === document.activeElement);
    const next = stepGridCardIndex(idx, len, key, 2);
    if (next !== null) {
      stop(); const target = visible[next];
      target?.focus({ preventScroll: true }); target?.scrollIntoView?.({ block: "nearest" });
      if (key === "Home" || key === "End") applyModalScrollKey([grid, card], key);
    }
    return true;
  };
  const isOpen = (): boolean => openState;
  return { overlay, treasuresBtn, open, sync, close, clear, isOpen, stepTab, handleKeydown };
}
