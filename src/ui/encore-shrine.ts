import "./encore-shrine.css";
import type { AtlasImage } from "./atlas";
import { element, setAttribute, setText } from "./dom";
import type { HudInputMode } from "./hud-hints";
import { ENCORE_MODIFIER_IDS, type EncoreBossView, type EncoreModifierId,
  type EncoreShrineView } from "../core";
import type { ShortcutKeyEvent } from "../shell/input-shortcuts";
import { preloadPortraitMedallions } from "./portrait-medallion";
import { modalDigitIndex, stepToolbarButtonFocus } from "./journal-nav";
import { createEncoreOddsStrip, type EncoreRematchOddsSummary } from "./encore-shrine-odds";
import { createEncoreRosterEmpty, createEncoreRosterToolbar, ENCORE_ROSTER_FILTERS,
  encoreBossJumpIndex, encoreEmptyFilterMessage, filterEncoreBosses, stepEncoreRosterFilter,
  type EncoreRosterFilter, type EncoreRosterToolbar } from "./encore-shrine-filters";
import { buildEncoreRenderKey, createEncoreBossCardShell, createEncoreModifierPill,
  createEncoreSpotlightPanel, renderEncoreShelfPips, stepEncoreShelfPipFocus,
  syncEncoreLaunchSummary, type EncoreDetailIcons, type EncoreSpotlightPanel,
  type EncoreStickerArt, type ShelfPipFocusable,
  type ShelfPipStrip } from "./encore-shrine-detail";
import { bossCrestSvg, encoreFooterHint, makeEncoreSvg, makeTrophyImg, MODIFIER_SHORT_NAMES,
  mountEncoreShrineSession, starSvg, type EncoreShrineSession } from "./encore-shrine-session";
export { buildEncoreRenderKey, createEncoreBossCardShell, createEncoreModifierPill,
  createEncoreRosterToolbar, createEncoreSpotlightPanel, ENCORE_ROSTER_FILTERS,
  encoreBossJumpIndex, encoreEmptyFilterMessage, encoreFooterHint, filterEncoreBosses,
  mountEncoreShrineSession, renderEncoreShelfPips, stepEncoreRosterFilter,
  stepEncoreShelfPipFocus, syncEncoreLaunchSummary, type EncoreDetailIcons,
  type EncoreRosterFilter, type EncoreRosterToolbar, type EncoreShrineSession,
  type EncoreSpotlightPanel, type EncoreStickerArt, type ShelfPipFocusable, type ShelfPipStrip };
export type EncoreShrineRenderParams = {
  view: EncoreShrineView; stickerArt: (critterId: string, frameName: string) => AtlasImage | null;
  oddsFor?: (id: string, mods: readonly EncoreModifierId[]) => EncoreRematchOddsSummary | null;
  inputMode?: HudInputMode; touchActive?: boolean;
};
const NAV_DIRS: Readonly<Record<string, readonly [-1 | 0 | 1, -1 | 0 | 1]>> = {
  ArrowRight: [1, 0], KeyD: [1, 0], ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowDown: [0, 1], KeyS: [0, 1], ArrowUp: [0, -1], KeyW: [0, -1],
};
export type EncoreBattleBannerView = { visible: boolean; modifiers: readonly EncoreModifierId[] };
export type EncoreShrineOverlay = {
  root: HTMLDivElement; battleBanner: HTMLDivElement; isOpen: () => boolean;
  open: (params: EncoreShrineRenderParams) => void;
  sync: (params: EncoreShrineRenderParams) => void; close: () => void;
  renderBattleBanner: (banner: EncoreBattleBannerView) => void;
  selectedBossId: () => string; selectedModifiers: () => EncoreModifierId[];
  stepNav: (dx: number, dy: number) => void; toggleModifier: (id: EncoreModifierId) => void;
  cycleModifier: (delta: -1 | 1) => void; activateLaunch: () => void;
  onLaunch: (handler: (bossId: string, modifiers: EncoreModifierId[]) => void) => void;
  onClose: (handler: () => void) => void; onSelect: (handler: () => void) => void;
  onToggle: (handler: (active: boolean) => void) => void;
  handleKeydown: (event: ShortcutKeyEvent) => boolean;
};
/** Creates the tactile Dream Memory Shrine overlay and Encore battle modifier banner. */
export function createEncoreShrine(parent: HTMLElement): EncoreShrineOverlay {
  const root = element("div", "sticker-ui encore-shrine", parent); root.hidden = true;
  const card = element("section", "encore-card", root);
  card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", "Dream Memory Shrine"); card.tabIndex = -1;
  const head = element("header", "encore-head", card),
    titleWrap = element("div", "encore-title-wrap", head);
  titleWrap.append(makeTrophyImg("encore-trophy-icon"));
  element("h2", "encore-title", titleWrap).textContent = "DREAM MEMORY SHRINE";
  const stats = element("div", "encore-stats", titleWrap),
    trophyPill = element("span", "encore-stat-pill", stats),
    starsPill = element("span", "encore-stat-pill is-stars", stats);
  trophyPill.setAttribute("data-encore-trophies", "0");
  starsPill.setAttribute("data-encore-stars", "0");
  const closeBtn = element("button", "encore-close", head);
  closeBtn.type = "button"; closeBtn.textContent = "×";
  closeBtn.title = "Close Dream Memory Shrine (Esc)";
  closeBtn.setAttribute("aria-label", "Close Dream Memory Shrine");
  const body = element("div", "encore-body", card),
    rosterPane = element("div", "encore-roster-pane", body);
  let activeFilter: EncoreRosterFilter = "all";
  const setFilter = (next: EncoreRosterFilter): void =>
    { if (activeFilter !== next) { activeFilter = next; selectHandler?.(); renderAll(); } };
  const rosterToolbar = createEncoreRosterToolbar(rosterPane, setFilter),
    rosterGrid = element("div", "encore-roster-grid", rosterPane),
    rosterEmpty = createEncoreRosterEmpty(rosterPane);
  setAttribute(rosterGrid, "role", "listbox");
  setAttribute(rosterGrid, "aria-label", "Replayable Boss Memories");
  const shelfBar = element("div", "encore-shelf-bar", rosterPane),
    shelfLabel = element("span", "encore-shelf-label", shelfBar),
    shelfPips = element("div", "encore-shelf-pips", shelfBar),
    detailPane = element("aside", "encore-detail-pane", body),
    spotlightPanel = createEncoreSpotlightPanel(detailPane, makeTrophyImg),
    modBox = element("div", "encore-modifiers", detailPane);
  element("p", "encore-section-label", modBox).textContent = "Star Challenge Modifiers";
  const modList = element("div", "encore-mod-list", modBox),
    oddsStrip = createEncoreOddsStrip(detailPane),
    launchBox = element("div", "encore-launch-box", detailPane),
    rewardPreview = element("div", "encore-reward-preview", launchBox),
    rewardCoins = element("span", "encore-reward-coins", rewardPreview),
    rewardStars = element("span", "encore-reward-stars", rewardPreview),
    launchBtn = element("button", "encore-launch", launchBox);
  setAttribute(rewardPreview, "aria-live", "polite");
  setAttribute(rewardPreview, "aria-atomic", "true");
  launchBtn.type = "button"; launchBtn.textContent = "Replay Calm-Down!";
  launchBtn.title = "Start Dream Encore rematch (Enter / Z)";
  const footHint = element("p", "encore-foot-hint", card),
    battleBanner = element("div", "sticker-ui encore-battle-banner", parent);
  footHint.textContent = encoreFooterHint();
  battleBanner.hidden = true; setAttribute(battleBanner, "aria-live", "polite");
  setAttribute(battleBanner, "aria-atomic", "true");
  let openState = false, currentParams: EncoreShrineRenderParams | null = null, selectedId = "",
    lastRenderKey = "";
  const activeModifiers = new Set<EncoreModifierId>();
  let launchHandler: ((bossId: string, modifiers: EncoreModifierId[]) => void) | null = null,
    closeHandler: (() => void) | null = null, selectHandler: (() => void) | null = null,
    toggleHandler: ((active: boolean) => void) | null = null;
  const orderedModifiers = (): EncoreModifierId[] =>
    ENCORE_MODIFIER_IDS.filter((id) => activeModifiers.has(id));
  const visibleBosses = (): EncoreBossView[] =>
    currentParams === null ? [] : filterEncoreBosses(currentParams.view.bosses, activeFilter);
  const currentBoss = (): EncoreBossView | undefined => {
    const bosses = currentParams?.view.bosses ?? [];
    return bosses.find((item) => item.critterId === selectedId) ?? bosses[0];
  };
  const pickDefaultBoss = (view: EncoreShrineView, visible: readonly EncoreBossView[]): string => {
    const pool = visible.length > 0 ? visible : view.bosses;
    if (pool.some((item) => item.critterId === selectedId)) return selectedId;
    return pool.find((item) => item.unlocked)?.critterId ?? pool[0]?.critterId ?? "";
  };
  const renderAll = (): void => {
    if (currentParams === null) return;
    const { view, stickerArt } = currentParams;
    const visible = filterEncoreBosses(view.bosses, activeFilter);
    selectedId = pickDefaultBoss(view, visible);
    const mods = orderedModifiers(); const boss = currentBoss();
    oddsStrip.sync(boss ? (currentParams.oddsFor?.(boss.critterId, mods) ?? null) : null);
    const key = `${activeFilter}::${buildEncoreRenderKey(selectedId, mods, view, stickerArt)}`;
    if (key === lastRenderKey) return;
    lastRenderKey = key; rosterToolbar.sync(view, activeFilter);
    setText(trophyPill, `Trophies ${view.trophiesEarned}/${view.trophiesTotal}`);
    setAttribute(trophyPill, "data-encore-trophies", String(view.trophiesEarned));
    setText(starsPill, `★ ${view.starsEarned}/${view.starsTotal}`);
    setAttribute(starsPill, "data-encore-stars", String(view.starsEarned));
    rosterGrid.innerHTML = ""; rosterGrid.hidden = visible.length === 0;
    rosterEmpty.hidden = visible.length > 0;
    if (visible.length === 0) setText(rosterEmpty, encoreEmptyFilterMessage(activeFilter));
    for (const item of visible) {
      const { copy } = createEncoreBossCardShell(
        rosterGrid, item, item.critterId === selectedId, { makeEncoreSvg, bossCrestSvg }, () => {
          if (selectedId === item.critterId) return;
          selectedId = item.critterId; selectHandler?.(); renderAll();
        });
      const starsRow = element("span", "encore-boss-stars", copy);
      setAttribute(starsRow, "role", "img");
      setAttribute(starsRow, "aria-label", `${item.stars} of 3 stars`);
      ENCORE_MODIFIER_IDS.forEach((_, i) => starsRow.append(starSvg(i < item.stars)));
    }
    renderEncoreShelfPips(shelfLabel, shelfPips, view, makeTrophyImg, selectedId, jumpToBoss);
    spotlightPanel.sync(boss, stickerArt); modList.innerHTML = "";
    const clearedSet = new Set<EncoreModifierId>(boss?.modifiersCleared ?? []);
    view.modifiers.forEach((mod, index) => {
      const modKey = element("span", "encore-mod-key");
      setAttribute(modKey, "aria-hidden", "true"); modKey.textContent = String(index + 1);
      createEncoreModifierPill(modList, mod, modKey, activeModifiers.has(mod.id),
        clearedSet.has(mod.id), starSvg, () => toggleModifier(mod.id));
    });
    syncEncoreLaunchSummary(rewardCoins, rewardStars, launchBtn, view, mods, boss);
  };
  let modifierCursor = 0;
  const toggleModifier = (id: EncoreModifierId): void => {
    if (activeModifiers.has(id)) activeModifiers.delete(id); else activeModifiers.add(id);
    toggleHandler?.(activeModifiers.has(id)); renderAll();
  };
  const setAllModifiers = (enabled: boolean): void => {
    if ((enabled && activeModifiers.size >= ENCORE_MODIFIER_IDS.length) ||
      (!enabled && activeModifiers.size === 0)) return;
    if (enabled) for (const id of ENCORE_MODIFIER_IDS) activeModifiers.add(id);
    else activeModifiers.clear();
    toggleHandler?.(enabled); renderAll();
  };
  const cycleModifier = (delta: -1 | 1): void => {
    const count = ENCORE_MODIFIER_IDS.length;
    modifierCursor = (((modifierCursor + delta) % count) + count) % count;
    const modId = ENCORE_MODIFIER_IDS[modifierCursor];
    if (modId !== undefined) toggleModifier(modId);
  };
  const selectedIndex = (): number =>
    Math.max(0, visibleBosses().findIndex((item) => item.critterId === selectedId)),
    selectBossIndex = (nextIndex: number): void => {
      const bosses = visibleBosses(), clamped = Math.max(0, Math.min(bosses.length - 1, nextIndex));
      const next = bosses[clamped]; if (next === undefined) return;
      if (next.critterId !== selectedId)
        { selectedId = next.critterId; selectHandler?.(); renderAll(); }
      const btn = rosterGrid.querySelector<HTMLElement>(`[data-encore-boss="${next.critterId}"]`);
      btn?.focus({ preventScroll: true }); if (clamped === 0) rosterPane.scrollTop = 0;
      btn?.scrollIntoView?.({ block: "nearest" });
    }, jumpToBoss = (bossId: string): void => {
      if (!visibleBosses().some((item) => item.critterId === bossId)) activeFilter = "all";
      selectedId = bossId; lastRenderKey = ""; selectHandler?.(); renderAll();
      rosterGrid.querySelector<HTMLElement>(`[data-encore-boss="${bossId}"]`)
        ?.scrollIntoView?.({ block: "nearest" });
    }, stepNav = (dx: number, dy: number): void => {
      const len = visibleBosses().length;
      if (len > 0) selectBossIndex((((selectedIndex() + dx + dy * 3) % len) + len) % len);
    }, activateLaunch = (): void => {
      const boss = currentBoss();
      if (boss !== undefined && boss.unlocked) launchHandler?.(boss.critterId, orderedModifiers());
    }, close = (): void => {
      if (!openState) return;
      openState = false; activeFilter = "all"; lastRenderKey = ""; root.hidden = true;
      delete document.documentElement.dataset.encoreShrine; closeHandler?.();
    }, syncFooterHint = (params: EncoreShrineRenderParams): void => setText(
      footHint, encoreFooterHint(params.inputMode ?? "keyboard", params.touchActive ?? false)),
    open = (params: EncoreShrineRenderParams): void => {
      currentParams = params; openState = true; activeFilter = "all"; lastRenderKey = "";
      root.hidden = false; document.documentElement.dataset.encoreShrine = "open";
      void preloadPortraitMedallions(); syncFooterHint(params); renderAll();
      card.focus({ preventScroll: true });
    }, sync = (params: EncoreShrineRenderParams): void => {
      currentParams = params; if (openState) { syncFooterHint(params); renderAll(); }
    }, renderBattleBanner = (banner: EncoreBattleBannerView): void => {
      battleBanner.hidden = !banner.visible; if (!banner.visible) return;
      const tags = banner.modifiers.map((id) => MODIFIER_SHORT_NAMES[id]);
      setText(battleBanner, tags.length > 0 ? `★ ENCORE · ${tags.join(" · ")}` : "★ DREAM ENCORE");
    };
  closeBtn.addEventListener("click", close); launchBtn.addEventListener("click", activateLaunch);
  root.addEventListener("click", (event) => { if (event.target === root) close(); });
  const consume = (event: ShortcutKeyEvent, run: () => void): true =>
    { event.preventDefault(); event.stopPropagation(); run(); return true; };
  const handleKeydown = (event: ShortcutKeyEvent): boolean => {
    if (!openState) return false;
    const { code } = event, noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!noMod && code !== "Escape") return false;
    if (code === "Escape" || code === "KeyX" || code === "KeyB" || code === "Backspace")
      return consume(event, () => { if (!event.repeat) close(); });
    if (code === "KeyF") return consume(event, () => {
      if (!event.repeat) setFilter(stepEncoreRosterFilter(activeFilter, event.shiftKey ? -1 : 1));
    });
    const digitIdx = modalDigitIndex(event, ENCORE_MODIFIER_IDS.length);
    if (digitIdx !== -1) return consume(event, () => {
      const modId = ENCORE_MODIFIER_IDS[digitIdx]; if (modId !== undefined) toggleModifier(modId);
    });
    if (!event.shiftKey && (code === "Digit0" || code === "Numpad0"))
      return consume(event, () => { if (!event.repeat) setAllModifiers(false); });
    if (!event.shiftKey && code === "KeyC") return consume(event, () => {
      if (!event.repeat) setAllModifiers(activeModifiers.size < ENCORE_MODIFIER_IDS.length);
    });
    if (!event.shiftKey && (code === "BracketLeft" || code === "BracketRight")) return consume(
      event, () => { if (!event.repeat) cycleModifier(code === "BracketLeft" ? -1 : 1); });
    if (!event.shiftKey && stepEncoreShelfPipFocus(shelfPips, document.activeElement, code))
      return consume(event, () => {});
    if (!event.shiftKey && stepToolbarButtonFocus(
      [...rosterToolbar.root.querySelectorAll<HTMLButtonElement>(".encore-filter-pill")],
      document.activeElement, event.key ?? code,
    )) return consume(event, () => {});
    const dir = Object.hasOwn(NAV_DIRS, code) ? NAV_DIRS[code] : undefined;
    if (dir !== undefined) return consume(event, () => stepNav(dir[0], dir[1]));
    const jumpIdx = encoreBossJumpIndex(code, selectedIndex(), visibleBosses().length);
    if (jumpIdx !== null) return consume(event, () => selectBossIndex(jumpIdx));
    if (code === "KeyZ") return consume(event, () => { if (!event.repeat) activateLaunch(); });
    if (code === "Enter" || code === "Space") {
      const target = event.target;
      if (typeof HTMLButtonElement !== "undefined" && target instanceof HTMLButtonElement) {
        if (target !== closeBtn && target.hasAttribute("data-encore-boss"))
          return consume(event, () => { if (!event.repeat) activateLaunch(); });
        return event.repeat ? consume(event, () => {}) : false;
      }
      if (target === card || target === document.body)
        return consume(event, () => { if (!event.repeat) activateLaunch(); });
    }
    return false;
  };
  return {
    root, battleBanner, isOpen: () => openState, open, sync, close, renderBattleBanner,
    selectedBossId: () => selectedId, selectedModifiers: orderedModifiers,
    stepNav, toggleModifier, cycleModifier, activateLaunch, handleKeydown,
    onLaunch: (h) => { launchHandler = h; }, onClose: (h) => { closeHandler = h; },
    onSelect: (h) => { selectHandler = h; }, onToggle: (h) => { toggleHandler = h; },
  };
}
