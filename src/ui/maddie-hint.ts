import "./maddie-hint.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import {
  butterflyBadgeIcon, formatMaddieRouteBreadcrumbs, formatMaddieRouteStopsBadge,
  isMaddieHintDismissKey, maddieHintPortraitExpression, pawCompassIcon,
  type MaddieHintDismissKeyEvent,
} from "./maddie-hint-icons";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export {
  butterflyBadgeIcon, formatMaddieRouteBreadcrumbs, formatMaddieRouteStopsBadge,
  isMaddieHintDismissKey, maddieHintPortraitExpression, pawCompassIcon,
  type MaddieHintDismissKeyEvent,
};

export const MADDIE_HINT_DURATION_MS = 5500;
const MADDIE_HINT_FADE_MS = 320;

export type MaddieHintShowOptions = {
  durationMs?: number; chapter?: string; whereNext?: string;
  whatToDo?: string; routeNames?: readonly string[]; complete?: boolean;
};

export type MaddieHintControl = {
  show: (text: string, options?: MaddieHintShowOptions) => void;
  hide: () => void; isVisible: () => boolean; text: () => string;
};

/** Creates Maddie's cozy auto-fading cream storybook speech bubble for wayfinder hints. */
export function createMaddieHint(root: HTMLElement): MaddieHintControl {
  const bubble = element("aside", "maddie-hint", root);
  bubble.setAttribute("role", "status");
  bubble.setAttribute("aria-live", "polite");
  bubble.setAttribute("aria-atomic", "true");
  bubble.hidden = true;

  const portraitSlot = element("span", "maddie-hint-portrait-slot", bubble);
  portraitSlot.setAttribute("aria-hidden", "true");
  let portraitExpr: "happy" | "determined" | null = null;
  const syncPortrait = (expr: "happy" | "determined"): void => {
    if (portraitExpr === expr) return;
    portraitExpr = expr;
    portraitSlot.replaceChildren(
      createPortraitMedallion("maddie", expr, { size: 38, className: "maddie-hint-portrait" }),
    );
  };
  syncPortrait("happy");

  const body = element("div", "maddie-hint-body", bubble);
  const header = element("div", "maddie-hint-header", body);
  const speaker = element("span", "maddie-hint-speaker");
  speaker.textContent = "MADDIE";
  const chapterNode = element("span", "maddie-hint-chapter");
  chapterNode.hidden = true;
  const stopsNode = element("span", "maddie-hint-stops");
  stopsNode.hidden = true;
  const closeBtn = element("button", "maddie-hint-close");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Dismiss Maddie hint");
  closeBtn.title = "Dismiss Maddie hint (Esc)";
  const closeGlyph = element("span", "maddie-hint-close-glyph", closeBtn);
  closeGlyph.setAttribute("aria-hidden", "true");
  closeGlyph.textContent = "×";
  header.append(butterflyBadgeIcon(), speaker, chapterNode, stopsNode, closeBtn);

  const textNode = element("p", "maddie-hint-text", body);
  const details = element("div", "maddie-hint-details", body);
  details.hidden = true;

  const whereRow = element("div", "maddie-hint-row maddie-hint-where", details);
  whereRow.hidden = true;
  element("span", "maddie-hint-tag", whereRow).textContent = "WHERE";
  const whereDetail = element("span", "maddie-hint-detail", whereRow);

  const routeRow = element("div", "maddie-hint-row maddie-hint-route", details);
  routeRow.hidden = true;
  element("span", "maddie-hint-tag", routeRow).textContent = "ROUTE";
  const routeTrail = element("div", "maddie-hint-trail", routeRow);
  routeTrail.setAttribute("role", "list");
  routeTrail.setAttribute("aria-label", "Route steps");

  const tryRow = element("div", "maddie-hint-row maddie-hint-try", details);
  tryRow.hidden = true;
  element("span", "maddie-hint-tag", tryRow).textContent = "TRY";
  const tryDetail = element("span", "maddie-hint-detail", tryRow);

  const timerBar = element("div", "maddie-hint-timer", bubble);
  timerBar.setAttribute("aria-hidden", "true");
  const timerFill = element("div", "maddie-hint-timer-fill", timerBar);

  let currentText = "";
  let fadeTimer: ReturnType<typeof globalThis.setTimeout> | null = null;
  let hideTimer: ReturnType<typeof globalThis.setTimeout> | null = null;
  let hovered = false; let focused = false; let paused = false;
  let startedAt = 0; let remainingMs = 0;

  const clearTimers = (): void => {
    if (fadeTimer !== null) { globalThis.clearTimeout(fadeTimer); fadeTimer = null; }
    if (hideTimer !== null) { globalThis.clearTimeout(hideTimer); hideTimer = null; }
  };

  const hide = (): void => {
    clearTimers(); hovered = false; focused = false; paused = false;
    bubble.classList.remove("is-fading", "is-paused");
    timerFill.classList.remove("is-counting");
    bubble.hidden = true;
  };

  const scheduleTimers = (ms: number): void => {
    clearTimers();
    const fadeDelay = Math.max(0, ms - MADDIE_HINT_FADE_MS);
    fadeTimer = globalThis.setTimeout(() => {
      fadeTimer = null; bubble.classList.add("is-fading");
    }, fadeDelay);
    hideTimer = globalThis.setTimeout(() => { hideTimer = null; hide(); }, ms);
  };

  const pause = (): void => {
    if (bubble.hidden || paused) return;
    paused = true; clearTimers();
    remainingMs = Math.max(600, remainingMs - (Date.now() - startedAt));
    bubble.classList.remove("is-fading");
    bubble.classList.add("is-paused");
  };

  const resume = (): void => {
    if (!paused || hovered || focused || bubble.hidden) return;
    paused = false; startedAt = Date.now();
    bubble.classList.remove("is-paused");
    scheduleTimers(remainingMs);
  };

  bubble.addEventListener("mouseenter", () => { hovered = true; pause(); });
  bubble.addEventListener("mouseleave", () => { hovered = false; resume(); });
  bubble.addEventListener("focusin", () => { focused = true; pause(); });
  bubble.addEventListener("focusout", (event) => {
    if (event.relatedTarget instanceof Node && bubble.contains(event.relatedTarget)) return;
    focused = false; resume();
  });

  closeBtn.addEventListener("pointerdown", (event) => { event.stopPropagation(); });
  closeBtn.addEventListener("click", (event) => { event.stopPropagation(); hide(); });

  if (typeof window !== "undefined") {
    window.addEventListener("keydown", (event) => {
      if (bubble.hidden || !bubble.isConnected) return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select") !== null
      ) return;
      if (
        event.repeat && event.key === "Backspace" &&
        !event.ctrlKey && !event.metaKey && !event.altKey
      ) { event.preventDefault(); return; }
      if (!isMaddieHintDismissKey(event)) return;
      if (event.key === "Backspace") event.preventDefault();
      hide();
    });
  }

  const show = (text: string, options?: MaddieHintShowOptions): void => {
    clearTimers();
    hovered = false; focused = false; paused = false;
    void preloadPortraitMedallions();
    const duration = Math.max(400, options?.durationMs ?? MADDIE_HINT_DURATION_MS);
    const complete = options?.complete === true;
    syncPortrait(maddieHintPortraitExpression(options?.routeNames, complete));
    currentText = text;
    setText(textNode, text);

    const chapter = options?.chapter?.trim() ?? "";
    setText(chapterNode, chapter);
    chapterNode.hidden = chapter.length === 0;

    const showStops = options?.routeNames !== undefined || options?.complete !== undefined;
    const stopsText = showStops ? formatMaddieRouteStopsBadge(options?.routeNames, complete) : "";
    setText(stopsNode, stopsText);
    stopsNode.classList.toggle("is-here", complete || stopsText.startsWith("★"));
    stopsNode.hidden = !showStops;
    if (showStops) {
      const stopsTitle = complete ? "Main story complete!"
        : stopsText.startsWith("★") ? "Objective is right here in this area!"
        : `${stopsText} away along Fae's route`;
      setAttribute(stopsNode, "title", stopsTitle);
    } else {
      stopsNode.removeAttribute("title");
    }

    const whereNext = options?.whereNext?.trim() ?? "";
    setText(whereDetail, whereNext);
    whereRow.hidden = whereNext.length === 0;

    const routeHops = formatMaddieRouteBreadcrumbs(options?.routeNames ?? []);
    routeTrail.replaceChildren();
    for (let idx = 0; idx < routeHops.length; idx += 1) {
      const hopName = routeHops[idx];
      if (hopName === undefined) continue;
      if (idx > 0) {
        const sep = element("span", "maddie-hint-arrow", routeTrail);
        sep.setAttribute("aria-hidden", "true");
        sep.textContent = "→";
      }
      const hopClass = hopName === "…"
        ? "maddie-hint-hop is-ellipsis"
        : idx === routeHops.length - 1 ? "maddie-hint-hop is-dest" : "maddie-hint-hop";
      const hop = element("span", hopClass, routeTrail);
      hop.setAttribute("role", "listitem");
      hop.textContent = hopName;
    }
    routeRow.hidden = routeHops.length === 0;

    const whatToDo = options?.whatToDo?.trim() ?? "";
    setText(tryDetail, whatToDo);
    tryRow.hidden = whatToDo.length === 0;

    details.hidden = whereNext.length === 0 && routeHops.length === 0 && whatToDo.length === 0;

    setStyle(timerFill, "--maddie-hint-duration", `${duration}ms`);
    timerFill.classList.remove("is-counting");
    bubble.classList.remove("is-fading", "is-paused");
    bubble.hidden = false;
    void timerFill.offsetWidth;
    timerFill.classList.add("is-counting");
    remainingMs = duration;
    startedAt = Date.now();
    scheduleTimers(duration);
  };

  return { show, hide, isVisible: () => !bubble.hidden, text: () => currentText };
}
