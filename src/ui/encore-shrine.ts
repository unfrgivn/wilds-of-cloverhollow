import "./encore-shrine.css";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute, setText } from "./dom";
import type { HudInputMode } from "./hud-hints";
import {
  computeEncoreCoins, ENCORE_MODIFIER_IDS,
  type EncoreBossView, type EncoreModifierId, type EncoreShrineView,
} from "../core";
import type { ShortcutKeyEvent } from "../shell/input-shortcuts";
import {
  createPortraitMedallion, encoreBossPortraitCast, preloadPortraitMedallions,
} from "./portrait-medallion";
import { modalDigitIndex } from "./journal-nav";
import {
  createEncoreOddsStrip, WON_CORNER_STAR_MARKUP, type EncoreRematchOddsSummary,
} from "./encore-shrine-odds";
import {
  bossCrestSvg, encoreFooterHint, makeEncoreSvg, makeTrophyImg,
  MODIFIER_SHORT_NAMES, mountEncoreShrineSession, starSvg, type EncoreShrineSession,
} from "./encore-shrine-session";

export { encoreFooterHint, mountEncoreShrineSession, type EncoreShrineSession };

export type EncoreShrineRenderParams = {
  view: EncoreShrineView;
  stickerArt: (critterId: string, frameName: string) => AtlasImage | null;
  oddsFor?: (bossId: string, modifiers: readonly EncoreModifierId[]) =>
    EncoreRematchOddsSummary | null;
  inputMode?: HudInputMode;
  touchActive?: boolean;
};

const NAV_DIRS: Readonly<Record<string, readonly [-1 | 0 | 1, -1 | 0 | 1]>> = {
  ArrowRight: [1, 0], KeyD: [1, 0], ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowDown: [0, 1], KeyS: [0, 1], ArrowUp: [0, -1], KeyW: [0, -1],
};

/** Computes the target boss roster index for Home/End/PageUp/PageDown (2 rows = 6 cards). */
export function encoreBossJumpIndex(
  code: string,
  currentIndex: number,
  bossCount: number,
): number | null {
  if (bossCount <= 0) return null;
  if (code === "Home") return 0;
  if (code === "End") return bossCount - 1;
  if (code === "PageDown") return Math.min(bossCount - 1, currentIndex + 6);
  if (code === "PageUp") return Math.max(0, currentIndex - 6);
  return null;
}

export type EncoreBattleBannerView = {
  visible: boolean;
  modifiers: readonly EncoreModifierId[];
};

export type EncoreShrineOverlay = {
  root: HTMLDivElement;
  battleBanner: HTMLDivElement;
  isOpen: () => boolean;
  open: (params: EncoreShrineRenderParams) => void;
  sync: (params: EncoreShrineRenderParams) => void;
  close: () => void;
  renderBattleBanner: (banner: EncoreBattleBannerView) => void;
  selectedBossId: () => string;
  selectedModifiers: () => EncoreModifierId[];
  stepNav: (dx: number, dy: number) => void;
  toggleModifier: (id: EncoreModifierId) => void;
  cycleModifier: (delta: -1 | 1) => void;
  activateLaunch: () => void;
  onLaunch: (handler: (bossId: string, modifiers: EncoreModifierId[]) => void) => void;
  onClose: (handler: () => void) => void;
  onSelect: (handler: () => void) => void;
  onToggle: (handler: (active: boolean) => void) => void;
  handleKeydown: (event: ShortcutKeyEvent) => boolean;
};

/** Creates the tactile Dream Memory Shrine overlay and Encore battle modifier banner. */
export function createEncoreShrine(parent: HTMLElement): EncoreShrineOverlay {
  const root = element("div", "sticker-ui encore-shrine", parent);
  root.hidden = true;

  const card = element("section", "encore-card", root);
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", "Dream Memory Shrine");
  card.tabIndex = -1;

  const head = element("header", "encore-head", card);
  const titleWrap = element("div", "encore-title-wrap", head);
  titleWrap.append(makeTrophyImg("encore-trophy-icon"));
  const title = element("h2", "encore-title", titleWrap);
  title.textContent = "DREAM MEMORY SHRINE";
  const stats = element("div", "encore-stats", titleWrap);
  const trophyPill = element("span", "encore-stat-pill", stats);
  trophyPill.setAttribute("data-encore-trophies", "0");
  const starsPill = element("span", "encore-stat-pill is-stars", stats);
  starsPill.setAttribute("data-encore-stars", "0");

  const closeBtn = element("button", "encore-close", head);
  closeBtn.type = "button";
  closeBtn.textContent = "×";
  closeBtn.setAttribute("aria-label", "Close Dream Memory Shrine");

  const body = element("div", "encore-body", card);
  const rosterPane = element("div", "encore-roster-pane", body);
  const rosterGrid = element("div", "encore-roster-grid", rosterPane);
  rosterGrid.setAttribute("role", "listbox");
  rosterGrid.setAttribute("aria-label", "Replayable Boss Memories");
  const shelfBar = element("div", "encore-shelf-bar", rosterPane);
  const shelfLabel = element("span", "encore-shelf-label", shelfBar);
  const shelfPips = element("div", "encore-shelf-pips", shelfBar);

  const detailPane = element("aside", "encore-detail-pane", body);
  const spotlight = element("div", "encore-spotlight", detailPane);
  const spotlightArt = element("div", "encore-spotlight-art", spotlight);
  const spotlightCopy = element("div", "encore-spotlight-copy", spotlight);
  const spotlightTitle = element("h3", "encore-spotlight-title", spotlightCopy);
  const spotlightRegion = element("span", "encore-spotlight-region", spotlightCopy);
  const spotlightBlurb = element("p", "encore-spotlight-blurb", spotlightCopy);

  const trophyStrip = element("div", "encore-trophy-strip", detailPane);
  trophyStrip.append(makeTrophyImg("encore-trophy-mini"));
  const trophyLabel = element("span", "encore-trophy-label", trophyStrip);

  const modBox = element("div", "encore-modifiers", detailPane);
  const modHeading = element("p", "encore-section-label", modBox);
  modHeading.textContent = "Star Challenge Modifiers";
  const modList = element("div", "encore-mod-list", modBox);

  const oddsStrip = createEncoreOddsStrip(detailPane);

  const launchBox = element("div", "encore-launch-box", detailPane);
  const rewardPreview = element("div", "encore-reward-preview", launchBox);
  rewardPreview.setAttribute("aria-live", "polite");
  rewardPreview.setAttribute("aria-atomic", "true");
  const rewardCoins = element("span", "encore-reward-coins", rewardPreview);
  const rewardStars = element("span", "encore-reward-stars", rewardPreview);
  const launchBtn = element("button", "encore-launch", launchBox);
  launchBtn.type = "button";
  launchBtn.textContent = "Replay Calm-Down!";

  const footHint = element("p", "encore-foot-hint", card);
  footHint.textContent = encoreFooterHint();

  const battleBanner = element("div", "sticker-ui encore-battle-banner", parent);
  battleBanner.hidden = true;
  battleBanner.setAttribute("aria-live", "polite");
  battleBanner.setAttribute("aria-atomic", "true");

  let openState = false;
  let currentParams: EncoreShrineRenderParams | null = null;
  let selectedId = "";
  let lastRenderKey = "";
  const activeModifiers = new Set<EncoreModifierId>();
  let launchHandler: ((bossId: string, modifiers: EncoreModifierId[]) => void) | null = null;
  let closeHandler: (() => void) | null = null;
  let selectHandler: (() => void) | null = null;
  let toggleHandler: ((active: boolean) => void) | null = null;

  const orderedModifiers = (): EncoreModifierId[] =>
    ENCORE_MODIFIER_IDS.filter((id) => activeModifiers.has(id));

  const currentBoss = (): EncoreBossView | undefined => {
    const bosses = currentParams?.view.bosses ?? [];
    return bosses.find((item) => item.critterId === selectedId) ?? bosses[0];
  };

  const pickDefaultBoss = (view: EncoreShrineView): string => {
    if (view.bosses.some((item) => item.critterId === selectedId)) return selectedId;
    const firstUnlocked = view.bosses.find((item) => item.unlocked);
    return firstUnlocked?.critterId ?? view.bosses[0]?.critterId ?? "";
  };

  const renderAll = (): void => {
    if (currentParams === null) return;
    const { view, stickerArt } = currentParams;
    selectedId = pickDefaultBoss(view);
    const mods = orderedModifiers();
    const boss = currentBoss();
    oddsStrip.sync(
      boss !== undefined ? (currentParams.oddsFor?.(boss.critterId, mods) ?? null) : null,
    );
    const key = [
      selectedId,
      mods.join(","),
      view.trophiesEarned,
      view.starsEarned,
      ...view.bosses.map(
        (b) =>
          `${b.critterId}:${b.unlocked ? 1 : 0}:${b.stars}:${b.trophyEarned ? 1 : 0}:` +
          `${b.clears}:${b.modifiersCleared.join(".")}:` +
          `${b.unlocked ? (stickerArt(b.critterId, b.stickerFrame)?.src ?? "") : ""}`,
      ),
    ].join("|");
    if (key === lastRenderKey) return;
    lastRenderKey = key;
    setText(trophyPill, `Trophies ${view.trophiesEarned}/${view.trophiesTotal}`);
    setAttribute(trophyPill, "data-encore-trophies", String(view.trophiesEarned));
    setText(starsPill, `★ ${view.starsEarned}/${view.starsTotal}`);
    setAttribute(starsPill, "data-encore-stars", String(view.starsEarned));

    rosterGrid.innerHTML = "";
    for (const boss of view.bosses) {
      const selected = boss.critterId === selectedId;
      const won = boss.trophyEarned;
      const classes = [
        "encore-boss-card", selected ? "is-selected" : "",
        boss.unlocked ? "is-unlocked" : "is-locked", won ? "is-won" : "is-open",
        boss.isFinale ? "is-finale" : "",
      ].filter(Boolean).join(" ");
      const btn = element("button", classes, rosterGrid);
      btn.type = "button";
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(selected));
      btn.setAttribute("data-encore-boss", boss.critterId);
      btn.setAttribute("data-unlocked", String(boss.unlocked));
      btn.setAttribute("data-stars", String(boss.stars));

      const medallionWrap = element("div", "encore-boss-medallion-wrap", btn);
      const castId = encoreBossPortraitCast(boss.critterId, true);
      if (castId !== null) {
        medallionWrap.append(createPortraitMedallion(castId, won ? "happy" : "determined", {
          size: 40, className: "encore-boss-medallion",
        }));
        if (won) {
          medallionWrap.append(
            makeEncoreSvg("encore-boss-corner-badge", "0 0 32 32", WON_CORNER_STAR_MARKUP),
          );
        }
      } else {
        medallionWrap.append(bossCrestSvg(won));
      }

      const copy = element("div", "encore-boss-copy", btn);
      const name = element("span", "encore-boss-name", copy);
      name.textContent = boss.title;
      const region = element("span", "encore-boss-region", copy);
      region.textContent = boss.region;
      const starsRow = element("span", "encore-boss-stars", copy);
      starsRow.setAttribute("role", "img");
      starsRow.setAttribute("aria-label", `${boss.stars} of 3 stars`);
      for (let index = 0; index < ENCORE_MODIFIER_IDS.length; index += 1) {
        starsRow.append(starSvg(index < boss.stars));
      }
      btn.addEventListener("click", () => {
        if (selectedId !== boss.critterId) {
          selectedId = boss.critterId;
          selectHandler?.();
          renderAll();
        }
      });
    }

    setText(shelfLabel, `Clubhouse Shelf · ${view.trophiesEarned}/${view.trophiesTotal} Trophies`);
    shelfPips.innerHTML = "";
    for (const boss of view.bosses) {
      const pip = element(
        "span", `encore-shelf-pip${boss.trophyEarned ? " is-earned" : ""}`, shelfPips,
      );
      if (boss.trophyEarned) pip.append(makeTrophyImg("encore-shelf-pip-img"));
    }

    spotlightArt.innerHTML = "";
    if (boss !== undefined) {
      const heroArt = boss.unlocked ? stickerArt(boss.critterId, boss.stickerFrame) : null;
      if (boss.unlocked && heroArt !== null) {
        const sprite = element("div", "encore-spotlight-sprite", spotlightArt);
        applyAtlasCrop(sprite, heroArt);
      } else {
        const mark = element("span", "encore-boss-lock", spotlightArt);
        mark.textContent = boss.unlocked ? "★" : "?";
      }
      setText(spotlightTitle, boss.title);
      setText(
        spotlightRegion,
        boss.clears > 0 ? `${boss.region} · Cleared ${boss.clears}×` : boss.region,
      );
      setText(spotlightBlurb, boss.blurb);
      trophyStrip.classList.toggle("is-earned", boss.trophyEarned);
      setText(
        trophyLabel,
        boss.trophyEarned
          ? `Clubhouse Trophy Earned: ${boss.trophyName}`
          : `Win with 1+ ★ to earn: ${boss.trophyName}`,
      );
    }

    modList.innerHTML = "";
    const clearedSet = new Set<EncoreModifierId>(boss?.modifiersCleared ?? []);
    view.modifiers.forEach((mod, index) => {
      const active = activeModifiers.has(mod.id);
      const pill = element("button", `encore-mod-pill${active ? " is-active" : ""}`, modList);
      pill.type = "button";
      pill.setAttribute("role", "switch");
      pill.setAttribute("aria-checked", String(active));
      pill.setAttribute("data-encore-modifier", mod.id);
      const check = element("span", "encore-mod-check", pill);
      check.append(starSvg(active));
      const copy = element("div", "encore-mod-copy", pill);
      const top = element("div", "encore-mod-head", copy);
      const modName = element("span", "encore-mod-name", top);
      const modKey = element("span", "encore-mod-key", modName);
      modKey.setAttribute("aria-hidden", "true");
      modKey.textContent = String(index + 1);
      modName.append(mod.name);
      const modTag = element("span", "encore-mod-tag", top);
      modTag.textContent = clearedSet.has(mod.id) ? "★ Cleared" : active ? "Active" : "Off";
      const desc = element("span", "encore-mod-desc", copy);
      desc.textContent = mod.description;
      pill.addEventListener("click", () => toggleModifier(mod.id));
    });

    const coins = computeEncoreCoins(view, mods);
    setText(rewardCoins, `Reward: +${coins} coins`);
    setText(rewardStars, mods.length > 0 ? `★ ${mods.length}-Star Challenge` : "Cozy Rematch");
    const canLaunch = boss !== undefined && boss.unlocked;
    launchBtn.disabled = !canLaunch;
    setText(launchBtn, canLaunch ? "Replay Calm-Down!" : "Calm in Story to Unlock");
  };

  let modifierCursor = 0;
  const toggleModifier = (id: EncoreModifierId): void => {
    if (activeModifiers.has(id)) activeModifiers.delete(id);
    else activeModifiers.add(id);
    toggleHandler?.(activeModifiers.has(id));
    renderAll();
  };

  const cycleModifier = (delta: -1 | 1): void => {
    const count = ENCORE_MODIFIER_IDS.length;
    modifierCursor = (((modifierCursor + delta) % count) + count) % count;
    const modId = ENCORE_MODIFIER_IDS[modifierCursor];
    if (modId !== undefined) toggleModifier(modId);
  };

  const selectedIndex = (): number => {
    const bosses = currentParams?.view.bosses ?? [];
    return Math.max(0, bosses.findIndex((item) => item.critterId === selectedId));
  };

  const selectBossIndex = (nextIndex: number): void => {
    const bosses = currentParams?.view.bosses ?? [];
    if (bosses.length === 0) return;
    const clamped = Math.max(0, Math.min(bosses.length - 1, nextIndex));
    const nextBoss = bosses[clamped];
    if (nextBoss === undefined) return;
    if (nextBoss.critterId !== selectedId) {
      selectedId = nextBoss.critterId;
      selectHandler?.();
      renderAll();
    }
    const btn = rosterGrid.querySelector<HTMLElement>(`[data-encore-boss="${nextBoss.critterId}"]`);
    btn?.focus({ preventScroll: true });
    if (clamped === 0) rosterPane.scrollTop = 0;
    btn?.scrollIntoView?.({ block: "nearest" });
  };

  const stepNav = (dx: number, dy: number): void => {
    const len = currentParams?.view.bosses.length ?? 0;
    if (len === 0) return;
    const delta = dx + dy * 3;
    selectBossIndex((((selectedIndex() + delta) % len) + len) % len);
  };

  const activateLaunch = (): void => {
    const boss = currentBoss();
    if (boss === undefined || !boss.unlocked) return;
    launchHandler?.(boss.critterId, orderedModifiers());
  };

  const close = (): void => {
    if (!openState) return;
    openState = false;
    lastRenderKey = "";
    root.hidden = true;
    delete document.documentElement.dataset.encoreShrine;
    closeHandler?.();
  };

  const syncFooterHint = (params: EncoreShrineRenderParams): void => {
    const hint = encoreFooterHint(params.inputMode ?? "keyboard", params.touchActive ?? false);
    setText(footHint, hint);
  };

  const open = (params: EncoreShrineRenderParams): void => {
    currentParams = params;
    openState = true;
    lastRenderKey = "";
    root.hidden = false;
    document.documentElement.dataset.encoreShrine = "open";
    void preloadPortraitMedallions();
    syncFooterHint(params);
    renderAll();
    card.focus({ preventScroll: true });
  };

  const sync = (params: EncoreShrineRenderParams): void => {
    currentParams = params;
    if (openState) {
      syncFooterHint(params);
      renderAll();
    }
  };

  const renderBattleBanner = (banner: EncoreBattleBannerView): void => {
    battleBanner.hidden = !banner.visible;
    if (!banner.visible) return;
    const labels = banner.modifiers.map((id) => MODIFIER_SHORT_NAMES[id]);
    const text = labels.length > 0 ? `★ ENCORE · ${labels.join(" · ")}` : "★ DREAM ENCORE";
    setText(battleBanner, text);
  };

  closeBtn.addEventListener("click", close);
  launchBtn.addEventListener("click", activateLaunch);
  root.addEventListener("click", (event) => { if (event.target === root) close(); });

  const consume = (event: ShortcutKeyEvent, run: () => void): true => {
    event.preventDefault();
    event.stopPropagation();
    run();
    return true;
  };

  const handleKeydown = (event: ShortcutKeyEvent): boolean => {
    if (!openState) return false;
    const { code } = event;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!noMod && code !== "Escape") return false;
    if (code === "Escape" || code === "KeyX" || code === "KeyB") return consume(event, close);
    if (code === "Backspace") return consume(event, close);
    const digitIdx = modalDigitIndex(event, ENCORE_MODIFIER_IDS.length);
    if (digitIdx !== -1) {
      return consume(event, () => {
        const modId = ENCORE_MODIFIER_IDS[digitIdx];
        if (modId !== undefined) toggleModifier(modId);
      });
    }
    if (code === "BracketLeft" || code === "BracketRight") {
      return consume(event, () => { cycleModifier(code === "BracketLeft" ? -1 : 1); });
    }
    const dir = Object.hasOwn(NAV_DIRS, code) ? NAV_DIRS[code] : undefined;
    if (dir !== undefined) return consume(event, () => stepNav(dir[0], dir[1]));
    const jumpIdx = encoreBossJumpIndex(
      code, selectedIndex(), currentParams?.view.bosses.length ?? 0,
    );
    if (jumpIdx !== null) return consume(event, () => selectBossIndex(jumpIdx));
    if (code === "KeyZ") return consume(event, activateLaunch);
    if (code === "Enter" || code === "Space") {
      const target = event.target;
      if (typeof HTMLButtonElement !== "undefined" && target instanceof HTMLButtonElement) {
        if (target !== closeBtn && target.hasAttribute("data-encore-boss")) {
          return consume(event, activateLaunch);
        }
        return false;
      }
      if (target === card || target === document.body) return consume(event, activateLaunch);
    }
    return false;
  };

  return {
    root,
    battleBanner,
    isOpen: () => openState,
    open,
    sync,
    close,
    renderBattleBanner,
    selectedBossId: () => selectedId,
    selectedModifiers: orderedModifiers,
    stepNav,
    toggleModifier,
    cycleModifier,
    activateLaunch,
    onLaunch: (handler) => { launchHandler = handler; },
    onClose: (handler) => { closeHandler = handler; },
    onSelect: (handler) => { selectHandler = handler; },
    onToggle: (handler) => { toggleHandler = handler; },
    handleKeydown,
  };
}
