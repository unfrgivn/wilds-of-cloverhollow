import "./gem-toast.css";
import type { StarGemEntry, StarGemId } from "../core/journal-progress";
import { element, setAttribute, setText } from "./dom";
import { createPausableToastTimer } from "./toast-pause";

export const GEM_TOAST_DURATION_MS = 3800;
export type GemToastProgress = {
  found: number; total: number; gems: readonly Pick<StarGemEntry, "id" | "color" | "found">[];
};
export type GemToast = {
  enqueue: (entries: readonly StarGemEntry[], progress?: GemToastProgress) => void;
  clear: () => void; visible: () => boolean; currentId: () => StarGemId | null;
};
type QueuedGem = { entry: StarGemEntry; progress?: GemToastProgress };

/** Formats live Star Gem tally for the toast pill (radiant gold star when 7/7 complete). */
export function formatGemToastProgress(found: number, total: number): string {
  return found >= total && total > 0 ? `★ ${found}/${total}!` : `${found}/${total}`;
}

/** Returns every Star Gem newly found between two snapshots (never fires on null baseline). */
export function newlyFoundStarGems(
  previous: readonly StarGemEntry[] | null, next: readonly StarGemEntry[],
): StarGemEntry[] {
  if (previous === null) return [];
  const before = new Set<StarGemId>(previous.filter((e) => e.found).map((e) => e.id));
  return next.filter((e) => e.found && !before.has(e.id));
}

/** Hand-inked text-free faceted crystal gem SVG inner markup for a 0 0 24 24 viewBox. */
export function gemToastCrystalMarkup(color: string): string {
  return (
    `<polygon points="7.2,3.8 16.8,3.8 21.4,9.8 12,21.2 2.6,9.8" fill="${color}"/>` +
    '<polygon points="7.2,3.8 16.8,3.8 15.2,9.8 8.8,9.8" fill="#ffffff" opacity="0.48"/>' +
    '<polygon points="2.6,9.8 7.2,3.8 8.8,9.8" fill="#ffffff" opacity="0.26"/>' +
    '<polygon points="16.8,3.8 21.4,9.8 15.2,9.8" fill="#47321f" opacity="0.14"/>' +
    '<polygon points="2.6,9.8 8.8,9.8 12,21.2" fill="#47321f" opacity="0.08"/>' +
    '<polygon points="15.2,9.8 21.4,9.8 12,21.2" fill="#47321f" opacity="0.22"/>' +
    '<path d="M3.2 9.8 H20.8 M8.8 9.8 L12 20.6 M15.2 9.8 L12 20.6" ' +
    'stroke="#47321f" stroke-opacity="0.34" stroke-width="0.85" fill="none"/>' +
    '<polygon points="7.2,3.8 16.8,3.8 21.4,9.8 12,21.2 2.6,9.8" fill="none" ' +
    'stroke="#47321f" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M7.6 5.4 L8.3 7.1 L10 7.8 L8.3 8.5 L7.6 10.2 L6.9 8.5 L5.2 7.8 L6.9 7.1 Z" ' +
    'fill="#ffffff"/>'
  );
}

function buildCrystalSvg(color: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "gem-toast-crystal"); svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = gemToastCrystalMarkup(color);
  return svg;
}

function buildGeodePips(
  gems: readonly Pick<StarGemEntry, "id" | "color" | "found">[], activeId: StarGemId,
): HTMLSpanElement[] {
  return gems.map((gem) => {
    const pip = document.createElement("span");
    pip.className = gem.found
      ? (gem.id === activeId ? "gem-toast-pip is-found is-current" : "gem-toast-pip is-found")
      : "gem-toast-pip is-missing";
    setAttribute(pip, "aria-hidden", "true");
    setAttribute(pip, "data-gem-pip", gem.id);
    if (gem.found) pip.style.setProperty("--pip-color", gem.color);
    return pip;
  });
}

/** Shimmering gem-tinted die-cut toast celebrating Cloverhollow's 7 Rainbow Star Gems. */
export function createGemToast(root: HTMLElement): GemToast {
  const toast = element("div", "sticker-ui gem-toast is-interactive", root);
  toast.setAttribute("role", "status"); toast.setAttribute("aria-live", "polite");
  toast.setAttribute("aria-atomic", "true"); setAttribute(toast, "tabindex", "0");
  setAttribute(toast, "title", "Click or press Enter to dismiss");
  toast.hidden = true;
  const emblemWrap = element("span", "gem-toast-emblem", toast);
  const copy = element("span", "gem-toast-copy", toast);
  const head = element("span", "gem-toast-head", copy);
  const eyebrow = element("span", "gem-toast-eyebrow", head);
  eyebrow.textContent = "✦ STAR GEM FOUND";
  const count = element("span", "gem-toast-count", head); count.hidden = true;
  const title = element("span", "gem-toast-title", copy);
  const foot = element("span", "gem-toast-foot", copy);
  const area = element("span", "gem-toast-area", foot);
  const pips = element("span", "gem-toast-pips", foot);
  pips.setAttribute("role", "progressbar"); pips.setAttribute("aria-valuemin", "0");
  pips.setAttribute("aria-valuemax", "7"); pips.setAttribute("aria-valuenow", "0");
  pips.setAttribute("aria-label", "Rainbow Star Gems collected"); pips.hidden = true;

  const queue: QueuedGem[] = [];
  let active: StarGemEntry | null = null;
  const hideNow = (): void => {
    active = null; toast.hidden = true;
    toast.removeAttribute("data-gem-id"); toast.style.removeProperty("--gem-accent");
    emblemWrap.replaceChildren(); pips.replaceChildren();
    count.hidden = true; count.classList.remove("is-complete");
    pips.hidden = true; pips.classList.remove("is-complete");
    setAttribute(pips, "aria-valuenow", "0"); pips.removeAttribute("aria-valuetext");
    setText(count, ""); setText(title, ""); setText(area, "");
  };
  const timer = createPausableToastTimer(toast, () => showNext());
  const showNext = (): void => {
    const next = queue.shift();
    if (next === undefined) { hideNow(); timer.clear(); return; }
    timer.clear();
    const { entry, progress } = next;
    active = entry;
    setAttribute(toast, "data-gem-id", entry.id);
    toast.style.setProperty("--gem-accent", entry.color);
    emblemWrap.replaceChildren(buildCrystalSvg(entry.color));
    if (progress !== undefined) {
      const complete = progress.total > 0 && progress.found >= progress.total;
      const max = Math.max(1, progress.total);
      const now = Math.max(0, Math.min(progress.total, progress.found));
      setText(count, formatGemToastProgress(progress.found, progress.total));
      count.classList.toggle("is-complete", complete); count.hidden = false;
      pips.classList.toggle("is-complete", complete);
      setAttribute(pips, "aria-valuemax", String(max));
      setAttribute(pips, "aria-valuenow", String(now));
      setAttribute(pips, "aria-valuetext", `${progress.found}/${progress.total} Star Gems`);
      pips.replaceChildren(...buildGeodePips(progress.gems, entry.id));
      pips.hidden = progress.gems.length === 0;
    } else {
      count.hidden = true; count.classList.remove("is-complete"); setText(count, "");
      pips.hidden = true; pips.classList.remove("is-complete"); pips.replaceChildren();
      setAttribute(pips, "aria-valuenow", "0"); pips.removeAttribute("aria-valuetext");
    }
    setText(title, entry.name); setText(area, entry.areaName); toast.hidden = false;
    timer.start(GEM_TOAST_DURATION_MS);
  };
  toast.addEventListener("click", (event) => {
    if (!toast.hidden && active !== null) { event.stopPropagation(); showNext(); }
  });
  toast.addEventListener("keydown", (event) => {
    if (toast.hidden || active === null || event.repeat ||
      event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Escape") {
      event.preventDefault(); event.stopPropagation(); showNext();
    }
  });
  const enqueue = (entries: readonly StarGemEntry[], progress?: GemToastProgress): void => {
    for (const entry of entries) {
      if (active?.id !== entry.id && !queue.some((item) => item.entry.id === entry.id)) {
        queue.push(progress !== undefined ? { entry, progress } : { entry });
      }
    }
    if (active === null && queue.length > 0) showNext();
  };
  return {
    enqueue, clear: () => { queue.length = 0; hideNow(); timer.clear(); },
    visible: () => !toast.hidden && active !== null, currentId: () => active?.id ?? null,
  };
}
