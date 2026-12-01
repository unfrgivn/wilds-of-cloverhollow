import type { BestiaryCategory, BestiaryEntry } from "../core";

const SVG_NS = "http://www.w3.org/2000/svg";

export type BestiaryEncoreRecord = { won: boolean; bestStars: number };
export type BestiaryDetailMastery = {
  tone: "emerald" | "lavender"; current: number; total: number; label: string; ariaSubject: string;
};
export type BestiaryMatchupOdds = {
  level: number; greatPct: number; missPct: number; dodgePct: number;
  boosted: boolean; gentleTiming: boolean; summary: string;
};

export const BESTIARY_EMBLEM_MARKUP =
  '<path d="M18.2 18.2 L24.6 24.6" stroke="#47321f" stroke-width="4.2" stroke-linecap="round"/>' +
  '<path d="M18.2 18.2 L24.4 24.4" stroke="#d99a54" stroke-width="2" stroke-linecap="round"/>' +
  '<circle cx="12" cy="12" r="9.4" fill="#fffaf0" stroke="#47321f" stroke-width="1.8"/>' +
  '<circle cx="12" cy="12" r="7.2" fill="#e5f4df" stroke="#6f9e62" stroke-width="1"/>' +
  '<path d="M8.4 15.2 C8.2 10.6 11.4 7.8 15.8 8.4 C15.6 12.6 12.8 15.4 8.4 15.2 Z" ' +
  'fill="#7ec47f" stroke="#47321f" stroke-width="1.2" stroke-linejoin="round"/>' +
  '<path d="M9 14.6 Q11.8 11.8 14.8 9.2" fill="none" stroke="#47321f" stroke-width="1" ' +
  'stroke-linecap="round"/><circle cx="9.2" cy="8.2" r="1.2" fill="#fffdf7"/>';

const SILHOUETTE_QUESTION =
  '<path d="M27.6 33.4 C27.6 28.6 36.4 28.6 36.4 33.2 C36.4 36.4 32 36.6 32 40.4" ' +
  'fill="none" stroke="#fff6d6" stroke-width="3.2" stroke-linecap="round"/>' +
  '<circle cx="32" cy="45.8" r="2.1" fill="#fff6d6"/>' +
  '<path d="M12 19 L13.4 22.2 L16.6 23.6 L13.4 25 L12 28.2 L10.6 25 L7.4 23.6 L10.6 22.2 Z" ' +
  'fill="#f6cf4f" stroke="#47321f" stroke-width="0.9"/>' +
  '<path d="M52 14 L53 16.5 L55.5 17.5 L53 18.5 L52 21 L51 18.5 L48.5 17.5 L51 16.5 Z" ' +
  'fill="#f6cf4f" stroke="#47321f" stroke-width="0.8"/>';

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function makeBestiarySvg(
  className: string, viewBox: string, markup: string,
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = markup; return svg;
}

export function createSilhouetteSvg(category: BestiaryCategory): SVGSVGElement {
  const body =
    category === "boss"
      ? '<path d="M22 18 L25 10 L32 15 L39 10 L42 18 Z" fill="#f6cf4f" stroke="#47321f" ' +
        'stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M15 54 C14 40 20 32 23 30 C19 25 22 18 32 18 C42 18 45 25 41 30 ' +
        'C44 32 50 40 49 54 Z" fill="#523a25" stroke="#47321f" stroke-width="2.2" ' +
        'stroke-linejoin="round"/>'
      : '<path d="M47 45 C54 43 56 35 51 32 C48 30 46 34 45 38" fill="none" stroke="#47321f" ' +
        'stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M21 26 L17 13 L27 20 C30 19 34 19 37 20 L47 13 L43 26 ' +
        'C47 30 48 37 46 44 C44 51 38 54 32 54 C26 54 20 51 18 44 C16 37 17 30 21 26 Z" ' +
        'fill="#523a25" stroke="#47321f" stroke-width="2.2" stroke-linejoin="round"/>';
  return makeBestiarySvg(
    "journal-bestiary-silhouette-svg", "0 0 64 64", body + SILHOUETTE_QUESTION,
  );
}

function computeLevelOdds(
  level: number, equippedBadgeIds: readonly string[], gentleTiming: boolean,
): { greatPct: number; missPct: number; dodgePct: number } {
  const steadyStar = equippedBadgeIds.includes("steady-star");
  const luckyClover = equippedBadgeIds.includes("lucky-clover");
  const greatBonus = (steadyStar ? 0.15 : 0) + (luckyClover ? 0.25 : 0);
  const goodBonus = steadyStar ? 0.2 : 0;
  let great = 0.2; let miss = 0.05;
  if (gentleTiming) { great += 0.1; miss -= 0.03; }
  great += greatBonus * 0.4; miss -= goodBonus * 0.1;
  const clampedGreat = clamp(great, 0.02, 0.85);
  const clampedMiss = clamp(miss, 0, Math.min(0.5, 1 - clampedGreat));
  const enemyMiss = clamp(0.3 - (level - 1) * 0.015, 0.12, 0.75) +
    (gentleTiming ? 0.1 : 0) + greatBonus * 0.4;
  return {
    greatPct: Math.round(clampedGreat * 100), missPct: Math.round(clampedMiss * 100),
    dodgePct: Math.round(clamp(enemyMiss, 0.05, 0.85) * 100),
  };
}

/** Matches `src/core/battle-rng.ts` exact level-adjusted odds for Charm Pins & Gentle Timing. */
export function previewBestiaryMatchupOdds(
  level: number, equippedBadgeIds: readonly string[], gentleTiming: boolean,
): BestiaryMatchupOdds {
  const safeLevel = Math.max(1, Math.trunc(level));
  const bare = computeLevelOdds(safeLevel, [], false);
  const live = computeLevelOdds(safeLevel, equippedBadgeIds, gentleTiming);
  const { greatPct, missPct, dodgePct } = live;
  const boosted = greatPct > bare.greatPct || missPct < bare.missPct || dodgePct > bare.dodgePct;
  return {
    level: safeLevel, greatPct, missPct, dodgePct, boosted, gentleTiming,
    summary: `Great ${greatPct}% · Miss ${missPct}% · Dodge ${dodgePct}%`,
  };
}

/** Formats a calmed Encore Boss's live Dream Encore trophy mastery pill (null if locked/wild). */
export function formatBestiaryEncoreBadge(
  record: BestiaryEncoreRecord | undefined, shrineUnlocked: boolean,
): { text: string; won: boolean } | null {
  if (record?.won === true) return { text: `★ Encore · ${record.bestStars}/3 ★`, won: true };
  if (record !== undefined && shrineUnlocked) return { text: "Encore Rematch Ready", won: false };
  return null;
}

/** Resolves the live bond or Dream Encore star mastery progressbar model for a calmed entry. */
export function resolveBestiaryDetailMastery(
  entry: Pick<BestiaryEntry, "category" | "calms" | "oldFriend">,
  encoreRecord: BestiaryEncoreRecord | undefined, shrineUnlocked: boolean,
): BestiaryDetailMastery {
  const showEncore =
    entry.category === "boss" && encoreRecord !== undefined && (encoreRecord.won || shrineUnlocked);
  if (showEncore) {
    const stars = clamp(Math.floor(encoreRecord.bestStars), 0, 3);
    return {
      tone: "lavender", current: stars, total: 3, label: `Encore ${stars}/3 ★`,
      ariaSubject: "Dream Encore star mastery",
    };
  }
  const calms = entry.oldFriend ? 3 : clamp(Math.floor(entry.calms), 0, 3);
  return {
    tone: "emerald", current: calms, total: 3,
    label: calms >= 3 ? "Old Friend 3/3" : `Bond ${calms}/3`,
    ariaSubject: "Old Friend bond progress",
  };
}
