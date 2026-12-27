import type { ToolReach } from "../core";
import { popIcon, type PopIconName } from "../ui/touch-icons";

/** What the action button would do now, and to whom; null when nothing is in reach. */
export type PadAction = { label: string; name?: string } | null;

export type ThumbPad = {
  /** Shows the walking buttons, or puts them away along with any tap still waiting. */
  setRoaming: (on: boolean) => void;
  showAction: (action: PadAction) => void;
  showReach: (reach: ToolReach) => void;
  /** Each tap counts once, however long the thumb stays down. */
  takeAction: () => boolean;
  takeJump: () => boolean;
};

const BUTTONS = [
  ["attack", "Attack", "arena"], ["special", "Special", "arena"], ["jump", "Jump", "arena"],
  ["act", "Action", "roam"], ["hop", "Jump", "roam"],
  ["KeyQ", "", "camera"], ["KeyE", "", "camera"],
] as const;
const NAMES: Partial<Record<string, string>> = {
  KeyQ: "Turn camera left", KeyE: "Turn camera right",
};

const TURNS: Partial<Record<string, PopIconName>> = { KeyQ: "turnLeft", KeyE: "turnRight" };

/** "♥ HEART" is a prompt's label, "Heart" a button's. */
export function actionWord(label: string): string {
  const word = label.replace(/^[^\p{L}]+/u, "").toLowerCase();
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * Thumb buttons for touch screens. Jump keeps one place in and out of battle, and the action
 * button sits where Attack does. CSS picks the set: walking, battle or camera.
 */
export function mountThumbPad(press: (name: string, down: boolean) => void): ThumbPad {
  const root = document.documentElement; const taps = new Set<string>();
  const pad = document.createElement("div"); pad.className = "play-pad";
  const made = new Map<string, HTMLButtonElement>();
  for (const [name, label, group] of BUTTONS) {
    const button = document.createElement("button");
    button.type = "button"; button.className = `play-pad-button play-pad-${group}`;
    button.dataset.press = name; button.textContent = label;
    button.setAttribute("aria-label", NAMES[name] ?? label);
    const turn = TURNS[name];
    if (turn !== undefined) button.append(popIcon(turn));
    const roam = group === "roam";
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (roam) taps.add(name); else press(name, true);
      try { button.setPointerCapture(event.pointerId); } catch { /* The pointer already left. */ }
    });
    if (roam) {
      // VoiceOver and Switch Control click without a pointer.
      button.addEventListener("click", (event) => { if (event.detail === 0) taps.add(name); });
    } else {
      for (const end of ["pointerup", "pointercancel", "lostpointercapture"])
        button.addEventListener(end, () => press(name, false));
    }
    made.set(name, button); pad.append(button);
  }
  document.body.append(pad);
  const act = made.get("act"); let shown = "";
  return {
    setRoaming: (on) => {
      if (!on) taps.clear();
      if (on === (root.dataset.roam === "on")) return;
      if (on) root.dataset.roam = "on"; else delete root.dataset.roam;
    },
    showAction: (action) => {
      const word = action === null ? "Action" : actionWord(action.label);
      const said = [word, action?.name ?? ""].filter((part) => part !== "").join(" · ");
      const key = `${action !== null}|${said}`;
      if (act === undefined || key === shown) return;
      shown = key; act.textContent = word; act.setAttribute("aria-label", said);
      act.setAttribute("aria-disabled", String(action === null));
      act.classList.toggle("is-long", word.length > 6);
    },
    showReach: (reach) => {
      for (const tool of ["flute", "lasso"] as const)
        document.querySelector(`.touch-${tool}`)?.classList.toggle("is-ready", reach[tool]);
    },
    takeAction: () => taps.delete("act"), takeJump: () => taps.delete("hop"),
  };
}
