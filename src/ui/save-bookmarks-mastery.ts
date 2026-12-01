import "./save-bookmarks-mastery.css";
import type { SlotIndex, SlotSummary } from "../shell/save-slots";
import { element, setAttribute, setStyle, setText } from "./dom";

export type BookmarkMasteryNodes = {
  level: HTMLSpanElement;
  mastery: HTMLDivElement;
  track: HTMLDivElement;
  fill: HTMLSpanElement;
  pct: HTMLSpanElement;
};

/** Creates a subtle desktop `1`–`3` slot quick-jump keycap (hidden under touch). */
export function createBookmarkKeycap(slot: SlotIndex): HTMLSpanElement {
  const key = element("span", "save-bookmark-key");
  setAttribute(key, "aria-hidden", "true");
  key.textContent = String(slot);
  return key;
}

/** Creates the party level pill (`Lv N`) and live Valley Mastery progress bar nodes. */
export function createBookmarkMasteryNodes(): BookmarkMasteryNodes {
  const level = element("span", "save-bookmark-level");
  level.hidden = true;

  const mastery = element("div", "save-bookmark-mastery");
  mastery.hidden = true;

  const label = element("span", "save-bookmark-mastery-label", mastery);
  label.textContent = "Mastery";

  const track = element("div", "save-bookmark-mastery-track", mastery);
  setAttribute(track, "role", "progressbar");
  setAttribute(track, "aria-valuemin", "0");
  setAttribute(track, "aria-valuemax", "100");
  setAttribute(track, "aria-valuenow", "0");
  setAttribute(track, "aria-valuetext", "0% Valley Mastery");
  setAttribute(track, "aria-label", "Valley Mastery: 0 percent");
  setAttribute(track, "title", "Valley Mastery: 0%");

  const fill = element("span", "save-bookmark-mastery-fill", track);
  const pct = element("span", "save-bookmark-mastery-pct", mastery);
  pct.textContent = "0%";

  return { level, mastery, track, fill, pct };
}

/** Syncs the party level pill and live Valley Mastery progress bar for a bookmark slot. */
export function syncBookmarkMasteryNodes(
  nodes: BookmarkMasteryNodes,
  slot: SlotSummary,
): void {
  if (!slot.occupied) {
    nodes.level.hidden = true;
    nodes.mastery.hidden = true;
    return;
  }

  const rawLevel = slot.partyLevel;
  const showLevel = rawLevel !== undefined && Number.isFinite(rawLevel) && rawLevel > 0;
  nodes.level.hidden = !showLevel;
  if (showLevel) {
    const lv = Math.floor(rawLevel);
    setText(nodes.level, `Lv ${lv}`);
    setAttribute(nodes.level, "title", `Party Level ${lv}`);
  }

  const rawPct = slot.masteryPercent;
  const showMastery = rawPct !== undefined && Number.isFinite(rawPct);
  nodes.mastery.hidden = !showMastery;
  if (!showMastery) return;

  const pct = Math.max(0, Math.min(100, Math.round(rawPct)));
  const complete = pct >= 100;
  nodes.mastery.classList.toggle("is-complete", complete);
  setAttribute(nodes.mastery, "data-complete", String(complete));
  setAttribute(nodes.mastery, "data-percent", String(pct));

  setAttribute(nodes.track, "aria-valuenow", String(pct));
  setAttribute(nodes.track, "aria-valuetext", `${pct}% Valley Mastery`);
  setAttribute(nodes.track, "aria-label", `Valley Mastery: ${pct} percent`);
  setAttribute(nodes.track, "title", `Valley Mastery: ${pct}%`);
  setStyle(nodes.fill, "width", `${pct}%`);

  nodes.pct.classList.toggle("is-complete", complete);
  setText(nodes.pct, complete ? "★ 100%" : `${pct}%`);
}

/** Formats accessible level & Valley Mastery aria-label suffix for an occupied bookmark card. */
export function formatSlotMasteryAriaSuffix(slot: SlotSummary): string {
  if (!slot.occupied) return "";
  const parts: string[] = [];
  if (slot.partyLevel !== undefined && Number.isFinite(slot.partyLevel) && slot.partyLevel > 0) {
    parts.push(`Level ${Math.floor(slot.partyLevel)}`);
  }
  if (slot.masteryPercent !== undefined && Number.isFinite(slot.masteryPercent)) {
    const pct = Math.max(0, Math.min(100, Math.round(slot.masteryPercent)));
    parts.push(`${pct}% Valley Mastery`);
  }
  return parts.length > 0 ? `, ${parts.join(", ")}` : "";
}
