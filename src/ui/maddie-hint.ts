import "./maddie-hint.css";
import type { Point, State, World } from "../core";
import { resolveStoryHint } from "../core/story-hint";
import { resolveWayfinder } from "../core/wayfinder";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import {
  isWayfinderEnabled, subscribeWayfinderPref, toggleWayfinderPref,
} from "../platform/wayfinder-pref";
import type { GuidingButterflySummonMeta } from "../render/guiding-butterfly";
import { element, setStyle, setText, svgElement } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export const MADDIE_HINT_DURATION_MS = 5500;
const MADDIE_HINT_FADE_MS = 320;

export type MaddieHintShowOptions = {
  durationMs?: number;
  chapter?: string;
  whereNext?: string;
  whatToDo?: string;
  routeNames?: readonly string[];
};

export type MaddieHintDismissKeyEvent = {
  key: string;
  repeat?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
};

/**
 * Formats a multi-step area route for Maddie's wayfinder bubble.
 * Returns `[]` for same-area (<2 hop) hints and condenses routes over 4 areas
 * to `[first, second, "…", last]` so compact phone layouts never overflow.
 */
export function formatMaddieRouteBreadcrumbs(routeNames: readonly string[]): string[] {
  const cleaned: string[] = [];
  for (const raw of routeNames) {
    const trimmed = raw.trim();
    if (trimmed.length > 0) cleaned.push(trimmed);
  }
  if (cleaned.length < 2) return [];
  if (cleaned.length <= 4) return cleaned;
  const first = cleaned[0] ?? "";
  const second = cleaned[1] ?? "";
  const last = cleaned[cleaned.length - 1] ?? "";
  return [first, second, "…", last];
}

/** True when a keydown event is an unmodified, non-repeating Escape press. */
export function isMaddieHintDismissKey(event: MaddieHintDismissKeyEvent): boolean {
  return (
    event.repeat !== true &&
    event.ctrlKey !== true &&
    event.metaKey !== true &&
    event.altKey !== true &&
    event.key === "Escape"
  );
}

export type MaddieHintControl = {
  show: (text: string, options?: MaddieHintShowOptions) => void;
  hide: () => void;
  isVisible: () => boolean;
  text: () => string;
};

export type AskMaddieViewTarget = {
  summonGuidingButterfly: (origin: Point, target: Point, meta: GuidingButterflySummonMeta) => void;
  clearGuidingButterfly: () => void;
  isGuidingButterflyActive: () => boolean;
};

export type AskMaddieControllerDeps = {
  world: Pick<World, "areas" | "storyVariable">;
  uiRoot: HTMLElement;
  getState: () => State;
  canSummon: () => boolean;
  view: AskMaddieViewTarget;
  playEffect: (effect: CompanionAudioEffect) => void;
  lightHaptic: () => void;
  invalidate: () => void;
  isWayfinderEnabled?: () => boolean;
};

export type AskMaddieController = {
  summon: (options?: { fromPet?: boolean }) => boolean;
  sync: (overworldFree: boolean, photoMode: boolean, area: string) => void;
  clear: () => void;
  isActive: () => boolean;
  isEnabled: () => boolean;
  togglePref: () => void;
};

/** Hand-inked SVG golden paw-compass icon for Ask Maddie controls (vector paths only). */
export function pawCompassIcon(): SVGSVGElement {
  const svg = svgElement("svg", "hud-wayfinder-icon");
  svg.setAttribute("viewBox", "0 0 22 22");
  svg.setAttribute("aria-hidden", "true");

  const ring = svgElement("circle", "hud-wayfinder-ring", svg);
  ring.setAttribute("cx", "11");
  ring.setAttribute("cy", "11.5");
  ring.setAttribute("r", "8.6");
  ring.setAttribute("fill", "#fffaf2");
  ring.setAttribute("stroke", "#47321f");
  ring.setAttribute("stroke-width", "1.7");

  // Golden compass north pointer
  const north = svgElement("path", "hud-wayfinder-north", svg);
  north.setAttribute("d", "M 11 1.2 L 13.1 4.8 L 8.9 4.8 Z");
  north.setAttribute("fill", "#f6cf4f");
  north.setAttribute("stroke", "#47321f");
  north.setAttribute("stroke-width", "1.2");
  north.setAttribute("stroke-linejoin", "round");

  // Main golden paw pad
  const pad = svgElement("path", "hud-wayfinder-pad", svg);
  pad.setAttribute(
    "d",
    "M 11 10.6 C 13.3 10.6 14.9 12.2 14.7 14.1 C 14.5 15.6 13.2 16.4 11 16.0 " +
      "C 8.8 16.4 7.5 15.6 7.3 14.1 C 7.1 12.2 8.7 10.6 11 10.6 Z",
  );
  pad.setAttribute("fill", "#f6cf4f");
  pad.setAttribute("stroke", "#47321f");
  pad.setAttribute("stroke-width", "1.3");
  pad.setAttribute("stroke-linejoin", "round");

  // Three golden toe beans
  const toes: readonly [string, string, string, string][] = [
    ["7.4", "9.2", "1.55", "1.95"],
    ["11", "7.8", "1.6", "2.05"],
    ["14.6", "9.2", "1.55", "1.95"],
  ];
  for (const [cx, cy, rx, ry] of toes) {
    const toe = svgElement("ellipse", "hud-wayfinder-toe", svg);
    toe.setAttribute("cx", cx);
    toe.setAttribute("cy", cy);
    toe.setAttribute("rx", rx);
    toe.setAttribute("ry", ry);
    toe.setAttribute("fill", "#f6cf4f");
    toe.setAttribute("stroke", "#47321f");
    toe.setAttribute("stroke-width", "1.2");
  }

  return svg;
}

/** Hand-inked SVG pastel-gold butterfly badge icon for Maddie's thought bubble. */
export function butterflyBadgeIcon(): SVGSVGElement {
  const svg = svgElement("svg", "maddie-hint-butterfly");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true");

  const upperLeft = svgElement("path", "maddie-hint-wing", svg);
  upperLeft.setAttribute("d", "M 9.6 9.8 C 7.2 5.0 2.5 4.2 2.2 7.8 C 2.0 10.6 5.5 11.8 9.6 10.6 Z");
  upperLeft.setAttribute("fill", "#f7c948");
  upperLeft.setAttribute("stroke", "#47321f");
  upperLeft.setAttribute("stroke-width", "1.25");
  upperLeft.setAttribute("stroke-linejoin", "round");

  const upperRight = svgElement("path", "maddie-hint-wing", svg);
  upperRight.setAttribute(
    "d",
    "M 10.4 9.8 C 12.8 5.0 17.5 4.2 17.8 7.8 C 18.0 10.6 14.5 11.8 10.4 10.6 Z",
  );
  upperRight.setAttribute("fill", "#f7c948");
  upperRight.setAttribute("stroke", "#47321f");
  upperRight.setAttribute("stroke-width", "1.25");
  upperRight.setAttribute("stroke-linejoin", "round");

  const lowerLeft = svgElement("path", "maddie-hint-wing", svg);
  lowerLeft.setAttribute(
    "d",
    "M 9.6 10.8 C 5.8 11.2 4.2 14.6 6.4 16.0 C 8.0 17.0 9.6 15.0 9.6 12.4 Z",
  );
  lowerLeft.setAttribute("fill", "#fff3b0");
  lowerLeft.setAttribute("stroke", "#47321f");
  lowerLeft.setAttribute("stroke-width", "1.2");
  lowerLeft.setAttribute("stroke-linejoin", "round");

  const lowerRight = svgElement("path", "maddie-hint-wing", svg);
  lowerRight.setAttribute(
    "d",
    "M 10.4 10.8 C 14.2 11.2 15.8 14.6 13.6 16.0 C 12.0 17.0 10.4 15.0 10.4 12.4 Z",
  );
  lowerRight.setAttribute("fill", "#fff3b0");
  lowerRight.setAttribute("stroke", "#47321f");
  lowerRight.setAttribute("stroke-width", "1.2");
  lowerRight.setAttribute("stroke-linejoin", "round");

  const body = svgElement("ellipse", "maddie-hint-butterfly-body", svg);
  body.setAttribute("cx", "10");
  body.setAttribute("cy", "10.8");
  body.setAttribute("rx", "1.25");
  body.setAttribute("ry", "4.2");
  body.setAttribute("fill", "#47321f");

  const antennae = svgElement("path", "maddie-hint-antennae", svg);
  antennae.setAttribute("d", "M 9.4 6.8 Q 8.0 3.8 6.8 3.2 M 10.6 6.8 Q 12.0 3.8 13.2 3.2");
  antennae.setAttribute("fill", "none");
  antennae.setAttribute("stroke", "#47321f");
  antennae.setAttribute("stroke-width", "1.1");
  antennae.setAttribute("stroke-linecap", "round");

  return svg;
}

/** Creates Maddie's cozy auto-fading cream storybook speech bubble for wayfinder hints. */
export function createMaddieHint(root: HTMLElement): MaddieHintControl {
  const bubble = element("aside", "maddie-hint", root);
  bubble.setAttribute("role", "status");
  bubble.setAttribute("aria-live", "polite");
  bubble.setAttribute("aria-atomic", "true");
  bubble.hidden = true;

  const portrait = createPortraitMedallion("maddie", "happy", {
    size: 38,
    className: "maddie-hint-portrait",
  });
  bubble.append(portrait);

  const body = element("div", "maddie-hint-body", bubble);
  const header = element("div", "maddie-hint-header", body);
  const speaker = element("span", "maddie-hint-speaker");
  speaker.textContent = "MADDIE";
  const chapterNode = element("span", "maddie-hint-chapter");
  chapterNode.hidden = true;
  const closeBtn = element("button", "maddie-hint-close");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Dismiss Maddie hint");
  const closeGlyph = element("span", "maddie-hint-close-glyph", closeBtn);
  closeGlyph.setAttribute("aria-hidden", "true");
  closeGlyph.textContent = "×";
  header.append(butterflyBadgeIcon(), speaker, chapterNode, closeBtn);

  const textNode = element("p", "maddie-hint-text", body);

  const details = element("div", "maddie-hint-details", body);
  details.hidden = true;

  const whereRow = element("div", "maddie-hint-row maddie-hint-where", details);
  whereRow.hidden = true;
  const whereTag = element("span", "maddie-hint-tag", whereRow);
  whereTag.textContent = "WHERE";
  const whereDetail = element("span", "maddie-hint-detail", whereRow);

  const routeRow = element("div", "maddie-hint-row maddie-hint-route", details);
  routeRow.hidden = true;
  const routeTag = element("span", "maddie-hint-tag", routeRow);
  routeTag.textContent = "ROUTE";
  const routeTrail = element("div", "maddie-hint-trail", routeRow);
  routeTrail.setAttribute("role", "list");
  routeTrail.setAttribute("aria-label", "Route steps");

  const tryRow = element("div", "maddie-hint-row maddie-hint-try", details);
  tryRow.hidden = true;
  const tryTag = element("span", "maddie-hint-tag", tryRow);
  tryTag.textContent = "TRY";
  const tryDetail = element("span", "maddie-hint-detail", tryRow);

  const timerBar = element("div", "maddie-hint-timer", bubble);
  timerBar.setAttribute("aria-hidden", "true");
  const timerFill = element("div", "maddie-hint-timer-fill", timerBar);

  let currentText = "";
  let fadeTimer: ReturnType<typeof globalThis.setTimeout> | null = null;
  let hideTimer: ReturnType<typeof globalThis.setTimeout> | null = null;

  const clearTimers = (): void => {
    if (fadeTimer !== null) {
      globalThis.clearTimeout(fadeTimer);
      fadeTimer = null;
    }
    if (hideTimer !== null) {
      globalThis.clearTimeout(hideTimer);
      hideTimer = null;
    }
  };

  const hide = (): void => {
    clearTimers();
    bubble.classList.remove("is-fading");
    timerFill.classList.remove("is-counting");
    bubble.hidden = true;
  };

  closeBtn.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });
  closeBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    hide();
  });

  if (typeof window !== "undefined") {
    window.addEventListener("keydown", (event) => {
      if (bubble.hidden || !bubble.isConnected || !isMaddieHintDismissKey(event)) return;
      hide();
    });
  }

  const show = (text: string, options?: MaddieHintShowOptions): void => {
    clearTimers();
    void preloadPortraitMedallions();
    const duration = Math.max(400, options?.durationMs ?? MADDIE_HINT_DURATION_MS);
    currentText = text;
    setText(textNode, text);

    const chapter = options?.chapter?.trim() ?? "";
    setText(chapterNode, chapter);
    chapterNode.hidden = chapter.length === 0;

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
      const hopClass =
        hopName === "…"
          ? "maddie-hint-hop is-ellipsis"
          : idx === routeHops.length - 1
            ? "maddie-hint-hop is-dest"
            : "maddie-hint-hop";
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
    bubble.classList.remove("is-fading");
    bubble.hidden = false;
    void timerFill.offsetWidth;
    timerFill.classList.add("is-counting");

    const fadeDelay = Math.max(0, duration - MADDIE_HINT_FADE_MS);
    fadeTimer = globalThis.setTimeout(() => {
      fadeTimer = null;
      bubble.classList.add("is-fading");
    }, fadeDelay);

    hideTimer = globalThis.setTimeout(() => {
      hideTimer = null;
      bubble.classList.remove("is-fading");
      timerFill.classList.remove("is-counting");
      bubble.hidden = true;
    }, duration);
  };

  return {
    show,
    hide,
    isVisible: () => !bubble.hidden,
    text: () => currentText,
  };
}

/**
 * Coordinates Ask Maddie triggers (keyboard `H`, gamepad `R3`/`LB+Y`, paw-compass pill,
 * and petting Maddie): resolves the current wayfinder target, summons the golden butterfly,
 * shows Maddie's cozy hint bubble, plays audio/haptics, and cleans up on area/overlay changes.
 */
export function createAskMaddieController(deps: AskMaddieControllerDeps): AskMaddieController {
  const hint = createMaddieHint(deps.uiRoot);
  const enabledCheck = (): boolean =>
    deps.isWayfinderEnabled !== undefined ? deps.isWayfinderEnabled() : isWayfinderEnabled();
  if (deps.isWayfinderEnabled === undefined) subscribeWayfinderPref(deps.invalidate);
  let summonedArea: string | null = null;

  const clear = (): void => {
    summonedArea = null;
    deps.view.clearGuidingButterfly();
    hint.hide();
  };

  const isActive = (): boolean => deps.view.isGuidingButterflyActive() || hint.isVisible();

  const summon = (options?: { fromPet?: boolean }): boolean => {
    if (!enabledCheck() || !deps.canSummon()) return false;
    const state = deps.getState();
    if (state.area === "harness" || state.playground?.active !== undefined) return false;

    const result = resolveWayfinder(deps.world, state);
    const storyHint = resolveStoryHint(deps.world, state);
    const maddie = state.party.find((member) => member.id === "maddie");
    const origin: Point =
      maddie !== undefined
        ? { x: maddie.x, y: maddie.y - 52 }
        : { x: state.player.x, y: state.player.y - 60 };
    const hoverTarget: Point = result.complete
      ? origin
      : { x: result.nextPoint.x, y: result.nextPoint.y - 44 };

    deps.view.summonGuidingButterfly(origin, hoverTarget, {
      area: state.area,
      targetArea: result.targetArea,
      complete: result.complete,
    });
    hint.show(storyHint.maddieLine, {
      chapter: storyHint.chapter,
      whereNext: storyHint.whereNext,
      whatToDo: storyHint.whatToDo,
      routeNames: storyHint.routeNames,
    });
    summonedArea = state.area;

    if (options?.fromPet !== true) {
      deps.playEffect("pet-cat");
      deps.lightHaptic();
    }
    deps.playEffect("tool-sparkle");
    deps.invalidate();
    return true;
  };

  const sync = (overworldFree: boolean, photoMode: boolean, area: string): void => {
    const areaChanged = summonedArea !== null && summonedArea !== area;
    const inPlayground = deps.getState().playground?.active !== undefined;
    if (
      !overworldFree ||
      photoMode ||
      area === "harness" ||
      inPlayground ||
      !enabledCheck() ||
      areaChanged
    ) {
      if (isActive() || summonedArea !== null) clear();
    }
  };

  return {
    summon,
    sync,
    clear,
    isActive,
    isEnabled: enabledCheck,
    togglePref: () => {
      toggleWayfinderPref();
    },
  };
}
