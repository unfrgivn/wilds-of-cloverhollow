import "./journal-jukebox-liner.css";
import { element, setAttribute, setStyle } from "./dom";
import {
  JUKEBOX_ALBUM, jukeboxTracks, type JukeboxTrack, type TrackAlbumMeta,
} from "../core/music";
import { scoreLinerNote, stepAlbumPlaylist } from "../platform/score-liner-notes";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export { preloadPortraitMedallions, stepAlbumPlaylist };

export const EMPTY_FAVORITES_COPY =
  "No favorite tracks yet! Tap ♡ Favorite (or press F) while listening to build your own " +
  "Cloverhollow playlist.";

const SVG_NS = "http://www.w3.org/2000/svg";

/** Pure inner SVG markup for the hand-inked music-box header emblem (no SVG text nodes). */
export const HEADER_MUSIC_BOX_MARKUP =
  '<path d="M 5.4 17.2 H 23.4 V 26.8 C 23.4 27.9 22.5 28.8 21.4 28.8 H 7.4 ' +
  'C 6.3 28.8 5.4 27.9 5.4 26.8 Z" fill="#e8b878" stroke="#47321f" stroke-width="1.65" ' +
  'stroke-linejoin="round"/>' +
  '<path d="M 4.4 16.8 L 8.2 11.4 H 21.8 L 24.4 16.8 Z" fill="#f7d89c" stroke="#47321f" ' +
  'stroke-width="1.55" stroke-linejoin="round"/>' +
  '<rect x="12.2" y="21" width="4.4" height="3.2" rx="1.1" fill="#ffe89c" stroke="#47321f" ' +
  'stroke-width="1.2"/>' +
  '<path d="M 23.4 22.2 H 27.6 M 27.6 19.8 V 24.6" stroke="#47321f" stroke-width="1.65" ' +
  'stroke-linecap="round"/>' +
  '<circle cx="27.6" cy="22.2" r="2.1" fill="#ffe175" stroke="#47321f" stroke-width="1.2"/>' +
  '<path d="M 13.8 11.2 V 5.4 L 20.6 3.8 V 9.4" fill="none" stroke="#47321f" ' +
  'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<ellipse cx="12.1" cy="11.4" rx="2.1" ry="1.5" transform="rotate(-18 12.1 11.4)" ' +
  'fill="#7fc7b8" stroke="#47321f" stroke-width="1.2"/>' +
  '<ellipse cx="18.9" cy="9.8" rx="2.1" ry="1.5" transform="rotate(-18 18.9 9.8)" ' +
  'fill="#f29ab8" stroke="#47321f" stroke-width="1.2"/>' +
  '<path d="M 26.4 4.2 L 27.2 6.1 L 29.1 6.9 L 27.2 7.7 L 26.4 9.6 L 25.6 7.7 ' +
  'L 23.7 6.9 L 25.6 6.1 Z" fill="#ffe478" stroke="#47321f" stroke-width="0.95" ' +
  'stroke-linejoin="round"/>';

/** Pure inner SVG markup for a hand-inked beamed eighth-note badge (no SVG text nodes). */
export const MUSIC_NOTE_MARKUP =
  '<path d="M 11.8 22.4 V 8.8 L 23.2 6.2 V 19.6" fill="none" stroke="#47321f" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path d="M 11.8 12.4 L 23.2 9.8" stroke="#47321f" stroke-width="1.7" stroke-linecap="round"/>' +
  '<ellipse cx="9.2" cy="22.8" rx="3.4" ry="2.4" transform="rotate(-18 9.2 22.8)" ' +
  'fill="#ffe175" stroke="#47321f" stroke-width="1.5"/>' +
  '<ellipse cx="20.6" cy="20" rx="3.4" ry="2.4" transform="rotate(-18 20.6 20)" ' +
  'fill="#f29ab8" stroke="#47321f" stroke-width="1.5"/>';

export function makeSvg(className: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = markup;
  return svg;
}

export function makeButton(className: string, ariaLabel: string, text = ""): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button";
  btn.setAttribute("aria-label", ariaLabel);
  if (text !== "") btn.textContent = text;
  return btn;
}

/** Builds a decorative 3-bar warm-gold equalizer element (`aria-hidden="true"`). */
export function makeEqualizer(): HTMLSpanElement {
  const eq = element("span", "journal-jukebox-eq");
  setAttribute(eq, "aria-hidden", "true");
  for (let i = 0; i < 3; i += 1) eq.append(document.createElement("span"));
  return eq;
}

export type TrackCardRef = {
  meta: TrackAlbumMeta;
  btn: HTMLButtonElement;
  playingPill: HTMLSpanElement;
  homeTag: HTMLSpanElement;
  favTag: HTMLSpanElement;
};

/** Builds a die-cut Soundtrack Album track card with playing equalizer, Home & Favorite badges. */
export function buildTrackCard(
  meta: TrackAlbumMeta,
  onSelect: (track: JukeboxTrack) => void,
): TrackCardRef {
  const numLabel = String(meta.number).padStart(2, "0");
  const liner = scoreLinerNote(meta.track);
  const btn = makeButton(
    "journal-album-track",
    `Play track ${numLabel}: ${meta.title} (${meta.region})`,
  );
  btn.title = `Play track ${numLabel}: ${meta.title} (${meta.region} · ${liner.bpm} BPM)`;
  setAttribute(btn, "role", "listitem");
  setAttribute(btn, "data-track", meta.track);
  setAttribute(btn, "data-category", meta.category);
  setAttribute(btn, "aria-pressed", "false");
  setStyle(btn, "border-left-color", meta.accent);

  const num = element("span", "journal-album-num", btn);
  num.textContent = numLabel;
  setStyle(num, "border-color", meta.accent);
  const copy = element("span", "journal-album-copy", btn);
  const top = element("span", "journal-album-top", copy);
  element("span", "journal-album-name", top).textContent = meta.title;
  const badges = element("span", "journal-album-badges", top);
  const playingPill = element("span", "journal-album-playing", badges);
  playingPill.append(makeEqualizer(), document.createTextNode("♪ Playing"));
  playingPill.hidden = true;
  const homeTag = element("span", "journal-album-home-tag", badges);
  homeTag.textContent = "★ Home";
  homeTag.hidden = true;
  const favTag = element("span", "journal-jukebox-fav-tag", badges);
  favTag.textContent = "♥";
  setAttribute(favTag, "role", "img");
  setAttribute(favTag, "aria-label", "Favorited");
  favTag.hidden = true;
  element("span", "journal-album-region", badges).textContent = meta.region;
  element("span", "journal-album-mood", copy).textContent = meta.mood;
  element("span", "journal-album-track-liner", copy).textContent = liner.summary;
  btn.addEventListener("click", () => onSelect(meta.track));
  return { meta, btn, playingPill, homeTag, favTag };
}

export function isFocusable(node: HTMLElement | null): node is HTMLElement {
  return node !== null && node.isConnected && node.closest("[hidden]") === null;
}

/** Creates smiling Fae's circular watercolor curator medallion for the album header. */
export function createCuratorMedallion(): HTMLSpanElement {
  return createPortraitMedallion("fae", "happy", {
    size: 32,
    className: "journal-jukebox-curator",
  });
}

/** Builds compact circular Prev/Next (`‹` / `›`) playlist transport buttons (`>= 44 px` touch). */
export function createAlbumTransportButtons(
  onStep: (delta: -1 | 1) => void,
): { prevBtn: HTMLButtonElement; nextBtn: HTMLButtonElement } {
  const prevBtn = makeButton("journal-jukebox-transport", "Previous soundtrack track", "‹");
  prevBtn.title = "Previous soundtrack track (,)";
  setAttribute(prevBtn, "data-transport", "prev");
  prevBtn.addEventListener("click", () => onStep(-1));
  const nextBtn = makeButton("journal-jukebox-transport", "Next soundtrack track", "›");
  nextBtn.title = "Next soundtrack track (.)";
  setAttribute(nextBtn, "data-transport", "next");
  nextBtn.addEventListener("click", () => onStep(1));
  return { prevBtn, nextBtn };
}

/** Resolves the currently active OST track from a Journal Jukebox snapshot. */
export function resolveActiveTrack(snapshot: {
  nowPlaying?: string;
  jukebox?: { index: number };
}): JukeboxTrack | null {
  const index = snapshot.jukebox?.index ?? -1;
  const byIndex = index >= 0 ? jukeboxTracks[index] : undefined;
  if (byIndex !== undefined) return byIndex;
  if (snapshot.nowPlaying === undefined || snapshot.nowPlaying === "") return null;
  return JUKEBOX_ALBUM.find((entry) => entry.title === snapshot.nowPlaying)?.track ?? null;
}

/** Updates active/home/favorite visual badges and ARIA pressed state on a track card. */
export function syncTrackCardState(
  ref: TrackCardRef,
  activeTrack: JukeboxTrack | null,
  homeTrack: JukeboxTrack | null,
  favSet: ReadonlySet<JukeboxTrack>,
): void {
  const playing = ref.meta.track === activeTrack;
  const isHome = ref.meta.track === homeTrack;
  const fav = favSet.has(ref.meta.track);
  ref.btn.classList.toggle("is-playing", playing);
  ref.btn.classList.toggle("is-home-record", isHome);
  ref.btn.classList.toggle("is-favorited", fav);
  setAttribute(ref.btn, "aria-pressed", String(playing));
  ref.playingPill.hidden = !playing;
  ref.homeTag.hidden = !isHome;
  ref.favTag.hidden = !fav;
}

/** Scrolls the matching visible track card smoothly into view within the album grid. */
export function scrollTrackCard(
  trackRefs: readonly TrackCardRef[],
  track: JukeboxTrack | null,
): void {
  if (track === null) return;
  const target = trackRefs.find((ref) => !ref.btn.hidden && ref.meta.track === track);
  target?.btn.scrollIntoView?.({ block: "nearest" });
}
