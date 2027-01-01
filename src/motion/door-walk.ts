import {
  pointInPolygon, type Area, type Direction, type Point, type State, type World,
} from "../core";

const STEP: Readonly<Record<Direction, Point>> = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
};
/** A door further off than this is not the one she came in by. */
const DOORSTEP = 260;
type Trigger = Area["triggers"][number];

/** The way out nearest to a spot, and the middle of it. */
function doorBeside(world: World, area: string, spot: Point): (Point & { id: string }) | undefined {
  return (world.areas[area]?.triggers ?? []).map(({ id, polygon }) => ({
    id,
    x: polygon.reduce((sum, [x]) => sum + x, 0) / polygon.length,
    y: polygon.reduce((sum, [, y]) => sum + y, 0) / polygon.length,
  })).filter(({ x, y }) => Math.hypot(x - spot.x, y - spot.y) < DOORSTEP)
    .sort((a, b) => Math.hypot(a.x - spot.x, a.y - spot.y) -
      Math.hypot(b.x - spot.x, b.y - spot.y))[0];
}

/** The way out Fae is standing in as the picture goes. */
function doorTaken(world: World, state: State): Trigger | undefined {
  const target = state.transition?.target;
  if (target === undefined) return undefined;
  return world.areas[state.area]?.triggers.find((item) =>
    item.target.area === target.area && item.target.spawn === target.spawn &&
    pointInPolygon(state.player, item.polygon));
}

/**
 * How far everybody is drawn from where the rules hold them while a door fades: still
 * walking out as the picture goes, already walking in as it comes back.
 */
export function doorWalk(
  world: World, state: State, alpha: number, reducedMotion: boolean,
): Point | null {
  const { transition } = state;
  if (transition === null || transition.by !== undefined || reducedMotion) return null;
  const pace = world.tunables.walkSpeed / 60;
  if (transition.phase === "out") {
    if (doorTaken(world, state) === undefined) return null;
    const far = pace * (transition.elapsed + alpha); const { x, y } = STEP[state.facing];
    return { x: x * far, y: y * far };
  }
  const door = doorBeside(world, state.area, state.player);
  if (door === undefined) return null;
  const back = { x: door.x - state.player.x, y: door.y - state.player.y };
  const gap = Math.hypot(back.x, back.y); if (gap < 1) return null;
  const left = Math.max(0, world.tunables.doorFadeTicks - transition.elapsed - alpha);
  const far = Math.min(gap, pace * left);
  return { x: back.x / gap * far, y: back.y / gap * far };
}

const ease = (u: number): number => {
  const k = Math.min(1, Math.max(0, u)); return k * k * (3 - 2 * k);
};

/**
 * The door that stands open for her while one fades, and how far from 0 to 1. It swings
 * open ahead of her on the way out, and shuts behind her once she is through.
 */
export function doorSwing(
  world: World, state: State, alpha: number, reducedMotion: boolean,
): { id: string; open: number } | null {
  const { transition } = state;
  if (transition === null || transition.by !== undefined || reducedMotion) return null;
  const through = (transition.elapsed + alpha) / world.tunables.doorFadeTicks;
  if (transition.phase === "out") {
    const door = doorTaken(world, state);
    return door === undefined ? null : { id: door.id, open: ease(through / 0.45) };
  }
  const door = doorBeside(world, state.area, state.player);
  return door === undefined ? null : { id: door.id, open: 1 - ease((through - 0.45) / 0.55) };
}
