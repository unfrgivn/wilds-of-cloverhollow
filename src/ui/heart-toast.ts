import "./heart-toast.css";
import {
  HEART_TO_HEARTS, heartToHeartMeta,
  type HeartToHeartEntry, type HeartToHeartId, type HeartToHeartSummary,
} from "../core/heart-to-hearts";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallionStack, preloadPortraitMedallions } from "./portrait-medallion";

export const HEART_TOAST_DURATION_MS = 3800;
export type HeartToastProgress = { completed: number; total: number };
export type HeartToastCastId = "fae" | "maddie" | "sue" | "jordan";
export type HeartToast = {
  enqueue: (
    entries: readonly HeartToHeartEntry[], progress?: HeartToastProgress, revealed?: boolean,
  ) => void;
  clear: () => void; visible: () => boolean; currentId: () => HeartToHeartId | null;
};
type QueuedHeart = {
  entry: HeartToHeartEntry; progress?: HeartToastProgress; revealed: boolean;
};

function isHeartToastCastId(value: string): value is HeartToastCastId {
  return value === "fae" || value === "maddie" || value === "sue" || value === "jordan";
}

/** Resolves smiling participant medallions for a Heart-to-Heart (§1.2: never includes "milo"). */
export function heartToastCastIds(id: HeartToHeartId): readonly HeartToastCastId[] {
  const spec = HEART_TO_HEARTS.find((s) => s.id === id);
  const cast: HeartToastCastId[] = [];
  for (const participant of spec?.participants ?? []) {
    if (isHeartToastCastId(participant) && !cast.includes(participant)) cast.push(participant);
  }
  return cast.length > 0 ? cast : ["fae"];
}

/** Formats live Heart-to-Heart tally for the toast pill (golden star when 6/6 complete). */
export function formatHeartToastProgress(progress: HeartToastProgress): string {
  return progress.completed >= progress.total && progress.total > 0
    ? `★ ${progress.completed}/${progress.total}!`
    : `${progress.completed}/${progress.total}`;
}

/** Returns every Heart-to-Heart newly completed between two summaries (never on null baseline). */
export function newlyCompletedHearts(
  previous: HeartToHeartSummary | null, next: HeartToHeartSummary,
): HeartToHeartEntry[] {
  if (previous === null) return [];
  const before = new Set<HeartToHeartId>(
    previous.entries.filter((entry) => entry.completed).map((entry) => entry.id),
  );
  return next.entries.filter((entry) => entry.completed && !before.has(entry.id));
}

/** Warm blush-rose-and-gold die-cut toast celebrating newly completed Party Heart-to-Hearts. */
export function createHeartToast(root: HTMLElement): HeartToast {
  const toast = element("div", "sticker-ui heart-toast is-interactive", root);
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.setAttribute("aria-atomic", "true");
  setAttribute(toast, "tabindex", "0");
  setAttribute(toast, "title", "Click or press Enter to dismiss");
  toast.hidden = true;

  const emblemWrap = element("span", "heart-toast-emblem", toast);
  const copy = element("span", "heart-toast-copy", toast);
  const head = element("span", "heart-toast-head", copy);
  const eyebrow = element("span", "heart-toast-eyebrow", head);
  eyebrow.textContent = "♥ HEART-TO-HEART";
  const count = element("span", "heart-toast-count", head); count.hidden = true;
  const title = element("span", "heart-toast-title", copy);
  const pin = element("span", "heart-toast-pin", copy);
  const queue: QueuedHeart[] = [];
  let active: HeartToHeartEntry | null = null;
  let timer: number | null = null; let preloaded = false;
  const clearTimer = (): void => {
    if (timer !== null) { window.clearTimeout(timer); timer = null; }
  };
  const hideNow = (): void => {
    active = null; toast.hidden = true;
    toast.removeAttribute("data-heart-id");
    toast.style.removeProperty("--heart-accent");
    emblemWrap.replaceChildren();
    count.hidden = true; count.classList.remove("is-complete");
    setText(count, ""); setText(title, ""); setText(pin, "");
  };
  const showNext = (): void => {
    clearTimer();
    const next = queue.shift();
    if (next === undefined) { hideNow(); return; }
    const { entry, progress, revealed } = next;
    if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
    active = entry;
    const meta = heartToHeartMeta(entry.id, revealed);
    setAttribute(toast, "data-heart-id", entry.id);
    toast.style.setProperty("--heart-accent", meta.accent);
    emblemWrap.replaceChildren(createPortraitMedallionStack(heartToastCastIds(entry.id), "happy", {
      size: 28, className: "heart-toast-portraits",
    }));
    if (progress !== undefined) {
      const complete = progress.total > 0 && progress.completed >= progress.total;
      setText(count, formatHeartToastProgress(progress));
      count.classList.toggle("is-complete", complete);
      count.hidden = false;
    } else {
      count.hidden = true; count.classList.remove("is-complete"); setText(count, "");
    }
    setText(title, entry.title); setText(pin, meta.pinLabel);
    toast.hidden = false;
    timer = window.setTimeout(() => { timer = null; showNext(); }, HEART_TOAST_DURATION_MS);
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
    entries: readonly HeartToHeartEntry[], progress?: HeartToastProgress, revealed = false,
  ): void => {
    for (const entry of entries) {
      if (active?.id !== entry.id && !queue.some((item) => item.entry.id === entry.id)) {
        queue.push(progress !== undefined ? { entry, progress, revealed } : { entry, revealed });
      }
    }
    if (active === null && queue.length > 0) showNext();
  };
  return {
    enqueue, clear: () => { clearTimer(); queue.length = 0; hideNow(); },
    visible: () => !toast.hidden && active !== null, currentId: () => active?.id ?? null,
  };
}
