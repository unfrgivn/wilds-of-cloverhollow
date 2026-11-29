import "./journal-cast.css";
import { element, setAttribute, setText } from "./dom";
import { applyModalScrollKey, cycleIndex } from "./journal-nav";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { PortraitExpression } from "./portraits";
import type {
  CastDirectorySummary, CastEntryId, CastGroup, CastYearbookEntry,
} from "../core/cast-directory";

const SVG_NS = "http://www.w3.org/2000/svg";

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
export const CAST_EXPRESSION_ORDER: readonly {
  id: PortraitExpression; label: string; key: string;
}[] = [
  { id: "neutral", label: "Neutral", key: "1" }, { id: "happy", label: "Happy", key: "2" },
  { id: "surprised", label: "Surprised", key: "3" },
  { id: "determined", label: "Determined", key: "4" },
  { id: "worried", label: "Worried", key: "5" },
];
const GROUP_LABELS: Readonly<Record<CastGroup, string>> = {
  party: "Party & Family", town: "Town & Valley", leaders: "Valley Leaders",
};

/** Hand-inked #47321f inline SVG storybook portrait-frame-and-heart emblem (zero <text>). */
export const HEADER_CAST_MARKUP =
  '<rect x="4.5" y="4.5" width="21" height="23" rx="4" fill="#f7e3b6" ' +
  'stroke="#47321f" stroke-width="1.8" stroke-linejoin="round"/>' +
  '<rect x="7.5" y="7.5" width="15" height="14" rx="2.5" fill="#fffaf0" ' +
  'stroke="#47321f" stroke-width="1.35"/>' +
  '<circle cx="15" cy="12.6" r="2.7" fill="#f3b896" stroke="#47321f" stroke-width="1.2"/>' +
  '<path d="M 10.6 20.6 C 11 17.2 13 16 15 16 C 17 16 19 17.2 19.4 20.6 Z" ' +
  'fill="#93c485" stroke="#47321f" stroke-width="1.2" stroke-linejoin="round"/>' +
  '<path d="M 9.6 24.4 H 18.6" stroke="#7e6143" stroke-width="1.2" stroke-linecap="round"/>' +
  '<path d="M 23.4 27.6 C 23.4 27.6 18.2 24.2 18.2 20.7 C 18.2 18.9 19.6 17.8 21.1 17.8 ' +
  'C 22.2 17.8 23 18.4 23.4 19.3 C 23.8 18.4 24.6 17.8 25.7 17.8 C 27.2 17.8 28.6 18.9 ' +
  '28.6 20.7 C 28.6 24.2 23.4 27.6 23.4 27.6 Z" ' +
  'fill="#eb7c94" stroke="#47321f" stroke-width="1.35" stroke-linejoin="round"/>' +
  '<path d="M 6.2 2.4 L 7 4.2 L 8.8 5 L 7 5.8 L 6.2 7.6 L 5.4 5.8 L 3.6 5 L 5.4 4.2 Z" ' +
  'fill="#f6cf4f" stroke="#47321f" stroke-width="0.95" stroke-linejoin="round"/>';

const SILHOUETTE_MARKUP =
  '<circle cx="32" cy="24" r="10.5" fill="#523a25" stroke="#47321f" stroke-width="2"/>' +
  '<path d="M 14 54 C 15 41 22 36 32 36 C 42 36 49 41 50 54 Z" ' +
  'fill="#523a25" stroke="#47321f" stroke-width="2" stroke-linejoin="round"/>' +
  '<path d="M 28.5 22.5 C 28.5 18.6 35.5 18.6 35.5 22.2 C 35.5 24.8 32 25.2 32 28.2" ' +
  'fill="none" stroke="#fff6d6" stroke-width="2.8" stroke-linecap="round"/>' +
  '<circle cx="32" cy="32.4" r="1.8" fill="#fff6d6"/>' +
  '<path d="M 12 15 L 13.3 18 L 16.3 19.3 L 13.3 20.6 L 12 23.6 L 10.7 20.6 L 7.7 19.3 ' +
  'L 10.7 18 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="0.9"/>' +
  '<path d="M 52 13 L 53 15.3 L 55.3 16.3 L 53 17.3 L 52 19.6 L 51 17.3 L 48.7 16.3 ' +
  'L 51 15.3 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="0.8"/>';

const setAttrs = (node: Element, pairs: Record<string, string>): void => {
  for (const [k, v] of Object.entries(pairs)) setAttribute(node, k, v);
};
const makeSvg = (cls: string, viewBox: string, markup: string): SVGSVGElement => {
  const svg = document.createElementNS(SVG_NS, "svg");
  setAttrs(svg, { class: cls, viewBox, "aria-hidden": "true" }); svg.innerHTML = markup; return svg;
};
const makeBtn = (cls: string, aria: string, text = ""): HTMLButtonElement => {
  const btn = element("button", cls);
  btn.type = "button"; btn.setAttribute("aria-label", aria);
  if (text !== "") btn.textContent = text; return btn;
};
function textEl<K extends keyof HTMLElementTagNameMap>(
  tag: K, cls: string, text: string, parent?: Element, hidden = false,
): HTMLElementTagNameMap[K] {
  const node = element(tag, cls, parent); node.textContent = text;
  if (hidden) node.setAttribute("aria-hidden", "true"); return node;
}
const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

/** Steps across Cast Yearbook filter tabs with wrap-around. */
export function stepCastFilter(current: CastFilter, delta: -1 | 1): CastFilter {
  const idx = CAST_FILTERS.indexOf(current);
  return CAST_FILTERS[cycleIndex(idx === -1 ? 0 : idx, CAST_FILTERS.length, delta)] ?? "all";
}
const filterCast = (entries: readonly CastYearbookEntry[], f: CastFilter): CastYearbookEntry[] =>
  f === "all" ? [...entries] : entries.filter((entry) => entry.group === f);
const rosterMark = (e: CastYearbookEntry): string =>
  !e.met ? "?" : e.statusLabel.includes("★") ? "★" : e.group === "party" ? "♥" : "✦";
const castSignature = (
  s: CastDirectorySummary, f: CastFilter, id: CastEntryId | null, expr: PortraitExpression,
): string => `${f}|${id ?? ""}|${expr}|${s.metCount}/${s.totalCount}|` +
  s.entries.map((e) => `${e.id}:${e.met ? 1 : 0}:${e.statusLabel}`).join(",");

function buildDetailPane(
  entry: CastYearbookEntry, activeExpr: PortraitExpression,
  onSelectExpr: (expr: PortraitExpression) => void,
): DocumentFragment {
  const frag = document.createDocumentFragment();
  const head = element("div", "journal-cast-detail-head");
  const frame = element("div", `journal-cast-hero-frame${entry.met ? "" : " is-unmet"}`, head);
  if (entry.met && entry.portraitId !== null) {
    const label = CAST_EXPRESSION_ORDER.find((i) => i.id === activeExpr)?.label ?? activeExpr;
    const hero = createPortraitMedallion(entry.portraitId, activeExpr, {
      size: 84, className: "journal-cast-hero", accent: entry.accent,
    });
    hero.removeAttribute("aria-hidden");
    setAttrs(hero, { role: "img", "aria-label": `${entry.displayName}, ${label} expression` });
    frame.append(hero);
  } else frame.append(makeSvg("journal-cast-silhouette", "0 0 64 64", SILHOUETTE_MARKUP));

  const copy = element("div", "journal-cast-detail-copy", head);
  const titleRow = element("div", "journal-cast-title-row", copy);
  textEl("h4", "journal-cast-name", entry.displayName, titleRow);
  const pillCls = entry.statusLabel.includes("★") ? "is-star"
    : entry.met ? `is-${entry.group}` : "is-unmet";
  textEl("span", `journal-cast-pill ${pillCls}`, entry.statusLabel, titleRow);
  const metaRow = element("div", "journal-cast-meta-row", copy);
  textEl("span", "journal-cast-role", entry.role, metaRow);
  textEl("span", "journal-cast-area", `✦ ${entry.homeArea}`, metaRow);
  textEl("span", "journal-cast-group-tag", GROUP_LABELS[entry.group], copy);
  frag.append(head);

  if (entry.met && entry.portraitId !== null) {
    const sec = element("div", "journal-cast-expr-section");
    textEl("div", "journal-cast-section-label", "PORTRAIT EXPRESSIONS (1–5)", sec);
    const bar = element("div", "journal-cast-expr-bar", sec);
    setAttrs(bar, { role: "radiogroup", "aria-label": "Portrait expression" });
    for (const item of CAST_EXPRESSION_ORDER) {
      const sel = item.id === activeExpr;
      const btn = makeBtn(
        `journal-cast-expr-btn${sel ? " is-active" : ""}`,
        `${item.label} expression (key ${item.key})`,
      );
      setAttrs(btn, { role: "radio", "aria-checked": String(sel), "data-cast-expr": item.id });
      textEl("span", "journal-cast-expr-key", item.key, btn).setAttribute("aria-hidden", "true");
      textEl("span", "journal-cast-expr-label", item.label, btn);
      btn.addEventListener("click", () => onSelectExpr(item.id));
      bar.append(btn);
    }
    frag.append(sec);
  }
  const bioBox = element("div", `journal-cast-bio-box${entry.met ? "" : " is-unmet"}`);
  const bioHead = entry.met ? "YEARBOOK NOTE" : "WHERE TO MEET";
  textEl("div", "journal-cast-section-label", bioHead, bioBox);
  textEl("p", "journal-cast-bio", entry.bio, bioBox);
  frag.append(bioBox);
  return frag;
}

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
  textEl("span", "journal-cast-keys", "←/→ Cast · [/] Filter · 1–5 Mood · Esc Close", footer);
  const treasuresBtn = makeBtn("journal-cast-btn", "Open Cast Yearbook", "☺ Cast");
  treasuresBtn.hidden = true;

  let openState = false; let activeFilter: CastFilter = "all";
  let activeId: CastEntryId | null = null; let activeExpr: PortraitExpression = "neutral";
  let lastSig = ""; let latestSummary: CastDirectorySummary | undefined;
  let returnFocusEl: HTMLElement | null = null;

  const clear = (): void => {
    returnFocusEl = null;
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
    activeExpr = nextExpr; options?.onStep?.(); renderModal(latestSummary, false);
    if (restoreExprFocus) {
      detail.querySelector<HTMLButtonElement>(`[data-cast-expr="${nextExpr}"]`)
        ?.focus({ preventScroll: true });
    }
  };
  const renderModal = (summary: CastDirectorySummary, scrollActive = false): void => {
    overlay.hidden = false;
    const filtered = filterCast(summary.entries, activeFilter);
    const current = filtered.find((e) => e.id === activeId) ?? filtered[0] ?? null;
    activeId = current?.id ?? null;
    const nextSig = castSignature(summary, activeFilter, activeId, activeExpr);
    if (nextSig === lastSig) return;
    lastSig = nextSig;

    const savedScroll = roster.scrollTop;
    countPill.classList.toggle("is-complete", summary.complete);
    setText(countPill, summary.complete
      ? `★ ${summary.metCount}/${summary.totalCount} ALL FRIENDS!`
      : `${summary.metCount}/${summary.totalCount} Met`);
    for (const [id, btn] of filterButtons) {
      const sel = activeFilter === id;
      setAttribute(btn, "aria-pressed", String(sel)); btn.classList.toggle("is-active", sel);
    }
    const has = (entry: CastYearbookEntry): HTMLButtonElement => {
      const sel = entry.id === activeId;
      const btn = makeBtn(
        `journal-cast-item${sel ? " is-active" : ""}`,
        entry.met ? `${entry.displayName}, ${entry.statusLabel}` : "Unmet friend",
      );
      setAttrs(btn, {
        role: "listitem", "data-cast-id": entry.id, "data-met": String(entry.met),
        "data-cast-group": entry.group, "aria-current": String(sel),
      });
      if (entry.met && entry.portraitId !== null)
        btn.append(createPortraitMedallion(entry.portraitId, "neutral", {
          size: 26, className: "journal-cast-thumb", accent: entry.accent,
        }));
      else textEl("span", "journal-cast-thumb-mystery", "?", btn, true);
      textEl("span", "journal-cast-item-name", entry.displayName, btn);
      textEl("span", "journal-cast-mark", rosterMark(entry), btn, true);
      btn.addEventListener("click", () => {
        if (activeId === entry.id) return;
        activeId = entry.id; detail.scrollTop = 0; options?.onStep?.();
        if (latestSummary !== undefined) renderModal(latestSummary, true);
      });
      return btn;
    };
    roster.replaceChildren(...filtered.map(has));
    if (current !== null) {
      setAttribute(detail, "data-cast-mode", current.met ? "met" : "unmet");
      detail.replaceChildren(
        buildDetailPane(current, activeExpr, (expr) => selectExpression(expr, true)),
      );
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
    activeId = next.id; detail.scrollTop = 0; renderModal(latestSummary, true); options?.onStep?.();
    return true;
  };
  const setFilter = (next: CastFilter): void => {
    if (activeFilter === next) return;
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
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const { key, code } = event;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (key === "Escape" || (noMod && ["x", "X", "b", "B"].includes(key))) { stop(); close(); }
    else if ((key === "Enter" || key === " ") &&
      document.activeElement instanceof HTMLButtonElement && card.contains(document.activeElement)
    ) { stop(); document.activeElement.click(); }
    else if (noMod && CAST_EXPRESSION_ORDER.some((i) => i.key === key)) {
      const expr = CAST_EXPRESSION_ORDER.find((i) => i.key === key);
      if (expr !== undefined) { stop(); selectExpression(expr.id); }
    } else if (key === "ArrowLeft" || key === "ArrowRight") {
      stop(); stepEntry(key === "ArrowRight" ? 1 : -1);
    } else if (code === "BracketLeft" || key === "[") { stop(); stepTab(-1);
    } else if (code === "BracketRight" || key === "]") { stop(); stepTab(1);
    } else if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(key)) {
      stop(); applyModalScrollKey([detail, roster], key);
    }
    return true;
  };
  const isOpen = (): boolean => openState;
  return { overlay, treasuresBtn, open, sync, close, clear, isOpen, stepTab, handleKeydown };
}
