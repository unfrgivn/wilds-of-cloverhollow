import type { BattleTalk } from "../core";
import { element, svgElement } from "./dom";
import type { DialogueView } from "./sticker";

export type BattleActionKeys = { together: string; lasso: string; flute: string; peek: string };

export function battleActionKeys(mode: "keyboard" | "gamepad"): BattleActionKeys {
  if (mode === "gamepad") {
    return { together: "B", lasso: "LB", flute: "RB", peek: "View" };
  }
  return { together: "X", lasso: "R", flute: "F", peek: "I" };
}

/** Project battle Talk's core dialogue state onto the shared sticker dialogue. */
export function battleTalkDialogueView(talk: BattleTalk): DialogueView {
  const complete = talk.revealed >= talk.text.length;
  return {
    speaker: talk.speaker,
    text: talk.text,
    revealed: talk.revealed,
    choices: complete ? talk.choices.map((text) => ({ text })) : [],
    selected: talk.selected,
    canAdvance: complete && talk.choices.length === 0,
  };
}

/**
 * While a Talk question's answers are on screen the HUD steps aside (spec
 * 8.1): on a phone the band between it and the dialogue box is too short for
 * three 44 px answers, and the meter only moves once an answer is picked.
 */
export function talkChoicesShown(talk: BattleTalk | null): boolean {
  return talk !== null && talk.choices.length > 0 && talk.revealed >= talk.text.length;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Remaining fizz fraction (1..0) shown by the countdown battle meter. */
export function battleMeterRemaining(calm: number): number {
  return 1 - clamp01(calm);
}

/** Builds a decorative single-path battle HUD SVG icon with `aria-hidden="true"`. */
export function battlePathIcon(
  svgClass: string, viewBox: string, pathClass: string, d: string,
): SVGSVGElement {
  const svg = svgElement("svg", svgClass);
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  const path = svgElement("path", pathClass);
  path.setAttribute("d", d);
  svg.append(path);
  return svg;
}

const SPARKLE_STAR_D =
  "M12 2.2 L14.9 8.7 L22 9.4 L16.6 14 L18.3 21 L12 17.2 L5.7 21 L7.4 14 L2 9.4 L9.1 8.7 Z";
const SOFTEN_SPARKLE_D =
  "M12 2 L14.8 9.2 L22 12 L14.8 14.8 L12 22 L9.2 14.8 L2 12 L9.2 9.2 Z";
const CALM_HEART_D =
  "M10 17.2 C3.6 12.6 1.8 9.6 2.6 6.6 C3.6 3.4 7.6 2.8 10 6 " +
  "C12.4 2.8 16.4 3.4 17.4 6.6 C18.2 9.6 16.4 12.6 10 17.2 Z";

export const sparkleStarIcon = (filled = false): SVGSVGElement =>
  battlePathIcon(
    filled ? "battle-sparkle-star is-full" : "battle-sparkle-star",
    "0 0 24 24",
    "battle-sparkle-star-path",
    SPARKLE_STAR_D,
  );

export const softenSparkleIcon = (): SVGSVGElement =>
  battlePathIcon("battle-soften-icon", "0 0 24 24", "battle-soften-icon-path", SOFTEN_SPARKLE_D);

export const calmHeartIcon = (): SVGSVGElement =>
  battlePathIcon("battle-calm-heart", "0 0 20 20", "battle-calm-heart-path", CALM_HEART_D);

/** Builds the decorative Harmony Flute beamed-note SVG icon with `aria-hidden="true"`. */
export function fluteNoteIcon(): SVGSVGElement {
  const svg = svgElement("svg", "battle-flute-icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = svgElement("path", "battle-flute-icon-path");
  path.setAttribute("d", "M9 18 V6 L19 4 V16");
  const headA = svgElement("ellipse", "battle-flute-icon-head");
  const headB = svgElement("ellipse", "battle-flute-icon-head");
  for (const [node, cx, cy] of [[headA, "6.5", "18"], [headB, "16.5", "16"]] as const) {
    node.setAttribute("cx", cx); node.setAttribute("cy", cy);
    node.setAttribute("rx", "3"); node.setAttribute("ry", "2.2");
  }
  svg.append(path, headA, headB);
  return svg;
}

/** Creates an accessible battle HUD action button with icon, label, and keycap badge. */
export function makeBattleActionButton(
  className: string, icon: SVGSVGElement, keyText: string,
  onClick: () => void, labelText?: string,
): { btn: HTMLButtonElement; label: HTMLSpanElement; key: HTMLSpanElement } {
  const btn = element("button", className);
  btn.type = "button";
  btn.hidden = true;
  const label = element("span", "battle-action-label");
  if (labelText !== undefined) label.textContent = labelText;
  const key = element("span", "battle-action-key");
  key.setAttribute("aria-hidden", "true");
  key.textContent = keyText;
  btn.append(icon, label, key);
  btn.addEventListener("click", onClick);
  return { btn, label, key };
}
