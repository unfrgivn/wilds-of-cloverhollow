import "./blessing-toast.css";
import { element, setAttribute, setText } from "./dom";
import type { KeepsakeBlessingEntry, KeepsakeBlessingSummary } from "../core/blessings";
import type { KeepsakeId } from "../core/journal";

export const BLESSING_TOAST_DURATION_MS = 3800;
export type BlessingToastProgress = { active: number; total: number };
export type BlessingToast = {
  enqueue: (entries: readonly KeepsakeBlessingEntry[], progress?: BlessingToastProgress) => void;
  clear: () => void; visible: () => boolean; currentId: () => KeepsakeId | null;
};
type QueuedBlessing = { entry: KeepsakeBlessingEntry; progress?: BlessingToastProgress };

/** Formats live Keepsake Dream Blessing tally for the toast pill (golden star when complete). */
export function formatBlessingToastProgress(progress: BlessingToastProgress): string {
  return progress.active >= progress.total && progress.total > 0
    ? `★ ${progress.active}/${progress.total}!`
    : `${progress.active}/${progress.total}`;
}

/** Returns every Dream Blessing newly awakened between two summaries (never on null baseline). */
export function newlyAwakenedBlessings(
  previous: KeepsakeBlessingSummary | null, next: KeepsakeBlessingSummary,
): KeepsakeBlessingEntry[] {
  if (previous === null) return [];
  const before = new Set<KeepsakeId>(
    previous.blessings.filter((entry) => entry.active).map((entry) => entry.id),
  );
  return next.blessings.filter((entry) => entry.active && !before.has(entry.id));
}

function blessingToastStarSvg(accent: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "blessing-toast-star"); svg.setAttribute("viewBox", "0 0 18 18");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML =
    `<path d="M 8.2 1.8 C 8.8 5.4 10.6 7.2 14.2 7.8 C 10.6 8.4 8.8 10.2 8.2 13.8 ` +
    `C 7.6 10.2 5.8 8.4 2.2 7.8 C 5.8 7.2 7.6 5.4 8.2 1.8 Z" ` +
    `fill="${accent}" stroke="#47321f" stroke-width="1.35" stroke-linejoin="round"/>` +
    `<circle cx="14.2" cy="13.8" r="1.45" fill="${accent}" stroke="#47321f" stroke-width="1"/>`;
  return svg;
}

/** Radiant lavender-and-gold die-cut celebration toast for newly awakened Dream Blessings. */
export function createBlessingToast(root: HTMLElement): BlessingToast {
  const toast = element("div", "sticker-ui blessing-toast is-interactive", root);
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.setAttribute("aria-atomic", "true");
  setAttribute(toast, "tabindex", "0");
  setAttribute(toast, "title", "Click or press Enter to dismiss");
  toast.hidden = true;

  const emblemWrap = element("span", "blessing-toast-emblem", toast);
  const copy = element("span", "blessing-toast-copy", toast);
  const head = element("span", "blessing-toast-head", copy);
  const eyebrow = element("span", "blessing-toast-eyebrow", head);
  eyebrow.textContent = "DREAM BLESSING";
  const count = element("span", "blessing-toast-count", head); count.hidden = true;
  const title = element("span", "blessing-toast-title", copy);
  const effect = element("span", "blessing-toast-effect", copy);

  const queue: QueuedBlessing[] = [];
  let active: KeepsakeBlessingEntry | null = null;
  let timer: number | null = null;

  const clearTimer = (): void => {
    if (timer !== null) { window.clearTimeout(timer); timer = null; }
  };

  const hideNow = (): void => {
    active = null; toast.hidden = true;
    toast.removeAttribute("data-blessing-id");
    toast.style.removeProperty("--blessing-accent");
    count.hidden = true; count.classList.remove("is-complete");
    setText(count, ""); setText(title, ""); setText(effect, "");
  };

  const showNext = (): void => {
    clearTimer();
    const next = queue.shift();
    if (next === undefined) { hideNow(); return; }
    const { entry, progress } = next;
    active = entry;
    setAttribute(toast, "data-blessing-id", entry.id);
    toast.style.setProperty("--blessing-accent", entry.accent);
    emblemWrap.replaceChildren(blessingToastStarSvg(entry.accent));
    if (progress !== undefined) {
      const complete = progress.total > 0 && progress.active >= progress.total;
      setText(count, formatBlessingToastProgress(progress));
      count.classList.toggle("is-complete", complete); count.hidden = false;
    } else {
      count.hidden = true; count.classList.remove("is-complete"); setText(count, "");
    }
    setText(title, entry.title); setText(effect, entry.effectNote);
    toast.hidden = false;
    timer = window.setTimeout(() => { timer = null; showNext(); }, BLESSING_TOAST_DURATION_MS);
  };

  toast.addEventListener("click", (event) => {
    if (toast.hidden || active === null) return;
    event.stopPropagation(); showNext();
  });
  toast.addEventListener("keydown", (event) => {
    if (toast.hidden || active === null || event.repeat ||
      event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Escape") {
      event.preventDefault(); event.stopPropagation(); showNext();
    }
  });

  const enqueue = (
    entries: readonly KeepsakeBlessingEntry[], progress?: BlessingToastProgress,
  ): void => {
    for (const entry of entries) {
      if (active?.id !== entry.id && !queue.some((item) => item.entry.id === entry.id)) {
        queue.push(progress !== undefined ? { entry, progress } : { entry });
      }
    }
    if (active === null && queue.length > 0) showNext();
  };

  return {
    enqueue, clear: () => { clearTimer(); queue.length = 0; hideNow(); },
    visible: () => !toast.hidden && active !== null, currentId: () => active?.id ?? null,
  };
}
