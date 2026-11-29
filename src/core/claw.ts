import type { ActionFrame, ArcadeOwned, ClawContent, HeapPlush, State, World } from "./types";

// The claw machine (spec 8.2). The claw, in two holds: slide it right, then
// push it back into the box.
//
//   ready ──press──▶ sliding ──let go / rail end──▶ aiming
//   aiming ──press──▶ pushing ──let go / back wall──▶ dropping
//   dropping ▶ grabbing ▶ lifting ▶ returning ──home, over the chute──▶ releasing
//   releasing ▶ result (triesLeft - 1) ──press (show it all), press──▶
//     closed (on win or triesLeft === 0) | ready (tries remaining)
export type ClawPhase =
  | "ready" | "sliding" | "aiming" | "pushing" | "dropping" | "grabbing"
  | "lifting" | "returning" | "releasing" | "result";
// Decided as the claw closes: the topmost plush in reach came free, was held
// down by another resting on it, or there was nothing in reach.
export type ClawOutcome = "grabbed" | "stuck" | "empty";
export type ClawGame = {
  game: "claw";
  phase: ClawPhase;
  phaseTicks: number;
  triesLeft: number;
  x: number;
  z: number;
  // The topmost plush in reach when the claw closed, and what happened to it.
  target: string | null;
  outcome: ClawOutcome | null;
  message: string;
  revealed: number;
};
// A new game, the claw at home over the chute.
export function newClaw(claw: ClawContent): ClawGame {
  return {
    game: "claw", phase: "ready", phaseTicks: 0, triesLeft: claw.tries,
    x: claw.railLeft, z: claw.depthFront,
    target: null, outcome: null, message: "", revealed: 0,
  };
}

function inHeap(state: State, plush: HeapPlush): boolean {
  return !state.prizes.includes(plush.prize);
}

function squaredDistance(plush: { x: number; z: number }, x: number, z: number): number {
  return (x - plush.x) * (x - plush.x) + (z - plush.z) * (z - plush.z);
}

export const GENTLE_CLAW_REACH_SCALE = 1.35;
export const GENTLE_CLAW_SPEED_SCALE = 0.75;

export function clawReach(claw: ClawContent, gentleTiming = false): number {
  return gentleTiming ? claw.reach * GENTLE_CLAW_REACH_SCALE : claw.reach;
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
    if (!inHeap(state, plush) || squaredDistance(plush, x, z) > reach * reach)
      continue;
    const free = gentleTiming ? !heldDown(claw, state, plush.prize) : false;
    if (best === null) {
      best = plush;
      bestFree = free;
      continue;
    }
    if (gentleTiming && free !== bestFree) {
      if (free) {
        best = plush;
        bestFree = true;
      }
      continue;
    }
    if (plush.level > best.level ||
      (plush.level === best.level &&
        squaredDistance(plush, x, z) < squaredDistance(best, x, z))) {
      best = plush;
      bestFree = free;
    }
  }
  return best;
}

// A plush is held down while another plush still in the heap rests on it.
export function heldDown(claw: ClawContent, state: State, prize: string): boolean {
  return claw.heap.some((plush) => inHeap(state, plush) && plush.on.includes(prize));
}

function timedTicks(claw: ClawContent, phase: ClawPhase): number {
  if (phase === "dropping") return claw.dropTicks;
  if (phase === "grabbing") return claw.grabTicks;
  if (phase === "lifting") return claw.liftTicks;
  return claw.releaseTicks;
}

// One tick of a claw game. It returns only what the game owns; the frozen
// world around it (Fae, the party, the tick) is the simulation's.
export function stepClaw(
  world: World,
  state: State,
  game: ClawGame,
  input: ActionFrame,
  gentleTiming = false,
): ArcadeOwned {
  const prizes = state.prizes;
  const tickets = state.tickets;
  const claw = world.arcade.claw;
  const aimSpeed = gentleTiming ? claw.speed * GENTLE_CLAW_SPEED_SCALE : claw.speed;
  const press = input.confirm && !state.previousInput.confirm;
  const pressCancel = input.cancel && !state.previousInput.cancel;
  const to = (phase: ClawPhase, changes: Partial<ClawGame> = {}): ArcadeOwned =>
    ({ arcade: { ...game, ...changes, phase, phaseTicks: 0 }, prizes, tickets });
  const stay = (changes: Partial<ClawGame> = {}): ArcadeOwned =>
    ({ arcade: { ...game, ...changes, phaseTicks: game.phaseTicks + 1 }, prizes, tickets });
  switch (game.phase) {
    case "ready":
      return press ? to("sliding") : stay();
    case "sliding": {
      if (!input.confirm) return to("aiming");
      const x = Math.min(claw.railRight, game.x + aimSpeed);
      return x === claw.railRight ? to("aiming", { x }) : stay({ x });
    }
    case "aiming":
      return press ? to("pushing") : stay();
    case "pushing": {
      if (!input.confirm) return to("dropping");
      const z = Math.min(claw.depthBack, game.z + aimSpeed);
      return z === claw.depthBack ? to("dropping", { z }) : stay({ z });
    }
    case "returning": {
      const x = Math.max(claw.railLeft, game.x - claw.speed);
      const z = Math.max(claw.depthFront, game.z - claw.speed);
      return x === claw.railLeft && z === claw.depthFront
        ? to("releasing", { x, z }) : stay({ x, z });
    }
    case "result": {
      const dismiss = press || pressCancel;
      if (game.revealed < game.message.length) {
        const revealed = dismiss ? game.message.length
          : Math.min(game.message.length, game.revealed + world.tunables.interact.revealPerTick);
        return { arcade: { ...game, revealed }, prizes, tickets };
      }
      if (!dismiss) return { arcade: game, prizes, tickets };
      if (game.outcome === "grabbed" || game.triesLeft <= 0) {
        return { arcade: null, prizes, tickets };
      }
      return to("ready", {
        x: claw.railLeft,
        z: claw.depthFront,
        target: null,
        outcome: null,
        message: "",
        revealed: 0,
      });
    }
    case "dropping":
    case "grabbing":
    case "lifting":
    case "releasing":
      break;
  }
  if (game.phaseTicks + 1 < timedTicks(claw, game.phase)) return stay();
  switch (game.phase) {
    case "dropping":
      return to("grabbing");
    case "grabbing": {
      const top = topPlush(claw, state, game.x, game.z, gentleTiming);
      const outcome: ClawOutcome = top === null ? "empty"
        : heldDown(claw, state, top.prize) ? "stuck" : "grabbed";
      return to("lifting", { target: top?.prize ?? null, outcome });
    }
    case "lifting":
      return to("returning");
    case "releasing":
      return { ...result(world, game, prizes), tickets };
  }
}

function result(
  world: World,
  game: ClawGame,
  prizes: string[],
): Pick<State, "arcade" | "prizes"> {
  const lines = world.arcade.claw.lines;
  const won = game.outcome === "grabbed" && game.target !== null ? game.target : null;
  const name = world.arcade.prizes.find((prize) => prize.id === won)?.name;
  const message = won !== null && name !== undefined ? lines.won.replace("{prize}", name)
    : game.outcome === "stuck" ? lines.stuck : lines.missed;
  return {
    arcade: {
      ...game,
      phase: "result",
      phaseTicks: 0,
      triesLeft: Math.max(0, game.triesLeft - 1),
      message,
      revealed: 0,
    },
    prizes: won === null || prizes.includes(won) ? prizes : [...prizes, won],
  };
}

// What the claw machine's close-up draws (spec 8.2), in floor units: no
// pixels here.
export type ClawView = {
  game: "claw";
  phase: ClawPhase;
  tries: number;
  triesLeft: number;
  box: { width: number; depth: number };
  rail: { left: number; right: number };
  depth: { front: number; back: number };
  // How far from a plush's spot on the floor the claw still catches it.
  reach: number;
  // `drop` runs from 0 (up under the rail) to 1 (resting at `stop`, the height
  // in plush levels of what it comes down on: 0 for bare floor).
  claw: { x: number; z: number; drop: number; stop: number; open: boolean };
  // The plushes in the machine (remaining heap plushes, then crowd plushes),
  // in content order. The held one rides the claw; `tug` marks one the claw is
  // pulling at but can't free; `fall` runs from 0 to 1 as the held one drops
  // into the chute.
  plushes: {
    id: string;
    name: string;
    frame: string;
    x: number;
    z: number;
    level: number;
    held: boolean;
    tug: boolean;
    fall: number;
    tilt: number;
    flip: boolean;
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
      id: plush.prize,
      name: prize?.name ?? plush.prize,
      frame: prize?.frame ?? plush.prize,
      x: isHeld ? game.x : plush.x,
      z: isHeld ? game.z : plush.z,
      level: plush.level,
      held: isHeld,
      tug: plush.prize === tugging,
      fall: isHeld && game.phase === "releasing" ? game.phaseTicks / claw.releaseTicks : 0,
      tilt: plush.tilt ?? 0,
      flip: plush.flip ?? false,
    };
  });
  const crowdPlushes = claw.crowd.map((plush) => {
    const prize = catalogue.find((item) => item.id === plush.prize);
    return {
      id: plush.id,
      name: prize?.name ?? plush.prize,
      frame: prize?.frame ?? plush.prize,
      x: plush.x,
      z: plush.z,
      level: plush.level,
      held: false,
      tug: false,
      fall: 0,
      tilt: plush.tilt ?? 0,
      flip: plush.flip ?? false,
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
    game: "claw",
    phase: game.phase,
    tries: claw.tries,
    triesLeft: game.triesLeft,
    box: { ...claw.box },
    rail: { left: claw.railLeft, right: claw.railRight },
    depth: { front: claw.depthFront, back: claw.depthBack },
    reach,
    claw: {
      x: game.x, z: game.z, drop,
      stop,
      open: openPhases.includes(game.phase),
    },
    plushes,
    hint: game.phase === "ready" ? claw.lines.slide
      : game.phase === "aiming" ? claw.lines.push : null,
    message: game.message,
    revealed: game.revealed,
    prize: prize === undefined ? null : { ...prize, title: claw.lines.prizeTitle },
  };
}
