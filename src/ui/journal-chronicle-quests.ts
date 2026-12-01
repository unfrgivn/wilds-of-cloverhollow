import type {
  MysteryClueEntry, StorySceneEntry, TownQuestEntry,
} from "../core/story-chronicle";
import { element, setAttribute, setText } from "./dom";
import { createJournalMeterBar, type JournalMeterTone } from "./journal-meter-bar";
import { chronicleQuestPortraitCast, createPortraitMedallion } from "./portrait-medallion";

export type QuestFilterId = "all" | "active" | "ready" | "done";
export type ClueFilterId = "all" | "unfound" | "found";
export type SceneFilterId = "all" | "unseen" | "seen";

export type ChronicleFilterBar<TEntry, TFilter extends string> = {
  root: HTMLElement;
  buttons: readonly HTMLButtonElement[];
  sync: (entries: readonly TEntry[], active: TFilter) => void;
};

export const QUEST_FILTERS: readonly { id: QuestFilterId; label: string }[] = [
  { id: "all", label: "All" }, { id: "active", label: "In Progress" },
  { id: "ready", label: "Ready" }, { id: "done", label: "Completed" },
];

export const CLUE_FILTERS: readonly { id: ClueFilterId; label: string }[] = [
  { id: "all", label: "All" }, { id: "unfound", label: "Undiscovered" },
  { id: "found", label: "Found" },
];

export const SCENE_FILTERS: readonly { id: SceneFilterId; label: string }[] = [
  { id: "all", label: "All" }, { id: "unseen", label: "Undiscovered" },
  { id: "seen", label: "Witnessed" },
];

/** Filters Cloverhollow's Town Quests by progress status (`active`, `unstarted`, `done`). */
export function filterQuestEntries(
  quests: readonly TownQuestEntry[], filter: QuestFilterId,
): TownQuestEntry[] {
  if (filter === "all") return [...quests];
  if (filter === "active") return quests.filter((q) => q.status === "active");
  if (filter === "ready") return quests.filter((q) => q.status === "unstarted");
  return quests.filter((q) => q.status === "done");
}

/** Cozy empty-state copy when a Town Quests filter matches zero entries. */
export function emptyQuestFilterMessage(filter: QuestFilterId): string {
  if (filter === "active") {
    return "No town quests are in progress right now — chat with neighbors to lend a hand!";
  }
  if (filter === "ready") return "★ Every available town quest is already started or completed!";
  if (filter === "done") {
    return "No town quests completed yet — check Ready quests to pick your first adventure!";
  }
  return "No town quests recorded yet.";
}

/** Filters Cloverhollow's Purple-Hood Mystery Clues by discovery status. */
export function filterClueEntries(
  clues: readonly MysteryClueEntry[], filter: ClueFilterId,
): MysteryClueEntry[] {
  if (filter === "all") return [...clues];
  return filter === "found" ? clues.filter((c) => c.found) : clues.filter((c) => !c.found);
}

/** Cozy spoiler-safe empty-state copy when a Mystery Clues filter matches zero entries. */
export function emptyClueFilterMessage(filter: ClueFilterId): string {
  if (filter === "unfound") return "★ Every quiet clue across Cloverhollow has been found!";
  if (filter === "found") {
    return "No mystery clues found yet — keep an eye out for sketches and notes around town!";
  }
  return "No mystery clues recorded yet.";
}

/** Filters Cloverhollow's Story Scenes by witnessed status. */
export function filterSceneEntries(
  scenes: readonly StorySceneEntry[], filter: SceneFilterId,
): StorySceneEntry[] {
  if (filter === "all") return [...scenes];
  return filter === "seen" ? scenes.filter((sc) => sc.seen) : scenes.filter((sc) => !sc.seen);
}

const SVG_NS = "http://www.w3.org/2000/svg";

const CLUE_FOUND_MARKUP =
  '<circle cx="13.8" cy="13.8" r="6.8" fill="#e8dcfa" stroke="#47321f" stroke-width="1.7"/>' +
  '<circle cx="11.6" cy="11.6" r="1.8" fill="#fffdf8" opacity="0.9"/>' +
  '<path d="M 18.8 18.8 L 25.4 25.4" stroke="#47321f" stroke-width="2.4" ' +
  'stroke-linecap="round"/>' +
  '<path d="M 24.4 5.2 L 25.3 7.4 L 27.5 8.3 L 25.3 9.2 L 24.4 11.4 L 23.5 9.2 ' +
  'L 21.3 8.3 L 23.5 7.4 Z" fill="#ffe175" stroke="#47321f" stroke-width="1" ' +
  'stroke-linejoin="round"/>';

const CLUE_HIDDEN_MARKUP =
  '<rect x="6" y="8.4" width="20" height="15.2" rx="2.6" fill="#f7f0e0" stroke="#47321f" ' +
  'stroke-opacity="0.72" stroke-width="1.5" stroke-dasharray="2.4 1.8"/>' +
  '<path d="M 7.2 10 L 16 16.8 L 24.8 10" fill="none" stroke="#5a4028" ' +
  'stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<circle cx="16" cy="16.8" r="2.2" fill="#e2d1f4" stroke="#5a4028" stroke-width="1.15"/>';

/** Cozy spoiler-safe empty-state copy when a Story Scenes filter matches zero entries. */
export function emptySceneFilterMessage(filter: SceneFilterId): string {
  if (filter === "unseen") {
    return "★ Every storybook scene across Cloverhollow has been witnessed!";
  }
  if (filter === "seen") {
    return "No story scenes witnessed yet — explore the valley to fill your storybook!";
  }
  return "No story scenes recorded yet.";
}

function makeEmptyCard(message: string): HTMLElement {
  const empty = element("p", "journal-puzzle-empty");
  setAttribute(empty, "role", "listitem");
  empty.textContent = message;
  return empty;
}

export const buildQuestEmptyCard = (filter: QuestFilterId): HTMLElement =>
  makeEmptyCard(emptyQuestFilterMessage(filter));
export const buildClueEmptyCard = (filter: ClueFilterId): HTMLElement =>
  makeEmptyCard(emptyClueFilterMessage(filter));
export const buildSceneEmptyCard = (filter: SceneFilterId): HTMLElement =>
  makeEmptyCard(emptySceneFilterMessage(filter));

type FilterBarConfig<TEntry, TFilter extends string> = {
  defs: readonly { id: TFilter; label: string }[];
  defaultId: TFilter;
  groupLabel: string;
  dataAttr: string;
  subjectPlural: string;
  tone: JournalMeterTone;
  meterSubject: string;
  filterFn: (entries: readonly TEntry[], filter: TFilter) => TEntry[];
  isDone: (entry: TEntry) => boolean;
  onChange: (filter: TFilter) => void;
};

function createFilterBar<TEntry, TFilter extends string>(
  cfg: FilterBarConfig<TEntry, TFilter>,
): ChronicleFilterBar<TEntry, TFilter> {
  const root = element("div", "journal-puzzle-filters"); root.hidden = true;
  setAttribute(root, "role", "group"); setAttribute(root, "aria-label", cfg.groupLabel);
  const items = cfg.defs.map((def) => {
    const btn = element("button", "journal-puzzle-filter", root); btn.type = "button";
    btn.title = `Filter ${def.label} ${cfg.subjectPlural} (F / Shift+F)`;
    setAttribute(btn, cfg.dataAttr, def.id);
    setAttribute(btn, "aria-pressed", String(def.id === cfg.defaultId));
    btn.addEventListener("click", () => cfg.onChange(def.id));
    return { def, btn };
  });
  const meter = createJournalMeterBar(root, cfg.tone, cfg.meterSubject);
  const sync = (entries: readonly TEntry[], active: TFilter): void => {
    for (const { def, btn } of items) {
      const count = cfg.filterFn(entries, def.id).length;
      setText(btn, `${def.label} · ${count}`);
      setAttribute(btn, "aria-pressed", String(def.id === active));
      setAttribute(btn, "aria-label", `Filter ${cfg.subjectPlural}: ${def.label}, ${count}`);
    }
    const done = entries.filter(cfg.isDone).length;
    meter.update(done, entries.length, `${done}/${entries.length}`);
  };
  return { root, buttons: items.map((i) => i.btn), sync };
}

/** Creates the Rose-Gold filter bar & ARIA mastery progressbar for Town Quests (`0..8`). */
export function createQuestFilterBar(
  onChange: (filter: QuestFilterId) => void,
): ChronicleFilterBar<TownQuestEntry, QuestFilterId> {
  return createFilterBar({
    defs: QUEST_FILTERS, defaultId: "all", groupLabel: "Filter town quests",
    dataAttr: "data-quest-filter", subjectPlural: "town quests", tone: "rose",
    meterSubject: "Cloverhollow town quests completed",
    filterFn: filterQuestEntries, isDone: (q) => q.status === "done", onChange,
  });
}

/** Creates the Lavender-Gold filter bar & ARIA mastery progressbar for Mystery Clues (`0..5`). */
export function createClueFilterBar(
  onChange: (filter: ClueFilterId) => void,
): ChronicleFilterBar<MysteryClueEntry, ClueFilterId> {
  return createFilterBar({
    defs: CLUE_FILTERS, defaultId: "all", groupLabel: "Filter mystery clues",
    dataAttr: "data-clue-filter", subjectPlural: "mystery clues", tone: "lavender",
    meterSubject: "Cloverhollow mystery clues found",
    filterFn: filterClueEntries, isDone: (c) => c.found, onChange,
  });
}

/** Creates the Sky-Gold filter bar & ARIA mastery progressbar for Story Scenes (`0..26`). */
export function createSceneFilterBar(
  onChange: (filter: SceneFilterId) => void,
): ChronicleFilterBar<StorySceneEntry, SceneFilterId> {
  return createFilterBar({
    defs: SCENE_FILTERS, defaultId: "all", groupLabel: "Filter story scenes",
    dataAttr: "data-scene-filter", subjectPlural: "story scenes", tone: "sky",
    meterSubject: "Cloverhollow story scenes witnessed",
    filterFn: filterSceneEntries, isDone: (sc) => sc.seen, onChange,
  });
}

/** Builds a single hand-inked Town Quest card with portrait medallion & step badges. */
export function buildQuestCard(quest: TownQuestEntry): HTMLElement {
  const card = element("article", `journal-quest-card is-${quest.status}`);
  const statusText = quest.status === "done" ? "Completed"
    : quest.status === "active" ? "In Progress" : "Ready to Start";
  const doneSteps = quest.steps.filter((step) => step.done).length;
  const summary = `${quest.title} (${quest.giver} · ${quest.startArea}) — ${statusText} · ` +
    `${doneSteps}/${quest.steps.length} steps · Reward: ${quest.rewardNote}`;
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
  setAttribute(card, "data-quest", quest.id); setAttribute(card, "data-quest-status", quest.status);
  setAttribute(card, "aria-label", summary); card.title = summary;
  const head = element("div", "journal-quest-head", card);
  const castId = chronicleQuestPortraitCast(quest.id);
  if (castId !== null) head.append(createPortraitMedallion(
    castId, quest.status === "done" ? "happy" : "neutral",
    { size: 34, className: "journal-quest-medallion" },
  ));
  const heading = element("div", "journal-quest-heading", head);
  const row = element("div", "journal-chronicle-row", heading);
  element("span", "journal-quest-title", row).textContent = quest.title;
  const pillCls = quest.status === "done" ? "journal-chronicle-pill is-done"
    : quest.status === "active" ? "journal-chronicle-pill is-active"
    : "journal-chronicle-pill is-muted";
  element("span", pillCls, row).textContent = quest.status === "done" ? "✓ Completed" : statusText;
  element("div", "journal-quest-sub", heading).textContent = `${quest.giver} · ${quest.startArea}`;
  const stepsRow = element("div", "journal-quest-steps", card);
  for (const step of quest.steps)
    element("span", step.done ? "journal-step-badge is-done" : "journal-step-badge is-todo",
      stepsRow).textContent = `${step.done ? "✓" : "○"} ${step.label}`;
  element("p", "journal-quest-reward", card).textContent = `✦ Reward: ${quest.rewardNote}`;
  return card;
}

/** Builds a single hand-inked Mystery Clue card for the detective corkboard grid. */
export function buildClueCard(clue: MysteryClueEntry): HTMLElement {
  const card = element("article", `journal-clue-card ${clue.found ? "is-found" : "is-unfound"}`);
  const titleText = clue.found ? clue.title : "Undiscovered Clue";
  const detailText = clue.found ? clue.note : clue.hint;
  const summary = clue.found ? `${clue.title} (${clue.areaLabel}) — Found · ${clue.note}`
    : `Undiscovered Clue (${clue.areaLabel}) — ${clue.hint}`;
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
  setAttribute(card, "data-clue", clue.id); setAttribute(card, "data-clue-found", `${clue.found}`);
  setAttribute(card, "aria-label", summary); card.title = summary;
  const badge = element("div", "journal-clue-badge", card);
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "journal-clue-svg"); svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = clue.found ? CLUE_FOUND_MARKUP : CLUE_HIDDEN_MARKUP;
  badge.append(svg);
  const copy = element("div", "journal-clue-copy", card);
  const row = element("div", "journal-chronicle-row", copy);
  element("span", "journal-clue-title", row).textContent = titleText;
  element("span", `journal-chronicle-pill ${clue.found ? "is-active" : "is-muted"}`, row)
    .textContent = clue.areaLabel;
  element("p", "journal-clue-note", copy).textContent = detailText;
  return card;
}

/** Builds a single hand-inked Story Scene card for the Chronicle scenes grid. */
export function buildSceneCard(sc: StorySceneEntry): HTMLElement {
  const card = element("article", `journal-scene-card ${sc.seen ? "is-seen" : "is-unseen"}`);
  const summary = sc.seen ? `${sc.title} (${sc.areaLabel}) — Witnessed`
    : `Undiscovered Story Scene (${sc.areaLabel}) — ${sc.hint}`;
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
  setAttribute(card, "data-scene", sc.id); setAttribute(card, "data-scene-seen", `${sc.seen}`);
  setAttribute(card, "aria-label", summary); card.title = summary;
  const row = element("div", "journal-chronicle-row", card);
  element("span", "journal-scene-title", row).textContent = sc.seen ? sc.title : "???";
  element("span", `journal-chronicle-pill ${sc.seen ? "is-done" : "is-muted"}`, row)
    .textContent = sc.seen ? "★ Witnessed" : "Undiscovered";
  element("div", "journal-scene-area", card).textContent = sc.areaLabel;
  if (!sc.seen) element("p", "journal-scene-hint", card).textContent = sc.hint;
  return card;
}
