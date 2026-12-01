import { element, setAttribute } from "./dom";
import { campaignSignature, type ChronicleTabKind } from "./journal-chronicle-acts";
import { puzzlesSignature } from "./journal-chronicle-puzzles";
import { createChronicleStoryBanner, storyHintSignature } from "./journal-chronicle-story";
import type { StoryChronicleSummary } from "../core/story-chronicle";

const SVG_NS = "http://www.w3.org/2000/svg";
export type ChronicleTabId = ChronicleTabKind;
export type ChronicleTabButton = { id: ChronicleTabId; btn: HTMLButtonElement };
export type ChronicleShell = {
  overlay: HTMLDivElement; card: HTMLElement; countPill: HTMLSpanElement;
  closeBtn: HTMLButtonElement; storyBanner: ReturnType<typeof createChronicleStoryBanner>;
  tabBtns: ChronicleTabButton[]; grid: HTMLDivElement; footer: HTMLParagraphElement;
  treasuresBtn: HTMLButtonElement;
};

/** Pure inner SVG markup for the hand-inked quill-and-notebook header emblem (no SVG text). */
export const HEADER_CHRONICLE_MARKUP =
  '<rect x="4.5" y="6.2" width="17.8" height="20.4" rx="2.6" fill="#fffaf0" ' +
  'stroke="#47321f" stroke-width="1.65" stroke-linejoin="round"/>' +
  '<path d="M 8.2 6.2 V 26.6" stroke="#47321f" stroke-width="1.35"/>' +
  '<path d="M 10.8 11.4 H 19 M 10.8 15.2 H 18.2 M 10.8 19 H 16.8" ' +
  'stroke="#7e6143" stroke-width="1.25" stroke-linecap="round"/>' +
  '<path d="M 14.2 6.2 V 10.4 L 16 9 L 17.8 10.4 V 6.2 Z" fill="#f5cd54" ' +
  'stroke="#47321f" stroke-width="1.15" stroke-linejoin="round"/>' +
  '<path d="M 18.8 23.4 L 22.8 13.6 C 24.4 9.8 27.6 6.8 29.2 5.8 C 28.4 9.6 26.8 14.2 ' +
  '24.2 17.6 L 21.6 20.6 Z" fill="#a8d5a2" stroke="#47321f" stroke-width="1.5" ' +
  'stroke-linejoin="round"/>' +
  '<path d="M 17.8 25.4 L 19.3 21.8 L 21.4 23.2 Z" fill="#ffe175" stroke="#47321f" ' +
  'stroke-width="1.2" stroke-linejoin="round"/>' +
  '<path d="M 6.2 3.2 L 6.9 4.9 L 8.6 5.6 L 6.9 6.3 L 6.2 8 L 5.5 6.3 L 3.8 5.6 ' +
  'L 5.5 4.9 Z" fill="#ffe175" stroke="#47321f" stroke-width="0.9" stroke-linejoin="round"/>';

export function makeSvg(className: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = markup;
  return svg;
}

export function makeButton(className: string, ariaLabel: string, text = ""): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button"; btn.setAttribute("aria-label", ariaLabel);
  if (text !== "") btn.textContent = text;
  return btn;
}

export function chronicleSignature(
  tab: ChronicleTabId, filterSig: string, s: StoryChronicleSummary,
): string {
  const qSig = s.quests.map((q) =>
    `${q.id}:${q.status}:${q.steps.map((st) => (st.done ? 1 : 0)).join("")}`).join(","),
    cSig = s.clues.map((c) => `${c.id}:${c.found ? 1 : 0}`).join(","),
    sSig = s.scenes.map((sc) => `${sc.id}:${sc.seen ? 1 : 0}`).join(","),
    hSig = storyHintSignature(s.storyHint), aSig = campaignSignature(s.campaign),
    pSig = puzzlesSignature(s.puzzles), solved = s.mysterySolved ? 1 : 0;
  return `${tab}|${filterSig}|${solved}|${hSig}|${aSig}|${pSig}|${qSig}|${cSig}|${sSig}`;
}

const CHRONICLE_TABS: readonly { id: ChronicleTabId; label: string }[] = [
  { id: "quests", label: "Town Quests" }, { id: "clues", label: "Mystery Clues" },
  { id: "scenes", label: "Story Scenes" }, { id: "campaign", label: "4-Act Story" },
  { id: "puzzles", label: "Puzzles" },
];

/** Builds the Valley Chronicle dialog card, header, tabs, story banner, grid, and footer. */
export function createChronicleShell(): ChronicleShell {
  const overlay = element("div", "journal-chronicle-overlay"); overlay.hidden = true;
  const card = element("article", "journal-chronicle-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "Valley Chronicle");
  setAttribute(card, "data-chronicle-tab", "quests");
  const head = element("div", "journal-chronicle-head", card),
    titleWrap = element("div", "journal-chronicle-title-wrap", head),
    title = element("h3", "journal-chronicle-title"),
    countPill = element("span", "journal-chronicle-count"),
    closeBtn = makeButton("journal-chronicle-close", "Close Valley Chronicle", "×");
  title.textContent = "VALLEY CHRONICLE";
  countPill.setAttribute("aria-live", "polite"); countPill.setAttribute("aria-atomic", "true");
  titleWrap.append(makeSvg("journal-chronicle-emblem", HEADER_CHRONICLE_MARKUP), title, countPill);
  closeBtn.title = "Close Valley Chronicle (Esc)"; head.append(closeBtn);
  const storyBanner = createChronicleStoryBanner(),
    tabBar = element("div", "journal-chronicle-tabs", card);
  card.append(storyBanner.root);
  setAttribute(tabBar, "role", "group"); setAttribute(tabBar, "aria-label", "Chronicle sections");
  const tabBtns = CHRONICLE_TABS.map((def, idx) => {
    const btn = makeButton("journal-chronicle-tab", `Show ${def.label}`, def.label);
    btn.title = `Show ${def.label} (${idx + 1})`;
    setAttribute(btn, "data-chronicle-tab", def.id);
    setAttribute(btn, "aria-pressed", String(def.id === "quests"));
    tabBar.append(btn); return { id: def.id, btn };
  });
  const grid = element("div", "journal-chronicle-grid", card),
    footer = element("p", "journal-chronicle-footer", card),
    treasuresBtn = makeButton("journal-chronicle-btn", "Open Valley Chronicle", "📖 Quests");
  setAttribute(grid, "role", "list"); setAttribute(grid, "data-view", "quests");
  treasuresBtn.hidden = true;
  return { overlay, card, countPill, closeBtn, storyBanner, tabBtns, grid, footer, treasuresBtn };
}
