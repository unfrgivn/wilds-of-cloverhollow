import { element, setAttribute, setStyle } from "./dom";
import {
  BOSS_ACCENTS,
  trophyEmblemMarkup,
  WON_CORNER_BADGE_MARKUP,
} from "./journal-encore-art";
import { createPortraitMedallion, encoreBossPortraitCast } from "./portrait-medallion";
import type { JournalEncoreEntry } from "../core/encore";

const SVG_NS = "http://www.w3.org/2000/svg";

export const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

export function makeSvg(className: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = markup;
  return svg;
}

export function makeButton(
  className: string,
  ariaLabel: string,
  text: string,
): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button";
  btn.setAttribute("aria-label", ariaLabel);
  btn.textContent = text;
  return btn;
}

export function buildEncoreTile(entry: JournalEncoreEntry, revealed: boolean): HTMLElement {
  const accent = BOSS_ACCENTS[entry.id] ?? "#d9a441";
  const tile = element("article", `journal-encore-tile ${entry.won ? "is-won" : "is-open"}`);
  const summary = entry.won
    ? `${entry.title} — ${entry.stars}/${entry.maxStars} Stars · ${entry.trophyName}`
    : `${entry.title} — Unchallenged · Visit Sanctuary Shrine`;
  tile.tabIndex = 0;
  setAttribute(tile, "role", "listitem");
  setAttribute(tile, "aria-label", summary);
  setAttribute(tile, "title", summary);
  setAttribute(tile, "data-encore-boss", entry.id);
  setAttribute(tile, "data-encore-state", entry.won ? "won" : "open");
  if (entry.won) setStyle(tile, "border-left-color", accent);
  const castId = encoreBossPortraitCast(entry.id, revealed);
  if (castId !== null) {
    const wrap = element("div", "journal-encore-portrait-wrap", tile);
    wrap.append(createPortraitMedallion(
      castId, entry.won ? "happy" : "determined",
      { size: 32, className: "journal-encore-medallion", accent },
    ));
    if (entry.won) wrap.append(makeSvg("journal-encore-corner-badge", WON_CORNER_BADGE_MARKUP));
  } else {
    const emblemWrap = element("div", "journal-encore-emblem-wrap", tile);
    if (entry.won) setStyle(emblemWrap, "border-color", accent);
    emblemWrap.append(makeSvg("journal-encore-svg", trophyEmblemMarkup(entry.won, accent)));
  }
  const copy = element("div", "journal-encore-copy", tile);
  element("span", "journal-encore-name", copy).textContent =
    entry.won ? `${entry.title} ★` : entry.title;
  const starsRow = element("div", "journal-encore-stars-row", copy);
  if (entry.won) {
    const pips = element("span", "journal-encore-pips", starsRow);
    pips.setAttribute("aria-hidden", "true");
    for (let i = 0; i < entry.maxStars; i += 1) {
      const pip = element("span", i < entry.stars ? "is-filled" : "is-empty", pips);
      pip.textContent = i < entry.stars ? "★" : "☆";
    }
    element("span", "journal-encore-stars-label", starsRow).textContent =
      `${entry.stars}/${entry.maxStars} Stars`;
  } else {
    element("span", "journal-encore-pill", starsRow).textContent = "Unchallenged";
  }
  element("p", "journal-encore-sub", copy).textContent =
    entry.won ? entry.trophyName : "Visit Sanctuary Shrine";
  return tile;
}
