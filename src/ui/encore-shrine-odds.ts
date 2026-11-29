import "./encore-shrine-odds.css";
import { element, setText } from "./dom";
import {
  attackGradeOdds, burstDefenseOdds, normalizeEncoreModifiers,
  type Battle, type EncoreModifierId, type State, type World,
} from "../core";

export const WON_CORNER_STAR_MARKUP =
  '<circle cx="16" cy="16" r="13.2" fill="#ffd966" stroke="#47321f" stroke-width="2.2"/>' +
  '<path d="M 16 7.4 L 18.4 13.1 L 24.4 13.8 L 19.8 17.8 L 21.2 23.8 L 16 20.6 ' +
  'L 10.8 23.8 L 12.2 17.8 L 7.6 13.8 L 13.6 13.1 Z" fill="#fff8d6" stroke="#47321f" ' +
  'stroke-width="1.5" stroke-linejoin="round"/>';

export type EncoreRematchOddsSummary = {
  bossId: string;
  level: number;
  greatPct: number;
  missPct: number;
  dodgePct: number;
  oddsLine: string;
  rules: readonly string[];
  gentleTiming: boolean;
};

/** Evaluates live seeded-RNG attack/dodge odds and active Star Challenge rule chips for a boss. */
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
    critterId: critter.id,
    den: null,
    entry: { x: 0, y: 0 },
    phase: "command",
    message: "",
    revealed: 0,
    selected: 0,
    command: null,
    energy: 1,
    calm: 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: [],
    answered: false,
    lanternPeek: false,
    turn: 1,
    windUp: null,
    rewardSticker: null,
    phaseTicks: 0,
    encore: {
      bossId: critter.id,
      modifiers: normalized,
      trophyId: "",
      trophyName: "",
      bonusCoins: 0,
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

  return {
    bossId, level: critter.level, greatPct, missPct, dodgePct, oddsLine, rules, gentleTiming,
  };
}

export type EncoreOddsStrip = {
  root: HTMLDivElement;
  sync: (summary: EncoreRematchOddsSummary | null) => void;
};

/** Creates the live Dream Memory Shrine seeded-RNG odds & modifier preview row. */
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

  let lastSig = "";

  const sync = (summary: EncoreRematchOddsSummary | null): void => {
    if (summary === null) {
      root.hidden = true;
      lastSig = "";
      return;
    }
    const sig = `${summary.oddsLine}|${summary.rules.join(",")}`;
    root.hidden = false;
    if (sig === lastSig) return;
    lastSig = sig;
    setText(value, summary.oddsLine);
    root.dataset.brisk = summary.rules.includes("Brisk Odds") ? "on" : "off";
    rulesWrap.innerHTML = "";
    rulesWrap.hidden = summary.rules.length === 0;
    for (const rule of summary.rules) {
      const chip = element("span", "encore-odds-rule", rulesWrap);
      chip.textContent = rule;
    }
  };

  return { root, sync };
}
