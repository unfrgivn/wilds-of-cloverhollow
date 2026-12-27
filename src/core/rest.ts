import { REST_SPOTS, type RestSpot } from "./rest-spots";
import { facedInteractable } from "./roam-interact";
import type { Direction, Point, State, World } from "./types";

export { REST_SPOTS, type RestSpot };

export const PETTABLE_IDS: ReadonlySet<string> = new Set([
  "maddie",
  "pond-pup",
  "acorn-squirrel",
  "ribbon-bunny",
]);

export type PettableCompanion = {
  id: string;
  x: number;
  y: number;
  height: number;
};

const FACING_VECTORS: Readonly<Record<Direction, Point>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const PET_FRONT_RANGE = 78;
const PET_CLOSE_RANGE = 56;
const PET_HUMAN_STEP = 52;
const PET_FRONT_DOT = 0.15;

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

type CompanionMatch = PettableCompanion & {
  distance: number;
  inFront: boolean;
};

function matchPettableCompanion(world: World, state: State): CompanionMatch | null {
  if (!canUseOverworldAction(state)) return null;
  if (facedInteractable(world, state) !== undefined) return null;

  const facing = FACING_VECTORS[state.facing];
  let bestFront: CompanionMatch | null = null;
  let bestClose: CompanionMatch | null = null;
  let humansAhead = 0;

  for (const member of state.party) {
    if (!PETTABLE_IDS.has(member.id)) {
      humansAhead += 1;
      continue;
    }
    const frontRange = PET_FRONT_RANGE + humansAhead * PET_HUMAN_STEP;
    const closeRange = PET_CLOSE_RANGE + humansAhead * PET_HUMAN_STEP;
    const dx = member.x - state.player.x;
    const dy = member.y - state.player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance > frontRange) continue;
    const dot = distance === 0 ? 1 : (dx * facing.x + dy * facing.y) / distance;
    const inFront = dot >= PET_FRONT_DOT;
    const height = world.party[member.id]?.box.height ?? 48;
    const candidate: CompanionMatch = {
      id: member.id,
      x: member.x,
      y: member.y,
      height,
      distance,
      inFront,
    };
    if (inFront) {
      if (bestFront === null || candidate.distance < bestFront.distance) {
        bestFront = candidate;
      }
    } else if (distance <= closeRange) {
      if (bestClose === null || candidate.distance < bestClose.distance) {
        bestClose = candidate;
      }
    }
  }

  return bestFront ?? bestClose;
}

/**
 * Finds the best pettable animal companion near Fae (preferring one in front
 * within 78u + 52u per human party member ahead in line, falling back to the
 * closest within 56u + 52u per human ahead). Always yields to real
 * interactables and active overlays.
 */
export function findPettableCompanion(world: World, state: State): PettableCompanion | null {
  const match = matchPettableCompanion(world, state);
  if (match === null) return null;
  return { id: match.id, x: match.x, y: match.y, height: match.height };
}

/** Whether a cat Fae could pet is right in front of her, rather than at her heels. */
export function facesPettableCompanion(world: World, state: State): boolean {
  return matchPettableCompanion(world, state)?.inFront === true;
}

/** Lists all cozy bench, chair, or beanbag rest spots located in `areaId`. */
export function restSpotsForArea(areaId: string): readonly RestSpot[] {
  return REST_SPOTS.filter((spot) => spot.area === areaId);
}

/**
 * Finds the nearest cozy bench, chair, or beanbag rest spot within range in
 * `state.area`. Yields to real interactables, active overlays, any pettable
 * companion Fae is facing, and any closer pettable companion.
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
  if (bestSpot === null) return null;

  const companion = matchPettableCompanion(world, state);
  if (companion !== null && (companion.inFront || companion.distance <= bestDist)) {
    return null;
  }

  return bestSpot;
}
