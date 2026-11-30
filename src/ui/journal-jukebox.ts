import "./journal-jukebox.css";
import { setAttribute } from "./dom";
import {
  applyModalScrollKey, isModalActivateKey, isModalDismissKey, modalDigitIndex, stepGridCardIndex,
} from "./journal-nav";
import type { JukeboxMeta } from "./journal-options";
import {
  HEADER_MUSIC_BOX_MARKUP, isFocusable, MUSIC_NOTE_MARKUP, preloadPortraitMedallions,
  resolveActiveTrack, scrollTrackCard, stepAlbumPlaylist, syncTrackCardState,
} from "./journal-jukebox-card";
import {
  buildJukeboxAlbumShell, syncJukeboxShellControls, type AlbumFilter,
} from "./journal-jukebox-shell";
import { jukeboxTracks, pickShuffleTrack, trackAlbumEntry, type JukeboxTrack } from "../core/music";
import {
  getHomeRecordTrack, setHomeRecordTrack, subscribeHomeRecord,
} from "../platform/home-record-prefs";
import {
  getFavoriteTracks, subscribeFavoriteTracks, toggleFavoriteTrack,
} from "../platform/jukebox-favorites";

export { HEADER_MUSIC_BOX_MARKUP, MUSIC_NOTE_MARKUP };
export type { AlbumFilter };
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

/** Creates the interactive 40-track Storybook Soundtrack Album modal for Fae's Journal. */
export function createJournalJukeboxAlbum(options?: JournalJukeboxOptions): JournalJukeboxAlbum {
  const shell = buildJukeboxAlbumShell({
    onJumpHomeRecord: (track) => {
      if (shell.trackRefs.find((ref) => ref.meta.track === track)?.btn.hidden === true) {
        applyFilter("all", false);
      }
      options?.onSelectTrack?.(track); scrollTrackCard(shell.trackRefs, track);
    },
    onStepPlaylist: (delta) => stepPlaylist(delta),
    onSelectTrack: (track) => { options?.onSelectTrack?.(track); },
  });
  const {
    overlay, card, resetBtn, closeBtn, nowEnhancer, filterBtns, prevBtn, nextBtn, favBtn,
    shuffleBtn, homeRecordBtn, grid, emptyState, trackRefs, stingerDeck, treasuresBtn,
  } = shell;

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
      ref.btn.hidden = hidden; if (!hidden) visibleCount += 1;
    }
    const empty = visibleCount === 0;
    emptyState.hidden = !(activeFilter === "favorites" && empty);
    prevBtn.disabled = empty; nextBtn.disabled = empty;
  };
  const stepPlaylist = (delta: -1 | 1): void => {
    const pool = trackRefs.filter((ref) => !ref.btn.hidden).map((ref) => ref.meta.track);
    const next = stepAlbumPlaylist(pool, activeTrack, delta);
    if (next !== null) { options?.onSelectTrack?.(next); scrollTrackCard(trackRefs, next); }
  };
  const applyFilter = (next: AlbumFilter, notify = true): void => {
    const changed = next !== activeFilter; activeFilter = next;
    if (changed) stingerDeck.stop();
    setAttribute(card, "data-album-filter", next);
    for (const item of filterBtns) setAttribute(item.btn, "aria-pressed", String(item.id === next));
    syncTrackVisibility(new Set(getFavoriteTracks())); grid.scrollTop = 0;
    if (notify && changed) options?.onFilterChange?.();
  };
  const resync = (): void => { if (openState) sync(latestSnapshot); };
  for (const item of filterBtns) item.btn.addEventListener("click", () => applyFilter(item.id));
  resetBtn.addEventListener("click", () => {
    const hadFocus = document.activeElement === resetBtn;
    options?.onResetTrack?.();
    if (hadFocus) (filterBtns[0]?.btn ?? closeBtn).focus({ preventScroll: true });
  });
  favBtn.addEventListener("click", () => {
    if (activeTrack === null) return;
    toggleFavoriteTrack(activeTrack); options?.onFilterChange?.(); resync();
  });
  shuffleBtn.addEventListener("click", () => {
    const favorites = getFavoriteTracks();
    const pool: readonly JukeboxTrack[] =
      activeFilter === "favorites" && favorites.length > 0 ? favorites
        : activeFilter === "all" || activeFilter === "favorites" || activeFilter === "stingers"
          ? jukeboxTracks
          : trackRefs.filter((ref) => !ref.btn.hidden).map((ref) => ref.meta.track);
    const picked = pickShuffleTrack(pool, activeTrack, shuffleStep); shuffleStep += 1;
    if (picked !== null) { options?.onSelectTrack?.(picked); scrollTrackCard(trackRefs, picked); }
  });
  homeRecordBtn.addEventListener("click", () => {
    if (activeTrack === null) return;
    const next: JukeboxTrack | null = getHomeRecordTrack() === activeTrack ? null : activeTrack;
    setHomeRecordTrack(next); options?.onHomeRecordChange?.(next); resync();
  });

  const clear = (): void => {
    stingerDeck.stop(); returnFocusEl = null;
    if (openState || !overlay.hidden) { openState = false; overlay.hidden = true; }
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };
  const sync = (snapshot: JournalJukeboxSnapshot): void => {
    latestSnapshot = snapshot;
    if (!openState) { if (!overlay.hidden) clear(); return; }
    overlay.hidden = false; activeTrack = resolveActiveTrack(snapshot);
    const homeTrack = getHomeRecordTrack(); const favTracks = getFavoriteTracks();
    const jukeboxActive = snapshot.jukebox?.active === true;
    const titleText = activeTrack !== null
      ? trackAlbumEntry(activeTrack).title : (snapshot.nowPlaying ?? "");
    const nextSig =
      `${activeTrack ?? "none"}|${homeTrack ?? "none"}|${jukeboxActive ? 1 : 0}|` +
      `${titleText}|${favTracks.join(",")}|${activeFilter}`;
    if (nextSig === lastSig) return;
    lastSig = nextSig;
    const favSet = new Set<JukeboxTrack>(favTracks);
    syncJukeboxShellControls(
      shell, activeTrack, homeTrack, favTracks, favSet, jukeboxActive, titleText,
    );
    nowEnhancer.sync(activeTrack, homeTrack); syncTrackVisibility(favSet);
    for (const ref of trackRefs) syncTrackCardState(ref, activeTrack, homeTrack, favSet);
  };
  subscribeHomeRecord(resync); subscribeFavoriteTracks(resync);
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });

  const open: JournalJukeboxAlbum["open"] = (snapshot, returnTarget) => {
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState) {
      returnFocusEl = returnTarget ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    }
    openState = true; overlay.hidden = false;
    if (!wasOpen) applyFilter("all", false);
    void preloadPortraitMedallions(); lastSig = ""; sync(snapshot ?? {});
    card.focus({ preventScroll: true }); scrollTrackCard(trackRefs, activeTrack);
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    const cur = Math.max(0, filterBtns.findIndex((item) => item.id === activeFilter));
    const target = filterBtns[(cur + delta + filterBtns.length) % filterBtns.length];
    if (target === undefined) return false;
    applyFilter(target.id, true); target.btn.focus({ preventScroll: true }); return true;
  };
  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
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
      stop(); if (!event.repeat && activeTrack !== null) homeRecordBtn.click(); return true;
    }
    if (!event.repeat && !event.shiftKey && noMod && event.code === "KeyR") {
      if (!resetBtn.hidden) { stop(); resetBtn.click(); return true; }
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
      stop(); const len = barBtns.length;
      const targetIdx = key === "Home" ? 0 : key === "End" ? len - 1
        : (barIdx + (key === "ArrowRight" ? 1 : -1) + len) % len;
      barBtns[targetIdx]?.focus({ preventScroll: true }); return true;
    }
    const visible = activeFilter === "stingers"
      ? stingerDeck.buttons : trackRefs.filter((ref) => !ref.btn.hidden).map((ref) => ref.btn);
    if (visible.length === 0) return true;
    const next = stepGridCardIndex(
      visible.findIndex((btn) => btn === document.activeElement), visible.length, key, 2,
    );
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
