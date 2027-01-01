import type { State } from "../core";
import type { RestSpot } from "../core/rest";

/** True when no modal overlay, battle, minigame, or door fade obscures free walking. */
export function isOverworldClear(
  state: Pick<
    State,
    "battle" | "arcade" | "dialogue" | "transition" | "journalOpen" | "finale" | "cutscene"
  >,
): boolean {
  return (
    state.battle === null && state.arcade === null && state.dialogue === null &&
    state.transition === null && !state.journalOpen && state.finale !== "credits" &&
    state.cutscene === undefined
  );
}

/** Evaluates whether Fae's current resting spot stays active for the current frame. */
export function resolveActiveRestSpot(
  resting: { spot: RestSpot; startTick: number } | null,
  state: State,
): { spot: RestSpot; elapsed: number } | null {
  if (resting === null) return null;
  const elapsed = state.tick - resting.startTick;
  if (
    !isOverworldClear(state) || state.motion.moving ||
    state.area !== resting.spot.area || elapsed < 0
  ) {
    return null;
  }
  return { spot: resting.spot, elapsed };
}
