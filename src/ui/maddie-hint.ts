import "./maddie-hint.css";
import type { Point, State, World } from "../core";
import { resolveStoryHint } from "../core/story-hint";
import { resolveWayfinder } from "../core/wayfinder";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import {
  isWayfinderEnabled, subscribeWayfinderPref, toggleWayfinderPref,
} from "../platform/wayfinder-pref";
import type { GuidingButterflySummonMeta } from "../render/guiding-butterfly";
import { element, setStyle, setText } from "./dom";
import {
  butterflyBadgeIcon,
  formatMaddieRouteBreadcrumbs,
  isMaddieHintDismissKey,
  pawCompassIcon,
  type MaddieHintDismissKeyEvent,
} from "./maddie-hint-icons";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export {
  butterflyBadgeIcon,
  formatMaddieRouteBreadcrumbs,
  isMaddieHintDismissKey,
  pawCompassIcon,
  type MaddieHintDismissKeyEvent,
};

export const MADDIE_HINT_DURATION_MS = 5500;
const MADDIE_HINT_FADE_MS = 320;

export type MaddieHintShowOptions = {
  durationMs?: number;
  chapter?: string;
  whereNext?: string;
  whatToDo?: string;
  routeNames?: readonly string[];
};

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
      if (bubble.hidden || !bubble.isConnected) return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select") !== null
      ) return;
      if (
        event.repeat && event.key === "Backspace" &&
        !event.ctrlKey && !event.metaKey && !event.altKey
      ) {
        event.preventDefault();
        return;
      }
      if (!isMaddieHintDismissKey(event)) return;
      if (event.key === "Backspace") event.preventDefault();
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
