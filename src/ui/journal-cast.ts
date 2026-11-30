import "./journal-cast.css";
import { element, setAttribute, setText } from "./dom";
import { buildCastDetail, CAST_EXPRESSION_ORDER, formatVoiceAuditionStatus, HEADER_CAST_MARKUP,
  makeBtn, makeSvg, setAttrs, textEl } from "./journal-cast-voice";
import { createJournalMeterBar } from "./journal-meter-bar";
import { applyModalScrollKey, cycleIndex, isModalActivateKey, isModalDismissKey,
  modalBracketDelta, modalDigitIndex, stepToolbarButtonFocus } from "./journal-nav";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { PortraitExpression } from "./portraits";
import type { CastDirectorySummary, CastEntryId, CastGroup,
  CastYearbookEntry } from "../core/cast-directory";
import { auditionCharacterVoice } from "../platform/voice-audition";
export { CAST_EXPRESSION_ORDER, HEADER_CAST_MARKUP };
export type CastFilter = "all" | CastGroup;
export type JournalCastOptions = {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onStep?: () => void; onFilterChange?: () => void;
};
export type JournalCastModal = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (summary: CastDirectorySummary | undefined, returnTarget?: HTMLElement | null) => void;
  sync: (summary: CastDirectorySummary | undefined) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};
export const CAST_FILTERS: readonly CastFilter[] = ["all", "party", "town", "leaders"];
const FILTER_META: readonly { id: CastFilter; label: string; aria: string }[] = [
  { id: "all", label: "All · 22", aria: "Show all 22 cast members" },
  { id: "party", label: "Party & Family", aria: "Show Party and Family" },
  { id: "town", label: "Town & Valley", aria: "Show Town and Valley friends" },
  { id: "leaders", label: "Valley Leaders", aria: "Show Valley Leaders" },
];
const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;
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
const castSignature = (
  s: CastDirectorySummary, f: CastFilter, id: CastEntryId | null, expr: PortraitExpression,
): string => `${f}|${id ?? ""}|${expr}|${s.metCount}/${s.totalCount}|` +
  s.entries.map((e) => `${e.id}:${e.met ? 1 : 0}:${e.statusLabel}`).join(",");
/** Creates Fae's illustrated 22-character Cast Yearbook & 5-expression viewer modal. */
export function createJournalCastYearbook(options?: JournalCastOptions): JournalCastModal {
  const overlay = element("div", "journal-cast-overlay"); overlay.hidden = true;
  const card = element("article", "journal-cast-card", overlay); card.tabIndex = -1;
  setAttrs(card, { role: "dialog", "aria-modal": "true", "aria-label": "Cast Yearbook" });
  const head = element("div", "journal-cast-head", card);
  const titleWrap = element("div", "journal-cast-title-wrap", head);
  titleWrap.append(makeSvg("journal-cast-emblem", "0 0 32 32", HEADER_CAST_MARKUP));
  textEl("h3", "journal-cast-title", "CAST YEARBOOK", titleWrap);
  const countPill = element("span", "journal-cast-count", titleWrap);
  setAttrs(countPill, { "aria-live": "polite", "aria-atomic": "true" });
  const closeBtn = makeBtn("journal-cast-close", "Close Cast Yearbook", "×");
  head.append(closeBtn);
  const filterBar = element("div", "journal-cast-filters", card);
  setAttrs(filterBar, { role: "group", "aria-label": "Cast Yearbook filters" });
  const filterButtons = new Map<CastFilter, HTMLButtonElement>();
  for (const item of FILTER_META) {
    const btn = makeBtn("journal-cast-filter", item.aria, item.label);
    setAttribute(btn, "data-cast-filter", item.id);
    filterBar.append(btn); filterButtons.set(item.id, btn);
  }
  const meter = createJournalMeterBar(filterBar, "sky", "Cloverhollow neighbors met");
  const body = element("div", "journal-cast-body", card);
  const roster = element("div", "journal-cast-roster", body);
  setAttrs(roster, { role: "list", "aria-label": "Cast roster" });
  const detail = element("section", "journal-cast-detail", body);
  setAttrs(detail, { "aria-live": "polite", "aria-atomic": "true" });
  const footer = element("div", "journal-cast-footer", card);
  const pager = element("div", "journal-cast-pager", footer);
  const prevBtn = makeBtn("journal-cast-nav journal-cast-prev", "Previous cast member", "‹");
  const counter = element("span", "journal-cast-counter");
  setAttrs(counter, { "aria-live": "polite", "aria-atomic": "true" });
  const nextBtn = makeBtn("journal-cast-nav journal-cast-next", "Next cast member", "›");
  pager.append(prevBtn, counter, nextBtn);
  const footerKeys = "←/→ Cast · [/] Filter · 1–5 Mood · V Voice · Esc Close";
  textEl("span", "journal-cast-keys", footerKeys, footer);
  const treasuresBtn = makeBtn("journal-cast-btn", "Open Cast Yearbook", "☺ Cast");
  treasuresBtn.hidden = true;
  let openState = false, activeFilter: CastFilter = "all", activeId: CastEntryId | null = null;
  let activeExpr: PortraitExpression = "neutral", lastSig = "", playingVoice = false;
  let latestSummary: CastDirectorySummary | undefined, returnFocusEl: HTMLElement | null = null;
  let voiceStatus = "", voiceTimer: ReturnType<typeof setTimeout> | null = null;
  const stopVoicePulse = (clearStatus = false): void => {
    if (voiceTimer !== null) { clearTimeout(voiceTimer); voiceTimer = null; }
    playingVoice = false;
    detail.querySelector<HTMLButtonElement>(".journal-cast-voice-btn")
      ?.classList.remove("is-speaking");
    if (!clearStatus) return;
    voiceStatus = "";
    const statusEl = detail.querySelector<HTMLElement>(".journal-cast-voice-status");
    if (statusEl !== null) setText(statusEl, "");
  };
  const auditionCurrentVoice = (): boolean => {
    if (!openState || latestSummary === undefined) return false;
    const current = latestSummary.entries.find((e) => e.id === activeId);
    if (current === undefined || !current.met || current.portraitId === null) return false;
    stopVoicePulse(false);
    auditionCharacterVoice(current.displayName, activeExpr);
    playingVoice = true;
    voiceStatus = formatVoiceAuditionStatus(current.displayName, activeExpr);
    detail.querySelector<HTMLButtonElement>(".journal-cast-voice-btn")
      ?.classList.add("is-speaking");
    const statusEl = detail.querySelector<HTMLElement>(".journal-cast-voice-status");
    if (statusEl !== null) setText(statusEl, voiceStatus);
    voiceTimer = setTimeout(() => { stopVoicePulse(false); }, 460);
    return true;
  };
  const clear = (): void => {
    stopVoicePulse(true); returnFocusEl = null;
    if (!openState && overlay.hidden) return;
    openState = false; lastSig = ""; overlay.hidden = true;
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };
  const selectExpression = (nextExpr: PortraitExpression, restoreExprFocus = false): void => {
    if (!openState || latestSummary === undefined) return;
    const cur = latestSummary.entries.find((e) => e.id === activeId);
    if (cur === undefined || !cur.met || nextExpr === activeExpr) return;
    stopVoicePulse(true); activeExpr = nextExpr;
    options?.onStep?.(); renderModal(latestSummary, false);
    if (restoreExprFocus) detail.querySelector<HTMLButtonElement>(`[data-cast-expr="${nextExpr}"]`)
      ?.focus({ preventScroll: true });
  };
  const renderModal = (summary: CastDirectorySummary, scrollActive = false): void => {
    overlay.hidden = false;
    const filtered = filterCast(summary.entries, activeFilter);
    const current = filtered.find((e) => e.id === activeId) ?? filtered[0] ?? null;
    activeId = current?.id ?? null;
    const nextSig = castSignature(summary, activeFilter, activeId, activeExpr);
    if (nextSig === lastSig) return;
    lastSig = nextSig;
    meter.update(summary.metCount, summary.totalCount, `${summary.metCount}/${summary.totalCount}`);
    const savedScroll = roster.scrollTop;
    countPill.classList.toggle("is-complete", summary.complete);
    setText(countPill, summary.complete
      ? `★ ${summary.metCount}/${summary.totalCount} ALL FRIENDS!`
      : `${summary.metCount}/${summary.totalCount} Met`);
    for (const [id, btn] of filterButtons) {
      const sel = activeFilter === id;
      setAttribute(btn, "aria-pressed", String(sel)); btn.classList.toggle("is-active", sel);
    }
    const buildRosterItem = (entry: CastYearbookEntry): HTMLButtonElement => {
      const sel = entry.id === activeId;
      const btn = makeBtn(`journal-cast-item${sel ? " is-active" : ""}`,
        entry.met ? `${entry.displayName}, ${entry.statusLabel}` : "Unmet friend");
      btn.title = entry.met ? `${entry.displayName} — ${entry.role}`
        : `Unmet neighbor (${entry.homeArea})`;
      setAttrs(btn, {
        role: "listitem", "data-cast-id": entry.id, "data-met": String(entry.met),
        "data-cast-group": entry.group, "aria-current": String(sel),
      });
      if (entry.met && entry.portraitId !== null)
        btn.append(createPortraitMedallion(entry.portraitId, "neutral",
          { size: 26, className: "journal-cast-thumb", accent: entry.accent }));
      else textEl("span", "journal-cast-thumb-mystery", "?", btn, true);
      textEl("span", "journal-cast-item-name", entry.displayName, btn);
      textEl("span", "journal-cast-mark", rosterMark(entry), btn, true);
      btn.addEventListener("click", () => {
        if (activeId === entry.id) return;
        stopVoicePulse(true); activeId = entry.id; detail.scrollTop = 0; options?.onStep?.();
        if (latestSummary !== undefined) renderModal(latestSummary, true);
      });
      return btn;
    };
    roster.replaceChildren(...filtered.map(buildRosterItem));
    if (current !== null) {
      setAttribute(detail, "data-cast-mode", current.met ? "met" : "unmet");
      detail.replaceChildren(buildCastDetail(current, activeExpr, {
        onSelectExpr: (expr) => selectExpression(expr, true),
        onAuditionVoice: () => { auditionCurrentVoice(); }, playingVoice, voiceStatus,
      }));
      setText(counter, `${filtered.indexOf(current) + 1} / ${filtered.length}`);
      prevBtn.disabled = filtered.length < 2; nextBtn.disabled = filtered.length < 2;
    }
    roster.scrollTop = savedScroll;
    if (scrollActive) {
      roster.querySelector<HTMLButtonElement>(".journal-cast-item.is-active")
        ?.scrollIntoView?.({ block: "nearest" });
    }
  };

  const stepEntry = (delta: -1 | 1): boolean => {
    if (!openState || latestSummary === undefined) return false;
    const filtered = filterCast(latestSummary.entries, activeFilter);
    if (filtered.length < 2) return false;
    const cur = filtered.findIndex((e) => e.id === activeId);
    const next = filtered[cycleIndex(cur === -1 ? 0 : cur, filtered.length, delta)];
    if (next === undefined) return false;
    stopVoicePulse(true);
    activeId = next.id; detail.scrollTop = 0; renderModal(latestSummary, true); options?.onStep?.();
    return true;
  };
  const jumpEntry = (edge: "first" | "last"): boolean => {
    const vis = latestSummary ? filterCast(latestSummary.entries, activeFilter) : [];
    if (!openState || latestSummary === undefined || vis.length < 2) return false;
    const target = edge === "first" ? vis[0] : vis[vis.length - 1];
    if (target === undefined || target.id === activeId) return false;
    stopVoicePulse(true); activeId = target.id; detail.scrollTop = 0;
    renderModal(latestSummary, true); options?.onStep?.();
    const item = roster.querySelector<HTMLButtonElement>(`[data-cast-id="${target.id}"]`);
    item?.focus({ preventScroll: true }); item?.scrollIntoView?.({ block: "nearest" });
    return true;
  };
  const setFilter = (next: CastFilter): void => {
    if (activeFilter === next) return;
    stopVoicePulse(true);
    activeFilter = next; detail.scrollTop = 0; roster.scrollTop = 0; options?.onFilterChange?.();
    if (openState && latestSummary !== undefined) renderModal(latestSummary, true);
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false; setFilter(stepCastFilter(activeFilter, delta)); return true;
  };
  const sync = (summary: CastDirectorySummary | undefined): void => {
    latestSummary = summary;
    if (summary === undefined) { treasuresBtn.hidden = true; if (openState) clear(); return; }
    treasuresBtn.hidden = false; treasuresBtn.classList.toggle("is-complete", summary.complete);
    setText(treasuresBtn, summary.metCount > 0
      ? `☺ Cast · ${summary.metCount}/${summary.totalCount}` : "☺ Cast");
    setAttribute(treasuresBtn, "aria-label",
      `Open Cast Yearbook, ${summary.metCount} of ${summary.totalCount} friends met`);
    if (!openState) { if (!overlay.hidden) clear(); return; }
    renderModal(summary);
  };
  const open = (s: CastDirectorySummary | undefined, target?: HTMLElement | null): void => {
    if (s === undefined || s.entries.length === 0) return;
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState)
      returnFocusEl = target ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    stopVoicePulse(true);
    latestSummary = s; activeFilter = "all"; activeExpr = "neutral";
    activeId = s.entries.find((e) => e.met)?.id ?? s.entries[0]?.id ?? null;
    openState = true; lastSig = ""; detail.scrollTop = 0;
    void preloadPortraitMedallions(); renderModal(s, true);
    const el = activeId ? roster.querySelector<HTMLButtonElement>(`[data-cast-id="${activeId}"]`)
      : null;
    (el ?? card).focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };
  for (const [id, btn] of filterButtons) btn.addEventListener("click", () => setFilter(id));
  prevBtn.addEventListener("click", () => stepEntry(-1));
  nextBtn.addEventListener("click", () => stepEntry(1)); closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const { key, code } = event; const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    const active = document.activeElement; const bDelta = modalBracketDelta(event);
    const exprIdx = modalDigitIndex(event, CAST_EXPRESSION_ORDER.length);
    if (isModalDismissKey(event)) { stop(); close(); }
    else if (isModalActivateKey(event) &&
      active instanceof HTMLButtonElement && card.contains(active)) { stop(); active.click(); }
    else if (noMod && !event.repeat && (code === "KeyV" || key === "v" || key === "V")) {
      stop(); auditionCurrentVoice();
    } else if (exprIdx !== -1) {
      const expr = CAST_EXPRESSION_ORDER[exprIdx];
      if (expr !== undefined) { stop(); selectExpression(expr.id); }
    } else if (stepToolbarButtonFocus([...filterButtons.values()], active, key)) { stop(); }
    else if (noMod && (key === "ArrowLeft" || key === "ArrowRight")) {
      stop(); stepEntry(key === "ArrowRight" ? 1 : -1);
    } else if (noMod && !event.repeat && !event.shiftKey && (key === "Home" || key === "End")) {
      stop();
      if (!jumpEntry(key === "Home" ? "first" : "last")) applyModalScrollKey([detail, roster], key);
    } else if (bDelta !== 0) { stop(); stepTab(bDelta);
    } else if (event.repeat && noMod && (key === "[" || key === "]" ||
      code === "BracketLeft" || code === "BracketRight")) { stop(); return true;
    } else if (noMod && ["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(key)) {
      stop(); applyModalScrollKey([detail, roster], key);
    }
    return true;
  };
  return { overlay, treasuresBtn, open, sync, close, clear, isOpen: () => openState, stepTab,
    handleKeydown };
}
