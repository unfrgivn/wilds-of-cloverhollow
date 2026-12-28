import type { State } from "../core";

/**
 * Follows one thing a puzzle changes, from 0 to 1 over `ticks`. It moves once the flute wheel
 * is out of the way, and only if it was seen unsolved: a room entered later is already done.
 */
export function createMoment(ticks: number) {
  let seenShut = false; let since: number | null = null;
  return (state: State, alpha: number, solved: boolean, reducedMotion: boolean): number => {
    if (!solved) { seenShut = true; since = null; return 0; }
    if (!seenShut || reducedMotion) return 1;
    if (since === null) {
      if (state.puzzleArea?.fluteWheel !== undefined) return 0;
      since = state.tick;
    }
    return Math.min(1, Math.max(0, (state.tick - since + alpha) / ticks));
  };
}
