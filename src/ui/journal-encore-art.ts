import { cycleIndex } from "./journal-nav";

export type EncoreCaseFilter = "all" | "earned" | "unclaimed";

export const ENCORE_CASE_FILTERS: readonly EncoreCaseFilter[] = ["all", "earned", "unclaimed"];

/** Circularly steps the Encore Trophy Case filter forward (+1) or backward (-1). */
export function stepEncoreCaseFilter(
  current: EncoreCaseFilter,
  delta: -1 | 1,
): EncoreCaseFilter {
  const idx = cycleIndex(ENCORE_CASE_FILTERS.indexOf(current), ENCORE_CASE_FILTERS.length, delta);
  return ENCORE_CASE_FILTERS[idx] ?? "all";
}

function isEncoreEntryWon(entry: { won: boolean } | { trophyWon: boolean }): boolean {
  return "won" in entry ? entry.won : entry.trophyWon;
}

/** Filters Dream Encore boss entries by All, Earned, or To Challenge. */
export function filterEncoreCaseBosses<T extends { won: boolean } | { trophyWon: boolean }>(
  bosses: readonly T[],
  filter: EncoreCaseFilter,
): T[] {
  if (filter === "all") return [...bosses];
  return filter === "earned"
    ? bosses.filter(isEncoreEntryWon)
    : bosses.filter((entry) => !isEncoreEntryWon(entry));
}

export function emptyFilterMessage(filter: EncoreCaseFilter): string {
  if (filter === "earned") {
    return "No Encore trophies claimed yet — visit the Sanctuary Shrine for a Star Challenge!";
  }
  if (filter === "unclaimed") {
    return "★ Every Dream Encore trophy is claimed — nothing left to challenge!";
  }
  return "No Dream Encore bosses available yet.";
}

export function gridColumnCount(tiles: readonly HTMLElement[]): number {
  const parent = tiles[0]?.parentElement;
  if (parent !== null && parent !== undefined && typeof window !== "undefined") {
    const raw = window.getComputedStyle(parent).gridTemplateColumns.trim();
    if (raw !== "" && raw !== "none" && !raw.includes("(")) {
      return Math.max(1, raw.split(/\s+/).length);
    }
  }
  const first = tiles[0]?.getBoundingClientRect();
  if (first === undefined || (first.width === 0 && first.height === 0)) return 4;
  let cols = 0;
  for (const tile of tiles) {
    if (Math.abs(tile.getBoundingClientRect().top - first.top) <= 8) cols += 1;
    else break;
  }
  return cols > 0 ? cols : 4;
}

export const BOSS_ACCENTS: Readonly<Record<string, string>> = {
  gull: "#5fa8c4", "arcade-keeper": "#e37e6d", lifeguard: "#55b8b4", "lodge-keeper": "#6e9bd6",
  "art-teacher": "#a779c8", principal: "#d7a43d", "moon-owl": "#7585c9", "taco-chef": "#e09142",
  custodian: "#c89d58", "mill-keeper": "#d4a65e", "harbor-master": "#4f9fc2",
  "glass-sculptor": "#5bc4be", "quartz-guardian": "#a482e0", "ski-captain": "#6aa0d8",
  "dream-stag": "#c088e6", "hooded-kid": "#9c74d6",
};

const CUP_BODY =
  "M 9.2 6.6 H 22.8 V 13.8 C 22.8 17.8 19.8 20.6 16 20.6 C 12.2 20.6 9.2 17.8 9.2 13.8 Z";
const HANDLES =
  "M 9.2 8.4 H 6.6 C 5.3 8.4 4.8 10 5.3 12 C 5.8 14.1 7.4 15.2 9.4 15.1 " +
  "M 22.8 8.4 H 25.4 C 26.7 8.4 27.2 10 26.7 12 C 26.2 14.1 24.6 15.2 22.6 15.1";
const BASE_PATH =
  "M 14.2 20.4 H 17.8 V 23.4 L 21.4 25.4 V 27.4 H 10.6 V 25.4 L 14.2 23.4 Z";
const CENTER_STAR =
  "M 16 9.4 L 17.1 12.1 L 19.8 13.1 L 17.1 14.1 L 16 16.8 L 14.9 14.1 L 12.2 13.1 L 14.9 12.1 Z";
const TWINKLE =
  "M 26.4 3.4 L 27.2 5.3 L 29.1 6.1 L 27.2 6.9 L 26.4 8.8 L 25.6 6.9 L 23.7 6.1 L 25.6 5.3 Z";

const GOLD_CUP =
  `<path d="${HANDLES}" fill="none" stroke="#47321f" stroke-width="1.8" stroke-linecap="round"/>` +
  `<path d="${BASE_PATH}" fill="#e6b647" stroke="#47321f" stroke-width="1.55" ` +
  'stroke-linejoin="round"/>' +
  `<path d="${CUP_BODY}" fill="#ffd966" stroke="#47321f" stroke-width="1.65" ` +
  'stroke-linejoin="round"/>' +
  `<path d="${CENTER_STAR}" fill="#fff8d6" stroke="#47321f" stroke-width="0.95" ` +
  'stroke-linejoin="round"/>' +
  `<path d="${TWINKLE}" fill="#ffe878" stroke="#47321f" stroke-width="0.95" ` +
  'stroke-linejoin="round"/>';

/** Pure inner SVG markup for the header trophy emblem (no SVG text nodes). */
export const HEADER_TROPHY_MARKUP =
  GOLD_CUP +
  '<path d="M 12.5 21.5 L 16 22.8 L 19.5 21.5 L 18.6 24.1 L 16 23.3 L 13.4 24.1 Z" ' +
  'fill="#b99ce8" stroke="#47321f" stroke-width="1" stroke-linejoin="round"/>';

/** Pure inner SVG markup for a hand-inked trophy medallion (no SVG text nodes). */
export function trophyEmblemMarkup(won: boolean, accent: string): string {
  if (won) {
    return `${GOLD_CUP}<circle cx="16" cy="22.4" r="2.1" fill="${accent}" ` +
      'stroke="#47321f" stroke-width="1"/>';
  }
  return (
    `<path d="${HANDLES}" fill="none" stroke="#47321f" stroke-opacity="0.5" stroke-width="1.6" ` +
    'stroke-linecap="round" stroke-dasharray="2.2 1.8"/>' +
    `<path d="${BASE_PATH}" fill="#e6dac1" stroke="#47321f" stroke-opacity="0.62" ` +
    'stroke-width="1.5" stroke-linejoin="round"/>' +
    `<path d="${CUP_BODY}" fill="#ece1ca" stroke="#47321f" stroke-opacity="0.68" ` +
    'stroke-width="1.55" stroke-dasharray="2.4 1.8" stroke-linejoin="round"/>' +
    `<path d="${CENTER_STAR}" fill="#f7f0e0" stroke="#5a4028" stroke-opacity="0.55" ` +
    'stroke-width="0.95" stroke-linejoin="round"/>'
  );
}

export const WON_CORNER_BADGE_MARKUP =
  '<circle cx="16" cy="16" r="13.2" fill="#ffd966" stroke="#47321f" stroke-width="2.2"/>' +
  '<path d="M 16 7.4 L 18.4 13.1 L 24.4 13.8 L 19.8 17.8 L 21.2 23.8 L 16 20.6 ' +
  'L 10.8 23.8 L 12.2 17.8 L 7.6 13.8 L 13.6 13.1 Z" fill="#fff8d6" stroke="#47321f" ' +
  'stroke-width="1.5" stroke-linejoin="round"/>';
