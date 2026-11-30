import "./toast-pause.css";
import { element, setStyle } from "./dom";

export const TOAST_RESUME_GRACE_MS = 600;

export type PausableToastTimer = {
  start: (durationMs: number) => void;
  clear: () => void;
  isPaused: () => boolean;
};

/** WCAG 2.2.1 hover/focus auto-dismiss timer + hairline countdown strip for celebration toasts. */
export function createPausableToastTimer(
  toast: HTMLElement,
  onElapsed: () => void,
  isBlocked?: () => boolean,
): PausableToastTimer {
  toast.classList.add("toast-pause-host");
  const bar = element("span", "toast-pause-bar", toast);
  bar.setAttribute("aria-hidden", "true");
  const fill = element("span", "toast-pause-fill", bar);

  let timer: ReturnType<typeof globalThis.setTimeout> | null = null;
  let active = false; let paused = false; let hovered = false; let focused = false;
  let startedAt = 0; let remainingMs = 0;

  const clearHandle = (): void => {
    if (timer !== null) { globalThis.clearTimeout(timer); timer = null; }
  };
  const restartFill = (ms: number): void => {
    setStyle(fill, "--toast-duration", `${ms}ms`);
    fill.classList.remove("is-counting");
    void fill.offsetWidth;
    fill.classList.add("is-counting");
  };
  const schedule = (ms: number, resetAnim: boolean): void => {
    clearHandle();
    if (isBlocked?.() === true) {
      timer = globalThis.setTimeout(() => {
        timer = null; if (active && !paused) schedule(ms, true);
      }, 250);
      return;
    }
    if (resetAnim) restartFill(ms);
    startedAt = Date.now();
    timer = globalThis.setTimeout(() => {
      timer = null;
      if (!active || paused) return;
      if (isBlocked?.() === true) { schedule(ms, true); return; }
      active = false; fill.classList.remove("is-counting"); onElapsed();
    }, ms);
  };
  const pause = (): void => {
    if (!active || toast.hidden || paused) return;
    paused = true; clearHandle();
    remainingMs = Math.max(TOAST_RESUME_GRACE_MS, remainingMs - (Date.now() - startedAt));
    toast.classList.add("is-paused");
  };
  const resume = (): void => {
    if (!paused || hovered || focused || !active || toast.hidden) return;
    paused = false; toast.classList.remove("is-paused");
    startedAt = Date.now(); schedule(remainingMs, false);
  };
  toast.addEventListener("mouseenter", () => { hovered = true; pause(); });
  toast.addEventListener("mouseleave", () => { hovered = false; resume(); });
  toast.addEventListener("focusin", () => { focused = true; pause(); });
  toast.addEventListener("focusout", (event) => {
    if (event.relatedTarget instanceof Node && toast.contains(event.relatedTarget)) return;
    focused = false; resume();
  });
  const clear = (): void => {
    clearHandle(); active = false; paused = false;
    if (toast.hidden) { hovered = false; focused = false; }
    toast.classList.remove("is-paused"); fill.classList.remove("is-counting");
  };
  const start = (durationMs: number): void => {
    clearHandle(); active = true; paused = false;
    remainingMs = Math.max(100, durationMs); startedAt = Date.now();
    toast.classList.remove("is-paused"); restartFill(remainingMs);
    if (hovered || focused) { paused = true; toast.classList.add("is-paused"); return; }
    schedule(remainingMs, false);
  };
  return { start, clear, isPaused: () => paused };
}
