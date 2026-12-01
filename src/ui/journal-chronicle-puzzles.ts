import "./journal-chronicle-puzzles.css";
import type { PuzzleLedgerEntry, PuzzleLedgerSummary } from "../core/puzzle-ledger";
import { element, setAttribute, setStyle, setText } from "./dom";
import { createJournalMeterBar } from "./journal-meter-bar";

export type PuzzlesTabCopy = {
  tabLabel: string; countText: string; footerText: string; complete: boolean;
};

export type PuzzleFilterId = "all" | "unsolved" | "solved" | "lantern" | "lasso" | "flute";

export const PUZZLE_FILTERS: readonly { id: PuzzleFilterId; label: string }[] = [
  { id: "all", label: "All" }, { id: "unsolved", label: "Unsolved" },
  { id: "solved", label: "Solved" }, { id: "lantern", label: "Prism / UV" },
  { id: "lasso", label: "Lasso" }, { id: "flute", label: "Flute" },
];

/** Filters Cloverhollow's spatial puzzle ledger by solved status or tool mechanic. */
export function filterPuzzleEntries(
  entries: readonly PuzzleLedgerEntry[], filter: PuzzleFilterId,
): PuzzleLedgerEntry[] {
  if (filter === "all") return [...entries];
  if (filter === "unsolved") return entries.filter((e) => !e.solved);
  if (filter === "solved") return entries.filter((e) => e.solved);
  const re = filter === "lantern" ? /Prism|Lantern/i : filter === "lasso" ? /Lasso/i : /Flute/i;
  return entries.filter((e) => e.mechanics.some((m) => re.test(m)));
}

/** Cozy empty-state copy when a Puzzles Ledger filter matches zero entries. */
export function emptyPuzzleFilterMessage(filter: PuzzleFilterId): string {
  if (filter === "solved") {
    return "No spatial puzzles solved yet — grab your Lantern, Lasso, or Flute and explore!";
  }
  if (filter === "unsolved") return "★ Every spatial puzzle across Cloverhollow is already solved!";
  if (filter === "lantern") return "No Prism or UV Lantern puzzles match right now.";
  if (filter === "lasso") return "No Rainbow Lasso puzzles match right now.";
  if (filter === "flute") return "No Harmony Flute puzzles match right now.";
  return "No spatial puzzles recorded yet.";
}

/** Builds a warm dashed empty-state card when a puzzle filter returns zero cards. */
export function buildPuzzleEmptyCard(filter: PuzzleFilterId): HTMLElement {
  const empty = element("p", "journal-puzzle-empty");
  setAttribute(empty, "role", "listitem");
  empty.textContent = emptyPuzzleFilterMessage(filter);
  return empty;
}

/** Creates the wrapped status & tool filter pill bar for the Valley Spatial Puzzles tab. */
export function createPuzzleFilterBar(onChange: (filter: PuzzleFilterId) => void): {
  root: HTMLElement; buttons: readonly HTMLButtonElement[];
  sync: (entries: readonly PuzzleLedgerEntry[], active: PuzzleFilterId) => void;
} {
  const root = element("div", "journal-puzzle-filters"); root.hidden = true;
  setAttribute(root, "role", "group"); setAttribute(root, "aria-label", "Filter spatial puzzles");
  const items = PUZZLE_FILTERS.map((def) => {
    const btn = element("button", "journal-puzzle-filter", root); btn.type = "button";
    btn.title = `Filter ${def.label} spatial puzzles (F / Shift+F)`;
    setAttribute(btn, "data-puzzle-filter", def.id);
    setAttribute(btn, "aria-pressed", String(def.id === "all"));
    btn.addEventListener("click", () => onChange(def.id));
    return { def, btn };
  });
  const meter = createJournalMeterBar(root, "emerald", "Cloverhollow spatial puzzles solved");
  const sync = (entries: readonly PuzzleLedgerEntry[], active: PuzzleFilterId): void => {
    for (const { def, btn } of items) {
      const count = filterPuzzleEntries(entries, def.id).length;
      setText(btn, `${def.label} · ${count}`);
      setAttribute(btn, "aria-pressed", String(def.id === active));
      setAttribute(btn, "aria-label", `Filter puzzles: ${def.label}, ${count}`);
    }
    const solved = entries.filter((e) => e.solved).length;
    meter.update(solved, entries.length, `${solved}/${entries.length}`);
  };
  return { root, buttons: items.map((i) => i.btn), sync };
}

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
    tabLabel: `Puzzles · ${solved}/${total}`, complete,
    countText: complete ? `★ ${solved}/${total} Solved!` : `${solved}/${total} Solved`,
    footerText: complete
      ? `★ All ${total} Valley Spatial Puzzles Solved across Cloverhollow!`
      : "Use your Lantern, Lasso, Flute & friends to solve puzzles across the valley!",
  };
}

/** Formats a crisp accessible summary & hover tooltip for a Valley Spatial Puzzle card. */
export function formatPuzzleCardSummary(
  entry: Pick<PuzzleLedgerEntry, "title" | "areaName" | "solved" | "mechanics" | "rewardLabel">,
): string {
  const status = entry.solved ? "Solved" : "Unsolved";
  return `${entry.title} (${entry.areaName}) — ${status} · ` +
    `${entry.mechanics.join(", ")} · ${entry.rewardLabel}`;
}

/** Builds a single hand-inked spatial puzzle card for the 2-column Puzzles Ledger grid. */
export function buildPuzzleCard(entry: PuzzleLedgerEntry): HTMLElement {
  const statusCls = entry.solved ? "is-solved" : "is-unsolved";
  const card = element("article", `journal-puzzle-card ${statusCls}`);
  const summary = formatPuzzleCardSummary(entry);
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
  setAttribute(card, "data-puzzle", entry.id); setAttribute(card, "data-puzzle-area", entry.areaId);
  setAttribute(card, "data-puzzle-solved", String(entry.solved));
  setAttribute(card, "aria-label", summary); setAttribute(card, "title", summary);
  setStyle(card, "--puzzle-accent", entry.accent);
  const head = element("div", "journal-chronicle-row", card);
  element("span", "journal-puzzle-title", head).textContent = entry.title;
  const pillCls = `journal-chronicle-pill ${entry.solved ? "is-done" : "is-muted"}`;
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
