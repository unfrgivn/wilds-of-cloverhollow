import "./journal-treasures-mastery.css";
import { evaluateMeritRibbonsFromJournal } from "../core/ribbons";
import { element, setAttribute, setText } from "./dom";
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
  root: HTMLElement;
  sync: (view: JournalFieldNoteSource) => void;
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

const masterySignature = (s: ValleyMasterySummary): string =>
  `${s.owned}/${s.total}/${s.percent}/${s.complete}|` +
  s.pillars.map((p) => `${p.id}:${p.owned}/${p.total}`).join(",");

/** Creates the live "Valley Completion Passport" Mastery Bar for Field Treasures. */
export function createTreasuresMasteryBar(): TreasuresMasteryBar {
  const root = element("section", "journal-treasures-mastery");
  setAttribute(root, "aria-label", "Valley Mastery progress");
  root.hidden = true;

  const top = element("div", "journal-mastery-top", root);
  const fae = createPortraitMedallion("fae", "happy", {
    size: 26, className: "journal-mastery-fae",
  });
  const label = element("span", "journal-mastery-label");
  label.textContent = "VALLEY MASTERY";

  const track = element("div", "journal-mastery-track");
  setAttribute(track, "role", "progressbar");
  setAttribute(track, "aria-valuemin", "0");
  setAttribute(track, "aria-valuemax", "100");
  setAttribute(track, "aria-valuenow", "0");
  setAttribute(track, "aria-label", "Valley Mastery: 0 percent (0 of 0)");
  const fill = element("span", "journal-mastery-fill", track);

  const pct = element("span", "journal-mastery-pct");
  setAttribute(pct, "aria-live", "polite");
  setAttribute(pct, "aria-atomic", "true");
  top.append(fae, label, track, pct);

  const pillarsRow = element("div", "journal-mastery-pillars", root);
  setAttribute(pillarsRow, "role", "list");
  setAttribute(pillarsRow, "aria-label", "Valley Mastery pillars");

  let lastSignature = "";
  let preloaded = false;

  const sync = (view: JournalFieldNoteSource): void => {
    const summary = evaluateTreasuresMastery(view);
    if (summary === null) { root.hidden = true; lastSignature = ""; return; }
    root.hidden = false;
    if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
    const nextSignature = masterySignature(summary);
    if (nextSignature === lastSignature) return;
    lastSignature = nextSignature;

    root.classList.toggle("is-complete", summary.complete);
    setAttribute(root, "data-complete", String(summary.complete));
    setAttribute(root, "data-percent", String(summary.percent));
    pct.classList.toggle("is-complete", summary.complete);
    setText(pct, summary.complete ? "★ 100% VALLEY LEGEND!" : `${summary.percent}%`);

    setAttribute(track, "aria-valuenow", String(summary.percent));
    setAttribute(
      track,
      "aria-label",
      `Valley Mastery: ${summary.percent} percent (${summary.owned} of ${summary.total})`,
    );
    fill.style.width = `${summary.percent}%`;

    pillarsRow.replaceChildren(
      ...summary.pillars.map((pillar) => {
        const cls = pillar.complete ? "journal-mastery-chip is-complete" : "journal-mastery-chip";
        const chip = element("span", cls);
        setAttribute(chip, "role", "listitem");
        setAttribute(chip, "data-pillar", pillar.id);
        setAttribute(chip, "data-complete", String(pillar.complete));
        chip.textContent = `${pillar.label} ${pillar.owned}/${pillar.total}`;
        return chip;
      }),
    );
  };

  return { root, sync };
}
