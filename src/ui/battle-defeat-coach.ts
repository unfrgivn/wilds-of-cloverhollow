import "./battle-defeat-coach.css";
import { element, setText } from "./dom";
import { createPortraitMedallion } from "./portrait-medallion";

export type DefeatCoachStrip = {
  root: HTMLElement;
  sync: (tip?: string) => void;
};

/**
 * Mounts Maddie's determined watercolor medallion and a concise spoiler-free
 * coaching hint inside the Battle Defeat recovery overlay.
 */
export function createDefeatCoachStrip(): DefeatCoachStrip {
  const root = element("div", "battle-defeat-tip");
  root.hidden = true;
  root.setAttribute("role", "note");
  root.setAttribute("aria-label", "Maddie's tip");

  const medallion = createPortraitMedallion("maddie", "determined", {
    size: 26,
    className: "battle-defeat-coach-medallion",
  });
  const copy = element("div", "battle-defeat-tip-copy");
  const eyebrow = element("span", "battle-defeat-tip-eyebrow");
  eyebrow.textContent = "MADDIE'S TIP";
  const tipText = element("p", "battle-defeat-tip-text");
  copy.append(eyebrow, tipText);
  root.append(medallion, copy);

  return {
    root,
    sync: (tip) => {
      const text = tip?.trim() ?? "";
      root.hidden = text === "";
      setText(tipText, text);
    },
  };
}

/** Prepends a decorative desktop shortcut keycap (hidden on touch) onto a Defeat option. */
export function attachDefeatKeycap(button: HTMLButtonElement, numeral: "1" | "2"): void {
  const keycap = element("span", "battle-defeat-key");
  keycap.setAttribute("aria-hidden", "true");
  keycap.textContent = numeral;
  button.prepend(keycap);
}
