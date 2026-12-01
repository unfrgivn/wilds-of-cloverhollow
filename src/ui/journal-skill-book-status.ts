import "./journal-skill-book-status.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import type { XpLevelProgress } from "../core/levels";
import type { SkillBookActor } from "../core/skills";

const SVG_NS = "http://www.w3.org/2000/svg";

/** Pure inner SVG markup for the hand-inked star-spellbook header emblem (no SVG text). */
export const HEADER_SKILL_BOOK_MARKUP =
  '<path d="M 4.4 25.4 V 11.4 C 7.6 9.6 12.2 10 16 12.4 C 19.8 10 24.4 9.6 27.6 11.4 ' +
  'V 25.4 C 24.4 23.6 19.8 24 16 26.4 C 12.2 24 7.6 23.6 4.4 25.4 Z" ' +
  'fill="#9ecaf2" stroke="#47321f" stroke-width="1.65" stroke-linejoin="round"/>' +
  '<path d="M 6.4 23.4 V 12.8 C 9 11.5 12.6 11.8 16 13.8 C 19.4 11.8 23 11.5 25.6 12.8 ' +
  'V 23.4 C 22.8 22.1 19.4 22.4 16 24.4 C 12.6 22.4 9.2 22.1 6.4 23.4 Z" ' +
  'fill="#fffaf0" stroke="#47321f" stroke-width="1.2" stroke-linejoin="round"/>' +
  '<path d="M 16 12.4 V 26.2" stroke="#47321f" stroke-width="1.35" stroke-linecap="round"/>' +
  '<path d="M 9 16.4 H 13.4 M 9 19.6 H 12.8 M 18.6 16.4 H 23 M 18.6 19.6 H 22.4" ' +
  'stroke="#7e6143" stroke-width="1.15" stroke-linecap="round"/>' +
  '<path d="M 16 2.8 L 17.5 6.4 L 21.2 7.8 L 17.5 9.2 L 16 12.8 L 14.5 9.2 L 10.8 7.8 ' +
  'L 14.5 6.4 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="1.25" stroke-linejoin="round"/>' +
  '<circle cx="24.6" cy="6.2" r="1.5" fill="#f6cf4f" stroke="#47321f" stroke-width="1"/>' +
  '<circle cx="7.4" cy="6.6" r="1.2" fill="#f7b779" stroke="#47321f" stroke-width="0.9"/>';

export function makeSkillBookSvg(className: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = markup;
  return svg;
}

export function makeSkillBookButton(
  className: string,
  ariaLabel: string,
  text = "",
): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button";
  btn.setAttribute("aria-label", ariaLabel);
  if (text !== "") btn.textContent = text;
  return btn;
}

/** Formats the compact XP-to-next-level readout for the Party Skill Book status strip. */
export function formatXpProgressReadout(progress: XpLevelProgress): string {
  if (progress.isMaxLevel) return "★ MAX LEVEL";
  return (
    `${progress.xpIntoLevel}/${progress.xpSpan} XP · ` +
    `${progress.xpToNext} to Lv ${progress.level + 1}`
  );
}

export type SkillBookStatusStrip = {
  root: HTMLElement;
  sync: (actor: SkillBookActor) => void;
};

/** Builds the live Character Status Sheet & XP Progress Bar for the Party Skill Book. */
export function createSkillBookStatusStrip(): SkillBookStatusStrip {
  const root = element("section", "journal-skill-status");
  setAttribute(root, "aria-label", "Character level, XP, and battle stats");
  root.hidden = true;

  const joinedRow = element("div", "journal-skill-status-joined", root);

  const xpBlock = element("div", "journal-skill-xp", joinedRow);
  const lvlPill = element("span", "journal-skill-lvl-pill", xpBlock);
  const xpTrack = element("div", "journal-skill-xp-track", xpBlock);
  setAttribute(xpTrack, "role", "progressbar");
  setAttribute(xpTrack, "aria-valuemin", "0");
  setAttribute(xpTrack, "aria-valuemax", "100");
  setAttribute(xpTrack, "aria-valuenow", "0");
  setAttribute(xpTrack, "aria-label", "Experience progress");
  const xpFill = element("span", "journal-skill-xp-fill", xpTrack);
  const xpText = element("span", "journal-skill-xp-text", xpBlock);
  xpText.setAttribute("aria-live", "polite");
  xpText.setAttribute("aria-atomic", "true");

  const statsList = element("div", "journal-skill-stats", joinedRow);
  setAttribute(statsList, "role", "list");
  setAttribute(statsList, "aria-label", "Battle stats");

  const makeStat = (mod: string): HTMLSpanElement => {
    const chip = element("span", `journal-skill-stat ${mod}`, statsList);
    setAttribute(chip, "role", "listitem");
    return chip;
  };
  const lifeStat = makeStat("is-life");
  const energyStat = makeStat("is-energy");
  const mpStat = makeStat("is-mp");
  const powerStat = makeStat("is-power");
  const guardStat = makeStat("is-guard");

  const unjoinedRow = element("p", "journal-skill-unjoined", root);
  unjoinedRow.hidden = true;

  const sync = (actor: SkillBookActor): void => {
    if (!actor.joined) {
      root.hidden = false;
      joinedRow.hidden = true;
      unjoinedRow.hidden = false;
      root.classList.add("is-unjoined");
      root.classList.remove("is-max");
      const spot = actor.id === "sue" ? "Bubblegum Bay" : "Pinecone Pass";
      setText(
        unjoinedRow,
        `Meet ${actor.name} in ${spot} to track live XP, level progress & battle stats!`,
      );
      return;
    }
    const xp = actor.xpProgress;
    const stats = actor.stats;
    if (xp === undefined || stats === undefined) {
      root.hidden = true;
      return;
    }
    root.hidden = false;
    joinedRow.hidden = false;
    unjoinedRow.hidden = true;
    root.classList.remove("is-unjoined");
    root.classList.toggle("is-max", xp.isMaxLevel);

    const readout = formatXpProgressReadout(xp);
    setText(lvlPill, `Lv ${actor.level}`);
    setAttribute(xpTrack, "aria-valuenow", String(xp.percent));
    setAttribute(xpTrack, "aria-valuetext", readout);
    setAttribute(
      xpTrack,
      "aria-label",
      `${actor.name} Level ${actor.level} experience: ${readout}`,
    );
    setAttribute(xpTrack, "title", `${actor.name} Lv ${actor.level}: ${readout}`);
    setStyle(xpFill, "width", `${xp.percent}%`);
    xpFill.classList.toggle("is-max", xp.isMaxLevel);
    setText(xpText, readout);

    setAttribute(statsList, "aria-label", `${actor.name} battle stats`);
    setText(lifeStat, `♥ ${stats.lifeMax} Life`);
    setAttribute(lifeStat, "title", `Maximum Life leaves: ${stats.lifeMax}`);
    setText(energyStat, `⚡ ${stats.energyMax} En`);
    setAttribute(energyStat, "title", `Maximum Energy bolts: ${stats.energyMax}`);
    setText(mpStat, `✦ ${stats.magicMax} MP`);
    setAttribute(mpStat, "title", `Maximum Magic stars: ${stats.magicMax}`);
    setText(powerStat, `★ ${stats.power} Pwr`);
    setAttribute(powerStat, "title", `Base Soothe power: ${stats.power}`);
    setText(guardStat, `🛡 ${stats.guard} Grd`);
    setAttribute(guardStat, "title", `Calm defense guard: ${stats.guard}`);
  };

  return { root, sync };
}
