import "./journal-bestiary.css";
import { getGentleTiming } from "../platform/game-settings";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute, setText, syncAttachedAfter } from "./dom";
import {
  BESTIARY_EMBLEM_MARKUP, buildSilhouetteDetail, buildTacticalHeaderCopy, buildTacticalSections,
  createSilhouetteSvg, formatBestiaryEncoreBadge, makeBestiarySvg, previewBestiaryMatchupOdds,
  type BestiaryEncoreRecord, type BestiaryMatchupOdds,
} from "./journal-bestiary-detail";
import {
  applyModalScrollKey, cycleIndex, isModalActivateKey, isModalDismissKey, modalBracketDelta,
  modalDigitIndex,
} from "./journal-nav";
import {
  createPortraitMedallion, encoreBossPortraitCast, preloadPortraitMedallions,
} from "./portrait-medallion";
import type { BestiaryEntry, BestiaryFilter, BestiarySummary } from "../core";

export {
  formatBestiaryEncoreBadge, previewBestiaryMatchupOdds,
  type BestiaryEncoreRecord, type BestiaryMatchupOdds,
};

export type JournalBestiaryEntry = BestiaryEntry & { image: AtlasImage | null };
export type JournalBestiaryRenderView = Omit<BestiarySummary, "entries"> & {
  entries: JournalBestiaryEntry[]; equippedBadgeIds?: readonly string[];
  encoreUnlocked?: boolean; encoreByCritter?: Readonly<Record<string, BestiaryEncoreRecord>>;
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

function filterEntries(entries: readonly JournalBestiaryEntry[], filter: BestiaryFilter) {
  if (filter === "all") return [...entries];
  if (filter === "calmed") return entries.filter((e) => e.calmed);
  if (filter === "uncalmed") return entries.filter((e) => !e.calmed);
  return entries.filter((e) => e.category === "boss");
}

function setAttrs(node: Element, pairs: Record<string, string>): void {
  for (const [k, v] of Object.entries(pairs)) setAttribute(node, k, v);
}
function makeButton(className: string, ariaLabel: string, text = ""): HTMLButtonElement {
  const btn = element("button", className); btn.type = "button";
  btn.setAttribute("aria-label", ariaLabel); if (text !== "") btn.textContent = text;
  return btn;
}
function textEl<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, text: string, parent?: Element,
): HTMLElementTagNameMap[K] {
  const node = element(tag, className, parent); node.textContent = text; return node;
}
const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

function buildTacticalDetail(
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
  const encoreBadge = formatBestiaryEncoreBadge(
    view.encoreByCritter?.[entry.critterId], view.encoreUnlocked === true,
  );
  head.append(buildTacticalHeaderCopy(entry, encoreBadge));
  const odds = previewBestiaryMatchupOdds(
    entry.level ?? 1, view.equippedBadgeIds ?? [], gentleTiming,
  );
  frag.append(head, buildTacticalSections(entry, odds));
  return frag;
}

function viewSignature(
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

/** Creates Fae's Tactical Strategy Bestiary modal and Stickers-page banner trigger. */
export function createJournalBestiary(options?: JournalBestiaryOptions): JournalBestiaryControl {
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
  bannerMain.append(
    makeBestiarySvg("journal-bestiary-banner-emblem", "0 0 28 28", BESTIARY_EMBLEM_MARKUP),
  );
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
      const sel = `.journal-stickers .journal-slot[data-sticker="${closingId}"]`;
      const slot = overlay.parentElement?.querySelector<HTMLElement>(sel);
      if (slot !== undefined && isFocusable(slot)) { slot.focus({ preventScroll: true }); return; }
    }
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };
  const renderModal = (view: JournalBestiaryRenderView, scrollActive = false): void => {
    overlay.hidden = false;
    const filtered = filterEntries(view.entries, activeFilter);
    const current = filtered.find((item) => item.stickerId === activeId) ?? filtered[0] ?? null;
    activeId = current?.stickerId ?? null;
    const gentleTiming = getGentleTiming();
    const nextSig = viewSignature(view, activeFilter, activeId, gentleTiming);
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
      detail.replaceChildren(current.calmed
        ? buildTacticalDetail(current, view, gentleTiming) : buildSilhouetteDetail(current));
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
    const idx = filtered.findIndex((item) => item.stickerId === activeId);
    const next = filtered[cycleIndex(idx, filtered.length, delta)];
    if (next === undefined) return false;
    activeId = next.stickerId; detail.scrollTop = 0; renderModal(latestView, true);
    options?.onStep?.(); return true;
  };
  const jumpEntry = (edge: "first" | "last"): boolean => {
    const vis = latestView ? filterEntries(latestView.entries, activeFilter) : [];
    if (!openState || latestView === undefined || vis.length < 2) return false;
    const target = edge === "first" ? vis[0] : vis[vis.length - 1];
    if (target === undefined || target.stickerId === activeId) return false;
    activeId = target.stickerId; detail.scrollTop = 0; renderModal(latestView, true);
    options?.onStep?.();
    const el = roster.querySelector<HTMLButtonElement>(`[data-bestiary-id="${target.stickerId}"]`);
    el?.focus({ preventScroll: true }); el?.scrollIntoView?.({ block: "nearest" });
    return true;
  };
  const setFilter = (next: BestiaryFilter): void => {
    if (activeFilter === next) return;
    activeFilter = next; detail.scrollTop = 0; roster.scrollTop = 0; options?.onFilterChange?.();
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
    else if (!has(activeId))
      activeId = (view.entries.find((e) => e.calmed) ?? view.entries[0])?.stickerId ?? null;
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
  prevBtn.addEventListener("click", () => stepEntry(-1));
  nextBtn.addEventListener("click", () => stepEntry(1)); closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });
  banner.addEventListener("click", () =>
    open(latestView, latestView?.entries.find((e) => e.calmed)?.stickerId, banner));
  return {
    overlay, banner, open, sync, close, clear, isOpen: () => openState, stepEntry,
    handleKeydown: (event) => {
      if (!openState) return false;
      const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
      const { key, code } = event; const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
      const digitIdx = modalDigitIndex(event, BESTIARY_FILTERS.length);
      if (digitIdx !== -1) {
        const f = BESTIARY_FILTERS[digitIdx];
        if (f !== undefined) {
          stop(); setFilter(f); filterButtons.get(f)?.focus({ preventScroll: true }); return true;
        }
      }
      const active = document.activeElement; const bDelta = modalBracketDelta(event);
      if (isModalDismissKey(event)) { stop(); close(); }
      else if (isModalActivateKey(event) &&
        active instanceof HTMLButtonElement && card.contains(active)) { stop(); active.click(); }
      else if (noMod && (key === "ArrowLeft" || key === "ArrowRight")) {
        stop(); stepEntry(key === "ArrowRight" ? 1 : -1);
      } else if (noMod && !event.repeat && !event.shiftKey && (key === "Home" || key === "End")) {
        stop();
        if (!jumpEntry(key === "Home" ? "first" : "last")) {
          applyModalScrollKey([detail, roster], key);
        }
      } else if (bDelta !== 0) {
        stop(); setFilter(stepBestiaryFilter(activeFilter, bDelta));
      } else if (event.repeat && noMod && (key === "[" || key === "]" ||
        code === "BracketLeft" || code === "BracketRight")) { stop(); return true;
      } else if (noMod && ["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(key)) {
        stop(); applyModalScrollKey([detail, roster], key);
      }
      return true;
    },
  };
}
