import "./journal-bestiary.css";
import { getGentleTiming } from "../platform/game-settings";
import { setAttribute, setText, syncAttachedAfter } from "./dom";
import {
  BESTIARY_FILTER_META, BESTIARY_FILTERS, bestiaryViewSignature, buildBestiaryShell,
  buildTacticalDetail, filterBestiaryEntries, makeButton, setAttrs, stepBestiaryFilter, textEl,
  type JournalBestiaryEntry, type JournalBestiaryRenderView,
} from "./journal-bestiary-card";
import {
  buildSilhouetteDetail, formatBestiaryEncoreBadge, previewBestiaryMatchupOdds,
  type BestiaryEncoreRecord, type BestiaryMatchupOdds,
} from "./journal-bestiary-detail";
import {
  applyModalScrollKey, cycleIndex, isModalActivateKey, isModalDismissKey, modalBracketDelta,
  modalDigitIndex, stepToolbarButtonFocus,
} from "./journal-nav";
import { preloadPortraitMedallions } from "./portrait-medallion";
import type { BestiaryFilter } from "../core";

export {
  BESTIARY_FILTERS, formatBestiaryEncoreBadge, previewBestiaryMatchupOdds, stepBestiaryFilter,
  type BestiaryEncoreRecord, type BestiaryMatchupOdds, type JournalBestiaryEntry,
  type JournalBestiaryRenderView,
};
export type JournalBestiaryOptions = {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onStep?: () => void; onFilterChange?: () => void;
};
export type JournalBestiaryControl = {
  overlay: HTMLDivElement; banner: HTMLButtonElement;
  open: (view: JournalBestiaryRenderView | undefined, initialStickerId?: string,
    returnTarget?: HTMLElement | null) => void;
  sync: (view: JournalBestiaryRenderView | undefined, anchor?: Element) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepEntry: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};
const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

/** Creates Fae's Tactical Strategy Bestiary modal and Stickers-page banner trigger. */
export function createJournalBestiary(options?: JournalBestiaryOptions): JournalBestiaryControl {
  const { overlay, card, countPill, closeBtn, filterButtons, meter, roster, detail, prevBtn,
    counter, nextBtn, banner, bannerCount } = buildBestiaryShell();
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
    const filtered = filterBestiaryEntries(view.entries, activeFilter);
    const current = filtered.find((item) => item.stickerId === activeId) ?? filtered[0] ?? null;
    activeId = current?.stickerId ?? null;
    const gentleTiming = getGentleTiming();
    const nextSig = bestiaryViewSignature(view, activeFilter, activeId, gentleTiming);
    if (nextSig === signature) return;
    signature = nextSig; const savedRosterScroll = roster.scrollTop;
    const tally = `${view.calmedCount}/${view.totalCount} Calmed`;
    setText(countPill, `${tally} · ${view.bossesCalmed}/${view.bossesTotal} Bosses`);
    meter.update(view.calmedCount, view.totalCount, `${view.calmedCount}/${view.totalCount}`);
    const counts: Record<BestiaryFilter, number> = {
      all: view.totalCount, calmed: view.calmedCount,
      uncalmed: Math.max(0, view.totalCount - view.calmedCount), bosses: view.bossesTotal,
    };
    for (const item of BESTIARY_FILTER_META) {
      const btn = filterButtons.get(item.id); if (btn === undefined) continue;
      setText(btn, `${item.label} (${counts[item.id]})`);
      const on = activeFilter === item.id;
      setAttribute(btn, "aria-pressed", String(on)); btn.classList.toggle("is-active", on);
    }
    roster.replaceChildren(...filtered.map((entry) => {
      const selected = entry.stickerId === activeId;
      const itemBtn = makeButton(
        `journal-bestiary-item${selected ? " is-active" : ""}`,
        entry.calmed ? `${entry.displayName}, calmed` : "Mystery critter",
      );
      itemBtn.title = entry.calmed
        ? `${entry.displayName} (Lv ${entry.level ?? 1}) — Calmed`
        : `Mystery ${entry.category === "boss" ? "Mini-Boss" : "Critter"} — ${entry.regionHint}`;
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
    const filtered = filterBestiaryEntries(latestView.entries, activeFilter);
    if (filtered.length < 2) return false;
    const idx = filtered.findIndex((item) => item.stickerId === activeId);
    const next = filtered[cycleIndex(idx, filtered.length, delta)];
    if (next === undefined) return false;
    activeId = next.stickerId; detail.scrollTop = 0; renderModal(latestView, true);
    options?.onStep?.(); return true;
  };
  const jumpEntry = (edge: "first" | "last"): boolean => {
    const vis = latestView ? filterBestiaryEntries(latestView.entries, activeFilter) : [];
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
    latestView = view; const showBanner = view !== undefined && view.calmedCount > 0;
    banner.hidden = !showBanner;
    if (anchor !== undefined) syncAttachedAfter(anchor, banner, showBanner);
    if (showBanner && view !== undefined) {
      setText(bannerCount, `${view.calmedCount}/${view.totalCount}`);
      setAttribute(banner, "aria-label",
        `Open Strategy Bestiary, ${view.calmedCount} of ${view.totalCount} calmed`);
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
      if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
      const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
      const { key, code } = event; const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
      const digitIdx = modalDigitIndex(event, BESTIARY_FILTERS.length);
      const pickedFilter = digitIdx === -1 ? undefined : BESTIARY_FILTERS[digitIdx];
      if (pickedFilter !== undefined) {
        stop(); setFilter(pickedFilter);
        filterButtons.get(pickedFilter)?.focus({ preventScroll: true }); return true;
      }
      const active = document.activeElement; const bDelta = modalBracketDelta(event);
      if (isModalDismissKey(event)) { stop(); close(); }
      else if (isModalActivateKey(event) &&
        active instanceof HTMLButtonElement && card.contains(active)) { stop(); active.click(); }
      else if (stepToolbarButtonFocus([...filterButtons.values()], active, key)) { stop(); }
      else if (noMod && (key === "ArrowLeft" || key === "ArrowRight")) {
        stop(); stepEntry(key === "ArrowRight" ? 1 : -1);
      } else if (noMod && !event.repeat && !event.shiftKey && (key === "Home" || key === "End")) {
        stop();
        if (!jumpEntry(key === "Home" ? "first" : "last"))
          applyModalScrollKey([detail, roster], key);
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
