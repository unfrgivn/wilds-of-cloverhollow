import { cycleIndex } from "./journal-nav";

export type ArcadeLedgerFilter = "all" | "champion" | "progress";
export const ARCADE_LEDGER_FILTERS: readonly ArcadeLedgerFilter[] = [
  "all", "champion", "progress",
];

/** Cycles the active Valley Games Trophy Ledger filter pill with wrap-around. */
export function stepArcadeLedgerFilter(
  current: ArcadeLedgerFilter, delta: -1 | 1,
): ArcadeLedgerFilter {
  const idx = ARCADE_LEDGER_FILTERS.indexOf(current);
  return ARCADE_LEDGER_FILTERS[cycleIndex(idx, ARCADE_LEDGER_FILTERS.length, delta)] ?? "all";
}

/** Filters Valley Games entries by the active Trophy Ledger filter pill. */
export function filterValleyGames<T extends { stars: number }>(
  games: readonly T[], filter: ArcadeLedgerFilter,
): T[] {
  if (filter === "champion") return games.filter((g) => g.stars >= 3);
  if (filter === "progress") return games.filter((g) => g.stars < 3);
  return [...games];
}

/** Friendly empty-state message when a filtered Valley Games pool has zero matches. */
export function emptyArcadeFilterMessage(filter: ArcadeLedgerFilter): string {
  if (filter === "champion") {
    return "No 3-star Champion trophies yet — beat top goals at Arcade, Clubhouse, Bay & Plaza!";
  }
  if (filter === "progress") {
    return "★ All 7 Valley Games mastered at 3 stars — Cloverhollow Arcade & Festival Champion!";
  }
  return "No Valley Games recorded yet.";
}

/** Pure inner SVG markup for the hand-inked golden arcade-trophy header emblem (no SVG text). */
export const HEADER_ARCADE_MARKUP =
  '<path d="M 9.2 7.2 H 6.4 C 5.1 7.2 4.6 9 5.2 11.1 C 5.8 13.2 7.5 14.3 9.5 14.2 ' +
  'M 22.8 7.2 H 25.6 C 26.9 7.2 27.4 9 26.8 11.1 C 26.2 13.2 24.5 14.3 22.5 14.2" ' +
  'fill="none" stroke="#47321f" stroke-width="1.75" stroke-linecap="round"/>' +
  '<path d="M 14 20.2 H 18 V 23.2 L 21.8 25.2 V 27.4 H 10.2 V 25.2 L 14 23.2 Z" ' +
  'fill="#e6b647" stroke="#47321f" stroke-width="1.55" stroke-linejoin="round"/>' +
  '<path d="M 9.2 5.4 H 22.8 V 13.6 C 22.8 17.6 19.8 20.4 16 20.4 ' +
  'C 12.2 20.4 9.2 17.6 9.2 13.6 Z" ' +
  'fill="#ffd966" stroke="#47321f" stroke-width="1.65" stroke-linejoin="round"/>' +
  '<path d="M 16 8.4 L 17.2 11.3 L 20.2 12.1 L 17.8 14 L 18.6 17 L 16 15.3 ' +
  'L 13.4 17 L 14.2 14 L 11.8 12.1 L 14.8 11.3 Z" ' +
  'fill="#fff8d6" stroke="#47321f" stroke-width="1" stroke-linejoin="round"/>' +
  '<path d="M 26.2 2.8 L 27 4.7 L 28.9 5.5 L 27 6.3 L 26.2 8.2 L 25.4 6.3 ' +
  'L 23.5 5.5 L 25.4 4.7 Z" fill="#ffe878" stroke="#47321f" stroke-width="0.95" ' +
  'stroke-linejoin="round"/>' +
  '<circle cx="6.2" cy="4.8" r="1.4" fill="#f7b779" stroke="#47321f" stroke-width="0.9"/>';

/** Pure inner SVG markup for the golden 3-star Champion corner medallion (no SVG text). */
export const CHAMPION_BADGE_MARKUP =
  '<circle cx="16" cy="16" r="13.2" fill="#ffd966" stroke="#47321f" stroke-width="2.2"/>' +
  '<path d="M 16 7.4 L 18.4 13.1 L 24.4 13.8 L 19.8 17.8 L 21.2 23.8 L 16 20.6 ' +
  'L 10.8 23.8 L 12.2 17.8 L 7.6 13.8 L 13.6 13.1 Z" fill="#fff8d6" stroke="#47321f" ' +
  'stroke-width="1.5" stroke-linejoin="round"/>';

/** Computes the next focused card index in the 2-column Valley Games grid. */
export function stepArcadeCardIndex(idx: number, len: number, key: string): number | null {
  if (key === "Home") return 0;
  if (key === "End") return len - 1;
  if (key === "ArrowRight") return idx === -1 ? 0 : (idx + 1) % len;
  if (key === "ArrowLeft") return idx === -1 ? len - 1 : (idx - 1 + len) % len;
  if (key === "ArrowDown") {
    return idx === -1 ? 0 : idx + 2 < len ? idx + 2 : idx === len - 2 ? len - 1 : idx % 2;
  }
  if (key === "ArrowUp") {
    if (idx === -1) return len - 1;
    if (idx === len - 1 && len % 2 === 1) return Math.max(0, len - 3);
    return idx >= 2 ? idx - 2 : len - 1;
  }
  return null;
}
