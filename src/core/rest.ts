import { REST_SPOTS, type RestSpot } from "./rest-spots";
import { facedInteractable } from "./roam-interact";
import type { State, World } from "./types";

export { REST_SPOTS, type RestSpot };

function canUseOverworldAction(state: State): boolean {
  return (
    state.dialogue === null &&
    state.battle === null &&
    state.arcade === null &&
    !state.journalOpen &&
    state.finale === null &&
    state.transition === null &&
    state.cutscene === undefined
  );
}

/** Lists all cozy bench, chair, or beanbag rest spots located in `areaId`. */
export function restSpotsForArea(areaId: string): readonly RestSpot[] {
  return REST_SPOTS.filter((spot) => spot.area === areaId);
}

/**
 * Finds the nearest cozy bench, chair, or beanbag rest spot within range in
 * `state.area`. Yields to real interactables and active overlays.
 */
export function findRestSpot(world: World, state: State): RestSpot | null {
  if (!canUseOverworldAction(state)) return null;
  if (facedInteractable(world, state) !== undefined) return null;

  let bestSpot: RestSpot | null = null;
  let bestDist = Infinity;
  for (const spot of REST_SPOTS) {
    if (spot.area !== state.area) continue;
    const dx = state.player.x - spot.x;
    const dy = state.player.y - spot.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist <= spot.radius && dist < bestDist) {
      bestSpot = spot;
      bestDist = dist;
    }
  }
  return bestSpot;
}
