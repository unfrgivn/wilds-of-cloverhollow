import { blankInput, type ActionFrame } from "../core";

const GAME_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "Enter",
  "KeyZ",
  "KeyX",
  "Escape",
  "KeyJ",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyL",
  "KeyF",
  "KeyR",
  "KeyM",
]);

export function keyboardFrame(pressed: ReadonlySet<string>): ActionFrame {
  const has = (code: string): boolean => pressed.has(code);
  return {
    ...blankInput(),
    move: {
      x:
        Number(has("ArrowRight") || has("KeyD")) -
        Number(has("ArrowLeft") || has("KeyA")),
      y:
        Number(has("ArrowDown") || has("KeyS")) -
        Number(has("ArrowUp") || has("KeyW")),
    },
    confirm: has("KeyZ") || has("Space") || has("Enter"),
    cancel: has("KeyX") || has("Escape"),
    menu: has("KeyJ"),
    lantern: has("KeyL"),
    flute: has("KeyF"),
    ...(has("KeyR") ? { lasso: true } : {}),
  };
}

/**
 * The keys down for this tick, and the presses left for the next one. A key
 * pressed again since the last tick still reads as down from before, so it is
 * let up for one tick first; otherwise the second press would be lost.
 */
export function sampleKeys(
  held: ReadonlySet<string>, tapped: ReadonlySet<string>, last: ReadonlySet<string>,
): { down: Set<string>; waiting: Set<string> } {
  const waiting = new Set([...tapped].filter((code) => last.has(code)));
  const down = new Set([...held, ...tapped].filter((code) => !waiting.has(code)));
  return { down, waiting };
}

/**
 * Samples the keyboard once per tick. A key pressed since the previous sample
 * counts as held for that sample, so a tap whose keydown and keyup both land
 * between two ticks still registers for exactly one tick.
 */
export class Keyboard {
  private readonly held = new Set<string>();
  private tapped = new Set<string>();
  private last: ReadonlySet<string> = new Set();

  constructor() {
    window.addEventListener("keydown", (event) => {
      // A focused text field owns the keyboard (the QA console's input, spec
      // 11): game keys neither act nor swallow the typing.
      if (event.target instanceof HTMLElement &&
          event.target.closest("input, textarea, select") !== null)
        return;
      if ((event.ctrlKey || event.metaKey || event.altKey) && event.code !== "Escape") return;
      this.held.add(event.code);
      if (!event.repeat) this.tapped.add(event.code);
      if (GAME_KEYS.has(event.code)) event.preventDefault();
    });
    window.addEventListener("keyup", (event) => this.held.delete(event.code));
    window.addEventListener("blur", () => this.clearAll());
  }

  /** Releases all held keys and pending taps (used on blur or tab hide). */
  clearAll(): void {
    this.held.clear();
    this.tapped.clear();
  }

  /** Forgets taps that have not been sampled yet (used when the game resets). */
  clearTaps(): void {
    this.tapped.clear();
  }

  frame(): ActionFrame {
    const { down, waiting } = sampleKeys(this.held, this.tapped, this.last);
    this.tapped = waiting;
    this.last = down;
    return keyboardFrame(down);
  }
}
