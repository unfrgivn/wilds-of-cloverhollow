import { element, setAttribute, setText } from "./dom";
import { HEADER_CAST_MARKUP, makeBtn, makeSvg, setAttrs, textEl } from "./journal-cast-voice";
import { cycleIndex } from "./journal-nav";
import { createPortraitMedallion } from "./portrait-medallion";
import type { PortraitExpression } from "./portraits";
import type {
  CastDirectorySummary, CastEntryId, CastGroup, CastYearbookEntry,
} from "../core/cast-directory";

export type CastFilter = "all" | CastGroup;
export const CAST_FILTERS: readonly CastFilter[] = ["all", "party", "town", "leaders"];
export const CAST_FILTER_META: readonly { id: CastFilter; label: string; aria: string }[] = [
  { id: "all", label: "All · 22", aria: "Show all 22 cast members" },
  { id: "party", label: "Party & Family", aria: "Show Party and Family" },
  { id: "town", label: "Town & Valley", aria: "Show Town and Valley friends" },
  { id: "leaders", label: "Valley Leaders", aria: "Show Valley Leaders" },
];

export type CastChrome = {
  countPill: HTMLSpanElement; closeBtn: HTMLButtonElement; filterBar: HTMLDivElement;
  filterButtons: Map<CastFilter, HTMLButtonElement>; roster: HTMLDivElement; detail: HTMLElement;
  prevBtn: HTMLButtonElement; counter: HTMLSpanElement; nextBtn: HTMLButtonElement;
  treasuresBtn: HTMLButtonElement;
};

/** Steps across Cast Yearbook filter tabs with wrap-around. */
export function stepCastFilter(current: CastFilter, delta: -1 | 1): CastFilter {
  const idx = CAST_FILTERS.indexOf(current);
  return CAST_FILTERS[cycleIndex(idx === -1 ? 0 : idx, CAST_FILTERS.length, delta)] ?? "all";
}

/** Filters Cast Yearbook entries by selected group tab (`"all"` returns a shallow copy). */
export function filterCast(es: readonly CastYearbookEntry[], f: CastFilter): CastYearbookEntry[] {
  return f === "all" ? [...es] : es.filter((entry) => entry.group === f);
}

const rosterMark = (e: CastYearbookEntry): string =>
  !e.met ? "?" : e.statusLabel.includes("★") ? "★" : e.group === "party" ? "♥" : "✦";

export const castSignature = (
  s: CastDirectorySummary, f: CastFilter, id: CastEntryId | null, expr: PortraitExpression,
): string => `${f}|${id ?? ""}|${expr}|${s.metCount}/${s.totalCount}|` +
  s.entries.map((e) => `${e.id}:${e.met ? 1 : 0}:${e.statusLabel}`).join(",");

/** Builds the Cast Yearbook card header, filters, body, footer, and launcher button. */
export function createCastChrome(card: HTMLElement): CastChrome {
  const head = element("div", "journal-cast-head", card),
    titleWrap = element("div", "journal-cast-title-wrap", head),
    countPill = element("span", "journal-cast-count", titleWrap),
    closeBtn = makeBtn("journal-cast-close", "Close Cast Yearbook", "×"),
    filterBar = element("div", "journal-cast-filters", card),
    filterButtons = new Map<CastFilter, HTMLButtonElement>();
  titleWrap.append(makeSvg("journal-cast-emblem", "0 0 32 32", HEADER_CAST_MARKUP));
  textEl("h3", "journal-cast-title", "CAST YEARBOOK", titleWrap);
  titleWrap.append(countPill);
  setAttrs(countPill, { "aria-live": "polite", "aria-atomic": "true" });
  head.append(closeBtn);
  setAttrs(filterBar, { role: "group", "aria-label": "Cast Yearbook filters" });
  for (const item of CAST_FILTER_META) {
    const btn = makeBtn("journal-cast-filter", item.aria, item.label);
    setAttribute(btn, "data-cast-filter", item.id);
    filterBar.append(btn); filterButtons.set(item.id, btn);
  }
  const body = element("div", "journal-cast-body", card),
    roster = element("div", "journal-cast-roster", body),
    detail = element("section", "journal-cast-detail", body),
    footer = element("div", "journal-cast-footer", card),
    pager = element("div", "journal-cast-pager", footer),
    prevBtn = makeBtn("journal-cast-nav journal-cast-prev", "Previous cast member", "‹"),
    counter = element("span", "journal-cast-counter"),
    nextBtn = makeBtn("journal-cast-nav journal-cast-next", "Next cast member", "›"),
    treasuresBtn = makeBtn("journal-cast-btn", "Open Cast Yearbook", "☺ Cast");
  setAttrs(roster, { role: "list", "aria-label": "Cast roster" });
  setAttrs(detail, { "aria-live": "polite", "aria-atomic": "true" });
  setAttrs(counter, { "aria-live": "polite", "aria-atomic": "true" });
  pager.append(prevBtn, counter, nextBtn);
  textEl("span", "journal-cast-keys",
    "←/→ Cast · [/] Filter · 1–5 Mood · V Voice · Esc Close", footer);
  treasuresBtn.hidden = true;
  return {
    countPill, closeBtn, filterBar, filterButtons, roster, detail, prevBtn, counter, nextBtn,
    treasuresBtn,
  };
}

/** Builds a single Cast Yearbook roster button with medallion or mystery badge and tooltip. */
export function buildCastRosterItem(
  entry: CastYearbookEntry, selected: boolean, onSelect: (id: CastEntryId) => void,
): HTMLButtonElement {
  const btn = makeBtn(`journal-cast-item${selected ? " is-active" : ""}`,
    entry.met ? `${entry.displayName}, ${entry.statusLabel}` : "Unmet friend");
  btn.title = entry.met ? `${entry.displayName} — ${entry.role}`
    : `Unmet neighbor (${entry.homeArea})`;
  setAttrs(btn, {
    role: "listitem", "data-cast-id": entry.id, "data-met": String(entry.met),
    "data-cast-group": entry.group, "aria-current": String(selected),
  });
  if (entry.met && entry.portraitId !== null) {
    btn.append(createPortraitMedallion(entry.portraitId, "neutral",
      { size: 26, className: "journal-cast-thumb", accent: entry.accent }));
  } else textEl("span", "journal-cast-thumb-mystery", "?", btn, true);
  textEl("span", "journal-cast-item-name", entry.displayName, btn);
  textEl("span", "journal-cast-mark", rosterMark(entry), btn, true);
  btn.addEventListener("click", () => onSelect(entry.id));
  return btn;
}

/** Updates the Field Treasures launcher button label and accessible count for Cast Yearbook. */
export function syncCastLauncher(btn: HTMLButtonElement, s: CastDirectorySummary): void {
  btn.hidden = false; btn.classList.toggle("is-complete", s.complete);
  setText(btn, s.metCount > 0 ? `☺ Cast · ${s.metCount}/${s.totalCount}` : "☺ Cast");
  setAttribute(btn, "aria-label",
    `Open Cast Yearbook, ${s.metCount} of ${s.totalCount} friends met`);
}
