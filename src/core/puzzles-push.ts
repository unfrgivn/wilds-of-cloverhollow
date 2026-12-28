import type { Area, Point, State, World } from "./types";
import { distance } from "./geometry";
import {
  DEFAULT_PLATE_RADIUS, DEFAULT_PUSHABLE_RADIUS, FOOTPRINT_CUT, pushablePosition,
  type PressurePlateDef, type PushableDef,
} from "./puzzles-queries";

/** How near a plate centre a crate or a gliding snowball is caught by it. */
export const PLATE_SNAP = 14;
/** Cosine of 40 degrees. A thumb wobbles 30; a keyboard diagonal (45) stays free to walk round. */
const PUSH_CONE = 0.766;
/** Sideways pixels a tick that a pushing Fae drifts toward the pushable's centre line. */
const CENTRING_SPEED = 1.2;

export type PushContact = {
  axis: Point;
  /** The vector from Fae's centre line to the pushable's, at right angles to the axis. */
  offset: Point;
};

const lengthOf = ({ x, y }: Point): number => Math.sqrt(x * x + y * y);

export function plateOccupiedByOther(
  area: Area, state: State, plate: PressurePlateDef, excludePushableId: string,
): boolean {
  const holderId = state.puzzleArea?.heldPlates?.[plate.id];
  if (holderId !== undefined && state.party.some((m) => m.id === holderId)) return true;
  const radius = plate.radius ?? DEFAULT_PLATE_RADIUS;
  for (const other of area.puzzles?.pushables ?? []) {
    if (other.id === excludePushableId) continue;
    if (distance(pushablePosition(area, state, other), plate) <= radius) return true;
  }
  return false;
}

/** The free plate that has caught a crate or rock. Snowballs settle by gliding instead. */
export function parkingPlate(
  area: Area, state: State, def: PushableDef,
): PressurePlateDef | undefined {
  if (def.slides === true) return undefined;
  const pos = pushablePosition(area, state, def);
  return area.puzzles?.plates?.find((plate) => plate.companionHold !== true &&
    plate.requiredCompanion === undefined && distance(pos, plate) <= PLATE_SNAP &&
    !plateOccupiedByOther(area, state, plate, def.id));
}

/**
 * Whether Fae at `player`, with the stick at `move`, is pushing this pushable: touching it,
 * aimed within the cone of the push axis, and with her centre in front of its side (no more
 * than its radius off the centre line, so a touch on a corner is not a push).
 */
export function pushContact(
  world: World, area: Area, state: State, def: PushableDef, player: Point, move: Point,
): PushContact | undefined {
  const length = lengthOf(move);
  if (length <= 0.001 || state.puzzleArea?.pushables?.[def.id]?.sliding !== undefined ||
    parkingPlate(area, state, def) !== undefined) return undefined;
  const pos = pushablePosition(area, state, def);
  const radius = def.radius ?? DEFAULT_PUSHABLE_RADIUS;
  const dx = pos.x - player.x, dy = pos.y - player.y;
  // The gap is measured along the push axis, not centre to centre: her lean off the centre line
  // must not decide whether she is touching, or steering and pushing disagree a tick apart.
  const reach = world.tunables.playerRadius + radius + 4;
  if ((dx === 0 && dy === 0) || Math.max(Math.abs(dx), Math.abs(dy)) > reach) return undefined;
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const axis = horizontal ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
  const offset = horizontal ? { x: 0, y: dy } : { x: dx, y: 0 };
  if ((move.x * axis.x + move.y * axis.y) / length < PUSH_CONE ||
    lengthOf(offset) > radius) return undefined;
  return { axis, offset };
}

/**
 * The move Fae walks with. While she pushes, the stick's sideways lean is dropped and she
 * eases onto the centre line; otherwise it is the stick as given.
 */
export function steerPush(
  world: World, area: Area, state: State, move: Point, walkPerTick: number,
): Point {
  for (const def of area.puzzles?.pushables ?? []) {
    const contact = pushContact(world, area, state, def, state.player, move);
    if (contact === undefined) continue;
    const { axis, offset } = contact;
    // A straight push on the flat face (the footprint's cut) holds true by itself: leave it be.
    const leaning = move.x * axis.y !== move.y * axis.x;
    const flat = (def.radius ?? DEFAULT_PUSHABLE_RADIUS) * FOOTPRINT_CUT;
    if (!leaning && lengthOf(offset) <= flat) return move;
    const size = Math.min(1, lengthOf(move));
    const off = lengthOf(offset);
    const ease = off === 0 ? 0 : Math.min(off, CENTRING_SPEED) / off / walkPerTick;
    return { x: axis.x * size + offset.x * ease, y: axis.y * size + offset.y * ease };
  }
  return move;
}
