import type { ActionFrame, Area, Direction, State, World } from "./types";
import { distance, resolveCollision } from "./geometry";
import { restingParty } from "./party";
import { nextRandom } from "./random";
import {
  BINOCULARS_SWEEP_TICKS, DEFAULT_PLAYGROUND_RANGE, SANDBOX_DIG_DURATION,
  SANDBOX_REWARD_TICK, SEESAW_HOP_TICKS, SEESAW_PERIOD, SEESAW_SEAT_OFFSET_X,
  SEESAW_SEAT_TRIGGER_RADIUS, SLIDE_DURATION, SWING_DECAY_PER_TICK, SWING_MAX_AMPLITUDE,
  SWING_MIN_AMPLITUDE, SWING_PUMP_BOOST,
  isInteractivePlaygroundKind, playgroundPromptLabel,
  type BinocularsActivity, type PlaygroundActionTarget, type PlaygroundPropDef,
  type SandboxActivity, type SeesawActivity, type SlideActivity, type SwingActivity,
} from "./playground-types";
import {
  pickSeesawPartner, sandboxTreasureRoll, seesawPose, slideRiderPose, smoothWave, swingCheerSlots,
} from "./playground-poses";
import {
  finishPlaygroundActivity, playgroundSoundCues, resolvePlaygroundStoryTrigger,
} from "./playground-cues";

export * from "./playground-types";
export * from "./playground-poses";
export { playgroundSoundCues, resolvePlaygroundStoryTrigger };

/** Clears transient playground state cleanly on area transitions and respawns. */
export function clearPlaygroundState(state: State): State {
  if (state.playground === undefined) return state;
  const { playground: _cleared, ...rest } = state;
  return rest;
}

function isFreeOverworld(state: State): boolean {
  return (
    state.transition === null && state.dialogue === null && state.battle === null &&
    state.arcade === null && !state.journalOpen && state.finale === null &&
    state.cutscene === undefined && state.puzzleArea?.fluteWheel === undefined &&
    state.puzzleArea?.lasso?.kind !== "swing"
  );
}

/** Finds the closest interactive playground prop within reach when free in the overworld. */
export function targetPlaygroundProp(
  world: World,
  state: State,
): PlaygroundActionTarget | undefined {
  if (!isFreeOverworld(state) || state.playground?.active !== undefined) return undefined;
  const props = world.areas[state.area]?.playground;
  if (props === undefined || props.length === 0) return undefined;
  let best: { target: PlaygroundActionTarget; dist: number } | undefined;
  for (const prop of props) {
    if (!isInteractivePlaygroundKind(prop.kind)) continue;
    const dist = distance(state.player, prop);
    if (dist <= (prop.radius ?? DEFAULT_PLAYGROUND_RANGE) &&
        (best === undefined || dist < best.dist)) {
      best = {
        dist,
        target: { prop, point: { x: prop.x, y: prop.y }, prompt: playgroundPromptLabel(prop.kind) },
      };
    }
  }
  return best?.target;
}

/** Starts an interactive playground ride, dig, or binocular vista sweep. */
export function startPlaygroundActivity(
  world: World, area: Area, solid: Area, state: State,
  input: ActionFrame, prop: PlaygroundPropDef, autoBoarded = false,
): State {
  if (!isInteractivePlaygroundKind(prop.kind)) return state;
  const basePg = state.playground ?? {};
  const base = {
    ...state, tick: state.tick + 1, previousInput: { ...input },
    motion: { ...state.motion, moving: false },
  };

  if (prop.kind === "swing") {
    const returnPoint = resolveCollision(
      { x: prop.x, y: prop.y + 34 }, solid, world.tunables.playerRadius,
    );
    const cheerSlots = swingCheerSlots(prop, state.party);
    const party = state.party.map((member) => {
      const slot = cheerSlots.find((entry) => entry.id === member.id);
      if (slot === undefined) return member;
      const pt = resolveCollision(slot.point, solid, world.tunables.follow.radius);
      return {
        ...member, x: pt.x, y: pt.y, facing: slot.facing,
        motion: { ...member.motion, moving: false }, stillTicks: 0, trail: [pt],
      };
    });
    const active: SwingActivity = {
      kind: "swing", propId: prop.id, tick: 0, amplitude: 0.42,
      pumps: 0, lastPumpTick: -1, returnPoint,
    };
    return { ...base, player: { x: prop.x, y: prop.y + 2 }, facing: "down", party,
      playground: { ...basePg, active } };
  }

  if (prop.kind === "slide") {
    const returnPoint = resolveCollision(
      { x: prop.x + 50, y: prop.y + 18 }, solid, world.tunables.playerRadius,
    );
    const active: SlideActivity = {
      kind: "slide", propId: prop.id, tick: 0, duration: SLIDE_DURATION, returnPoint,
    };
    return { ...base, player: { x: prop.x - 32, y: prop.y + 8 }, facing: "right",
      party: restingParty(state.party), playground: { ...basePg, active } };
  }

  if (prop.kind === "seesaw") {
    const faeSide: "left" | "right" = state.player.x <= prop.x ? "left" : "right";
    const partner = pickSeesawPartner(state.party, state.tick);
    const partnerStart = partner === undefined
      ? { x: prop.x + (faeSide === "left" ? 64 : -64), y: prop.y + 24 }
      : { x: partner.x, y: partner.y };
    const returnPoint = resolveCollision(
      { x: prop.x, y: prop.y + 42 }, solid, world.tunables.playerRadius,
    );
    const active: SeesawActivity = {
      kind: "seesaw", propId: prop.id, tick: 0, faeSide, partnerId: partner?.id ?? "maddie",
      partnerStart, tilt: faeSide === "left" ? -0.45 : 0.45, amplitude: 0.65,
      bounces: 0, lastBounceTick: -1, autoBoarded, returnPoint,
    };
    return {
      ...base,
      player: {
        x: prop.x + (faeSide === "left" ? -SEESAW_SEAT_OFFSET_X : SEESAW_SEAT_OFFSET_X),
        y: prop.y + 2,
      },
      facing: faeSide === "left" ? "right" : "left",
      party: restingParty(state.party),
      playground: { ...basePg, active },
    };
  }

  if (prop.kind === "sandbox") {
    const digCount = basePg.sandboxDigs?.[prop.id] ?? 0;
    const [roll, rngState] = nextRandom(state);
    const spec = sandboxTreasureRoll(roll, prop.id, digCount);
    const active: SandboxActivity = {
      kind: "sandbox", propId: prop.id, tick: 0, duration: SANDBOX_DIG_DURATION,
      find: spec.kind, coinsAwarded: spec.coins, awarded: false,
    };
    return {
      ...rngState, tick: state.tick + 1, facing: prop.y <= state.player.y ? "up" : "down",
      previousInput: { ...input }, motion: { ...state.motion, moving: false },
      party: restingParty(state.party),
      playground: {
        ...basePg, active,
        sandboxDigs: { ...(basePg.sandboxDigs ?? {}), [prop.id]: digCount + 1 },
      },
    };
  }

  const vistaTarget = prop.vistaTarget ?? {
    x: Math.min(area.width - 160, prop.x + 260),
    y: Math.max(160, prop.y - 200),
  };
  const active: BinocularsActivity = {
    kind: "binoculars", propId: prop.id, tick: 0, sweepTicks: BINOCULARS_SWEEP_TICKS,
    vistaTarget, vistaLabel: prop.vistaLabel ?? `${area.name} Scenic Vista`,
  };
  return { ...base, facing: vistaTarget.y < prop.y ? "up" : "right",
    party: restingParty(state.party), playground: { ...basePg, active } };
}

/** Handles Confirm presses on nearby interactive playground props. */
export function tryPlaygroundConfirm(
  world: World, area: Area, solid: Area, state: State, input: ActionFrame,
): State | undefined {
  const target = targetPlaygroundProp(world, state);
  return target === undefined
    ? undefined
    : startPlaygroundActivity(world, area, solid, state, input, target.prop, false);
}

/** Auto-boards Fae + companion onto a seesaw when Fae walks directly onto either seat end. */
export function trySeesawAutoBoard(
  world: World, area: Area, solid: Area, state: State, input: ActionFrame,
): State | undefined {
  if (!isFreeOverworld(state) || state.playground?.active !== undefined || !state.motion.moving) {
    return undefined;
  }
  for (const prop of area.playground ?? []) {
    if (prop.kind !== "seesaw") continue;
    const leftSeat = { x: prop.x - SEESAW_SEAT_OFFSET_X, y: prop.y };
    const rightSeat = { x: prop.x + SEESAW_SEAT_OFFSET_X, y: prop.y };
    if (distance(state.player, leftSeat) <= SEESAW_SEAT_TRIGGER_RADIUS ||
        distance(state.player, rightSeat) <= SEESAW_SEAT_TRIGGER_RADIUS) {
      return { ...startPlaygroundActivity(world, area, solid, state, input, prop, true),
        tick: state.tick };
    }
  }
  return undefined;
}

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
