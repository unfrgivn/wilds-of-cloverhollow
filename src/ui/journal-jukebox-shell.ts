import { element, setAttribute, setText } from "./dom";
import {
  buildTrackCard, createAlbumTransportButtons, createCuratorMedallion, EMPTY_FAVORITES_COPY,
  HEADER_MUSIC_BOX_MARKUP, makeButton, makeEqualizer, makeSvg, type TrackCardRef,
} from "./journal-jukebox-card";
import { createStingerDeck, STINGER_FILTER_LABEL } from "./journal-jukebox-stingers";
import { createJukeboxNowEnhancer, type JukeboxNowEnhancer } from "./journal-jukebox-visualizer";
import { JUKEBOX_ALBUM, type JukeboxTrack, type TrackCategory } from "../core/music";

export type AlbumFilter = "all" | "favorites" | "stingers" | TrackCategory;
export type JukeboxShellCallbacks = {
  onJumpHomeRecord: (track: JukeboxTrack) => void; onStepPlaylist: (delta: -1 | 1) => void;
  onSelectTrack: (track: JukeboxTrack) => void;
};
export type JukeboxAlbumShell = {
  overlay: HTMLDivElement; card: HTMLElement; countPill: HTMLSpanElement; nowEq: HTMLSpanElement;
  countText: HTMLSpanElement; resetBtn: HTMLButtonElement; closeBtn: HTMLButtonElement;
  nowEnhancer: JukeboxNowEnhancer;
  filterBtns: readonly { id: AlbumFilter; btn: HTMLButtonElement }[];
  favFilterBtn: HTMLButtonElement | null;
  prevBtn: HTMLButtonElement; nextBtn: HTMLButtonElement; favBtn: HTMLButtonElement;
  shuffleBtn: HTMLButtonElement; homeRecordBtn: HTMLButtonElement; grid: HTMLDivElement;
  emptyState: HTMLDivElement; trackRefs: readonly TrackCardRef[];
  stingerDeck: ReturnType<typeof createStingerDeck>; treasuresBtn: HTMLButtonElement;
};

const FILTER_DEFS: readonly { id: AlbumFilter; label: string }[] = [
  { id: "all", label: `All · ${JUKEBOX_ALBUM.length}` },
  { id: "favorites", label: "♥ Favorites" }, { id: "town", label: "Town" },
  { id: "interiors", label: "Homes & Shops" }, { id: "wilds", label: "Wilds" },
  { id: "festive", label: "Festive" }, { id: "story", label: "Story & Battle" },
  { id: "stingers", label: STINGER_FILTER_LABEL },
];

/** Builds the Soundtrack Album modal DOM shell, header, studio bar, filters, tools, and grid. */
export function buildJukeboxAlbumShell(callbacks: JukeboxShellCallbacks): JukeboxAlbumShell {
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
  countPill.setAttribute("aria-live", "polite"); countPill.setAttribute("aria-atomic", "true");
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
  resetBtn.hidden = true; resetBtn.title = "Return to Area Theme (R)";
  const closeBtn = makeButton("journal-jukebox-close", "Close Soundtrack Album", "×");
  closeBtn.title = "Close Soundtrack Album (Esc)";
  headActions.append(resetBtn, closeBtn);

  const nowEnhancer = createJukeboxNowEnhancer(card, callbacks.onJumpHomeRecord);

  const filterBar = element("div", "journal-album-filters", card);
  setAttribute(filterBar, "role", "group");
  setAttribute(filterBar, "aria-label", "Filter soundtrack by category");
  const filterBtns = FILTER_DEFS.map((def, idx) => {
    const btn = makeButton("journal-album-filter", `Filter ${def.label}`, def.label);
    btn.title = `Filter ${def.label} (${idx + 1})`;
    setAttribute(btn, "data-album-category", def.id);
    setAttribute(btn, "aria-pressed", String(def.id === "all"));
    filterBar.append(btn);
    return { id: def.id, btn };
  });
  const favFilterBtn = filterBtns.find((item) => item.id === "favorites")?.btn ?? null;

  const toolsWrap = element("div", "journal-album-tools", filterBar);
  const { prevBtn, nextBtn } = createAlbumTransportButtons(callbacks.onStepPlaylist);
  prevBtn.title = "Previous track (,)"; nextBtn.title = "Next track (.)";
  const favBtn = makeButton(
    "journal-jukebox-fav-btn", "Add or remove current track from Favorites (F)", "♡ Favorite",
  );
  favBtn.title = "Toggle Favorite (F)"; setAttribute(favBtn, "aria-pressed", "false");
  const shuffleBtn = makeButton(
    "journal-album-shuffle", "Shuffle a track from this category", "↻ Shuffle",
  );
  shuffleBtn.title = "Shuffle track in category (S)";
  const homeRecordBtn = makeButton(
    "journal-album-home-btn",
    "Pin or unpin current track as Bedroom and Clubhouse record", "☆ Home Record",
  );
  homeRecordBtn.title = "Pin or unpin Home Record (P)";
  setAttribute(homeRecordBtn, "aria-pressed", "false");
  toolsWrap.append(prevBtn, nextBtn, favBtn, shuffleBtn, homeRecordBtn);

  const grid = element("div", "journal-album-grid", card); grid.setAttribute("role", "list");
  const emptyState = element("div", "journal-jukebox-empty", grid);
  emptyState.textContent = EMPTY_FAVORITES_COPY; emptyState.hidden = true;
  const trackRefs = JUKEBOX_ALBUM.map((meta) => buildTrackCard(meta, callbacks.onSelectTrack));
  grid.append(...trackRefs.map((ref) => ref.btn));
  const stingerDeck = createStingerDeck(grid, card);
  const treasuresBtn = makeButton(
    "journal-album-btn", `Open Soundtrack Album, ${JUKEBOX_ALBUM.length} original themes`,
    `♫ OST · ${JUKEBOX_ALBUM.length}`,
  );
  return {
    overlay, card, countPill, nowEq, countText, resetBtn, closeBtn, nowEnhancer, filterBtns,
    favFilterBtn, prevBtn, nextBtn, favBtn, shuffleBtn, homeRecordBtn, grid, emptyState,
    trackRefs, stingerDeck, treasuresBtn,
  };
}

/** Syncs Soundtrack Album header status pill, reset/favorite/home-record buttons, and badges. */
export function syncJukeboxShellControls(
  shell: JukeboxAlbumShell, activeTrack: JukeboxTrack | null, homeTrack: JukeboxTrack | null,
  favTracks: readonly JukeboxTrack[], favSet: ReadonlySet<JukeboxTrack>,
  jukeboxActive: boolean, titleText: string,
): void {
  const { card, countPill, nowEq, countText, resetBtn, favFilterBtn, favBtn, homeRecordBtn } =
    shell;
  const showPlaying = jukeboxActive && titleText !== "";
  setAttribute(card, "data-jukebox-active", String(jukeboxActive));
  setAttribute(card, "data-home-record", homeTrack ?? "");
  countPill.classList.toggle("is-active", jukeboxActive); nowEq.hidden = !showPlaying;
  setText(countText, showPlaying ? `♪ Playing: ${titleText}` : `${JUKEBOX_ALBUM.length} Themes`);
  resetBtn.hidden = !jukeboxActive;
  if (!jukeboxActive && document.activeElement === resetBtn) card.focus({ preventScroll: true });
  if (favFilterBtn !== null) {
    const label = favTracks.length > 0 ? `♥ Favorites · ${favTracks.length}` : "♥ Favorites";
    setText(favFilterBtn, label); setAttribute(favFilterBtn, "aria-label", `Filter ${label}`);
  }
  const isFav = activeTrack !== null && favSet.has(activeTrack);
  favBtn.disabled = activeTrack === null; favBtn.classList.toggle("is-favorited", isFav);
  setAttribute(favBtn, "aria-pressed", String(isFav));
  setText(favBtn, isFav ? "♥ Favorited" : "♡ Favorite");
  const homePinned = activeTrack !== null && homeTrack === activeTrack;
  homeRecordBtn.disabled = activeTrack === null;
  homeRecordBtn.classList.toggle("is-pinned", homePinned);
  setAttribute(homeRecordBtn, "aria-pressed", String(homePinned));
  setText(homeRecordBtn, homePinned ? "★ Home Record" : "☆ Home Record");
}
