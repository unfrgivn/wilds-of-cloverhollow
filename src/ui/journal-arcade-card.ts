import { element, setAttribute, setStyle } from "./dom";
import { CHAMPION_BADGE_MARKUP, type ArcadeLedgerFilter } from "./journal-arcade-helpers";
import type { JournalFieldNoteSource } from "./journal-field-note-data";
import { createPortraitMedallion } from "./portrait-medallion";
import {
  evaluateMinigameLedger, gameHostExpression,
  type MinigameLedgerSummary, type ValleyGameEntry,
} from "../platform/minigame-ledger";

const SVG_NS = "http://www.w3.org/2000/svg";

export function makeSvg(className: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = markup;
  return svg;
}

export function makeButton(className: string, ariaLabel: string, text: string): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button"; btn.setAttribute("aria-label", ariaLabel); btn.textContent = text;
  return btn;
}

export function summarizeFromView(
  view: JournalFieldNoteSource | null | undefined,
): MinigameLedgerSummary {
  const prizesOwned = view?.prizesOwned ?? view?.prizes?.filter((p) => p.owned).length ?? 0;
  const prizesTotal = view?.prizesTotal ?? view?.prizes?.length ?? 13;
  return evaluateMinigameLedger({ records: view?.arcadeRecords, prizesOwned, prizesTotal });
}

export function ledgerSignature(
  summary: MinigameLedgerSummary, filter: ArcadeLedgerFilter,
): string {
  const rows = summary.games.map((g) => `${g.id}:${g.best}:${g.stars}:${g.bestLabel}`).join("|");
  return `${filter}::${rows}`;
}

/** Formats an accessible summary & desktop hover tooltip for a Valley Games ledger card. */
export const formatValleyGameCardSummary = (
  e: Pick<ValleyGameEntry, "title" | "location" | "stars" | "bestLabel" | "nextGoalLabel">,
): string =>
  `${e.title} (${e.location}) — ${e.stars} of 3 stars · ${e.bestLabel} · ${e.nextGoalLabel}`;

export function buildGameCard(entry: ValleyGameEntry): HTMLElement {
  const cls = entry.stars === 3 ? "is-champion" : entry.played ? "is-played" : "is-unplayed";
  const card = element("article", `journal-arcade-item ${cls}`);
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
  setAttribute(card, "data-game", entry.id); setAttribute(card, "data-stars", String(entry.stars));
  const summary = formatValleyGameCardSummary(entry);
  setAttribute(card, "aria-label", summary); setAttribute(card, "title", summary);
  if (entry.played) setStyle(card, "border-left-color", entry.accent);
  const portraitWrap = element("div", "journal-arcade-portrait-wrap", card);
  portraitWrap.append(createPortraitMedallion(
    entry.hostCast, gameHostExpression(entry.stars),
    { size: 38, className: "journal-arcade-host", accent: entry.accent },
  ));
  if (entry.stars === 3)
    portraitWrap.append(makeSvg("journal-arcade-corner-badge", CHAMPION_BADGE_MARKUP));

  const body = element("div", "journal-arcade-body", card);
  const top = element("div", "journal-arcade-row-top", body);
  element("span", "journal-arcade-name", top).textContent = entry.title;
  element("span", "journal-arcade-loc", top).textContent = entry.location;

  const bottom = element("div", "journal-arcade-row-bottom", body);
  const stars = element("span", "journal-arcade-stars", bottom);
  setAttribute(stars, "role", "img");
  setAttribute(stars, "aria-label", `${entry.stars} of 3 stars`);
  for (let i = 0; i < 3; i += 1) {
    const pip = element("span", i < entry.stars ? "is-filled" : "is-empty", stars);
    setAttribute(pip, "aria-hidden", "true"); pip.textContent = i < entry.stars ? "★" : "☆";
  }
  element("span", "journal-arcade-best", bottom).textContent = entry.bestLabel;
  const goalCls = entry.stars === 3 ? "journal-arcade-goal is-champion" : "journal-arcade-goal";
  element("span", goalCls, bottom).textContent = entry.nextGoalLabel;
  return card;
}
