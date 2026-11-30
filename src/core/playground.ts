import type { ActionFrame, Area, Direction, State, World } from "./types";
import { restingParty } from "./party";
import {
  SANDBOX_REWARD_TICK, SEESAW_HOP_TICKS, SEESAW_PERIOD, SWING_DECAY_PER_TICK,
  SWING_MAX_AMPLITUDE, SWING_MIN_AMPLITUDE, SWING_PUMP_BOOST,
  type SeesawActivity, type SwingActivity,
} from "./playground-types";
import { seesawPose, slideRiderPose, smoothWave } from "./playground-poses";
import {
  finishPlaygroundActivity, playgroundSoundCues, resolvePlaygroundStoryTrigger,
} from "./playground-cues";

export * from "./playground-types";
export * from "./playground-poses";
export { playgroundSoundCues, resolvePlaygroundStoryTrigger };
export {
  clearPlaygroundState, startPlaygroundActivity, targetPlaygroundProp, tryPlaygroundConfirm,
  trySeesawAutoBoard,
} from "./playground-start";

/** Steps any active playground ride, dig, or binocular vista sweep by one 60 Hz tick. */
export function stepPlaygroundActivity(
  world: World, area: Area, solid: Area, state: State, input: ActionFrame,
): State | undefined {
  const active = state.playground?.active;
  if (active === undefined) return undefined;
  const prop = area.playground?.find((item) => item.id === active.propId);
  if (prop === undefined) {
    return finishPlaygroundActivity(world, solid, state, input, state.player, state.facing, false);
  }
  const prev = state.previousInput;
  const confirmEdge = input.confirm && !prev.confirm;
  const cancelEdge = input.cancel && !prev.cancel;
  const verticalEdge =
    (input.move.y < -0.5 && prev.move.y >= -0.5) || (input.move.y > 0.5 && prev.move.y <= 0.5);
  const lateralEdge =
    (input.move.x < -0.5 && prev.move.x >= -0.5) || (input.move.x > 0.5 && prev.move.x <= 0.5);
  const base = {
    ...state, tick: state.tick + 1, previousInput: { ...input },
    motion: { ...state.motion, moving: false }, party: restingParty(state.party),
  };

  if (active.kind === "swing") {
    if (cancelEdge || (active.tick >= 12 && lateralEdge)) {
      return finishPlaygroundActivity(world, solid, state, input, active.returnPoint, "down", true);
    }
    const pumped = confirmEdge || verticalEdge;
    const decayed = Math.max(SWING_MIN_AMPLITUDE, active.amplitude - SWING_DECAY_PER_TICK);
    const nextActive: SwingActivity = {
      ...active, tick: active.tick + 1,
      amplitude: pumped ? Math.min(SWING_MAX_AMPLITUDE, decayed + SWING_PUMP_BOOST) : decayed,
      pumps: pumped ? active.pumps + 1 : active.pumps,
      lastPumpTick: pumped ? state.tick + 1 : active.lastPumpTick,
    };
    return { ...base, playground: { ...(state.playground ?? {}), active: nextActive } };
  }

  if (active.kind === "slide") {
    const nextTick = active.tick + 1;
    if (cancelEdge || nextTick >= active.duration) {
      return finishPlaygroundActivity(world, solid, state, input, active.returnPoint, "down", true);
    }
    const pose = slideRiderPose(prop, nextTick, active.duration);
    return {
      ...base, player: { x: pose.x, y: pose.y }, facing: pose.phase === "land" ? "down" : "right",
      playground: { ...(state.playground ?? {}), active: { ...active, tick: nextTick } },
    };
  }

  if (active.kind === "seesaw") {
    const nextTick = active.tick + 1;
    if (cancelEdge || (nextTick >= SEESAW_HOP_TICKS + 4 && lateralEdge)) {
      return finishPlaygroundActivity(world, solid, state, input, active.returnPoint, "down", true);
    }
    const bounced = nextTick >= SEESAW_HOP_TICKS && (confirmEdge || verticalEdge);
    const nextAmp = bounced
      ? Math.min(1, active.amplitude + 0.18) : Math.max(0.58, active.amplitude - 0.002);
    const sign = active.faeSide === "left" ? -1 : 1;
    const tilt = nextTick < SEESAW_HOP_TICKS
      ? sign * (0.45 - 0.25 * (nextTick / SEESAW_HOP_TICKS))
      : smoothWave(nextTick - SEESAW_HOP_TICKS, SEESAW_PERIOD) * nextAmp * sign;
    const nextActive: SeesawActivity = {
      ...active, tick: nextTick, tilt, amplitude: nextAmp,
      bounces: bounced ? active.bounces + 1 : active.bounces,
      lastBounceTick: bounced ? state.tick + 1 : active.lastBounceTick,
    };
    const pose = seesawPose(prop, nextActive);
    const partnerFacing: Direction = active.faeSide === "left" ? "left" : "right";
    const party = state.party.map((member) =>
      member.id === active.partnerId
        ? {
            ...member, x: pose.partnerX, y: pose.partnerY, facing: partnerFacing,
            motion: { ...member.motion, moving: false }, stillTicks: 0,
            trail: [{ x: pose.partnerX, y: pose.partnerY }],
          }
        : member,
    );
    return { ...base, party, playground: { ...(state.playground ?? {}), active: nextActive } };
  }

  if (active.kind === "sandbox") {
    const nextTick = active.tick + 1;
    const payNow = !active.awarded && nextTick >= SANDBOX_REWARD_TICK;
    const coins = payNow ? state.coins + active.coinsAwarded : state.coins;
    if (nextTick >= active.duration) {
      return finishPlaygroundActivity(
        world, solid, payNow ? { ...state, coins } : state,
        input, state.player, state.facing, false,
      );
    }
    return {
      ...base, coins,
      playground: {
        ...(state.playground ?? {}),
        active: { ...active, tick: nextTick, awarded: active.awarded || payNow },
      },
    };
  }

  const nextTick = active.tick + 1;
  if (cancelEdge || (nextTick >= 10 && confirmEdge) || nextTick >= active.sweepTicks) {
    return finishPlaygroundActivity(world, solid, state, input, state.player, state.facing, false);
  }
  return {
    ...base,
    playground: { ...(state.playground ?? {}), active: { ...active, tick: nextTick } },
  };
}
