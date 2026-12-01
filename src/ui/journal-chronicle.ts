import "./journal-chronicle.css";
import { setAttribute, setText } from "./dom";
import { buildCampaignActCard, buildCampaignProgressRibbon,
  describeChronicleTab } from "./journal-chronicle-acts";
import { chronicleSignature, createChronicleShell, HEADER_CHRONICLE_MARKUP,
  type ChronicleTabId } from "./journal-chronicle-chrome";
import { buildPuzzleCard, buildPuzzleEmptyCard, createPuzzleFilterBar, filterPuzzleEntries,
  type PuzzleFilterId } from "./journal-chronicle-puzzles";
import { buildClueCard, buildClueEmptyCard, buildQuestCard, buildQuestEmptyCard, buildSceneCard,
  buildSceneEmptyCard, createClueFilterBar, createQuestFilterBar, createSceneFilterBar,
  filterClueEntries, filterQuestEntries, filterSceneEntries, type ClueFilterId,
  type QuestFilterId, type SceneFilterId } from "./journal-chronicle-quests";
import { applyModalScrollKey, isModalActivateKey, isModalDismissKey, modalBracketDelta,
  modalDigitIndex, stepGridCardIndex, stepToolbarButtonFocus } from "./journal-nav";
import { preloadPortraitMedallions } from "./portrait-medallion";
import type { StoryChronicleSummary } from "../core/story-chronicle";
export { HEADER_CHRONICLE_MARKUP, type ChronicleTabId };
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
const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;
/** Creates the hand-inked Valley Chronicle modal (Town Quests, Mystery Clues, Story Scenes). */
export function createJournalChronicle(options?: JournalChronicleOptions): JournalChronicleModal {
  const { overlay, card, countPill, closeBtn, storyBanner, tabBtns, grid, footer,
    treasuresBtn } = createChronicleShell();
  let openState = false, activeTab: ChronicleTabId = "quests", questFilter: QuestFilterId = "all",
    clueFilter: ClueFilterId = "all", sceneFilter: SceneFilterId = "all",
    puzzleFilter: PuzzleFilterId = "all", lastSig = "",
    latestSummary: StoryChronicleSummary | undefined, tiles: HTMLElement[] = [],
    returnFocusEl: HTMLElement | null = null;
  const resetFilters = (): void => {
    questFilter = "all"; clueFilter = "all"; sceneFilter = "all"; puzzleFilter = "all";
  }, bindFilter = <T extends string>(get: () => T, set: (v: T) => void) => (next: T): void => {
    if (next === get()) return;
    set(next); lastSig = "";
    if (openState && latestSummary !== undefined) sync(latestSummary);
    grid.scrollTop = 0; (options?.onStep ?? options?.onTabChange)?.();
  }, questFilters = createQuestFilterBar(bindFilter(() => questFilter, (v) => {
    questFilter = v;
  })), clueFilters = createClueFilterBar(bindFilter(() => clueFilter, (v) => { clueFilter = v; })),
    sceneFilters = createSceneFilterBar(bindFilter(() => sceneFilter, (v) => { sceneFilter = v; })),
    puzzleFilters = createPuzzleFilterBar(
      bindFilter(() => puzzleFilter, (v) => { puzzleFilter = v; })),
    filterBars = [questFilters, clueFilters, sceneFilters, puzzleFilters] as const,
    activeFilterBar = () =>
      activeTab === "quests" ? questFilters : activeTab === "clues" ? clueFilters
        : activeTab === "scenes" ? sceneFilters : activeTab === "puzzles" ? puzzleFilters : null;
  const clear = (): void => {
    returnFocusEl = null; resetFilters();
    if (openState || !overlay.hidden) { openState = false; overlay.hidden = true; }
  }, close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear(); options?.onClose?.();
    options?.onVisibilityChange?.(false);
    if (isFocusable(target)) target.focus({ preventScroll: true });
  }, renderContent = (summary: StoryChronicleSummary): void => {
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
    if (activeBar !== null && activeBar.root.parentNode !== card)
      card.insertBefore(activeBar.root, grid);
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
    const fSig = `${questFilter}:${clueFilter}:${sceneFilter}:${puzzleFilter}`,
      nextSig = chronicleSignature(activeTab, fSig, summary);
    if (nextSig === lastSig) return;
    lastSig = nextSig; renderContent(summary);
  }, selectTab = (next: ChronicleTabId, notify = true): void => {
    const changed = next !== activeTab; activeTab = next; lastSig = "";
    if (changed) resetFilters();
    if (openState && latestSummary !== undefined) sync(latestSummary);
    grid.scrollTop = 0; if (notify && changed) options?.onTabChange?.();
  }, stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    const cur = tabBtns.findIndex((item) => item.id === activeTab),
      target = tabBtns[(cur + delta + tabBtns.length) % tabBtns.length];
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
  }, handleKeydown = (event: KeyboardEvent): boolean => {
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
    if (key === "PageDown" || key === "PageUp")
      { stop(); applyModalScrollKey([grid, card], key); return true; }
    const activeBar = activeFilterBar(),
      pBtns = activeBar === null || activeBar.root.hidden ? [] : activeBar.buttons,
      inPuzBar = pBtns.some((b) => b === activeEl),
      inTabBar = tabBtns.some((t) => t.btn === activeEl),
      noMod = !event.ctrlKey && !event.metaKey && !event.altKey, pLen = pBtns.length;
    if (pLen > 0) {
      const pIdx = pBtns.findIndex((b) => b.getAttribute("aria-pressed") === "true");
      if ((key === "f" || key === "F") && !event.repeat && noMod) {
        stop(); pBtns[(Math.max(0, pIdx) + (event.shiftKey ? -1 : 1) + pLen) % pLen]?.click();
        return true;
      }
      if (inTabBar && key === "ArrowDown")
        { stop(); (pBtns[pIdx] ?? pBtns[0])?.focus({ preventScroll: true }); return true; }
      if (inPuzBar && key === "ArrowUp")
        { stop(); tabBtns.find((t) => t.id === activeTab)?.btn.focus({ preventScroll: true });
          return true; }
    }
    if (stepToolbarButtonFocus(pBtns, activeEl, key) ||
      stepToolbarButtonFocus(tabBtns.map((t) => t.btn), activeEl, key)) { stop(); return true; }
    const len = tiles.length; if (len === 0) return true;
    const cols = activeTab === "scenes" ? 3 : 2,
      idx = tiles.findIndex((tile) => tile === activeEl),
      next = stepGridCardIndex(idx, len, key, cols);
    if (next !== null) {
      stop(); const target = tiles[next]; target?.focus({ preventScroll: true });
      target?.scrollIntoView?.({ block: "nearest" });
      if (key === "Home" || key === "End") applyModalScrollKey([grid, card], key);
    }
    return true;
  };
  return { overlay, treasuresBtn, open, sync, close, clear, isOpen: () => openState, stepTab,
    handleKeydown };
}
