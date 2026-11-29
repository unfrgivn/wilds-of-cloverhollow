import "./journal-chronicle-puzzles.css";
import type { PuzzleLedgerEntry, PuzzleLedgerSummary } from "../core/puzzle-ledger";
import { element, setAttribute } from "./dom";

export type PuzzlesTabCopy = {
  tabLabel: string;
  countText: string;
  footerText: string;
  complete: boolean;
};

/** Deterministic change signature for the Valley Spatial Puzzles ledger summary. */
export function puzzlesSignature(puzzles: PuzzleLedgerSummary | undefined): string {
  if (puzzles === undefined) return "none";
  const items = puzzles.entries.map((entry) => `${entry.id}:${entry.solved ? 1 : 0}`).join(",");
  return `${puzzles.solvedCount}/${puzzles.totalCount}:${items}`;
}

/** Computes tab pill, header count, and footer copy for the Puzzles Chronicle tab. */
export function describePuzzlesTab(puzzles: PuzzleLedgerSummary | undefined): PuzzlesTabCopy {
  const solved = puzzles?.solvedCount ?? 0;
  const total = puzzles?.totalCount ?? 0;
  const complete = puzzles?.complete ?? false;
  return {
    tabLabel: `Puzzles · ${solved}/${total}`,
    complete,
    countText: complete ? `★ ${solved}/${total} Solved!` : `${solved}/${total} Solved`,
    footerText: complete
      ? `★ All ${total} Valley Spatial Puzzles Solved across Cloverhollow!`
      : "Use your Lantern, Lasso, Flute & friends to solve puzzles across the valley!",
  };
}

/** Builds a single hand-inked spatial puzzle card for the 2-column Puzzles Ledger grid. */
export function buildPuzzleCard(entry: PuzzleLedgerEntry): HTMLElement {
  const card = element(
    "article",
    `journal-puzzle-card ${entry.solved ? "is-solved" : "is-unsolved"}`,
  );
  card.tabIndex = 0;
  setAttribute(card, "role", "listitem");
  setAttribute(card, "data-puzzle", entry.id);
  setAttribute(card, "data-puzzle-area", entry.areaId);
  setAttribute(card, "data-puzzle-solved", String(entry.solved));
  card.style.setProperty("--puzzle-accent", entry.accent);

  const head = element("div", "journal-chronicle-row", card);
  element("span", "journal-puzzle-title", head).textContent = entry.title;
  const pillCls = entry.solved
    ? "journal-chronicle-pill is-done"
    : "journal-chronicle-pill is-muted";
  element("span", pillCls, head).textContent = entry.solved ? "✓ Solved" : "○ Unsolved";

  const meta = element("div", "journal-puzzle-meta", card);
  element("span", "journal-puzzle-area", meta).textContent = entry.areaName;

  const chips = element("div", "journal-puzzle-chips", card);
  for (const mechanic of entry.mechanics) {
    element("span", "journal-puzzle-chip", chips).textContent = mechanic;
  }

  element("p", "journal-puzzle-reward", card).textContent = `✦ ${entry.rewardLabel}`;
  return card;
}
