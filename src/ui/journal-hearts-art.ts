import { element, setAttribute, setStyle } from "./dom";
import { cycleIndex } from "./journal-nav";
import { createPortraitMedallionStack, heartToHeartPortraitCast } from "./portrait-medallion";
import {
  heartToHeartMeta, type HeartToHeartEntry, type HeartToHeartId,
} from "../core/heart-to-hearts";

const SVG_NS = "http://www.w3.org/2000/svg";
export type HeartEmblemState = "done" | "ready" | "locked";
export type HeartAlbumFilter = "all" | "done" | "ready";
export type HeartMemoryKeepsake = { quote: string; speaker: string; pinLabel: string };
export const HEART_ALBUM_FILTERS: readonly HeartAlbumFilter[] = ["all", "done", "ready"];

export function stepHeartAlbumFilter(current: HeartAlbumFilter, delta: -1 | 1): HeartAlbumFilter {
  const idx = cycleIndex(HEART_ALBUM_FILTERS.indexOf(current), HEART_ALBUM_FILTERS.length, delta);
  return HEART_ALBUM_FILTERS[idx] ?? "all";
}
export function filterHeartEntries(
  entries: readonly HeartToHeartEntry[], filter: HeartAlbumFilter,
): HeartToHeartEntry[] {
  if (filter === "all") return [...entries];
  return filter === "done"
    ? entries.filter((e) => e.completed) : entries.filter((e) => e.unlocked && !e.completed);
}
export function emptyHeartFilterMessage(filter: HeartAlbumFilter): string {
  if (filter === "done")
    return "No Heart-to-Hearts shared yet — look for floating heart bubbles in the valley!";
  return filter === "ready"
    ? "No Heart-to-Hearts waiting right now — keep exploring with your friends!"
    : "No Heart-to-Hearts available yet.";
}

type KeepsakeCopy = readonly [speaker: string, quote: string];
const HEART_KEEPSAKES: Readonly<Record<HeartToHeartId, KeepsakeCopy>> = {
  "fae-maddie": [
    "Fae", "Best co-captain in Cloverhollow. Let's keep filling every page together, Maddie!",
  ],
  "fae-sue": [
    "Sue", "Being brave doesn't mean the waves stop looking huge. Check your needle and cast!",
  ],
  "fae-jordan": [
    "Jordan", "Sharing the trail with you, Sue, and Maddie makes my pack feel half as heavy.",
  ],
  "sue-jordan": [
    "Sue & Jordan", "Coast snack AND mountain mug? Peak teamwork! Coast-Meets-Mountain Treaty!",
  ],
  "clubhouse-trio": [
    "Fae", "To Fae, Sue, Jordan, and Maddie — found family from the town square to the pines!",
  ],
  "sanctuary-encore": [
    "Whole Crew", "Calm the Enchanted Forest so the whole crew can gather in the sunlit clover.",
  ],
};
const ENCORE_REVEALED_KEEPSAKE: KeepsakeCopy = [
  "Milo", "Trying to be the best alone was lonely. Hanging out with you four beats any high score.",
];

/** Storybook keepsake quote for a Heart-to-Heart; obeys spec §1.2 secrecy pre-reveal. */
export function heartMemoryKeepsake(id: HeartToHeartId, revealed: boolean): HeartMemoryKeepsake {
  const meta = heartToHeartMeta(id, revealed);
  const [speaker, quote] =
    id === "sanctuary-encore" && revealed ? ENCORE_REVEALED_KEEPSAKE : HEART_KEEPSAKES[id];
  return { quote, speaker, pinLabel: meta.pinLabel };
}

const HEART_PATH =
  "M 16 25.4 C 9.4 20.6 6.4 16.6 6.4 12.8 C 6.4 9.5 9 7.2 12 7.2 " +
  "C 13.9 7.2 15.2 8.2 16 9.8 C 16.8 8.2 18.1 7.2 20 7.2 " +
  "C 23 7.2 25.6 9.5 25.6 12.8 C 25.6 16.6 22.6 20.6 16 25.4 Z";
const SPARKLE_STAR =
  '<path d="M 26.2 5.6 L 27.1 7.8 L 29.3 8.7 L 27.1 9.6 L 26.2 11.8 ' +
  'L 25.3 9.6 L 23.1 8.7 L 25.3 7.8 Z" fill="#ffe175" stroke="#47321f" ' +
  'stroke-width="1.05" stroke-linejoin="round"/>';
export const HEADER_HEART_MARKUP =
  '<path d="M 9.6 22.8 L 6.8 29.4 L 11.4 27.2 L 14.4 29.4 L 15.2 23.4 Z" ' +
  'fill="#f2a8be" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
  '<path d="M 22.4 22.8 L 25.2 29.4 L 20.6 27.2 L 17.6 29.4 L 16.8 23.4 Z" ' +
  'fill="#f2a8be" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
  `<path d="${HEART_PATH}" fill="#e87e9e" stroke="#47321f" stroke-width="1.75" ` +
  `stroke-linejoin="round"/><circle cx="11.6" cy="11.6" r="1.8" fill="#fffaf2" ` +
  `opacity="0.9"/>${SPARKLE_STAR}`;

/** Pure inner SVG markup for a hand-inked heart medallion (zero `<text>` nodes). */
export function heartEmblemMarkup(state: HeartEmblemState, accent: string): string {
  if (state === "done") {
    return `<path d="${HEART_PATH}" fill="${accent}" stroke="#47321f" stroke-width="1.75" ` +
      `stroke-linejoin="round"/><circle cx="11.6" cy="11.6" r="1.8" fill="#fffaf2" ` +
      `opacity="0.88"/>${SPARKLE_STAR}` +
      '<circle cx="6.2" cy="23.2" r="1.5" fill="#ffe175" stroke="#47321f" stroke-width="1"/>';
  }
  if (state === "ready") {
    return `<path d="${HEART_PATH}" fill="#ffd8e4" stroke="#47321f" stroke-width="1.7" ` +
      'stroke-linejoin="round"/><path d="M 16 21.8 C 11.8 18.7 9.8 15.8 9.8 13.3 ' +
      'C 9.8 11.4 11.3 10.1 13 10.1 C 14.3 10.1 15.3 10.8 16 12 C 16.7 10.8 17.7 10.1 19 10.1 ' +
      'C 20.7 10.1 22.2 11.4 22.2 13.3 C 22.2 15.8 20.2 18.7 16 21.8 Z" fill="none" ' +
      `stroke="#fffaf2" stroke-width="1.35" stroke-dasharray="2.1 1.7"/>${SPARKLE_STAR}` +
      '<circle cx="5.4" cy="8.2" r="1.7" fill="#ffe175" stroke="#47321f" stroke-width="1.05"/>' +
      '<circle cx="25.6" cy="24.2" r="1.4" fill="#ffe175" stroke="#47321f" stroke-width="1"/>';
  }
  return `<path d="${HEART_PATH}" fill="#ece1ca" stroke="#47321f" stroke-opacity="0.72" ` +
    'stroke-width="1.6" stroke-dasharray="2.4 1.8" stroke-linejoin="round"/>' +
    '<circle cx="16" cy="14.5" r="2.2" fill="#f7f0e0" stroke="#5a4028" stroke-width="1.2"/>' +
    '<path d="M 16 16.8 V 19.8" stroke="#5a4028" stroke-width="1.35" stroke-linecap="round"/>';
}

export function makeHeartSvg(className: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = markup;
  return svg;
}
export function createHeartEmblem(
  state: HeartEmblemState, accent: string, className = "journal-heart-svg",
): SVGSVGElement { return makeHeartSvg(className, heartEmblemMarkup(state, accent)); }
export function makeHeartButton(cls: string, aria: string, text: string): HTMLButtonElement {
  const btn = element("button", cls);
  btn.type = "button"; btn.setAttribute("aria-label", aria); btn.textContent = text;
  return btn;
}

/** Builds a Heart-to-Heart tile; completed tiles open the Keepsake Memory Spotlight on click. */
export function buildHeartTile(
  entry: HeartToHeartEntry, onInspect?: (entry: HeartToHeartEntry) => void,
): HTMLElement {
  const state: HeartEmblemState = entry.completed ? "done" : entry.unlocked ? "ready" : "locked";
  const meta = heartToHeartMeta(entry.id, entry.unlocked || entry.completed);
  const tile = element("article", `journal-heart-tile is-${state}`);
  tile.tabIndex = 0; setAttribute(tile, "role", "listitem");
  setAttribute(tile, "data-heart", entry.id); setAttribute(tile, "data-heart-state", state);
  if (state !== "locked") setStyle(tile, "border-left-color", meta.accent);
  const header = element("div", "journal-heart-header", tile);
  const emblemWrap = element("div", "journal-heart-emblem-wrap", header);
  if (state !== "locked") setStyle(emblemWrap, "border-color", meta.accent);
  emblemWrap.append(createHeartEmblem(state, meta.accent));
  const castIds = state === "locked" ? [] : heartToHeartPortraitCast(entry.id, true);
  if (castIds.length > 0) header.append(createPortraitMedallionStack(
    castIds, state === "done" ? "happy" : "neutral",
    { size: 34, className: "journal-heart-portraits" },
  ));
  const top = element("div", "journal-heart-top", header);
  const titleText =
    state === "locked" && entry.id === "sanctuary-encore" ? "Secret Meadow Gathering" : entry.title;
  element("span", "journal-heart-name", top).textContent =
    state === "done" ? `${titleText} ♥` : titleText;
  element("span", `journal-heart-pill is-${state}`, top).textContent =
    state === "done" ? meta.locationLabel : state === "ready" ? "Ready to Visit!" : "Locked";
  element("p", "journal-heart-note", tile).textContent = state === "done" ? meta.memoryNote
    : state === "ready" ? `Share a quiet moment with ${meta.participantsLabel}.` : meta.unlockHint;
  const metaRow = element("div", "journal-heart-meta", tile);
  if (state === "done") {
    element("span", "journal-heart-pin", metaRow).textContent = `✦ ${meta.pinLabel}`;
    element("span", "journal-heart-who", metaRow).textContent = meta.participantsLabel;
    const hint = element("span", "journal-heart-read", metaRow);
    setAttribute(hint, "aria-hidden", "true"); hint.textContent = "Read ›";
    setAttribute(tile, "aria-label", `${titleText}. Press Enter to read keepsake memory.`);
    tile.title = `Read "${titleText}" keepsake memory (Enter)`;
    tile.addEventListener("click", () => onInspect?.(entry));
  } else if (state === "ready") {
    element("span", "journal-heart-visit", metaRow).textContent = `Visit: ${meta.locationLabel}`;
    tile.title = `Ready to share at ${meta.locationLabel}`;
  } else {
    element("span", "journal-heart-who", metaRow).textContent = meta.participantsLabel;
    tile.title = `Locked — ${meta.unlockHint}`;
  }
  return tile;
}

/** Builds the storybook Keepsake Memory Spotlight card for a shared Heart-to-Heart. */
export function buildHeartSpotlight(
  entry: HeartToHeartEntry,
  shared: readonly HeartToHeartEntry[],
  handlers: { onBack: () => void; onStep: (delta: -1 | 1) => void },
): HTMLElement {
  const revealed = entry.unlocked || entry.completed;
  const meta = heartToHeartMeta(entry.id, revealed);
  const keepsake = heartMemoryKeepsake(entry.id, revealed);
  const root = element("section", "journal-hearts-spotlight");
  setAttribute(root, "role", "region"); setAttribute(root, "data-spotlight-heart", entry.id);
  setAttribute(root, "aria-label", `${entry.title} keepsake memory`);
  const bar = element("div", "journal-hearts-spot-bar", root);
  const backBtn = makeHeartButton(
    "journal-hearts-spot-back", "Back to Heart-to-Hearts album", "← Back to Album",
  );
  backBtn.title = "Back to Heart-to-Hearts album (Esc)";
  backBtn.addEventListener("click", handlers.onBack); bar.append(backBtn);
  if (shared.length > 1) {
    const pager = element("div", "journal-hearts-spot-pager", bar);
    setAttribute(pager, "role", "group"); setAttribute(pager, "aria-label", "Browse memories");
    const stepBtn = (
      cls: string, aria: string, title: string, glyph: string, nav: string, d: -1 | 1,
    ) => {
      const btn = makeHeartButton(`journal-hearts-spot-nav ${cls}`, aria, glyph);
      btn.title = title;
      setAttribute(btn, "data-spot-nav", nav);
      btn.addEventListener("click", () => handlers.onStep(d)); return btn;
    };
    const idx = Math.max(0, shared.findIndex((item) => item.id === entry.id));
    const indexEl = element("span", "journal-hearts-spot-index");
    setAttribute(indexEl, "aria-live", "polite"); setAttribute(indexEl, "aria-atomic", "true");
    indexEl.textContent = `${idx + 1} / ${shared.length}`;
    pager.append(
      stepBtn("is-prev", "Previous memory", "Previous memory (← / [)", "‹", "prev", -1), indexEl,
      stepBtn("is-next", "Next memory", "Next memory (→ / ])", "›", "next", 1),
    );
  }
  const hero = element("div", "journal-hearts-spot-hero", root);
  setStyle(hero, "border-left-color", meta.accent);
  const castIds = heartToHeartPortraitCast(entry.id, revealed);
  if (castIds.length > 0) hero.append(createPortraitMedallionStack(castIds, "happy",
    { size: 54, className: "journal-hearts-spot-portraits" }));
  const info = element("div", "journal-hearts-spot-info", hero);
  element("h4", "journal-hearts-spot-title", info).textContent = `${entry.title} ♥`;
  const badges = element("div", "journal-hearts-spot-badges", info);
  element("span", "journal-hearts-spot-pin", badges).textContent = `★ ${keepsake.pinLabel}`;
  element("span", "journal-hearts-spot-loc", badges).textContent = meta.locationLabel;
  element("span", "journal-hearts-spot-who", badges).textContent = meta.participantsLabel;
  const quoteBox = element("blockquote", "journal-hearts-spot-quote", root);
  element("p", "journal-hearts-spot-quote-text", quoteBox).textContent = `“${keepsake.quote}”`;
  const speakerEl = element("footer", "journal-hearts-spot-speaker", quoteBox);
  speakerEl.textContent = `— ${keepsake.speaker}`;
  element("p", "journal-hearts-spot-note", root).textContent = meta.memoryNote;
  return root;
}
