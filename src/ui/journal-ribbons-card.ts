import { element, setAttribute, setStyle } from "./dom";
import {
  createHeaderRibbonEmblem, createMeritRibbonEmblem, parseRibbonProgress, ribbonGridColumnCount,
} from "./journal-ribbons-art";
import type { MeritRibbonEntry } from "../core/ribbons";

export const isFocusableTarget = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

export function ribbonGridColumns(grid: HTMLElement): number {
  if (typeof window === "undefined") return 5;
  const raw = window.getComputedStyle(grid).gridTemplateColumns.trim();
  if (raw !== "" && raw !== "none" && !raw.includes("("))
    return Math.max(1, raw.split(/\s+/).length);
  return ribbonGridColumnCount(window.innerWidth);
}

export function makeRibbonButton(
  className: string, ariaLabel: string, text = "",
): HTMLButtonElement {
  const button = element("button", className);
  button.type = "button"; button.setAttribute("aria-label", ariaLabel);
  if (text !== "") button.textContent = text;
  return button;
}

export function buildRibbonBanner(): {
  banner: HTMLButtonElement; bannerLabel: HTMLSpanElement;
} {
  const banner = makeRibbonButton("journal-ribbons-banner", "Inspect Valley Merit Ribbons");
  banner.hidden = true;
  const bannerMain = element("span", "journal-ribbons-banner-main", banner);
  const bannerLabel = element("span", "journal-ribbons-banner-label");
  bannerMain.append(createHeaderRibbonEmblem("journal-ribbons-banner-emblem"), bannerLabel);
  element("span", "journal-ribbons-banner-cta", banner).textContent = "View ›";
  return { banner, bannerLabel };
}

export function buildRibbonTile(ribbon: MeritRibbonEntry): HTMLDivElement {
  const tile = element("div", `journal-ribbon-tile ${ribbon.earned ? "is-earned" : "is-locked"}`);
  tile.tabIndex = 0; setAttribute(tile, "role", "listitem");
  const status = ribbon.earned ? "Earned" : `Locked (${ribbon.progressText})`;
  const summary = `${ribbon.title} — ${status}: ${ribbon.description}`;
  setAttribute(tile, "aria-label", summary); setAttribute(tile, "title", summary);
  setAttribute(tile, "data-ribbon", ribbon.id);
  setAttribute(tile, "data-category", ribbon.category);
  setAttribute(tile, "data-earned", String(ribbon.earned));
  if (ribbon.earned) setStyle(tile, "border-left-color", ribbon.color);
  const emblemWrap = element("div", "journal-ribbon-emblem-wrap", tile);
  if (ribbon.earned) setStyle(emblemWrap, "border-color", ribbon.color);
  emblemWrap.append(createMeritRibbonEmblem(ribbon));
  const copy = element("div", "journal-ribbon-copy", tile);
  const top = element("div", "journal-ribbon-top", copy);
  element("span", "journal-ribbon-name", top).textContent = ribbon.earned
    ? `${ribbon.title} ★` : ribbon.title;
  if (!ribbon.earned) {
    element("span", "journal-ribbon-progress", top).textContent = ribbon.progressText;
  }
  element("p", "journal-ribbon-desc", copy).textContent = ribbon.description;
  const progress = ribbon.earned ? null : parseRibbonProgress(ribbon.progressText);
  if (progress !== null) {
    const bar = element("div", "journal-ribbon-bar", copy);
    bar.classList.toggle("is-in-progress", progress.current > 0);
    setAttribute(bar, "role", "progressbar"); setAttribute(bar, "aria-valuemin", "0");
    setAttribute(bar, "aria-valuemax", String(progress.total));
    setAttribute(bar, "aria-valuenow", String(progress.current));
    setAttribute(
      bar, "aria-valuetext", `${progress.current}/${progress.total} (${progress.percent}%)`,
    );
    setAttribute(
      bar, "aria-label", `${ribbon.title} progress: ${progress.current} of ${progress.total}`,
    );
    const fill = element("span", "journal-ribbon-bar-fill", bar);
    setAttribute(fill, "aria-hidden", "true");
    setStyle(fill, "width", `${progress.percent}%`);
    setStyle(fill, "background-color", ribbon.color);
  }
  return tile;
}
