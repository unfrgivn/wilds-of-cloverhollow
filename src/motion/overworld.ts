import type { State } from "../core";
import type { RestSpot } from "../core/rest";

export const PET_REACTION_DURATION = 42;

/** True when no modal overlay, battle, minigame, or door fade obscures free walking. */
export function isOverworldClear(
  state: Pick<
    State,
    "battle" | "arcade" | "dialogue" | "transition" | "journalOpen" | "finale" | "cutscene"
  >,
): boolean {
  return (
    state.battle === null && state.arcade === null && state.dialogue === null &&
    state.transition === null && !state.journalOpen && state.finale === null &&
    state.cutscene === undefined
  );
}

/** Evaluates whether a companion pet reaction stays active for the current frame. */
export function resolveActivePetReaction(
  reaction: { id: string; startTick: number } | null,
  state: State,
): { id: string; elapsed: number } | null {
  if (reaction === null) return null;
  const elapsed = state.tick - reaction.startTick;
  if (!isOverworldClear(state) || elapsed < 0 || elapsed >= PET_REACTION_DURATION) return null;
  return { id: reaction.id, elapsed };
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
