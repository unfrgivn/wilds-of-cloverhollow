import type { ActionFrame, ArcadeOwned, ClawContent, State, World } from "./types";
import {
  clawReach,
  clawView,
  GENTLE_CLAW_REACH_SCALE,
  GENTLE_CLAW_SPEED_SCALE,
  heldDown,
  topPlush,
  type ClawGame,
  type ClawOutcome,
  type ClawPhase,
  type ClawView,
} from "./claw-view";

export {
  clawReach,
  clawView,
  GENTLE_CLAW_REACH_SCALE,
  GENTLE_CLAW_SPEED_SCALE,
  heldDown,
  topPlush,
  type ClawGame,
  type ClawOutcome,
  type ClawPhase,
  type ClawView,
};

// The claw machine (spec 8.2). The claw, in two holds: slide it right, then
// push it back into the box.
//
//   ready ──press──▶ sliding ──let go / rail end──▶ aiming
//   aiming ──press──▶ pushing ──let go / back wall──▶ dropping
//   dropping ▶ grabbing ▶ lifting ▶ returning ──home, over the chute──▶ releasing
//   releasing ▶ result (triesLeft - 1) ──press (show it all), press──▶
//     closed (on win or triesLeft === 0) | ready (tries remaining)
export function newClaw(claw: ClawContent): ClawGame {
  return {
    game: "claw", phase: "ready", phaseTicks: 0, triesLeft: claw.tries,
    x: claw.railLeft, z: claw.depthFront,
    target: null, outcome: null, message: "", revealed: 0,
  };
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
