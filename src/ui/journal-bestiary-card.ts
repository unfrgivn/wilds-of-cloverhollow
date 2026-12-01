import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute } from "./dom";
import {
  BESTIARY_EMBLEM_MARKUP, buildTacticalHeaderCopy, buildTacticalSections, createSilhouetteSvg,
  formatBestiaryEncoreBadge, makeBestiarySvg, previewBestiaryMatchupOdds,
  resolveBestiaryDetailMastery, type BestiaryEncoreRecord,
} from "./journal-bestiary-detail";
import { createJournalMeterBar, type JournalMeterBar } from "./journal-meter-bar";
import { cycleIndex } from "./journal-nav";
import { createPortraitMedallion, encoreBossPortraitCast } from "./portrait-medallion";
import type { BestiaryEntry, BestiaryFilter, BestiarySummary } from "../core";

export type JournalBestiaryEntry = BestiaryEntry & { image: AtlasImage | null };
export type JournalBestiaryRenderView = Omit<BestiarySummary, "entries"> & {
  entries: JournalBestiaryEntry[]; equippedBadgeIds?: readonly string[];
  encoreUnlocked?: boolean; encoreByCritter?: Readonly<Record<string, BestiaryEncoreRecord>>;
};
export type BestiaryShell = {
  overlay: HTMLDivElement; card: HTMLElement; countPill: HTMLSpanElement;
  closeBtn: HTMLButtonElement; filterButtons: Map<BestiaryFilter, HTMLButtonElement>;
  meter: JournalMeterBar; roster: HTMLDivElement; detail: HTMLElement; prevBtn: HTMLButtonElement;
  counter: HTMLSpanElement; nextBtn: HTMLButtonElement; banner: HTMLButtonElement;
  bannerCount: HTMLSpanElement;
};
export const BESTIARY_FILTERS: readonly BestiaryFilter[] = ["all", "calmed", "uncalmed", "bosses"];
export const BESTIARY_FILTER_META: readonly {
  id: BestiaryFilter; label: string; aria: string;
}[] = [
  { id: "all", label: "All", aria: "Show all critters" },
  { id: "calmed", label: "Calmed", aria: "Show calmed critters" },
  { id: "uncalmed", label: "Mystery", aria: "Show mystery critters" },
  { id: "bosses", label: "Mini-Bosses", aria: "Show mini-bosses" },
];

/** Steps across Strategy Bestiary filter tabs with wrap-around. */
export function stepBestiaryFilter(current: BestiaryFilter, delta: -1 | 1): BestiaryFilter {
  const idx = BESTIARY_FILTERS.indexOf(current);
  const next = cycleIndex(idx === -1 ? 0 : idx, BESTIARY_FILTERS.length, delta);
  return BESTIARY_FILTERS[next] ?? "all";
}

/** Filters Strategy Bestiary roster entries by the active filter tab. */
export function filterBestiaryEntries(
  entries: readonly JournalBestiaryEntry[], filter: BestiaryFilter,
): JournalBestiaryEntry[] {
  if (filter === "all") return [...entries];
  if (filter === "calmed") return entries.filter((e) => e.calmed);
  if (filter === "uncalmed") return entries.filter((e) => !e.calmed);
  return entries.filter((e) => e.category === "boss");
}

export function setAttrs(node: Element, pairs: Record<string, string>): void {
  for (const [k, v] of Object.entries(pairs)) setAttribute(node, k, v);
}
export function makeButton(className: string, ariaLabel: string, text = ""): HTMLButtonElement {
  const btn = element("button", className); btn.type = "button";
  btn.setAttribute("aria-label", ariaLabel); if (text !== "") btn.textContent = text;
  return btn;
}
export function textEl<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, text: string, parent?: Element,
): HTMLElementTagNameMap[K] {
  const node = element(tag, className, parent); node.textContent = text; return node;
}

/** Builds the calmed Bestiary tactical detail view with portrait/medallion, odds, and tips. */
export function buildTacticalDetail(
  entry: JournalBestiaryEntry, view: JournalBestiaryRenderView, gentleTiming: boolean,
): DocumentFragment {
  const frag = document.createDocumentFragment();
  const head = element("div", "journal-bestiary-detail-head");
  const castId = entry.calmed ? encoreBossPortraitCast(entry.critterId, entry.calmed) : null;
  const medCls = castId !== null
    ? "journal-bestiary-medallion is-portrait" : "journal-bestiary-medallion";
  const medallion = element("div", medCls, head);
  if (castId !== null) {
    const bust = createPortraitMedallion(castId, "happy", {
      size: 60, className: "journal-bestiary-bust",
    });
    bust.removeAttribute("aria-hidden"); medallion.append(bust);
    setAttrs(bust, { role: "img", "aria-label": entry.displayName });
  } else if (entry.image !== null) {
    const portrait = element("div", "journal-bestiary-portrait die-cut", medallion);
    setAttrs(portrait, { role: "img", "aria-label": entry.displayName });
    applyAtlasCrop(portrait, entry.image);
  } else medallion.append(createSilhouetteSvg(entry.category));
  const encoreRecord = view.encoreByCritter?.[entry.critterId];
  const shrineUnlocked = view.encoreUnlocked === true;
  const encoreBadge = formatBestiaryEncoreBadge(encoreRecord, shrineUnlocked);
  const mastery = resolveBestiaryDetailMastery(entry, encoreRecord, shrineUnlocked);
  head.append(buildTacticalHeaderCopy(entry, encoreBadge, mastery));
  const odds = previewBestiaryMatchupOdds(
    entry.level ?? 1, view.equippedBadgeIds ?? [], gentleTiming,
  );
  frag.append(head, buildTacticalSections(entry, odds));
  return frag;
}

/** Computes a deterministic render-dedup signature for the active Strategy Bestiary view. */
export function bestiaryViewSignature(
  view: JournalBestiaryRenderView, filter: BestiaryFilter, activeId: string | null, g: boolean,
): string {
  const rows = view.entries.map((e) => {
    const enc = view.encoreByCritter?.[e.critterId];
    const encKey = enc === undefined ? "" : `:${enc.won ? 1 : 0}/${enc.bestStars}`;
    return `${e.stickerId}:${e.calmed ? 1 : 0}:${e.calms}:${e.image ? 1 : 0}${encKey}`;
  }).join(",");
  const pins = (view.equippedBadgeIds ?? []).join(",");
  const flags = `${g ? 1 : 0}:${view.encoreUnlocked ? 1 : 0}`;
  const head = `${filter}|${activeId ?? ""}|${view.calmedCount}/${view.totalCount}`;
  return `${head}|${pins}|${flags}|${rows}`;
}

/** Builds the Strategy Bestiary modal DOM shell, filter pills, pager, and Stickers-page banner. */
export function buildBestiaryShell(): BestiaryShell {
  const overlay = element("div", "journal-bestiary-overlay"); overlay.hidden = true;
  const card = element("article", "journal-bestiary-card", overlay); card.tabIndex = -1;
  setAttrs(card, { role: "dialog", "aria-modal": "true", "aria-label": "Strategy Bestiary" });
  const head = element("div", "journal-bestiary-head", card);
  const titleWrap = element("div", "journal-bestiary-title-wrap", head);
  titleWrap.append(makeBestiarySvg("journal-bestiary-emblem", "0 0 28 28", BESTIARY_EMBLEM_MARKUP));
  textEl("h3", "journal-bestiary-title", "STRATEGY BESTIARY", titleWrap);
  const countPill = element("span", "journal-bestiary-count", titleWrap);
  setAttrs(countPill, { "aria-live": "polite", "aria-atomic": "true" });
  const closeBtn = makeButton("journal-bestiary-close", "Close Strategy Bestiary", "×");
  closeBtn.title = "Close Strategy Bestiary (Esc)"; head.append(closeBtn);
  const filterBar = element("div", "journal-bestiary-filters", card);
  setAttrs(filterBar, { role: "group", "aria-label": "Bestiary filters" });
  const filterButtons = new Map<BestiaryFilter, HTMLButtonElement>();
  BESTIARY_FILTER_META.forEach(({ id, label, aria }, idx) => {
    const btn = makeButton("journal-bestiary-filter", aria, label);
    btn.title = `Filter ${label} (${idx + 1})`;
    setAttribute(btn, "data-bestiary-filter", id);
    filterBar.append(btn); filterButtons.set(id, btn);
  });
  const meter = createJournalMeterBar(filterBar, "emerald", "Cloverhollow critters calmed");
  const body = element("div", "journal-bestiary-body", card);
  const roster = element("div", "journal-bestiary-roster", body);
  setAttrs(roster, { role: "list", "aria-label": "Bestiary roster" });
  const detail = element("section", "journal-bestiary-detail", body);
  setAttrs(detail, { "aria-live": "polite", "aria-atomic": "true" });
  const footer = element("div", "journal-bestiary-footer", card);
  const pager = element("div", "journal-bestiary-pager", footer);
  const prevBtn = makeButton("journal-bestiary-nav journal-bestiary-prev",
    "Previous bestiary entry", "‹");
  prevBtn.title = "Previous critter (←)";
  const counter = element("span", "journal-bestiary-counter");
  setAttrs(counter, { "aria-live": "polite", "aria-atomic": "true" });
  const nextBtn = makeButton("journal-bestiary-nav journal-bestiary-next",
    "Next bestiary entry", "›");
  nextBtn.title = "Next critter (→)"; pager.append(prevBtn, counter, nextBtn);
  textEl("span", "journal-bestiary-keys", "←/→ Entry · [/] Filter · Esc Close", footer);
  const banner = makeButton("journal-bestiary-banner", "Open Strategy Bestiary");
  banner.title = "Open Strategy Bestiary — field notes, weaknesses, and matchup odds";
  banner.hidden = true;
  const bannerMain = element("span", "journal-bestiary-banner-main", banner);
  bannerMain.append(makeBestiarySvg(
    "journal-bestiary-banner-emblem", "0 0 28 28", BESTIARY_EMBLEM_MARKUP));
  textEl("span", "journal-bestiary-banner-label", "Strategy Bestiary", bannerMain);
  const bannerRight = element("span", "journal-bestiary-banner-right", banner);
  const bannerCount = element("span", "journal-bestiary-banner-count", bannerRight);
  textEl("span", "journal-bestiary-banner-cta", "Guide ›", bannerRight);
  return {
    overlay, card, countPill, closeBtn, filterButtons, meter, roster, detail, prevBtn, counter,
    nextBtn, banner, bannerCount,
  };
}
