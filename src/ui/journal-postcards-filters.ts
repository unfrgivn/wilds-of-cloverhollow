import "./journal-postcards-filters.css";
import { element, setAttribute, setText } from "./dom";
import { POSTCARD_ALBUM_LIMIT, type SavedPostcard } from "../platform/postcard-album";

const SVG_NS = "http://www.w3.org/2000/svg";

export type PostcardFilterId = "all" | "pinned" | `area:${string}`;
export type PostcardFilterChip = { id: PostcardFilterId; label: string; count: number };
export type PostcardsFilterToolbar = {
  root: HTMLDivElement;
  sync: (
    entries: readonly SavedPostcard[],
    pinnedId: string | null,
    active: PostcardFilterId,
  ) => void;
};

/** Pure inner SVG markup for the hand-inked camera-album header emblem (no SVG text nodes). */
export const HEADER_POSTCARD_ALBUM_MARKUP =
  '<rect x="11.2" y="4.2" width="15.8" height="12.6" rx="2.4" transform="rotate(9 19 10.5)" ' +
  'fill="#fff9e8" stroke="#47321f" stroke-width="1.5"/>' +
  '<rect x="13.4" y="6.3" width="11.2" height="7.4" rx="1.2" transform="rotate(9 19 10)" ' +
  'fill="#b6dfb5" stroke="#47321f" stroke-width="1.15"/>' +
  '<path d="M 4.4 13.6 C 4.4 12.2 5.5 11.2 6.8 11.2 H 9.6 L 11.1 8.8 C 11.5 8.2 12.1 7.9 12.8 ' +
  '7.9 H 16.4 C 17.1 7.9 17.7 8.2 18.1 8.8 L 19.6 11.2 H 22.4 C 23.7 11.2 24.8 12.2 24.8 13.6 ' +
  'V 24.4 C 24.8 25.8 23.7 26.8 22.4 26.8 H 6.8 C 5.5 26.8 4.4 25.8 4.4 24.4 Z" fill="#f5d594" ' +
  'stroke="#47321f" stroke-width="1.65" stroke-linejoin="round"/>' +
  '<circle cx="14.6" cy="18.9" r="4.6" fill="#9fd8ff" stroke="#47321f" stroke-width="1.6"/>' +
  '<circle cx="13.1" cy="17.3" r="1.25" fill="#fffdf7"/>' +
  '<circle cx="21.1" cy="14.5" r="1.2" fill="#47321f"/>' +
  '<path d="M 27.6 15.8 L 28.4 17.6 L 30.2 18.4 L 28.4 19.2 L 27.6 21 L 26.8 19.2 L 25 18.4 ' +
  'L 26.8 17.6 Z" fill="#ffe478" stroke="#47321f" stroke-width="0.95" stroke-linejoin="round"/>';

/** Pure inner SVG markup for the empty-album camera illustration (no SVG text nodes). */
export const EMPTY_ALBUM_MARKUP =
  '<rect x="6" y="8" width="36" height="28" rx="4.5" fill="#fbf3dc" stroke="#47321f" ' +
  'stroke-width="1.6" stroke-dasharray="3.2 2.4"/>' +
  '<path d="M 12.2 18.2 C 12.2 16.6 13.5 15.4 15.1 15.4 H 18.2 L 19.9 12.7 C 20.4 12 21.1 11.6 ' +
  '21.9 11.6 H 26.1 C 26.9 11.6 27.6 12 28.1 12.7 L 29.8 15.4 H 32.9 C 34.5 15.4 35.8 16.6 35.8 ' +
  '18.2 V 29.2 C 35.8 30.8 34.5 32 32.9 32 H 15.1 C 13.5 32 12.2 30.8 12.2 29.2 Z" ' +
  'fill="#f7dca1" stroke="#47321f" stroke-width="1.7" stroke-linejoin="round"/>' +
  '<circle cx="24" cy="23.8" r="5.1" fill="#a8ddf8" stroke="#47321f" stroke-width="1.65"/>' +
  '<circle cx="22.3" cy="22.1" r="1.4" fill="#fffdf7"/>' +
  '<circle cx="31.4" cy="19.1" r="1.3" fill="#47321f"/>' +
  '<path d="M 38.6 9.8 L 39.6 12.2 L 42 13.2 L 39.6 14.2 L 38.6 16.6 L 37.6 14.2 L 35.2 13.2 ' +
  'L 37.6 12.2 Z" fill="#ffe57a" stroke="#47321f" stroke-width="1" stroke-linejoin="round"/>';

/** Builds a decorative aria-hidden SVG element from trusted static markup. */
export function makePostcardSvg(className: string, viewBox: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = markup;
  return svg;
}

/** Builds an explicit type="button" control with an accessible label. */
export function makePostcardButton(
  className: string,
  ariaLabel: string,
  text = "",
): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button";
  btn.setAttribute("aria-label", ariaLabel);
  if (text !== "") btn.textContent = text;
  return btn;
}

/** Strips the trailing "Wilds of Cloverhollow" stamp suffix for concise tile/filter labels. */
export const shortTileCaption = (caption: string): string =>
  caption.replace(/\s*·\s*Wilds of Cloverhollow$/i, "").trim() || caption.trim();

/** Re-encodes a decoded album preview image as PNG for crisp download/share delivery. */
export function imageToPngDataUrl(img: HTMLImageElement, fallback: string): string {
  if (img.naturalWidth <= 0 || img.naturalHeight <= 0) return fallback;
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (ctx === null) return fallback;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const encoded = canvas.toDataURL("image/png");
  return encoded.startsWith("data:image/png;base64,") ? encoded : fallback;
}

/** Extracts the crisp photographed Cloverhollow location name from a saved postcard entry. */
export function postcardAreaLabel(entry: Pick<SavedPostcard, "caption">): string {
  return shortTileCaption(entry.caption);
}

/** Builds dynamic scrapbook filter chips (All, optional ★ In Room, and distinct areas). */
export function buildPostcardFilterChips(
  entries: readonly SavedPostcard[],
  pinnedId: string | null,
): readonly PostcardFilterChip[] {
  if (entries.length === 0) return [];
  const chips: PostcardFilterChip[] = [{ id: "all", label: "All", count: entries.length }];
  const hasPinned = pinnedId !== null && entries.some((entry) => entry.id === pinnedId);
  if (hasPinned) chips.push({ id: "pinned", label: "★ In Room", count: 1 });
  const areaCounts = new Map<string, number>();
  for (const entry of entries) {
    const label = postcardAreaLabel(entry);
    if (label.length > 0) areaCounts.set(label, (areaCounts.get(label) ?? 0) + 1);
  }
  if (areaCounts.size >= 2) {
    for (const [label, count] of areaCounts) chips.push({ id: `area:${label}`, label, count });
  }
  return chips;
}

/** Filters saved postcards by All, ★ In Room, or photographed area label. */
export function filterSavedPostcards(
  entries: readonly SavedPostcard[],
  filter: PostcardFilterId,
  pinnedId: string | null,
): readonly SavedPostcard[] {
  if (filter === "all") return entries;
  if (filter === "pinned") {
    return pinnedId === null ? [] : entries.filter((entry) => entry.id === pinnedId);
  }
  const areaLabel = filter.slice(5);
  return entries.filter((entry) => postcardAreaLabel(entry) === areaLabel);
}

/** Keeps the current filter when still valid in `chips`, otherwise falls back cleanly to "all". */
export function resolveActivePostcardFilter(
  chips: readonly PostcardFilterChip[],
  current: PostcardFilterId,
): PostcardFilterId {
  return chips.some((chip) => chip.id === current) ? current : "all";
}

/** Compact dynamic filter bar + live Scrapbook Capacity Progress Meter for the Postcard Album. */
export function createPostcardsFilterToolbar(
  onChange: (filter: PostcardFilterId) => void,
): PostcardsFilterToolbar {
  const root = element("div", "journal-postcards-toolbar");
  root.hidden = true;
  const filtersEl = element("div", "journal-postcards-filters", root);
  setAttribute(filtersEl, "role", "group");
  setAttribute(filtersEl, "aria-label", "Filter saved postcards");

  const meter = element("div", "journal-postcards-meter", root);
  setAttribute(meter, "role", "progressbar");
  setAttribute(meter, "aria-valuemin", "0");
  setAttribute(meter, "aria-valuemax", String(POSTCARD_ALBUM_LIMIT));
  setAttribute(meter, "aria-valuenow", "0");
  setAttribute(
    meter,
    "aria-label",
    `Postcard Scrapbook capacity: 0 of ${POSTCARD_ALBUM_LIMIT} saved`,
  );
  const meterTrack = element("span", "journal-postcards-meter-track", meter);
  setAttribute(meterTrack, "aria-hidden", "true");
  const meterFill = element("span", "journal-postcards-meter-fill", meterTrack);
  const meterLabel = element("span", "journal-postcards-meter-label", meter);
  setAttribute(meterLabel, "aria-hidden", "true");
  setText(meterLabel, `0/${POSTCARD_ALBUM_LIMIT}`);

  let lastChipsSig = "";
  let built: HTMLButtonElement[] = [];
  const chipButtons = new Map<PostcardFilterId, HTMLButtonElement>();

  filtersEl.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const idx = built.findIndex((btn) => btn === event.target);
    if (idx === -1 || built.length === 0) return;
    let next = -1;
    if (event.key === "ArrowRight") next = (idx + 1) % built.length;
    else if (event.key === "ArrowLeft") next = (idx - 1 + built.length) % built.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = built.length - 1;
    if (next === -1) return;
    event.preventDefault();
    event.stopPropagation();
    built[next]?.focus({ preventScroll: true });
  });

  const sync = (
    entries: readonly SavedPostcard[],
    pinnedId: string | null,
    active: PostcardFilterId,
  ): void => {
    const count = entries.length;
    const clamped = Math.min(count, POSTCARD_ALBUM_LIMIT);
    const pct = POSTCARD_ALBUM_LIMIT > 0 ? Math.round((clamped / POSTCARD_ALBUM_LIMIT) * 100) : 0;
    setAttribute(meter, "aria-valuenow", String(count));
    setAttribute(
      meter,
      "aria-label",
      `Postcard Scrapbook capacity: ${count} of ${POSTCARD_ALBUM_LIMIT} saved`,
    );
    meter.classList.toggle("is-full", count >= POSTCARD_ALBUM_LIMIT);
    meterFill.style.width = `${pct}%`;
    setText(meterLabel, `${count}/${POSTCARD_ALBUM_LIMIT}`);

    const chips = buildPostcardFilterChips(entries, pinnedId);
    const chipsSig = chips.map((chip) => `${chip.id}:${chip.count}`).join("|");
    if (chipsSig !== lastChipsSig) {
      lastChipsSig = chipsSig;
      chipButtons.clear();
      const nextBuilt: HTMLButtonElement[] = [];
      for (const chip of chips) {
        const btn = makePostcardButton(
          "journal-postcards-filter",
          `Filter postcards: ${chip.label} (${chip.count})`,
          `${chip.label} · ${chip.count}`,
        );
        btn.title = `Filter postcards: ${chip.label} (${chip.count})`;
        setAttribute(btn, "data-postcard-filter", chip.id);
        btn.classList.toggle("is-pinned-chip", chip.id === "pinned");
        btn.addEventListener("click", () => onChange(chip.id));
        chipButtons.set(chip.id, btn);
        nextBuilt.push(btn);
      }
      built = nextBuilt;
      filtersEl.replaceChildren(...built);
    }
    for (const [id, btn] of chipButtons) {
      const pressed = id === active;
      setAttribute(btn, "aria-pressed", pressed ? "true" : "false");
      btn.classList.toggle("is-active", pressed);
    }
  };
  return { root, sync };
}
