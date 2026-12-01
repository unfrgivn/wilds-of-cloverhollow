import "./title-continue-meta.css";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallionStack, preloadPortraitMedallions } from "./portrait-medallion";

export type TitleContinueCastId = "fae" | "maddie" | "sue" | "jordan";
export type TitleContinueMeta = {
  slot: 1 | 2 | 3;
  level: number;
  percent: number;
  complete: boolean;
  partyCastIds: readonly TitleContinueCastId[];
};

const COMPANION_ORDER: readonly Exclude<TitleContinueCastId, "fae">[] = [
  "maddie", "sue", "jordan",
];

/** Returns canonical deduplicated party portrait cast IDs with Fae always first. */
export function titlePartyCastIds(partyIds: readonly string[]): TitleContinueCastId[] {
  const out: TitleContinueCastId[] = ["fae"];
  for (const id of COMPANION_ORDER) {
    if (partyIds.includes(id)) out.push(id);
  }
  return out;
}

/** Formats the Valley Mastery ribbon chip label for the Title Screen Continue button. */
export function formatTitleMasteryLabel(percent: number, complete: boolean): string {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  return complete ? "★ 100% Valley" : `${pct}% Valley`;
}

/**
 * Compact horizontal party medallion stack + Storybook Bookmark slot, Party Level,
 * and Valley Mastery ribbon tucked inside the Title Screen Continue button.
 * Stays strictly hidden whenever `meta === undefined` (0 DOM impact on ui-gallery).
 */
export function createTitleContinueMeta(): {
  root: HTMLDivElement;
  render: (meta: TitleContinueMeta | undefined) => void;
} {
  const root = element("div", "title-continue-meta");
  root.hidden = true;
  const portraitsHost = element("span", "title-continue-portraits-host", root);
  setAttribute(portraitsHost, "aria-hidden", "true");
  const pills = element("span", "title-continue-pills", root);
  setAttribute(pills, "role", "list");
  setAttribute(pills, "aria-label", "Save summary");
  const slotPill = element("span", "title-continue-pill is-slot", pills);
  setAttribute(slotPill, "role", "listitem");
  const levelPill = element("span", "title-continue-pill is-level", pills);
  setAttribute(levelPill, "role", "listitem");
  const masteryPill = element("span", "title-continue-pill is-mastery", pills);
  setAttribute(masteryPill, "role", "listitem");
  let lastKey = "";
  let preloaded = false;

  return {
    root,
    render: (meta) => {
      if (meta === undefined) {
        if (!root.hidden) root.hidden = true;
        if (lastKey !== "") { lastKey = ""; portraitsHost.replaceChildren(); }
        return;
      }
      const key = `${meta.slot}|${meta.level}|${meta.percent}|${meta.complete ? 1 : 0}|` +
        meta.partyCastIds.join(",");
      if (key === lastKey && !root.hidden) return;
      lastKey = key;
      if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
      root.hidden = false;
      portraitsHost.replaceChildren(
        createPortraitMedallionStack(meta.partyCastIds, "happy", {
          size: 22, className: "title-continue-portraits",
        }),
      );
      const slotTip = `Active save: Bookmark ${meta.slot}`;
      const levelTip = `Party Level ${meta.level}`;
      const masteryPct = Math.max(0, Math.min(100, Math.round(meta.percent)));
      const masteryTip = `Valley Mastery: ${masteryPct}%${meta.complete ? " (Complete!)" : ""}`;
      setAttribute(slotPill, "data-slot", String(meta.slot));
      setAttribute(slotPill, "aria-label", slotTip);
      setAttribute(slotPill, "title", slotTip);
      setText(slotPill, `Slot ${meta.slot}`);
      setAttribute(levelPill, "aria-label", levelTip);
      setAttribute(levelPill, "title", levelTip);
      setText(levelPill, `Lv ${meta.level}`);
      masteryPill.classList.toggle("is-complete", meta.complete);
      setAttribute(masteryPill, "aria-label", masteryTip);
      setAttribute(masteryPill, "title", masteryTip);
      setText(masteryPill, formatTitleMasteryLabel(meta.percent, meta.complete));
    },
  };
}
