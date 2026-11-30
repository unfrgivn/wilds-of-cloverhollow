import type { ClawContent, HeapPlush, State, World } from "./types";

export type ClawPhase =
  | "ready" | "sliding" | "aiming" | "pushing" | "dropping" | "grabbing"
  | "lifting" | "returning" | "releasing" | "result";

// Decided as the claw closes: the topmost plush in reach came free, was held
// down by another resting on it, or there was nothing in reach.
export type ClawOutcome = "grabbed" | "stuck" | "empty";

export type ClawGame = {
  game: "claw"; phase: ClawPhase; phaseTicks: number; triesLeft: number; x: number; z: number;
  // The topmost plush in reach when the claw closed, and what happened to it.
  target: string | null; outcome: ClawOutcome | null; message: string; revealed: number;
};

export const GENTLE_CLAW_REACH_SCALE = 1.35;
export const GENTLE_CLAW_SPEED_SCALE = 0.75;

export function clawReach(claw: ClawContent, gentleTiming = false): number {
  return gentleTiming ? claw.reach * GENTLE_CLAW_REACH_SCALE : claw.reach;
}

function inHeap(state: State, plush: HeapPlush): boolean {
  return !state.prizes.includes(plush.prize);
}

function squaredDistance(plush: { x: number; z: number }, x: number, z: number): number {
  return (x - plush.x) * (x - plush.x) + (z - plush.z) * (z - plush.z);
}

// A plush is held down while another plush still in the heap rests on it.
export function heldDown(claw: ClawContent, state: State, prize: string): boolean {
  return claw.heap.some((plush) => inHeap(state, plush) && plush.on.includes(prize));
}

// The plush the claw comes down on at (x, z): of those still in the heap
// within reach on the floor, the highest in the pile, then the nearest, then
// the first in content order. Under Gentle Timing, reach widens by 35% and an
// unpinned plush in reach takes priority over one pinned beneath others.
export function topPlush(
  claw: ClawContent,
  state: State,
  x: number,
  z: number,
  gentleTiming = false,
): HeapPlush | null {
  const reach = clawReach(claw, gentleTiming);
  let best: HeapPlush | null = null;
  let bestFree = false;
  for (const plush of claw.heap) {
    if (!inHeap(state, plush) || squaredDistance(plush, x, z) > reach * reach) continue;
    const free = gentleTiming ? !heldDown(claw, state, plush.prize) : false;
    if (best === null) { best = plush; bestFree = free; continue; }
    if (gentleTiming && free !== bestFree) {
      if (free) { best = plush; bestFree = true; }
      continue;
    }
    if (
      plush.level > best.level ||
      (plush.level === best.level &&
        squaredDistance(plush, x, z) < squaredDistance(best, x, z))
    ) {
      best = plush;
      bestFree = free;
    }
  }
  return best;
}

// What the claw machine's close-up draws (spec 8.2), in floor units: no pixels here.
export type ClawView = {
  game: "claw";
  phase: ClawPhase;
  tries: number;
  triesLeft: number;
  box: { width: number; depth: number };
  rail: { left: number; right: number };
  depth: { front: number; back: number };
  reach: number;
  claw: { x: number; z: number; drop: number; stop: number; open: boolean };
  plushes: {
    id: string; name: string; frame: string;
    x: number; z: number; level: number;
    held: boolean; tug: boolean; fall: number;
    tilt: number; flip: boolean;
  }[];
  hint: string | null;
  message: string;
  revealed: number;
  prize: { id: string; name: string; frame: string; title: string } | null;
};

const openPhases: ClawPhase[] = ["ready", "sliding", "aiming", "pushing", "dropping", "releasing"];

export function clawView(
  world: World,
  state: State,
  game: ClawGame,
  gentleTiming = false,
): ClawView {
  const claw = world.arcade.claw;
  const catalogue = world.arcade.prizes;
  const held = game.outcome === "grabbed" ? game.target : null;
  const tugging = game.outcome === "stuck" &&
    (game.phase === "lifting" || game.phase === "returning") ? game.target : null;
  const heapPlushes = claw.heap.filter((plush) => inHeap(state, plush)).map((plush) => {
    const prize = catalogue.find((item) => item.id === plush.prize);
    const isHeld = plush.prize === held;
    return {
      id: plush.prize, name: prize?.name ?? plush.prize, frame: prize?.frame ?? plush.prize,
      x: isHeld ? game.x : plush.x, z: isHeld ? game.z : plush.z, level: plush.level,
      held: isHeld, tug: plush.prize === tugging,
      fall: isHeld && game.phase === "releasing" ? game.phaseTicks / claw.releaseTicks : 0,
      tilt: plush.tilt ?? 0, flip: plush.flip ?? false,
    };
  });
  const crowdPlushes = claw.crowd.map((plush) => {
    const prize = catalogue.find((item) => item.id === plush.prize);
    return {
      id: plush.id, name: prize?.name ?? plush.prize, frame: prize?.frame ?? plush.prize,
      x: plush.x, z: plush.z, level: plush.level, held: false, tug: false, fall: 0,
      tilt: plush.tilt ?? 0, flip: plush.flip ?? false,
    };
  });
  const plushes = [...heapPlushes, ...crowdPlushes];
  const reach = clawReach(claw, gentleTiming);
  const top = topPlush(claw, state, game.x, game.z, gentleTiming);
  let stop = top === null ? 0 : top.level + 1;
  if (top === null) {
    for (const plush of claw.crowd) {
      if (squaredDistance(plush, game.x, game.z) <= reach * reach) {
        stop = Math.max(stop, plush.level + 1);
      }
    }
  }
  const drop = game.phase === "dropping" ? game.phaseTicks / claw.dropTicks
    : game.phase === "grabbing" ? 1
      : game.phase === "lifting" ? 1 - game.phaseTicks / claw.liftTicks : 0;
  const won = game.phase === "result" ? held : null;
  const prize = catalogue.find((item) => item.id === won);
  return {
    game: "claw", phase: game.phase, tries: claw.tries, triesLeft: game.triesLeft,
    box: { ...claw.box },
    rail: { left: claw.railLeft, right: claw.railRight },
    depth: { front: claw.depthFront, back: claw.depthBack },
    reach,
    claw: { x: game.x, z: game.z, drop, stop, open: openPhases.includes(game.phase) },
    plushes,
    hint: game.phase === "ready" ? claw.lines.slide
      : game.phase === "aiming" ? claw.lines.push : null,
    message: game.message, revealed: game.revealed,
    prize: prize === undefined ? null : { ...prize, title: claw.lines.prizeTitle },
  };
}
