import "./journal-bestiary.css";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute, setText, syncAttachedAfter } from "./dom";
import { feelingMarkup, heartMarkup, icon } from "./icons";
import { applyModalScrollKey, cycleIndex, modalDigitIndex } from "./journal-nav";
import {
  createPortraitMedallion, encoreBossPortraitCast, preloadPortraitMedallions,
} from "./portrait-medallion";
import type { BestiaryCategory, BestiaryEntry, BestiaryFilter, BestiarySummary } from "../core";

const svgNamespace = "http://www.w3.org/2000/svg";

export type JournalBestiaryEntry = BestiaryEntry & { image: AtlasImage | null };
export type JournalBestiaryRenderView = Omit<BestiarySummary, "entries"> & {
  entries: JournalBestiaryEntry[];
};
export type JournalBestiaryOptions = {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onStep?: () => void; onFilterChange?: () => void;
};
export type JournalBestiaryControl = {
  overlay: HTMLDivElement; banner: HTMLButtonElement;
  open: (
    view: JournalBestiaryRenderView | undefined, initialStickerId?: string,
    returnTarget?: HTMLElement | null,
  ) => void;
  sync: (view: JournalBestiaryRenderView | undefined, anchor?: Element) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepEntry: (delta: -1 | 1) => boolean;
  handleKeydown: (event: KeyboardEvent) => boolean;
};

export const BESTIARY_FILTERS: readonly BestiaryFilter[] = ["all", "calmed", "uncalmed", "bosses"];
const FILTER_META: readonly { id: BestiaryFilter; label: string; aria: string }[] = [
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

function filterEntries(
  entries: readonly JournalBestiaryEntry[], filter: BestiaryFilter,
): JournalBestiaryEntry[] {
  if (filter === "all") return [...entries];
  if (filter === "calmed") return entries.filter((entry) => entry.calmed);
  if (filter === "uncalmed") return entries.filter((entry) => !entry.calmed);
  return entries.filter((entry) => entry.category === "boss");
}

function setAttrs(node: Element, pairs: Record<string, string>): void {
  for (const [key, value] of Object.entries(pairs)) setAttribute(node, key, value);
}
function makeButton(className: string, ariaLabel: string, text = ""): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button"; btn.setAttribute("aria-label", ariaLabel);
  if (text !== "") btn.textContent = text;
  return btn;
}
function textEl<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, text: string, parent?: Element,
): HTMLElementTagNameMap[K] {
  const node = element(tag, className, parent);
  node.textContent = text;
  return node;
}
function isFocusable(node: HTMLElement | null): node is HTMLElement {
  return node !== null && node.isConnected && node.closest("[hidden]") === null;
}
function makeSvg(className: string, viewBox: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, "svg");
  setAttrs(svg, { class: className, viewBox, "aria-hidden": "true" });
  svg.innerHTML = markup;
  return svg;
}

const EMBLEM_MARKUP =
  '<path d="M18.2 18.2 L24.6 24.6" stroke="#47321f" stroke-width="4.2" stroke-linecap="round"/>' +
  '<path d="M18.2 18.2 L24.4 24.4" stroke="#d99a54" stroke-width="2" stroke-linecap="round"/>' +
  '<circle cx="12" cy="12" r="9.4" fill="#fffaf0" stroke="#47321f" stroke-width="1.8"/>' +
  '<circle cx="12" cy="12" r="7.2" fill="#e5f4df" stroke="#6f9e62" stroke-width="1"/>' +
  '<path d="M8.4 15.2 C8.2 10.6 11.4 7.8 15.8 8.4 C15.6 12.6 12.8 15.4 8.4 15.2 Z" ' +
  'fill="#7ec47f" stroke="#47321f" stroke-width="1.2" stroke-linejoin="round"/>' +
  '<path d="M9 14.6 Q11.8 11.8 14.8 9.2" fill="none" stroke="#47321f" stroke-width="1" ' +
  'stroke-linecap="round"/><circle cx="9.2" cy="8.2" r="1.2" fill="#fffdf7"/>';

const SILHOUETTE_QUESTION =
  '<path d="M27.6 33.4 C27.6 28.6 36.4 28.6 36.4 33.2 C36.4 36.4 32 36.6 32 40.4" ' +
  'fill="none" stroke="#fff6d6" stroke-width="3.2" stroke-linecap="round"/>' +
  '<circle cx="32" cy="45.8" r="2.1" fill="#fff6d6"/>' +
  '<path d="M12 19 L13.4 22.2 L16.6 23.6 L13.4 25 L12 28.2 L10.6 25 L7.4 23.6 L10.6 22.2 Z" ' +
  'fill="#f6cf4f" stroke="#47321f" stroke-width="0.9"/>' +
  '<path d="M52 14 L53 16.5 L55.5 17.5 L53 18.5 L52 21 L51 18.5 L48.5 17.5 L51 16.5 Z" ' +
  'fill="#f6cf4f" stroke="#47321f" stroke-width="0.8"/>';

function createSilhouetteSvg(category: BestiaryCategory): SVGSVGElement {
  const body =
    category === "boss"
      ? '<path d="M22 18 L25 10 L32 15 L39 10 L42 18 Z" fill="#f6cf4f" stroke="#47321f" ' +
        'stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M15 54 C14 40 20 32 23 30 C19 25 22 18 32 18 C42 18 45 25 41 30 ' +
        'C44 32 50 40 49 54 Z" fill="#523a25" stroke="#47321f" stroke-width="2.2" ' +
        'stroke-linejoin="round"/>'
      : '<path d="M47 45 C54 43 56 35 51 32 C48 30 46 34 45 38" fill="none" stroke="#47321f" ' +
        'stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M21 26 L17 13 L27 20 C30 19 34 19 37 20 L47 13 L43 26 ' +
        'C47 30 48 37 46 44 C44 51 38 54 32 54 C26 54 20 51 18 44 C16 37 17 30 21 26 Z" ' +
        'fill="#523a25" stroke="#47321f" stroke-width="2.2" stroke-linejoin="round"/>';
  return makeSvg("journal-bestiary-silhouette-svg", "0 0 64 64", body + SILHOUETTE_QUESTION);
}

function buildSilhouetteDetail(entry: JournalBestiaryEntry): DocumentFragment {
  const frag = document.createDocumentFragment();
  const head = element("div", "journal-bestiary-detail-head");
  element("div", "journal-bestiary-medallion is-silhouette", head)
    .append(createSilhouetteSvg(entry.category));
  const copy = element("div", "journal-bestiary-detail-copy", head);
  textEl("h4", "journal-bestiary-name", "???", copy);
  const pills = element("div", "journal-bestiary-pills", copy);
  const catText = entry.category === "boss" ? "Mini-Boss" : "Wild Critter";
  textEl("span", `journal-bestiary-pill is-${entry.category}`, catText, pills);
  textEl("span", "journal-bestiary-pill is-mystery", "Undiscovered", pills);
  const hintBox = element("div", "journal-bestiary-hint-box");
  textEl("div", "journal-bestiary-section-label", "WHERE TO LOOK", hintBox);
  textEl("p", "journal-bestiary-hint-text", entry.regionHint, hintBox);
  const prompt = textEl(
    "p", "journal-bestiary-mystery-note",
    "Calm this friend in the valley to unlock feelings, favorite treats, and battle tips!",
  );
  frag.append(head, hintBox, prompt);
  return frag;
}

function buildTacticalDetail(entry: JournalBestiaryEntry): DocumentFragment {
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
    bust.removeAttribute("aria-hidden");
    setAttrs(bust, { role: "img", "aria-label": entry.displayName });
    medallion.append(bust);
  } else if (entry.image !== null) {
    const portrait = element("div", "journal-bestiary-portrait die-cut", medallion);
    setAttrs(portrait, { role: "img", "aria-label": entry.displayName });
    applyAtlasCrop(portrait, entry.image);
  } else medallion.append(createSilhouetteSvg(entry.category));
  const copy = element("div", "journal-bestiary-detail-copy", head);
  const titleRow = element("div", "journal-bestiary-title-row", copy);
  textEl("h4", "journal-bestiary-name", entry.displayName, titleRow);
  const catText = entry.category === "boss" ? "Mini-Boss" : "Wild Critter";
  textEl("span", `journal-bestiary-pill is-${entry.category}`, catText, titleRow);
  if (entry.oldFriend) {
    textEl("span", "journal-bestiary-pill is-old-friend", "★ Old Friend", titleRow);
  }
  const dodge = entry.baseDodgePct !== null ? ` · Base Dodge ${entry.baseDodgePct}%` : "";
  const sub = `Lv ${entry.level ?? 1} · ${entry.chaosName ?? entry.displayName}${dodge}`;
  textEl("div", "journal-bestiary-sub", sub, copy);
  const knownLands = entry.lands.filter((land) => land !== "???");
  const foundText = knownLands.length > 0 ? ` · ${knownLands.join(", ")}` : "";
  const calmCount = entry.calms > 0
    ? `Calmed ${entry.calms} ${entry.calms === 1 ? "time" : "times"}` : "Sticker collected";
  textEl("div", "journal-bestiary-meta", `${calmCount}${foundText}`, copy);
  frag.append(head);

  if (entry.feelings.length > 0 || entry.favouriteTreats.length > 0) {
    const grid = element("div", "journal-bestiary-tactics-grid");
    if (entry.feelings.length > 0) {
      const sec = element("div", "journal-bestiary-section", grid);
      textEl("div", "journal-bestiary-section-label", "FEELINGS & COUNTERS", sec);
      const row = element("div", "journal-bestiary-feelings", sec);
      for (const f of entry.feelings) {
        element("span", "journal-bestiary-feeling-pill", row).append(
          icon(feelingMarkup[f.id], "journal-bestiary-icon"), `${f.label} → ${f.answerLabel}`,
        );
      }
    }
    if (entry.favouriteTreats.length > 0) {
      const sec = element("div", "journal-bestiary-section", grid);
      textEl("div", "journal-bestiary-section-label", "FAVORITE TREATS", sec);
      const row = element("div", "journal-bestiary-treats", sec);
      for (const treat of entry.favouriteTreats) {
        element("span", "journal-bestiary-treat-pill", row)
          .append(icon(heartMarkup, "journal-bestiary-icon"), treat);
      }
    }
    frag.append(grid);
  }
  if (entry.checkStyle !== null || entry.windUpTell !== null) {
    const callouts = element("div", "journal-bestiary-callouts");
    if (entry.checkStyle !== null) {
      const box = element("div", "journal-bestiary-check", callouts);
      const bh = element("div", "journal-bestiary-callout-head", box);
      textEl("span", "journal-bestiary-section-label", "BATTLE CHECK", bh);
      textEl("span", "journal-bestiary-check-badge", entry.checkStyle.label, bh);
      textEl("p", "journal-bestiary-callout-text", entry.checkStyle.tip, box);
    }
    if (entry.windUpTell !== null) {
      const box = element("div", "journal-bestiary-windup", callouts);
      textEl("div", "journal-bestiary-section-label", "BATTLE TELL", box);
      textEl("p", "journal-bestiary-callout-text", entry.windUpTell, box);
    }
    frag.append(callouts);
  }
  if (entry.phase2Tell !== null) {
    const box = element("div", "journal-bestiary-phase2");
    const bh = element("div", "journal-bestiary-callout-head", box);
    const p2 = entry.phase2Tell;
    textEl("span", "journal-bestiary-phase2-badge", `PHASE 2 · ${p2.phaseTitle}`, bh);
    textEl("span", "journal-bestiary-phase2-check", p2.signatureCheckLabel, bh);
    textEl("p", "journal-bestiary-callout-text", p2.tip, box);
    frag.append(box);
  }
  if (entry.formations.length > 0) {
    const sec = element("div", "journal-bestiary-formations");
    textEl("div", "journal-bestiary-section-label", "WILD FORMATIONS", sec);
    const chips = element("div", "journal-bestiary-formation-list", sec);
    for (const t of entry.formations) textEl("span", "journal-bestiary-formation-chip", t, chips);
    frag.append(sec);
  }
  return frag;
}

function viewSignature(
  view: JournalBestiaryRenderView, filter: BestiaryFilter, activeId: string | null,
): string {
  const rows = view.entries
    .map((e) => `${e.stickerId}:${e.calmed ? 1 : 0}:${e.calms}:${e.image ? 1 : 0}`)
    .join(",");
  return `${filter}|${activeId ?? ""}|${view.calmedCount}/${view.totalCount}|${rows}`;
}

/** Creates Fae's Tactical Strategy Bestiary modal and Stickers-page banner trigger. */
export function createJournalBestiary(options?: JournalBestiaryOptions): JournalBestiaryControl {
  const overlay = element("div", "journal-bestiary-overlay"); overlay.hidden = true;
  const card = element("article", "journal-bestiary-card", overlay); card.tabIndex = -1;
  setAttrs(card, { role: "dialog", "aria-modal": "true", "aria-label": "Strategy Bestiary" });

  const head = element("div", "journal-bestiary-head", card);
  const titleWrap = element("div", "journal-bestiary-title-wrap", head);
  titleWrap.append(makeSvg("journal-bestiary-emblem", "0 0 28 28", EMBLEM_MARKUP));
  textEl("h3", "journal-bestiary-title", "STRATEGY BESTIARY", titleWrap);
  const countPill = element("span", "journal-bestiary-count", titleWrap);
  setAttrs(countPill, { "aria-live": "polite", "aria-atomic": "true" });
  const closeBtn = makeButton("journal-bestiary-close", "Close Strategy Bestiary", "×");
  head.append(closeBtn);

  const filterBar = element("div", "journal-bestiary-filters", card);
  setAttrs(filterBar, { role: "group", "aria-label": "Bestiary filters" });
  const filterButtons = new Map<BestiaryFilter, HTMLButtonElement>();
  for (const item of FILTER_META) {
    const btn = makeButton("journal-bestiary-filter", item.aria, item.label);
    setAttribute(btn, "data-bestiary-filter", item.id);
    filterBar.append(btn); filterButtons.set(item.id, btn);
  }

  const body = element("div", "journal-bestiary-body", card);
  const roster = element("div", "journal-bestiary-roster", body);
  setAttrs(roster, { role: "list", "aria-label": "Bestiary roster" });
  const detail = element("section", "journal-bestiary-detail", body);
  setAttrs(detail, { "aria-live": "polite", "aria-atomic": "true" });

  const footer = element("div", "journal-bestiary-footer", card);
  const pager = element("div", "journal-bestiary-pager", footer);
  const prevBtn = makeButton("journal-bestiary-nav journal-bestiary-prev",
    "Previous bestiary entry", "‹");
  const counter = element("span", "journal-bestiary-counter");
  setAttrs(counter, { "aria-live": "polite", "aria-atomic": "true" });
  const nextBtn = makeButton("journal-bestiary-nav journal-bestiary-next",
    "Next bestiary entry", "›");
  pager.append(prevBtn, counter, nextBtn);
  textEl("span", "journal-bestiary-keys", "←/→ Entry · [/] Filter · Esc Close", footer);

  const banner = makeButton("journal-bestiary-banner", "Open Strategy Bestiary");
  banner.hidden = true;
  const bannerMain = element("span", "journal-bestiary-banner-main", banner);
  bannerMain.append(makeSvg("journal-bestiary-banner-emblem", "0 0 28 28", EMBLEM_MARKUP));
  textEl("span", "journal-bestiary-banner-label", "Strategy Bestiary", bannerMain);
  const bannerRight = element("span", "journal-bestiary-banner-right", banner);
  const bannerCount = element("span", "journal-bestiary-banner-count", bannerRight);
  textEl("span", "journal-bestiary-banner-cta", "Guide ›", bannerRight);

  let openState = false; let activeFilter: BestiaryFilter = "all";
  let activeId: string | null = null; let signature = "";
  let latestView: JournalBestiaryRenderView | undefined;
  let returnFocusEl: HTMLElement | null = null; let openedFromSlot = false;

  const clear = (): void => {
    returnFocusEl = null; openedFromSlot = false;
    if (!openState && overlay.hidden) return;
    openState = false; signature = ""; overlay.hidden = true;
  };

  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const closingId = activeId; const fromSlot = openedFromSlot; const target = returnFocusEl;
    clear(); options?.onVisibilityChange?.(false);
    if (fromSlot && closingId !== null) {
      const slot = overlay.parentElement?.querySelector<HTMLElement>(
        `.journal-stickers .journal-slot[data-sticker="${closingId}"]`,
      );
      if (slot !== undefined && isFocusable(slot)) { slot.focus({ preventScroll: true }); return; }
    }
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };

  const renderModal = (view: JournalBestiaryRenderView, scrollActive = false): void => {
    overlay.hidden = false;
    const filtered = filterEntries(view.entries, activeFilter);
    const current = filtered.find((item) => item.stickerId === activeId) ?? filtered[0] ?? null;
    activeId = current?.stickerId ?? null;
    const nextSig = viewSignature(view, activeFilter, activeId);
    if (nextSig === signature) return;
    signature = nextSig;

    const savedRosterScroll = roster.scrollTop;
    const tally = `${view.calmedCount}/${view.totalCount} Calmed`;
    setText(countPill, `${tally} · ${view.bossesCalmed}/${view.bossesTotal} Bosses`);
    const counts: Record<BestiaryFilter, number> = {
      all: view.totalCount, calmed: view.calmedCount,
      uncalmed: Math.max(0, view.totalCount - view.calmedCount), bosses: view.bossesTotal,
    };
    for (const item of FILTER_META) {
      const btn = filterButtons.get(item.id); if (btn === undefined) continue;
      setText(btn, `${item.label} (${counts[item.id]})`);
      const selected = activeFilter === item.id;
      setAttribute(btn, "aria-pressed", String(selected));
      btn.classList.toggle("is-active", selected);
    }

    roster.replaceChildren(...filtered.map((entry) => {
      const selected = entry.stickerId === activeId;
      const itemBtn = makeButton(
        `journal-bestiary-item${selected ? " is-active" : ""}`,
        entry.calmed ? `${entry.displayName}, calmed` : "Mystery critter",
      );
      setAttrs(itemBtn, {
        role: "listitem", "data-bestiary-id": entry.stickerId, "data-calmed": String(entry.calmed),
        "data-category": entry.category, "aria-current": String(selected),
      });
      const mark = !entry.calmed ? "?" : entry.category === "boss" ? "✦" : "★";
      textEl("span", "journal-bestiary-badge", mark, itemBtn).setAttribute("aria-hidden", "true");
      textEl("span", "journal-bestiary-item-name", entry.displayName, itemBtn);
      itemBtn.addEventListener("click", () => {
        if (activeId === entry.stickerId) return;
        activeId = entry.stickerId; detail.scrollTop = 0; options?.onStep?.();
        if (latestView !== undefined) renderModal(latestView, true);
      });
      return itemBtn;
    }));

    if (current === null) {
      setAttribute(detail, "data-bestiary-mode", "silhouette");
      const msg = "No critters match this filter yet. Keep exploring Cloverhollow!";
      detail.replaceChildren(textEl("p", "journal-bestiary-empty", msg));
      setText(counter, "0 / 0"); prevBtn.disabled = true; nextBtn.disabled = true;
    } else {
      setAttribute(detail, "data-bestiary-mode", current.calmed ? "tactical" : "silhouette");
      detail.replaceChildren(
        current.calmed ? buildTacticalDetail(current) : buildSilhouetteDetail(current),
      );
      setText(counter, `${filtered.indexOf(current) + 1} / ${filtered.length}`);
      prevBtn.disabled = filtered.length < 2; nextBtn.disabled = filtered.length < 2;
    }

    roster.scrollTop = savedRosterScroll;
    if (scrollActive) {
      roster.querySelector<HTMLButtonElement>(".journal-bestiary-item.is-active")
        ?.scrollIntoView?.({ block: "nearest" });
    }
  };

  const stepEntry = (delta: -1 | 1): boolean => {
    if (!openState || latestView === undefined) return false;
    const filtered = filterEntries(latestView.entries, activeFilter);
    if (filtered.length < 2) return false;
    const next = filtered[cycleIndex(
      filtered.findIndex((item) => item.stickerId === activeId), filtered.length, delta,
    )];
    if (next === undefined) return false;
    activeId = next.stickerId; detail.scrollTop = 0;
    renderModal(latestView, true); options?.onStep?.();
    return true;
  };

  const setFilter = (next: BestiaryFilter): void => {
    if (activeFilter === next) return;
    activeFilter = next; detail.scrollTop = 0; roster.scrollTop = 0;
    options?.onFilterChange?.();
    if (openState && latestView !== undefined) renderModal(latestView, true);
  };

  const open: JournalBestiaryControl["open"] = (view, initialStickerId, returnTarget) => {
    if (view === undefined || view.entries.length === 0) return;
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState) {
      returnFocusEl = returnTarget ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      openedFromSlot = returnFocusEl?.matches?.(".journal-slot[data-sticker]") === true;
    }
    latestView = view; activeFilter = "all";
    const has = (id: string | null | undefined): id is string =>
      id != null && view.entries.some((e) => e.stickerId === id);
    if (has(initialStickerId)) activeId = initialStickerId;
    else if (!has(activeId)) {
      const first = view.entries.find((e) => e.calmed) ?? view.entries[0];
      activeId = first?.stickerId ?? null;
    }
    openState = true; signature = ""; detail.scrollTop = 0;
    void preloadPortraitMedallions(); renderModal(view, true);
    const activeItem = activeId === null
      ? null : roster.querySelector<HTMLButtonElement>(`[data-bestiary-id="${activeId}"]`);
    if (activeItem !== null) {
      activeItem.focus({ preventScroll: true }); activeItem.scrollIntoView?.({ block: "nearest" });
    } else card.focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };

  const sync: JournalBestiaryControl["sync"] = (view, anchor) => {
    latestView = view;
    const showBanner = view !== undefined && view.calmedCount > 0;
    banner.hidden = !showBanner;
    if (anchor !== undefined) syncAttachedAfter(anchor, banner, showBanner);
    if (showBanner && view !== undefined) {
      setText(bannerCount, `${view.calmedCount}/${view.totalCount}`);
      const aria = `Open Strategy Bestiary, ${view.calmedCount} of ${view.totalCount} calmed`;
      setAttribute(banner, "aria-label", aria);
    }
    if (!openState || view === undefined) { if (!overlay.hidden) clear(); return; }
    renderModal(view);
  };

  for (const [id, btn] of filterButtons) btn.addEventListener("click", () => setFilter(id));
  prevBtn.addEventListener("click", () => { stepEntry(-1); });
  nextBtn.addEventListener("click", () => { stepEntry(1); });
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });
  banner.addEventListener("click", () =>
    open(latestView, latestView?.entries.find((e) => e.calmed)?.stickerId, banner));
  return {
    overlay, banner, open, sync, close, clear, isOpen: () => openState, stepEntry,
    handleKeydown: (event) => {
      if (!openState) return false;
      const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
      const { key } = event; const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
      const closeKey = key === "x" || key === "X" || key === "b" || key === "B";
      const digitIdx = modalDigitIndex(event, BESTIARY_FILTERS.length);
      if (digitIdx !== -1) {
        const f = BESTIARY_FILTERS[digitIdx];
        if (f !== undefined) {
          stop(); setFilter(f); filterButtons.get(f)?.focus({ preventScroll: true }); return true;
        }
      }
      if (key === "Escape" || (noMod && closeKey)) { stop(); close(); }
      else if (key === "ArrowLeft" || key === "ArrowRight") {
        stop(); stepEntry(key === "ArrowRight" ? 1 : -1);
      } else if (event.code === "BracketLeft" || key === "[") {
        stop(); setFilter(stepBestiaryFilter(activeFilter, -1));
      } else if (event.code === "BracketRight" || key === "]") {
        stop(); setFilter(stepBestiaryFilter(activeFilter, 1));
      } else if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(key)) {
        stop(); applyModalScrollKey([detail, roster], key);
      }
      return true;
    },
  };
}
