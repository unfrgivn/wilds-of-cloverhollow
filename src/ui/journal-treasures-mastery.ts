import "./journal-treasures-mastery.css";
import { isKeepsakeId } from "../core/blessings";
import { evaluateMeritRibbonsFromJournal } from "../core/ribbons";
import type { FishCatchEntry, KeepsakeEntry } from "../core/treasures";
import { getVisitedAreas } from "../platform/visited-areas";
import { element, setAttribute, setText } from "./dom";
import { keepsakeIcon } from "./icons";
import type { JournalFieldNoteSource } from "./journal-field-note-data";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export type MasteryPillarId =
  | "stickers" | "gems" | "ribbons" | "skills" | "puzzles" | "encore";
export type MasteryPillar = {
  id: MasteryPillarId; label: string; owned: number; total: number; complete: boolean;
};
export type ValleyMasterySummary = {
  owned: number; total: number; percent: number; complete: boolean;
  pillars: readonly MasteryPillar[];
};
export type TreasuresMasteryBar = {
  root: HTMLElement; sync: (view: JournalFieldNoteSource) => void;
};

function makePillar(
  id: MasteryPillarId, label: string, rawOwned: number, rawTotal: number,
): MasteryPillar | null {
  const total = Math.max(0, Math.floor(rawTotal));
  if (total <= 0) return null;
  const owned = Math.max(0, Math.min(total, Math.floor(rawOwned)));
  return { id, label, owned, total, complete: owned >= total };
}

/**
 * Projects live Valley Mastery completion across Stickers, Star Gems, Merit Ribbons,
 * Party Skills, Spatial Puzzles, and (post-finale) Dream Encore Trophies.
 */
export function evaluateTreasuresMastery(
  view: JournalFieldNoteSource,
): ValleyMasterySummary | null {
  const pillars: MasteryPillar[] = [];
  const push = (id: MasteryPillarId, label: string, owned: number, total: number): void => {
    const pillar = makePillar(id, label, owned, total);
    if (pillar !== null) pillars.push(pillar);
  };

  const stickersTotal = view.stickersTotal ?? view.stickers.length;
  const stickersOwned = view.stickersOwned ?? view.stickers.filter((item) => item.owned).length;
  push("stickers", "Stickers", stickersOwned, stickersTotal);

  const gemsTotal = view.gems?.total ?? (view.starGems?.length ?? 0);
  const gemsOwned =
    view.gems?.found ?? (view.starGems?.filter((item) => item.found).length ?? 0);
  push("gems", "Star Gems", gemsOwned, gemsTotal);

  const hasRibbonContext =
    stickersTotal > 0 || gemsTotal > 0 || view.keepsakes !== undefined ||
    view.treasures !== undefined || view.expansionMastery !== undefined ||
    view.skillBook !== undefined || view.chronicle !== undefined;
  if (hasRibbonContext) {
    const ribbons = evaluateMeritRibbonsFromJournal(view);
    push("ribbons", "Ribbons", ribbons.earned, ribbons.total);
  }

  if (view.skillBook !== undefined) {
    push("skills", "Skills", view.skillBook.learnedTotal, view.skillBook.totalSkills);
  }
  const puzzles = view.chronicle?.puzzles;
  if (puzzles !== undefined) push("puzzles", "Puzzles", puzzles.solvedCount, puzzles.totalCount);
  if (view.encoreSummary?.unlocked === true) {
    push("encore", "Encore", view.encoreSummary.earned, view.encoreSummary.total);
  }
  if (pillars.length === 0) return null;

  let owned = 0;
  let total = 0;
  for (const pillar of pillars) { owned += pillar.owned; total += pillar.total; }
  const percent = total > 0 ? Math.min(100, Math.round((owned / total) * 100)) : 0;
  const complete = total > 0 && owned >= total;
  return { owned, total, percent, complete, pillars };
}

export type TreasuresExploredChip = {
  count: number; total: number; complete: boolean; text: string;
};

/** Counts unique playable visited areas (ignoring `"harness"`) for the Field Treasures Passport. */
export function formatTreasuresExploredChip(
  visitedIds: readonly string[], currentAreaId?: string, totalAreas = 54,
): TreasuresExploredChip {
  const total = Math.max(0, Math.floor(totalAreas));
  const seen = new Set<string>();
  for (const raw of visitedIds) {
    const clean = raw.trim();
    if (clean.length > 0 && clean !== "harness") seen.add(clean);
  }
  if (seen.has("milo-house") && seen.has("quiet-house")) seen.delete("quiet-house");
  if (currentAreaId !== undefined) {
    const cur = currentAreaId.trim();
    const dupMilo = (cur === "quiet-house" && seen.has("milo-house"))
      || (cur === "milo-house" && seen.has("quiet-house"));
    if (cur.length > 0 && cur !== "harness" && !dupMilo) seen.add(cur);
  }
  const count = Math.max(0, Math.min(total, seen.size));
  const complete = total > 0 && count >= total;
  const text = complete ? `★ Explored ${count}/${total}` : `Explored ${count}/${total}`;
  return { count, total, complete, text };
}

const masterySignature = (s: ValleyMasterySummary, exploredKey: string): string =>
  `${s.owned}/${s.total}/${s.percent}/${s.complete}|` +
  `${s.pillars.map((p) => `${p.id}:${p.owned}/${p.total}`).join(",")}|exp:${exploredKey}`;

const makeChip = (
  cls: string, pillar: string, complete: boolean, text: string, title?: string,
): HTMLSpanElement => {
  const chip = element("span", complete ? `${cls} is-complete` : cls);
  setAttribute(chip, "role", "listitem"); setAttribute(chip, "data-pillar", pillar);
  setAttribute(chip, "data-complete", String(complete));
  if (title !== undefined) chip.title = title;
  chip.textContent = text;
  return chip;
};

/** Creates the live "Valley Completion Passport" Mastery Bar for Field Treasures. */
export function createTreasuresMasteryBar(): TreasuresMasteryBar {
  const root = element("section", "journal-treasures-mastery");
  setAttribute(root, "aria-label", "Valley Mastery progress"); root.hidden = true;
  const top = element("div", "journal-mastery-top", root);
  const fae = createPortraitMedallion("fae", "happy", {
    size: 26, className: "journal-mastery-fae",
  });
  const label = element("span", "journal-mastery-label"); label.textContent = "VALLEY MASTERY";
  const track = element("div", "journal-mastery-track");
  setAttribute(track, "role", "progressbar");
  setAttribute(track, "aria-valuemin", "0"); setAttribute(track, "aria-valuemax", "100");
  setAttribute(track, "aria-valuenow", "0"); setAttribute(track, "aria-valuetext", "0% (0 of 0)");
  setAttribute(track, "aria-label", "Valley Mastery: 0 percent (0 of 0)");
  setAttribute(track, "title", "Valley Mastery: 0% (0 of 0)");
  const fill = element("span", "journal-mastery-fill", track);
  const pct = element("span", "journal-mastery-pct");
  setAttribute(pct, "aria-live", "polite"); setAttribute(pct, "aria-atomic", "true");
  top.append(fae, label, track, pct);
  const pillarsRow = element("div", "journal-mastery-pillars", root);
  setAttribute(pillarsRow, "role", "list");
  setAttribute(pillarsRow, "aria-label", "Valley Mastery pillars");
  let lastSignature = ""; let preloaded = false;

  const sync = (view: JournalFieldNoteSource): void => {
    const summary = evaluateTreasuresMastery(view);
    if (summary === null) { root.hidden = true; lastSignature = ""; return; }
    root.hidden = false;
    if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
    const exp = formatTreasuresExploredChip(
      getVisitedAreas(), view.worldAtlas?.currentAreaId, view.worldAtlas?.totalCount ?? 54,
    );
    const nextSignature = masterySignature(summary, `${exp.count}/${exp.total}`);
    if (nextSignature === lastSignature) return;
    lastSignature = nextSignature;
    root.classList.toggle("is-complete", summary.complete);
    setAttribute(root, "data-complete", String(summary.complete));
    setAttribute(root, "data-percent", String(summary.percent));
    pct.classList.toggle("is-complete", summary.complete);
    setText(pct, summary.complete ? "★ 100% VALLEY LEGEND!" : `${summary.percent}%`);

    const valText = `${summary.percent}% (${summary.owned} of ${summary.total})`;
    setAttribute(track, "aria-valuenow", String(summary.percent));
    setAttribute(track, "aria-valuetext", valText);
    setAttribute(track, "aria-label",
      `Valley Mastery: ${summary.percent} percent (${summary.owned} of ${summary.total})`);
    setAttribute(track, "title", `Valley Mastery: ${valText}`);
    fill.style.width = `${summary.percent}%`;

    const expTip =
      `Areas Explored: ${exp.count} of ${exp.total}${exp.complete ? " — All Explored!" : ""}`;
    const expChip = makeChip(
      "journal-mastery-chip journal-mastery-explored", "explored", exp.complete, exp.text, expTip,
    );
    setAttribute(expChip, "data-explored", String(exp.count));
    pillarsRow.replaceChildren(
      ...summary.pillars.map((p) => makeChip(
        "journal-mastery-chip", p.id, p.complete, `${p.label} ${p.owned}/${p.total}`,
        `${p.label}: ${p.owned} of ${p.total}${p.complete ? " — Complete!" : ""}`,
      )),
      expChip,
    );
  };

  return { root, sync };
}

/** Builds a Field Treasures Clubhouse Keepsake card with hand-inked SVG charm emblem & tooltip. */
export function buildTreasuresKeepsakeCard(item: KeepsakeEntry): HTMLDivElement {
  const itemCard = element(
    "div", `journal-keepsake-item ${item.unlocked ? "is-unlocked" : "is-locked"}`,
  );
  setAttribute(itemCard, "data-keepsake", item.id);
  itemCard.title = item.unlocked
    ? `${item.name} — ${item.source}: ${item.note}`
    : `Undiscovered keepsake — ${item.source}`;
  const titleRow = element("div", "journal-keepsake-title-row", itemCard);
  if (item.unlocked && isKeepsakeId(item.id)) {
    const emblem = element("span", "journal-keepsake-emblem", titleRow);
    setAttribute(emblem, "aria-hidden", "true");
    emblem.append(keepsakeIcon(item.id));
  }
  const itemTitle = element("div", "journal-keepsake-name", titleRow);
  itemTitle.textContent = item.unlocked ? `★ ${item.name}` : "???";
  const detail = element("div", "journal-keepsake-detail", itemCard);
  detail.textContent = item.unlocked ? `${item.source} · ${item.note}` : item.source;
  return itemCard;
}

/** Builds a Field Treasures Bubblegum Bay Catch Book pill with accessible label & tooltip. */
export function buildTreasuresCatchPill(entry: FishCatchEntry): HTMLSpanElement {
  const cls = !entry.caught ? "journal-catch-pill is-uncaught"
    : entry.rare ? "journal-catch-pill is-caught is-rare" : "journal-catch-pill is-caught";
  const pill = element("span", cls);
  setAttribute(pill, "data-fish", entry.id);
  pill.textContent = entry.caught ? `${entry.rare ? "★ " : ""}${entry.name}` : "???";
  const label = entry.caught
    ? `${entry.name} (${entry.rare ? "Rare Bubblegum Bay catch" : "Caught in Bubblegum Bay"})`
    : "Uncaught Bubblegum Bay fish";
  pill.title = label;
  setAttribute(pill, "aria-label", label);
  return pill;
}
