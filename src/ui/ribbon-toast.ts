import "./ribbon-toast.css";
import "./ribbon-toast-polish.css";
import { element, setAttribute, setText } from "./dom";
import { createMeritRibbonEmblem } from "./journal-ribbons";
import { createPausableToastTimer } from "./toast-pause";
import type { MeritRibbonEntry, MeritRibbonId } from "../core/ribbons";

export const RIBBON_TOAST_DURATION_MS = 3200;
export type RibbonToastProgress = { earned: number; total: number };

/** Formats live Valley Merit Ribbon tally for the toast pill (golden star when complete). */
export function formatRibbonToastProgress(
  progress: RibbonToastProgress,
): { text: string; complete: boolean } {
  const complete = progress.total > 0 && progress.earned >= progress.total;
  const ratio = `${progress.earned}/${progress.total}`;
  return { text: complete ? `★ ${ratio}!` : ratio, complete };
}

export type RibbonToast = {
  enqueue: (ribbons: readonly MeritRibbonEntry[], progress?: RibbonToastProgress) => void;
  clear: () => void; visible: () => boolean; currentId: () => MeritRibbonId | null;
};

type QueuedRibbon = { ribbon: MeritRibbonEntry; progress?: RibbonToastProgress };

/**
 * Die-cut cream-and-gold celebration pill announcing newly stitched Valley Merit
 * Ribbons during live gameplay, queueing simultaneous unlocks in tapestry order.
 */
export function createRibbonToast(root: HTMLElement): RibbonToast {
  const toast = element("div", "sticker-ui ribbon-toast is-interactive", root);
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.setAttribute("aria-atomic", "true");
  setAttribute(toast, "tabindex", "0");
  setAttribute(toast, "title", "Click or press Enter to dismiss");
  toast.hidden = true;

  const emblemWrap = element("span", "ribbon-toast-emblem", toast);
  const copy = element("span", "ribbon-toast-copy", toast);
  const head = element("span", "ribbon-toast-head", copy);
  const eyebrow = element("span", "ribbon-toast-eyebrow", head);
  eyebrow.textContent = "RIBBON EARNED";
  const count = element("span", "ribbon-toast-count", head);
  count.hidden = true;
  const title = element("span", "ribbon-toast-title", copy);

  const queue: QueuedRibbon[] = [];
  let active: MeritRibbonEntry | null = null;

  const hideNow = (): void => {
    active = null; toast.hidden = true;
    toast.removeAttribute("data-ribbon-id");
    toast.style.removeProperty("--ribbon-accent");
    count.hidden = true; count.classList.remove("is-complete"); setText(count, "");
  };

  const timer = createPausableToastTimer(toast, () => showNext());

  const showNext = (): void => {
    const next = queue.shift();
    if (next === undefined) { hideNow(); timer.clear(); return; }
    timer.clear();
    const { ribbon, progress } = next;
    const earnedRibbon: MeritRibbonEntry = ribbon.earned ? ribbon : { ...ribbon, earned: true };
    active = earnedRibbon;
    setAttribute(toast, "data-ribbon-id", earnedRibbon.id);
    toast.style.setProperty("--ribbon-accent", earnedRibbon.color);
    emblemWrap.replaceChildren(createMeritRibbonEmblem(earnedRibbon));
    if (progress !== undefined) {
      const badge = formatRibbonToastProgress(progress);
      setText(count, badge.text);
      count.classList.toggle("is-complete", badge.complete); count.hidden = false;
    } else {
      count.hidden = true; count.classList.remove("is-complete"); setText(count, "");
    }
    setText(title, `${earnedRibbon.title} ★`);
    toast.hidden = false;
    timer.start(RIBBON_TOAST_DURATION_MS);
  };

  toast.addEventListener("click", (event) => {
    if (toast.hidden || active === null) return;
    event.stopPropagation(); showNext();
  });
  toast.addEventListener("keydown", (event) => {
    if (
      toast.hidden || active === null || event.repeat ||
      event.ctrlKey || event.metaKey || event.altKey
    ) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Escape") {
      event.preventDefault(); event.stopPropagation(); showNext();
    }
  });

  const enqueue = (
    ribbons: readonly MeritRibbonEntry[], progress?: RibbonToastProgress,
  ): void => {
    for (const ribbon of ribbons) {
      if (active?.id !== ribbon.id && !queue.some((item) => item.ribbon.id === ribbon.id)) {
        queue.push(progress !== undefined ? { ribbon, progress } : { ribbon });
      }
    }
    if (active === null && queue.length > 0) showNext();
  };

  return {
    enqueue, clear: () => { queue.length = 0; hideNow(); timer.clear(); },
    visible: () => !toast.hidden && active !== null, currentId: () => active?.id ?? null,
  };
}
