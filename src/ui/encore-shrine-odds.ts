import "./encore-shrine-odds.css";
import { element, setText } from "./dom";
import {
  attackGradeOdds, burstDefenseOdds, encoreBossById, isEncoreBossUnlocked,
  normalizeEncoreModifiers,
  type Battle, type EncoreModifierId, type FeelingId, type State, type World,
} from "../core";

export const WON_CORNER_STAR_MARKUP =
  '<circle cx="16" cy="16" r="13.2" fill="#ffd966" stroke="#47321f" stroke-width="2.2"/>' +
  '<path d="M 16 7.4 L 18.4 13.1 L 24.4 13.8 L 19.8 17.8 L 21.2 23.8 L 16 20.6 ' +
  'L 10.8 23.8 L 12.2 17.8 L 7.6 13.8 L 13.6 13.1 Z" fill="#fff8d6" stroke="#47321f" ' +
  'stroke-width="1.5" stroke-linejoin="round"/>';

export type EncoreScoutFeeling = { id: string; label: string; answerLabel: string };

export type EncoreBossTactics = {
  feelings: readonly EncoreScoutFeeling[];
  favoriteTreats: readonly string[];
  pureHeart: boolean;
};

export type EncoreRematchOddsSummary = {
  bossId: string;
  level: number;
  greatPct: number;
  missPct: number;
  dodgePct: number;
  oddsLine: string;
  rules: readonly string[];
  gentleTiming: boolean;
  tactics: EncoreBossTactics | null;
};

function feelingAnswerLabel(world: World, feelingId: FeelingId): string {
  const answer = world.battle.feelings[feelingId].answer;
  if (answer === "soothe") return world.battle.commands.soothe.label;
  if (answer === "snack") return world.battle.commands.snack.label;
  for (const member of Object.values(world.party)) {
    if (member.command?.id === answer) return member.command.label;
  }
  return answer.length === 0 ? answer : `${answer.slice(0, 1).toUpperCase()}${answer.slice(1)}`;
}

/** Projects canonical Feeling counters & Favorite Treats for a boss (reactive to Pure Heart). */
export function encoreBossTactics(
  world: World,
  bossId: string,
  modifiers: readonly EncoreModifierId[],
): EncoreBossTactics | null {
  const critter = world.critters[bossId];
  if (critter === undefined) return null;
  const seenFeelings = new Set<FeelingId>();
  const feelings: EncoreScoutFeeling[] = [];
  for (const id of critter.feelings) {
    const spec = world.battle.feelings[id];
    if (spec === undefined || seenFeelings.has(id)) continue;
    seenFeelings.add(id);
    feelings.push({ id, label: spec.label, answerLabel: feelingAnswerLabel(world, id) });
    if (feelings.length >= 3) break;
  }
  const seenTreats = new Set<string>();
  const favoriteTreats: string[] = [];
  for (const treat of world.treats) {
    if (!treat.favourites.includes(critter.species) || seenTreats.has(treat.name)) continue;
    seenTreats.add(treat.name);
    favoriteTreats.push(treat.name);
    if (favoriteTreats.length >= 2) break;
  }
  if (feelings.length === 0 && favoriteTreats.length === 0) return null;
  return {
    feelings,
    favoriteTreats,
    pureHeart: normalizeEncoreModifiers(modifiers).includes("pure-heart"),
  };
}

/** Evaluates live seeded-RNG attack/dodge odds, rule chips, and unlocked boss tactical scout. */
export function previewEncoreRematchOdds(
  world: World,
  state: State,
  bossId: string,
  modifiers: readonly EncoreModifierId[],
  gentleTiming: boolean,
): EncoreRematchOddsSummary | null {
  const critter = world.critters[bossId];
  if (critter === undefined) return null;
  const normalized = normalizeEncoreModifiers(modifiers);
  const previewBattle: Battle = {
    critterId: critter.id, den: null, entry: { x: 0, y: 0 }, phase: "command",
    message: "", revealed: 0, selected: 0, command: null, energy: 1, calm: 0, rest: {},
    check: null, lastGrade: null, feelings: [], answered: false, lanternPeek: false,
    turn: 1, windUp: null, rewardSticker: null, phaseTicks: 0,
    encore: {
      bossId: critter.id, modifiers: normalized, trophyId: "", trophyName: "", bonusCoins: 0,
    },
  };

  const atk = attackGradeOdds(world, state, previewBattle, gentleTiming);
  const def = burstDefenseOdds(world, state, previewBattle, critter, gentleTiming);
  const greatPct = Math.round(atk.great * 100);
  const missPct = Math.round(atk.miss * 100);
  const dodgePct = Math.round(def.great * 100);
  const oddsLine = `Great ${greatPct}% · Miss ${missPct}% · Dodge ${dodgePct}%`;

  const rules: string[] = [];
  if (normalized.includes("brisk-breeze")) rules.push("Brisk Odds");
  if (normalized.includes("windup-surge")) rules.push("+1 Wind-Up");
  if (normalized.includes("pure-heart")) {
    const bonus = world.encore?.pureHeartFeelingBonus ?? 10;
    rules.push(`No Treats · +${bonus} Calm`);
  }
  if (gentleTiming) rules.push("Gentle Timing");

  const bossSpec = encoreBossById(world.encore, bossId);
  const unlocked =
    bossSpec !== undefined
      ? isEncoreBossUnlocked(world, state, bossSpec)
      : state.critters[bossId] === "calm" || state.stickers.includes(critter.sticker.id);
  const tactics = unlocked ? encoreBossTactics(world, bossId, normalized) : null;

  return {
    bossId, level: critter.level, greatPct, missPct, dodgePct, oddsLine, rules, gentleTiming,
    tactics,
  };
}

export type EncoreOddsStrip = {
  root: HTMLDivElement;
  sync: (summary: EncoreRematchOddsSummary | null) => void;
};

function appendTacticChip(
  parent: HTMLElement,
  className: string,
  text: string,
  tip: string,
): void {
  const chip = element("span", className, parent);
  chip.setAttribute("role", "listitem");
  chip.textContent = text;
  chip.title = tip;
  chip.setAttribute("aria-label", tip);
}

/** Creates the live Dream Memory Shrine seeded-RNG odds, rules, and boss tactical scout card. */
export function createEncoreOddsStrip(parent?: HTMLElement): EncoreOddsStrip {
  const root = element("div", "encore-odds-strip", parent);
  root.hidden = true;
  root.setAttribute("role", "status");
  root.setAttribute("aria-live", "polite");
  root.setAttribute("aria-atomic", "true");

  const main = element("div", "encore-odds-main", root);
  const label = element("span", "encore-odds-label", main);
  label.textContent = "ODDS";
  const value = element("span", "encore-odds-value", main);
  const rulesWrap = element("div", "encore-odds-rules", root);
  rulesWrap.hidden = true;

  const tacticsRow = element("div", "encore-tactics-row", root);
  tacticsRow.hidden = true;
  const tacticsLabel = element("span", "encore-tactics-label", tacticsRow);
  tacticsLabel.textContent = "SCOUT";
  const tacticsChips = element("div", "encore-tactics-chips", tacticsRow);
  tacticsChips.setAttribute("role", "list");
  tacticsChips.setAttribute("aria-label", "Boss feelings and favorite treats");

  let lastSig = "";

  const sync = (summary: EncoreRematchOddsSummary | null): void => {
    if (summary === null) {
      root.hidden = true;
      lastSig = "";
      return;
    }
    const t = summary.tactics;
    const tSig = t === null
      ? "none"
      : `${t.pureHeart ? "1" : "0"}:${t.feelings.map((f) => f.id).join(",")}:` +
        t.favoriteTreats.join(",");
    const sig = `${summary.oddsLine}|${summary.rules.join(",")}|${tSig}`;
    root.hidden = false;
    if (sig === lastSig) return;
    lastSig = sig;
    setText(value, summary.oddsLine);
    root.dataset.brisk = summary.rules.includes("Brisk Odds") ? "on" : "off";
    rulesWrap.replaceChildren();
    rulesWrap.hidden = summary.rules.length === 0;
    for (const rule of summary.rules) {
      const chip = element("span", "encore-odds-rule", rulesWrap);
      chip.textContent = rule;
    }

    tacticsChips.replaceChildren();
    tacticsRow.hidden = t === null;
    if (t === null) return;
    for (const f of t.feelings) {
      const text = `${f.label} → ${f.answerLabel}`;
      appendTacticChip(
        tacticsChips,
        t.pureHeart ? "encore-tactic-chip is-feeling is-boosted" : "encore-tactic-chip is-feeling",
        text,
        t.pureHeart ? `${text} (+10 Calm with Pure Heart)` : text,
      );
    }
    for (const treat of t.favoriteTreats) {
      appendTacticChip(
        tacticsChips,
        t.pureHeart ? "encore-tactic-chip is-treat is-blocked" : "encore-tactic-chip is-treat",
        `♥ ${treat}`,
        t.pureHeart ? `${treat} disabled under Pure Heart` : `Favorite treat: ${treat}`,
      );
    }
  };

  return { root, sync };
}
