import "./encore-shrine-filters.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import type { EncoreBossView, EncoreShrineView } from "../core";

export type EncoreRosterFilter = "all" | "to-master" | "mastered";

export const ENCORE_ROSTER_FILTERS: readonly { id: EncoreRosterFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "to-master", label: "To Master" },
  { id: "mastered", label: "★★★" },
];

export type EncoreRosterToolbar = {
  root: HTMLDivElement;
  sync: (
    view: Pick<EncoreShrineView, "bosses" | "starsEarned" | "starsTotal">,
    active: EncoreRosterFilter,
  ) => void;
};

/** Computes the target boss roster index for Home/End/PageUp/PageDown (2 rows = 6 cards). */
export function encoreBossJumpIndex(
  code: string,
  currentIndex: number,
  bossCount: number,
): number | null {
  if (bossCount <= 0) return null;
  if (code === "Home") return 0;
  if (code === "End") return bossCount - 1;
  if (code === "PageDown") return Math.min(bossCount - 1, currentIndex + 6);
  if (code === "PageUp") return Math.max(0, currentIndex - 6);
  return null;
}

/** Circularly steps the active Dream Memory Shrine roster filter forward or backward. */
export function stepEncoreRosterFilter(
  current: EncoreRosterFilter,
  delta: -1 | 1,
): EncoreRosterFilter {
  const count = ENCORE_ROSTER_FILTERS.length;
  const idx = ENCORE_ROSTER_FILTERS.findIndex((item) => item.id === current);
  const safe = idx === -1 ? 0 : idx;
  return ENCORE_ROSTER_FILTERS[(((safe + delta) % count) + count) % count]?.id ?? "all";
}

/** Filters Dream Memory Shrine bosses by mastery status. */
export function filterEncoreBosses<T extends Pick<EncoreBossView, "unlocked" | "stars">>(
  bosses: readonly T[],
  filter: EncoreRosterFilter,
): T[] {
  if (filter === "all") return [...bosses];
  if (filter === "to-master") return bosses.filter((b) => b.unlocked && b.stars < 3);
  return bosses.filter((b) => b.stars >= 3);
}

/** Cozy empty-state message when a Dream Memory Shrine filter matches zero bosses. */
export function encoreEmptyFilterMessage(filter: EncoreRosterFilter): string {
  if (filter === "to-master") {
    return "★ Every unlocked Shrine boss is already mastered at 3 stars!";
  }
  if (filter === "mastered") {
    return "Clear a boss with all 3 Star Challenges to earn your first ★★★ mastery!";
  }
  return "No boss memories available yet.";
}

/** Mounts the quick filter pills and live 0..48 ★ mastery meter above the Shrine roster. */
export function createEncoreRosterToolbar(
  rosterPane: HTMLElement,
  onSelect: (filter: EncoreRosterFilter) => void,
): EncoreRosterToolbar {
  const root = element("div", "encore-roster-toolbar", rosterPane);
  const group = element("div", "encore-filter-group", root);
  setAttribute(group, "role", "group");
  setAttribute(group, "aria-label", "Filter boss memories");

  const pills = ENCORE_ROSTER_FILTERS.map((spec) => {
    const btn = element("button", "encore-filter-pill", group);
    btn.type = "button";
    setAttribute(btn, "data-encore-filter", spec.id);
    setAttribute(btn, "aria-pressed", String(spec.id === "all"));
    setAttribute(btn, "title", `Filter boss memories: ${spec.label} (F / Shift+F)`);
    btn.addEventListener("click", () => onSelect(spec.id));
    return { spec, btn };
  });

  group.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const idx = pills.findIndex(({ btn }) => btn === event.target);
    if (idx === -1) return;
    const len = pills.length;
    let next = -1;
    if (event.key === "ArrowRight") next = (idx + 1) % len;
    else if (event.key === "ArrowLeft") next = (idx - 1 + len) % len;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = len - 1;
    if (next === -1) return;
    event.preventDefault();
    event.stopPropagation();
    pills[next]?.btn.focus({ preventScroll: true });
  });

  const meter = element("div", "encore-mastery-meter", root);
  setAttribute(meter, "role", "progressbar");
  setAttribute(meter, "aria-valuemin", "0");
  setAttribute(meter, "aria-valuemax", "48");
  setAttribute(meter, "aria-valuenow", "0");
  setAttribute(meter, "aria-valuetext", "0 of 48 stars (0%)");
  setAttribute(meter, "aria-label", "Dream Memory Shrine mastery: 0 of 48 stars earned");
  const track = element("span", "encore-mastery-track", meter);
  setAttribute(track, "aria-hidden", "true");
  const fill = element("span", "encore-mastery-fill", track);
  const label = element("span", "encore-mastery-label", meter);
  setAttribute(label, "aria-hidden", "true");
  setText(label, "0/48 ★ · 0%");

  const sync = (
    view: Pick<EncoreShrineView, "bosses" | "starsEarned" | "starsTotal">,
    active: EncoreRosterFilter,
  ): void => {
    for (const { spec, btn } of pills) {
      const count = filterEncoreBosses(view.bosses, spec.id).length;
      const pressed = spec.id === active;
      setText(btn, `${spec.label} · ${count}`);
      setAttribute(btn, "aria-pressed", pressed ? "true" : "false");
      setAttribute(btn, "aria-label", `Filter boss memories: ${spec.label}, ${count}`);
    }
    const total = view.starsTotal > 0 ? view.starsTotal : 48;
    const earned = Math.max(0, Math.min(view.starsEarned, total));
    const pct = view.starsTotal > 0 ? Math.min(100, Math.round((earned / total) * 100)) : 0;
    const complete = view.starsTotal > 0 && view.starsEarned >= view.starsTotal;
    const starsOf = `${view.starsEarned} of ${view.starsTotal} stars`;
    setAttribute(meter, "aria-valuemax", String(total));
    setAttribute(meter, "aria-valuenow", String(view.starsEarned));
    setAttribute(meter, "aria-valuetext", `${starsOf} (${pct}%)`);
    setAttribute(meter, "aria-label", `Dream Memory Shrine mastery: ${starsOf} earned`);
    setAttribute(meter, "title", `Dream Memory Shrine mastery: ${starsOf} (${pct}%)`);
    meter.classList.toggle("is-complete", complete);
    setStyle(fill, "width", `${pct}%`);
    setText(label, `${view.starsEarned}/${view.starsTotal} ★ · ${pct}%`);
  };

  return { root, sync };
}

/** Creates the polite live empty-state card displayed when a Shrine filter matches zero bosses. */
export function createEncoreRosterEmpty(rosterPane: HTMLElement): HTMLParagraphElement {
  const el = element("p", "encore-roster-empty", rosterPane);
  el.hidden = true;
  setAttribute(el, "role", "status");
  setAttribute(el, "aria-live", "polite");
  setAttribute(el, "aria-atomic", "true");
  return el;
}
