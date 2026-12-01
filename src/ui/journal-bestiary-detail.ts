import "./journal-bestiary-odds.css";
import { element, setAttribute } from "./dom";
import { feelingMarkup, heartMarkup, icon } from "./icons";
import {
  createSilhouetteSvg, type BestiaryDetailMastery, type BestiaryMatchupOdds,
} from "./journal-bestiary-odds";
import { createJournalMeterBar } from "./journal-meter-bar";
import type { BestiaryEntry } from "../core";

export {
  BESTIARY_EMBLEM_MARKUP, createSilhouetteSvg, formatBestiaryEncoreBadge, makeBestiarySvg,
  previewBestiaryMatchupOdds, resolveBestiaryDetailMastery, type BestiaryDetailMastery,
  type BestiaryEncoreRecord, type BestiaryMatchupOdds,
} from "./journal-bestiary-odds";

function textEl<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, text: string, parent?: Element,
): HTMLElementTagNameMap[K] {
  const node = element(tag, className, parent); node.textContent = text; return node;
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
  entry: BestiaryEntry, odds: BestiaryMatchupOdds): DocumentFragment {
  const frag = document.createDocumentFragment(); frag.append(buildBestiaryMatchupRow(odds));
  if (entry.feelings.length > 0 || entry.favouriteTreats.length > 0) {
    const grid = element("div", "journal-bestiary-tactics-grid");
    if (entry.feelings.length > 0) {
      const sec = element("div", "journal-bestiary-section", grid);
      textEl("div", "journal-bestiary-section-label", "FEELINGS & COUNTERS", sec);
      const row = element("div", "journal-bestiary-feelings", sec);
      for (const f of entry.feelings) element("span", "journal-bestiary-feeling-pill", row).append(
        icon(feelingMarkup[f.id], "journal-bestiary-icon"), `${f.label} → ${f.answerLabel}`);
    }
    if (entry.favouriteTreats.length > 0) {
      const sec = element("div", "journal-bestiary-section", grid);
      textEl("div", "journal-bestiary-section-label", "FAVORITE TREATS", sec);
      const row = element("div", "journal-bestiary-treats", sec);
      for (const treat of entry.favouriteTreats) element("span", "journal-bestiary-treat-pill", row)
        .append(icon(heartMarkup, "journal-bestiary-icon"), treat);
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
