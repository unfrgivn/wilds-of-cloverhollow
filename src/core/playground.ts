import type { ActionFrame, Area, Direction, State, World } from "./types";
import { restingParty } from "./party";
import {
  SANDBOX_REWARD_TICK, SEESAW_HOP_TICKS, SWING_DECAY_PER_TICK,
  SWING_MAX_AMPLITUDE, SWING_MIN_AMPLITUDE, SWING_PUMP_BOOST,
  type SeesawActivity, type SwingActivity,
} from "./playground-types";
import { mapToRide, rideToMap, SLIDE } from "./ride-geometry";
import { createRiderPose } from "./rider-pose";
import { SWING_MOUNT_TICKS } from "./ride-swing";
import { slidePhase, slidePose } from "./ride-slide";
import { SEESAW_BOARD_TICKS, seesawHeight, seesawRiderPose } from "./ride-seesaw";
import {
  finishPlaygroundActivity, playgroundSoundCues, resolvePlaygroundStoryTrigger,
} from "./playground-cues";

export * from "./playground-types";
export * from "./playground-poses";
export * from "./ride-geometry";
export * from "./rider-pose";
export * from "./ride-swing";
export * from "./ride-slide";
export * from "./ride-seesaw";
export { playgroundSoundCues, resolvePlaygroundStoryTrigger };
export {
  clearPlaygroundState, startPlaygroundActivity, targetPlaygroundProp, tryPlaygroundConfirm,
  trySeesawAutoBoard,
} from "./playground-start";

const scratch = createRiderPose();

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
      // The seat builds up over a couple of swings and dies down the same way.
      swing: active.tick < SWING_MOUNT_TICKS
        ? 0 : active.swing + (active.amplitude - active.swing) * 0.025,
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
    const pose = slidePose(
      scratch, mapToRide(prop, active.from, SLIDE.yaw), nextTick, active.walkTicks,
    );
    return {
      ...base, player: rideToMap(prop, pose.hip.x, SLIDE.z, SLIDE.yaw),
      facing: slidePhase(nextTick, active.walkTicks) === "land" ? "down" : "right",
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
    const swing = active.swing + (nextAmp - active.swing) * 0.04;
    const nextActive: SeesawActivity = {
      ...active, tick: nextTick, amplitude: nextAmp, swing,
      tilt: -sign * seesawHeight(Math.max(SEESAW_BOARD_TICKS, nextTick), swing),
      bounces: bounced ? active.bounces + 1 : active.bounces,
      lastBounceTick: bounced ? state.tick + 1 : active.lastBounceTick,
    };
    const partner = seesawRiderPose(
      scratch, -sign, sign, 1, mapToRide(prop, active.partnerStart), nextTick, swing,
    );
    const partnerAt = rideToMap(prop, partner.hip.x, partner.hip.z);
    const partnerFacing: Direction = active.faeSide === "left" ? "left" : "right";
    const party = state.party.map((member) =>
      member.id === active.partnerId
        ? {
            ...member, ...partnerAt, facing: partnerFacing,
            motion: { ...member.motion, moving: false }, stillTicks: 0,
            trail: [partnerAt],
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
