import "./journal-chronicle.css";
import { element, setAttribute, setText } from "./dom";
import {
  buildCampaignActCard, buildCampaignProgressRibbon, campaignSignature, describeChronicleTab,
  type ChronicleTabKind,
} from "./journal-chronicle-acts";
import {
  buildPuzzleCard, buildPuzzleEmptyCard, createPuzzleFilterBar, filterPuzzleEntries,
  puzzlesSignature, type PuzzleFilterId,
} from "./journal-chronicle-puzzles";
import {
  buildClueCard, buildClueEmptyCard, buildQuestCard, buildQuestEmptyCard, buildSceneCard,
  buildSceneEmptyCard, createClueFilterBar, createQuestFilterBar, createSceneFilterBar,
  filterClueEntries, filterQuestEntries, filterSceneEntries, type ClueFilterId,
  type QuestFilterId, type SceneFilterId,
} from "./journal-chronicle-quests";
import { createChronicleStoryBanner, storyHintSignature } from "./journal-chronicle-story";
import {
  applyModalScrollKey, isModalActivateKey, isModalDismissKey, modalBracketDelta, modalDigitIndex,
  stepGridCardIndex,
} from "./journal-nav";
import { preloadPortraitMedallions } from "./portrait-medallion";
import type { StoryChronicleSummary } from "../core/story-chronicle";

const SVG_NS = "http://www.w3.org/2000/svg";
export type ChronicleTabId = ChronicleTabKind;
export type JournalChronicleOptions = {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onTabChange?: () => void; onStep?: () => void;
};
export type JournalChronicleModal = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (summary: StoryChronicleSummary | undefined, returnTarget?: HTMLElement | null) => void;
  sync: (summary: StoryChronicleSummary | undefined) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};
/** Pure inner SVG markup for the hand-inked quill-and-notebook header emblem (no SVG text). */
export const HEADER_CHRONICLE_MARKUP =
  '<rect x="4.5" y="6.2" width="17.8" height="20.4" rx="2.6" fill="#fffaf0" ' +
  'stroke="#47321f" stroke-width="1.65" stroke-linejoin="round"/>' +
  '<path d="M 8.2 6.2 V 26.6" stroke="#47321f" stroke-width="1.35"/>' +
  '<path d="M 10.8 11.4 H 19 M 10.8 15.2 H 18.2 M 10.8 19 H 16.8" ' +
  'stroke="#7e6143" stroke-width="1.25" stroke-linecap="round"/>' +
  '<path d="M 14.2 6.2 V 10.4 L 16 9 L 17.8 10.4 V 6.2 Z" fill="#f5cd54" ' +
  'stroke="#47321f" stroke-width="1.15" stroke-linejoin="round"/>' +
  '<path d="M 18.8 23.4 L 22.8 13.6 C 24.4 9.8 27.6 6.8 29.2 5.8 C 28.4 9.6 26.8 14.2 ' +
  '24.2 17.6 L 21.6 20.6 Z" fill="#a8d5a2" stroke="#47321f" stroke-width="1.5" ' +
  'stroke-linejoin="round"/>' +
  '<path d="M 17.8 25.4 L 19.3 21.8 L 21.4 23.2 Z" fill="#ffe175" stroke="#47321f" ' +
  'stroke-width="1.2" stroke-linejoin="round"/>' +
  '<path d="M 6.2 3.2 L 6.9 4.9 L 8.6 5.6 L 6.9 6.3 L 6.2 8 L 5.5 6.3 L 3.8 5.6 ' +
  'L 5.5 4.9 Z" fill="#ffe175" stroke="#47321f" stroke-width="0.9" stroke-linejoin="round"/>';

function makeSvg(className: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = markup;
  return svg;
}
function makeButton(className: string, ariaLabel: string, text = ""): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button"; btn.setAttribute("aria-label", ariaLabel);
  if (text !== "") btn.textContent = text;
  return btn;
}
const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

function chronicleSignature(
  tab: ChronicleTabId, filterSig: string, s: StoryChronicleSummary,
): string {
  const qSig = s.quests.map((q) =>
    `${q.id}:${q.status}:${q.steps.map((st) => (st.done ? 1 : 0)).join("")}`).join(",");
  const cSig = s.clues.map((c) => `${c.id}:${c.found ? 1 : 0}`).join(",");
  const sSig = s.scenes.map((sc) => `${sc.id}:${sc.seen ? 1 : 0}`).join(",");
  const hSig = storyHintSignature(s.storyHint), aSig = campaignSignature(s.campaign);
  const pSig = puzzlesSignature(s.puzzles), solved = s.mysterySolved ? 1 : 0;
  return `${tab}|${filterSig}|${solved}|${hSig}|${aSig}|${pSig}|${qSig}|${cSig}|${sSig}`;
}
/** Creates the hand-inked Valley Chronicle modal (Town Quests, Mystery Clues, Story Scenes). */
export function createJournalChronicle(options?: JournalChronicleOptions): JournalChronicleModal {
  const overlay = element("div", "journal-chronicle-overlay"); overlay.hidden = true;
  const card = element("article", "journal-chronicle-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "Valley Chronicle");
  setAttribute(card, "data-chronicle-tab", "quests");
  const head = element("div", "journal-chronicle-head", card);
  const titleWrap = element("div", "journal-chronicle-title-wrap", head);
  const title = element("h3", "journal-chronicle-title"); title.textContent = "VALLEY CHRONICLE";
  const countPill = element("span", "journal-chronicle-count");
  countPill.setAttribute("aria-live", "polite"); countPill.setAttribute("aria-atomic", "true");
  titleWrap.append(makeSvg("journal-chronicle-emblem", HEADER_CHRONICLE_MARKUP), title, countPill);
  const closeBtn = makeButton("journal-chronicle-close", "Close Valley Chronicle", "×");
  closeBtn.title = "Close Valley Chronicle (Esc)";
  head.append(closeBtn);
  const storyBanner = createChronicleStoryBanner(); card.append(storyBanner.root);
  const tabBar = element("div", "journal-chronicle-tabs", card);
  setAttribute(tabBar, "role", "group"); setAttribute(tabBar, "aria-label", "Chronicle sections");
  const tabDefs: readonly { id: ChronicleTabId; label: string }[] = [
    { id: "quests", label: "Town Quests" }, { id: "clues", label: "Mystery Clues" },
    { id: "scenes", label: "Story Scenes" }, { id: "campaign", label: "4-Act Story" },
    { id: "puzzles", label: "Puzzles" },
  ];
  const tabBtns = tabDefs.map((def, idx) => {
    const btn = makeButton("journal-chronicle-tab", `Show ${def.label}`, def.label);
    btn.title = `Show ${def.label} (${idx + 1})`;
    setAttribute(btn, "data-chronicle-tab", def.id);
    setAttribute(btn, "aria-pressed", String(def.id === "quests"));
    tabBar.append(btn); return { id: def.id, btn };
  });
  let openState = false; let activeTab: ChronicleTabId = "quests";
  let questFilter: QuestFilterId = "all"; let clueFilter: ClueFilterId = "all";
  let sceneFilter: SceneFilterId = "all"; let puzzleFilter: PuzzleFilterId = "all";
  let lastSig = ""; let latestSummary: StoryChronicleSummary | undefined;
  let tiles: HTMLElement[] = []; let returnFocusEl: HTMLElement | null = null;
  const resetFilters = (): void => {
    questFilter = "all"; clueFilter = "all"; sceneFilter = "all"; puzzleFilter = "all";
  };
  const bindFilter = <T extends string>(get: () => T, set: (v: T) => void) => (next: T): void => {
    if (next === get()) return;
    set(next); lastSig = "";
    if (openState && latestSummary !== undefined) sync(latestSummary);
    grid.scrollTop = 0; (options?.onStep ?? options?.onTabChange)?.();
  };
  const questFilters = createQuestFilterBar(
    bindFilter(() => questFilter, (v) => { questFilter = v; }),
  );
  const clueFilters = createClueFilterBar(
    bindFilter(() => clueFilter, (v) => { clueFilter = v; }),
  );
  const sceneFilters = createSceneFilterBar(
    bindFilter(() => sceneFilter, (v) => { sceneFilter = v; }),
  );
  const puzzleFilters = createPuzzleFilterBar(
    bindFilter(() => puzzleFilter, (v) => { puzzleFilter = v; }),
  );
  const filterBars = [questFilters, clueFilters, sceneFilters, puzzleFilters] as const;
  const activeFilterBar = () =>
    activeTab === "quests" ? questFilters : activeTab === "clues" ? clueFilters
      : activeTab === "scenes" ? sceneFilters : activeTab === "puzzles" ? puzzleFilters : null;
  const grid = element("div", "journal-chronicle-grid", card);
  setAttribute(grid, "role", "list"); setAttribute(grid, "data-view", "quests");
  const footer = element("p", "journal-chronicle-footer", card);
  const treasuresBtn = makeButton("journal-chronicle-btn", "Open Valley Chronicle", "📖 Quests");
  treasuresBtn.hidden = true;
  const clear = (): void => {
    returnFocusEl = null; resetFilters();
    if (openState || !overlay.hidden) { openState = false; overlay.hidden = true; }
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };
  const renderContent = (summary: StoryChronicleSummary): void => {
    setAttribute(card, "data-chronicle-tab", activeTab);
    setAttribute(grid, "data-view", activeTab); storyBanner.sync(summary.storyHint);
    const copy = describeChronicleTab(activeTab, summary);
    setAttribute(grid, "aria-label", copy.gridLabel);
    for (const item of tabBtns) {
      setText(item.btn, copy.tabLabels[item.id]);
      setAttribute(item.btn, "aria-pressed", String(item.id === activeTab));
    }
    countPill.classList.toggle("is-complete", copy.complete); setText(countPill, copy.countText);
    const puzEntries = summary.puzzles?.entries ?? [];
    const activeBar = activeFilterBar();
    for (const bar of filterBars) {
      const show = bar === activeBar;
      bar.root.hidden = !show;
      if (!show && bar.root.parentNode === card) bar.root.remove();
    }
    if (activeBar !== null && activeBar.root.parentNode !== card) {
      card.insertBefore(activeBar.root, grid);
    }
    if (activeTab === "quests") questFilters.sync(summary.quests, questFilter);
    else if (activeTab === "clues") clueFilters.sync(summary.clues, clueFilter);
    else if (activeTab === "scenes") sceneFilters.sync(summary.scenes, sceneFilter);
    else if (activeTab === "puzzles") puzzleFilters.sync(puzEntries, puzzleFilter);
    tiles = activeTab === "quests"
      ? filterQuestEntries(summary.quests, questFilter).map(buildQuestCard)
      : activeTab === "clues" ? filterClueEntries(summary.clues, clueFilter).map(buildClueCard)
      : activeTab === "scenes" ? filterSceneEntries(summary.scenes, sceneFilter).map(buildSceneCard)
      : activeTab === "campaign" ? (summary.campaign?.acts ?? []).map(buildCampaignActCard)
      : filterPuzzleEntries(puzEntries, puzzleFilter).map(buildPuzzleCard);
    const camp = activeTab === "campaign" ? summary.campaign : undefined;
    const emptyNode = tiles.length > 0 ? null
      : activeTab === "quests" ? buildQuestEmptyCard(questFilter)
      : activeTab === "clues" ? buildClueEmptyCard(clueFilter)
      : activeTab === "scenes" ? buildSceneEmptyCard(sceneFilter)
      : activeTab === "puzzles" ? buildPuzzleEmptyCard(puzzleFilter) : null;
    const nodes = emptyNode !== null ? [emptyNode]
      : camp !== undefined ? [buildCampaignProgressRibbon(camp), ...tiles] : tiles;
    grid.replaceChildren(...nodes);
    footer.classList.toggle("is-complete", copy.complete); setText(footer, copy.footerText);
  };
  const sync = (summary: StoryChronicleSummary | undefined): void => {
    latestSummary = summary;
    if (summary === undefined) { treasuresBtn.hidden = true; if (openState) clear(); return; }
    treasuresBtn.hidden = false;
    treasuresBtn.classList.toggle("is-complete", summary.questsDone >= summary.questsTotal);
    setText(treasuresBtn, summary.questsDone > 0
      ? `📖 Quests · ${summary.questsDone}/${summary.questsTotal}` : "📖 Quests");
    setAttribute(treasuresBtn, "aria-label",
      `Open Valley Chronicle, ${summary.questsDone} of ${summary.questsTotal} town quests done`);
    if (!openState) { if (!overlay.hidden) clear(); return; }
    overlay.hidden = false;
    const fSig = `${questFilter}:${clueFilter}:${sceneFilter}:${puzzleFilter}`;
    const nextSig = chronicleSignature(activeTab, fSig, summary);
    if (nextSig === lastSig) return;
    lastSig = nextSig; renderContent(summary);
  };
  const selectTab = (next: ChronicleTabId, notify = true): void => {
    const changed = next !== activeTab; activeTab = next; lastSig = "";
    if (changed) resetFilters();
    if (openState && latestSummary !== undefined) sync(latestSummary);
    grid.scrollTop = 0; if (notify && changed) options?.onTabChange?.();
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    const cur = tabBtns.findIndex((item) => item.id === activeTab);
    const target = tabBtns[(cur + delta + tabBtns.length) % tabBtns.length];
    if (target === undefined) return false;
    selectTab(target.id); target.btn.focus({ preventScroll: true }); return true;
  };
  for (const item of tabBtns) item.btn.addEventListener("click", () => selectTab(item.id));
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });
  const open = (summary: StoryChronicleSummary | undefined,
    returnTarget?: HTMLElement | null): void => {
    if (summary === undefined) return;
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState) returnFocusEl = returnTarget ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    openState = true; activeTab = "quests"; resetFilters(); lastSig = "";
    void preloadPortraitMedallions(); sync(summary);
    if (!overlay.hidden) card.focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };

  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const key = event.key; const activeEl = document.activeElement;
    if (isModalDismissKey(event)) { stop(); close(); return true; }
    if (isModalActivateKey(event) && activeEl instanceof HTMLButtonElement &&
      card.contains(activeEl)) { stop(); activeEl.click(); return true; }
    const tabDelta = modalBracketDelta(event);
    if (tabDelta !== 0) { stop(); stepTab(tabDelta); return true; }
    if (event.repeat && !event.shiftKey && (key === "[" || key === "]" ||
      event.code === "BracketLeft" || event.code === "BracketRight")) { stop(); return true; }
    const digitIdx = modalDigitIndex(event, tabBtns.length);
    const digitTab = digitIdx === -1 ? undefined : tabBtns[digitIdx];
    if (digitTab !== undefined) {
      stop(); const changed = digitTab.id !== activeTab; selectTab(digitTab.id);
      if (changed) digitTab.btn.focus({ preventScroll: true }); return true;
    }
    if (key === "PageDown" || key === "PageUp") {
      stop(); applyModalScrollKey([grid, card], key); return true;
    }
    const activeBar = activeFilterBar();
    const pBtns = activeBar === null || activeBar.root.hidden ? [] : activeBar.buttons;
    const inPuzBar = pBtns.some((b) => b === activeEl);
    const barBtns = inPuzBar ? pBtns : tabBtns.map((item) => item.btn);
    const barIdx = barBtns.findIndex((btn) => btn === activeEl);
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    const pLen = pBtns.length;
    if (pLen > 0) {
      const pIdx = pBtns.findIndex((b) => b.getAttribute("aria-pressed") === "true");
      if ((key === "f" || key === "F") && !event.repeat && noMod) {
        stop(); pBtns[(Math.max(0, pIdx) + (event.shiftKey ? -1 : 1) + pLen) % pLen]?.click();
        return true;
      }
      if (barIdx !== -1 && !inPuzBar && key === "ArrowDown") {
        stop(); (pBtns[pIdx] ?? pBtns[0])?.focus({ preventScroll: true }); return true;
      }
      if (inPuzBar && key === "ArrowUp") {
        stop(); tabBtns.find((t) => t.id === activeTab)?.btn.focus({ preventScroll: true });
        return true;
      }
    }
    if (barIdx !== -1 && noMod && (key === "ArrowLeft" || key === "ArrowRight" ||
      key === "Home" || key === "End")) {
      stop(); const len = barBtns.length;
      const targetIdx = key === "Home" ? 0 : key === "End" ? len - 1
        : (barIdx + (key === "ArrowRight" ? 1 : -1) + len) % len;
      barBtns[targetIdx]?.focus({ preventScroll: true }); return true;
    }
    const len = tiles.length; if (len === 0) return true;
    const cols = activeTab === "scenes" ? 3 : 2;
    const idx = tiles.findIndex((tile) => tile === activeEl);
    const next = stepGridCardIndex(idx, len, key, cols);
    if (next !== null) {
      stop(); const target = tiles[next]; target?.focus({ preventScroll: true });
      target?.scrollIntoView?.({ block: "nearest" });
      if (key === "Home" || key === "End") applyModalScrollKey([grid, card], key);
    }
    return true;
  };
  const isOpen = (): boolean => openState;
  return { overlay, treasuresBtn, open, sync, close, clear, isOpen, stepTab, handleKeydown };
}
