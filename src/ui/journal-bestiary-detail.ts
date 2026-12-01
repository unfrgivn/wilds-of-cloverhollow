import "./journal-bestiary-odds.css";
import { element, setAttribute } from "./dom";
import { feelingMarkup, heartMarkup, icon } from "./icons";
import { createJournalMeterBar } from "./journal-meter-bar";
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
function textEl<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, text: string, parent?: Element,
): HTMLElementTagNameMap[K] {
  const node = element(tag, className, parent); node.textContent = text; return node;
}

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

/** Builds the live pin-adjusted Seeded-RNG matchup odds pill row for a calmed Bestiary entry. */
export function buildBestiaryMatchupRow(odds: BestiaryMatchupOdds): HTMLElement {
  const row = element("div", "journal-bestiary-odds");
  row.title = `Your Lv ${odds.level} check odds (${odds.summary}) — ` +
    "equip Steady Star or Lucky Clover pins to boost!";
  setAttribute(row, "data-boosted", odds.boosted ? "on" : "off");
  setAttribute(row, "role", "group"); setAttribute(row, "aria-label", "Your matchup odds");
  const main = element("div", "journal-bestiary-odds-main", row);
  textEl("span", "journal-bestiary-odds-label", "YOUR ODDS", main);
  textEl("span", "journal-bestiary-odds-value", odds.summary, main);
  const pinBoosted = odds.boosted && (!odds.gentleTiming || odds.greatPct > 30);
  if (pinBoosted || odds.gentleTiming) {
    const chips = element("div", "journal-bestiary-odds-chips", row);
    if (pinBoosted) textEl("span", "journal-bestiary-odds-chip is-pin", "Pin Boost", chips);
    if (odds.gentleTiming) textEl("span", "journal-bestiary-odds-chip is-gentle", "Gentle", chips);
  }
  return row;
}

/** Builds the calmed Bestiary detail header copy block with optional Encore badge & mastery bar. */
export function buildTacticalHeaderCopy(
  entry: BestiaryEntry, encoreBadge: { text: string; won: boolean } | null,
  mastery?: BestiaryDetailMastery,
): HTMLDivElement {
  const copy = element("div", "journal-bestiary-detail-copy");
  const titleRow = element("div", "journal-bestiary-title-row", copy);
  textEl("h4", "journal-bestiary-name", entry.displayName, titleRow);
  const catText = entry.category === "boss" ? "Mini-Boss" : "Wild Critter";
  textEl("span", `journal-bestiary-pill is-${entry.category}`, catText, titleRow);
  if (entry.oldFriend) {
    textEl("span", "journal-bestiary-pill is-old-friend", "★ Old Friend", titleRow);
  }
  if (encoreBadge !== null) {
    const cls = encoreBadge.won
      ? "journal-bestiary-pill is-encore-won" : "journal-bestiary-pill is-encore-ready";
    textEl("span", cls, encoreBadge.text, titleRow);
  }
  const dodge = entry.baseDodgePct !== null ? ` · Base Dodge ${entry.baseDodgePct}%` : "";
  textEl("div", "journal-bestiary-sub",
    `Lv ${entry.level ?? 1} · ${entry.chaosName ?? entry.displayName}${dodge}`, copy);
  const knownLands = entry.lands.filter((land) => land !== "???");
  const foundText = knownLands.length > 0 ? ` · ${knownLands.join(", ")}` : "";
  const calmCount = entry.calms > 0
    ? `Calmed ${entry.calms} ${entry.calms === 1 ? "time" : "times"}` : "Sticker collected";
  textEl("div", "journal-bestiary-meta", `${calmCount}${foundText}`, copy);
  if (mastery !== undefined) {
    const row = element("div", "journal-bestiary-mastery-row", copy);
    textEl("span", "journal-bestiary-mastery-label", mastery.label, row);
    const meter = createJournalMeterBar(row, mastery.tone, mastery.ariaSubject);
    meter.root.classList.add("is-inline", "is-shelf");
    meter.update(mastery.current, mastery.total, `${mastery.current}/${mastery.total}`);
  }
  return copy;
}

export function buildSilhouetteDetail(entry: BestiaryEntry): DocumentFragment {
  const frag = document.createDocumentFragment();
  const head = element("div", "journal-bestiary-detail-head");
  element("div", "journal-bestiary-medallion is-silhouette", head)
    .append(createSilhouetteSvg(entry.category));
  const copy = element("div", "journal-bestiary-detail-copy", head);
  textEl("h4", "journal-bestiary-name", "???", copy);
  const pills = element("div", "journal-bestiary-pills", copy);
  const catText = entry.category === "boss" ? "Mini-Boss" : "Wild Critter";
  textEl("span", `journal-bestiary-pill is-${entry.category}`, catText, pills);
  textEl("span", "journal-bestiary-pill is-mystery", "Undiscovered", pills);
  const hintBox = element("div", "journal-bestiary-hint-box");
  textEl("div", "journal-bestiary-section-label", "WHERE TO LOOK", hintBox);
  textEl("p", "journal-bestiary-hint-text", entry.regionHint, hintBox);
  const prompt = textEl("p", "journal-bestiary-mystery-note",
    "Calm this friend in the valley to unlock feelings, favorite treats, and battle tips!");
  frag.append(head, hintBox, prompt); return frag;
}

/** Builds live odds row plus feelings, treats, battle checks, tells, Phase-2, and formations. */
export function buildTacticalSections(
  entry: BestiaryEntry, odds: BestiaryMatchupOdds,
): DocumentFragment {
  const frag = document.createDocumentFragment(); frag.append(buildBestiaryMatchupRow(odds));
  if (entry.feelings.length > 0 || entry.favouriteTreats.length > 0) {
    const grid = element("div", "journal-bestiary-tactics-grid");
    if (entry.feelings.length > 0) {
      const sec = element("div", "journal-bestiary-section", grid);
      textEl("div", "journal-bestiary-section-label", "FEELINGS & COUNTERS", sec);
      const row = element("div", "journal-bestiary-feelings", sec);
      for (const f of entry.feelings) {
        element("span", "journal-bestiary-feeling-pill", row).append(
          icon(feelingMarkup[f.id], "journal-bestiary-icon"), `${f.label} → ${f.answerLabel}`,
        );
      }
    }
    if (entry.favouriteTreats.length > 0) {
      const sec = element("div", "journal-bestiary-section", grid);
      textEl("div", "journal-bestiary-section-label", "FAVORITE TREATS", sec);
      const row = element("div", "journal-bestiary-treats", sec);
      for (const treat of entry.favouriteTreats) {
        element("span", "journal-bestiary-treat-pill", row)
          .append(icon(heartMarkup, "journal-bestiary-icon"), treat);
      }
    }
    frag.append(grid);
  }
  if (entry.checkStyle !== null || entry.windUpTell !== null) {
    const callouts = element("div", "journal-bestiary-callouts");
    if (entry.checkStyle !== null) {
      const box = element("div", "journal-bestiary-check", callouts);
      const bh = element("div", "journal-bestiary-callout-head", box);
      textEl("span", "journal-bestiary-section-label", "BATTLE CHECK", bh);
      textEl("span", "journal-bestiary-check-badge", entry.checkStyle.label, bh);
      textEl("p", "journal-bestiary-callout-text", entry.checkStyle.tip, box);
    }
    if (entry.windUpTell !== null) {
      const box = element("div", "journal-bestiary-windup", callouts);
      textEl("div", "journal-bestiary-section-label", "BATTLE TELL", box);
      textEl("p", "journal-bestiary-callout-text", entry.windUpTell, box);
    }
    frag.append(callouts);
  }
  if (entry.phase2Tell !== null) {
    const box = element("div", "journal-bestiary-phase2");
    const bh = element("div", "journal-bestiary-callout-head", box);
    const p2 = entry.phase2Tell;
    textEl("span", "journal-bestiary-phase2-badge", `PHASE 2 · ${p2.phaseTitle}`, bh);
    textEl("span", "journal-bestiary-phase2-check", p2.signatureCheckLabel, bh);
    textEl("p", "journal-bestiary-callout-text", p2.tip, box);
    frag.append(box);
  }
  if (entry.formations.length > 0) {
    const sec = element("div", "journal-bestiary-formations");
    textEl("div", "journal-bestiary-section-label", "WILD FORMATIONS", sec);
    const chips = element("div", "journal-bestiary-formation-list", sec);
    for (const t of entry.formations) textEl("span", "journal-bestiary-formation-chip", t, chips);
    frag.append(sec);
  }
  return frag;
}
