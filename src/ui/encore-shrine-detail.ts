import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute, setText } from "./dom";
import { computeEncoreCoins, type EncoreBossView, type EncoreModifierId,
  type EncoreShrineView } from "../core";
import { createPortraitMedallion, encoreBossPortraitCast } from "./portrait-medallion";
import { WON_CORNER_STAR_MARKUP } from "./encore-shrine-odds";
export type EncoreStickerArt = (critterId: string, frameName: string) => AtlasImage | null;
export type ShelfPipFocusable = { focus: (options?: FocusOptions) => void };
export type ShelfPipStrip = {
  contains: (node: unknown) => boolean;
  querySelectorAll: (selector: string) => Iterable<ShelfPipFocusable>;
};
export type EncoreDetailIcons = {
  makeTrophyImg: (className: string) => HTMLImageElement;
  makeEncoreSvg: (className: string, viewBox: string, markup: string) => SVGSVGElement;
  bossCrestSvg: (won: boolean) => SVGSVGElement; starSvg: (filled: boolean) => SVGSVGElement;
};
export type EncoreSpotlightPanel = {
  sync: (boss: EncoreBossView | undefined, stickerArt: EncoreStickerArt) => void;
};
/** Computes a deterministic render cache signature for the Dream Memory Shrine modal. */
export function buildEncoreRenderKey(
  selectedId: string, mods: readonly EncoreModifierId[],
  view: EncoreShrineView, stickerArt: EncoreStickerArt,
): string {
  return [
    selectedId, mods.join(","), view.trophiesEarned, view.starsEarned,
    ...view.bosses.map((b) =>
      `${b.critterId}:${b.unlocked ? 1 : 0}:${b.stars}:${b.trophyEarned ? 1 : 0}:${b.clears}:` +
      `${b.modifiersCleared.join(".")}:` +
      `${b.unlocked ? (stickerArt(b.critterId, b.stickerFrame)?.src ?? "") : ""}`),
  ].join("|");
}
/** Creates the spotlight portrait, blurb, and Clubhouse trophy banner inside the detail pane. */
export function createEncoreSpotlightPanel(
  detailPane: HTMLElement, makeTrophyImg: (className: string) => HTMLImageElement,
): EncoreSpotlightPanel {
  const spotlight = element("div", "encore-spotlight", detailPane);
  const spotlightArt = element("div", "encore-spotlight-art", spotlight);
  const spotlightCopy = element("div", "encore-spotlight-copy", spotlight);
  const spotlightTitle = element("h3", "encore-spotlight-title", spotlightCopy);
  const spotlightRegion = element("span", "encore-spotlight-region", spotlightCopy);
  const spotlightBlurb = element("p", "encore-spotlight-blurb", spotlightCopy);
  const trophyStrip = element("div", "encore-trophy-strip", detailPane);
  trophyStrip.append(makeTrophyImg("encore-trophy-mini"));
  const trophyLabel = element("span", "encore-trophy-label", trophyStrip);
  const sync = (boss: EncoreBossView | undefined, stickerArt: EncoreStickerArt): void => {
    spotlightArt.replaceChildren();
    if (boss === undefined) return;
    const heroArt = boss.unlocked ? stickerArt(boss.critterId, boss.stickerFrame) : null;
    if (boss.unlocked && heroArt !== null)
      applyAtlasCrop(element("div", "encore-spotlight-sprite", spotlightArt), heroArt);
    else element("span", "encore-boss-lock", spotlightArt).textContent = boss.unlocked ? "★" : "?";
    setText(spotlightTitle, boss.title);
    setText(spotlightRegion,
      boss.clears > 0 ? `${boss.region} · Cleared ${boss.clears}×` : boss.region);
    setText(spotlightBlurb, boss.blurb);
    trophyStrip.classList.toggle("is-earned", boss.trophyEarned);
    setText(trophyLabel, boss.trophyEarned
      ? `Clubhouse Trophy Earned: ${boss.trophyName}`
      : `Win with 1+ ★ to earn: ${boss.trophyName}`);
  };
  return { sync };
}
/** Formats a spoiler-safe tooltip for one Clubhouse Trophy Shelf pip. */
export function encoreShelfPipTooltip(
  boss: Pick<EncoreBossView, "title" | "unlocked" | "trophyEarned" | "trophyName" | "stars">,
): string {
  if (boss.trophyEarned) return `${boss.title} — ${boss.trophyName} (${boss.stars}/3 ★)`;
  if (boss.unlocked) return `${boss.title} — Win with 1+ ★ to earn ${boss.trophyName}`;
  return "Locked Clubhouse Trophy — calm this boss in story to unlock";
}
const isDomShelf = (strip: HTMLElement | ShelfPipStrip): strip is HTMLElement =>
  typeof HTMLElement !== "undefined" && strip instanceof HTMLElement;
/** Steps horizontal roving keyboard focus across the 16 Clubhouse Trophy Shelf pips. */
export function stepEncoreShelfPipFocus(
  shelfPips: HTMLElement | ShelfPipStrip, active: unknown, code: string,
): boolean {
  if (code !== "ArrowLeft" && code !== "ArrowRight" && code !== "Home" && code !== "End")
    return false;
  let pips: ShelfPipFocusable[];
  if (isDomShelf(shelfPips)) {
    if (!(active instanceof HTMLButtonElement) || !shelfPips.contains(active)) return false;
    pips = [...shelfPips.querySelectorAll<HTMLButtonElement>(".encore-shelf-pip")];
  } else {
    if (active === null || active === undefined || !shelfPips.contains(active)) return false;
    pips = [...shelfPips.querySelectorAll(".encore-shelf-pip")];
  }
  const idx = pips.findIndex((pip) => pip === active);
  if (idx < 0 || pips.length === 0) return false;
  const next = code === "Home" ? 0 : code === "End" ? pips.length - 1
    : (idx + (code === "ArrowRight" ? 1 : -1) + pips.length) % pips.length;
  pips[next]?.focus({ preventScroll: true });
  return true;
}
/** Renders the Clubhouse Shelf progress label and interactive boss-jump trophy pips. */
export function renderEncoreShelfPips(
  shelfLabel: HTMLElement, shelfPips: HTMLElement,
  view: EncoreShrineView, makeTrophyImg: (className: string) => HTMLImageElement,
  selectedId?: string, onSelectBoss?: (critterId: string) => void,
): void {
  setText(shelfLabel, `Clubhouse Shelf · ${view.trophiesEarned}/${view.trophiesTotal} Trophies`);
  shelfPips.setAttribute("role", "progressbar");
  shelfPips.setAttribute("aria-valuemin", "0");
  shelfPips.setAttribute("aria-valuemax", String(Math.max(1, view.trophiesTotal)));
  shelfPips.setAttribute("aria-valuenow", String(view.trophiesEarned));
  const trophiesOf = `${view.trophiesEarned} of ${view.trophiesTotal}`;
  setAttribute(shelfPips, "aria-valuetext", `${trophiesOf} Clubhouse trophies`);
  setAttribute(shelfPips, "aria-label", `Clubhouse trophies earned: ${trophiesOf}`);
  setAttribute(
    shelfPips, "title",
    `Clubhouse Shelf: ${view.trophiesEarned}/${view.trophiesTotal} trophies earned`,
  );
  const activePipId =
    typeof document !== "undefined" && typeof HTMLElement !== "undefined" &&
      document.activeElement instanceof HTMLElement && shelfPips.contains(document.activeElement)
      ? document.activeElement.getAttribute("data-shelf-boss") : null;
  shelfPips.replaceChildren();
  let refocusPip: HTMLButtonElement | null = null;
  for (const boss of view.bosses) {
    const selected = boss.critterId === selectedId;
    const classes = [
      "encore-shelf-pip", boss.trophyEarned ? "is-earned" : "",
      boss.unlocked ? "is-unlocked" : "", selected ? "is-selected" : "",
    ].filter(Boolean).join(" ");
    const pip = element("button", classes, shelfPips);
    pip.type = "button";
    pip.setAttribute("data-shelf-boss", boss.critterId);
    pip.setAttribute("aria-pressed", String(selected));
    pip.title = encoreShelfPipTooltip(boss);
    pip.setAttribute("aria-label", pip.title);
    if (boss.trophyEarned) pip.append(makeTrophyImg("encore-shelf-pip-img"));
    pip.addEventListener("click", () => onSelectBoss?.(boss.critterId));
    if (activePipId !== null && boss.critterId === activePipId) refocusPip = pip;
  }
  refocusPip?.focus({ preventScroll: true });
}
/** Builds a single replayable boss roster card shell (portrait medallion or crest + copy). */
export function createEncoreBossCardShell(
  rosterGrid: HTMLElement, boss: EncoreBossView, selected: boolean,
  icons: Pick<EncoreDetailIcons, "makeEncoreSvg" | "bossCrestSvg">, onSelect: () => void,
): { btn: HTMLButtonElement; copy: HTMLDivElement } {
  const won = boss.trophyEarned;
  const classes = [
    "encore-boss-card", selected ? "is-selected" : "", boss.unlocked ? "is-unlocked" : "is-locked",
    won ? "is-won" : "is-open", boss.isFinale ? "is-finale" : "",
  ].filter(Boolean).join(" ");
  const btn = element("button", classes, rosterGrid);
  btn.type = "button"; btn.setAttribute("role", "option");
  btn.setAttribute("aria-selected", String(selected));
  btn.setAttribute("data-encore-boss", boss.critterId);
  btn.setAttribute("data-unlocked", String(boss.unlocked));
  btn.setAttribute("data-stars", String(boss.stars));
  btn.title = boss.unlocked
    ? `${boss.title} (${boss.region}) · ${boss.stars}/3 ★`
    : "Locked — calm this boss in story to unlock";
  const medallionWrap = element("div", "encore-boss-medallion-wrap", btn);
  const castId = encoreBossPortraitCast(boss.critterId, true);
  if (castId !== null) {
    medallionWrap.append(createPortraitMedallion(castId, won ? "happy" : "determined", {
      size: 40, className: "encore-boss-medallion",
    }));
    if (won) medallionWrap.append(
      icons.makeEncoreSvg("encore-boss-corner-badge", "0 0 32 32", WON_CORNER_STAR_MARKUP),
    );
  } else medallionWrap.append(icons.bossCrestSvg(won));
  const copy = element("div", "encore-boss-copy", btn);
  element("span", "encore-boss-name", copy).textContent = boss.title;
  element("span", "encore-boss-region", copy).textContent = boss.region;
  btn.addEventListener("click", onSelect);
  return { btn, copy };
}
/** Builds a Star Challenge modifier toggle pill around a caller-provided key badge. */
export function createEncoreModifierPill(
  modList: HTMLElement, mod: EncoreShrineView["modifiers"][number], modKey: HTMLSpanElement,
  active: boolean, cleared: boolean, starSvg: (filled: boolean) => SVGSVGElement,
  onToggle: () => void,
): HTMLButtonElement {
  const pill = element("button", `encore-mod-pill${active ? " is-active" : ""}`, modList);
  pill.type = "button"; pill.setAttribute("role", "switch");
  pill.setAttribute("aria-checked", String(active));
  pill.setAttribute("data-encore-modifier", mod.id);
  const keyText = modKey.textContent?.trim() ?? "";
  pill.title = keyText
    ? `${mod.name} (${keyText}): ${mod.description}` : `${mod.name}: ${mod.description}`;
  element("span", "encore-mod-check", pill).append(starSvg(active));
  const copy = element("div", "encore-mod-copy", pill);
  const top = element("div", "encore-mod-head", copy);
  element("span", "encore-mod-name", top).append(modKey, mod.name);
  element("span", "encore-mod-tag", top).textContent =
    cleared ? "★ Cleared" : active ? "Active" : "Off";
  element("span", "encore-mod-desc", copy).textContent = mod.description;
  pill.addEventListener("click", onToggle);
  return pill;
}
/** Updates the live reward preview pills and Launch button state for the selected rematch. */
export function syncEncoreLaunchSummary(
  rewardCoins: HTMLElement, rewardStars: HTMLElement, launchBtn: HTMLButtonElement,
  view: EncoreShrineView, mods: readonly EncoreModifierId[], boss: EncoreBossView | undefined,
): void {
  const coins = computeEncoreCoins(view, mods);
  setText(rewardCoins, `Reward: +${coins} coins`);
  setText(rewardStars, mods.length > 0 ? `★ ${mods.length}-Star Challenge` : "Cozy Rematch");
  const launchBoss = boss !== undefined && boss.unlocked ? boss : null;
  const canLaunch = launchBoss !== null; launchBtn.disabled = !canLaunch;
  setText(launchBtn, canLaunch ? "Replay Calm-Down!" : "Calm in Story to Unlock");
  const modeTag = mods.length > 0 ? `${mods.length}★` : "Cozy";
  launchBtn.title = launchBoss !== null
    ? `Start ${launchBoss.title} rematch (+${coins} coins · ${modeTag}) (Enter)`
    : "Calm this boss in the main story to unlock";
}
