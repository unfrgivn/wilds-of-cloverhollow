import type { ActionFrame, Area, State, World } from "./types";
import { distance, resolveCollision } from "./geometry";
import { restingParty } from "./party";
import { nextRandom } from "./random";
import {
  BINOCULARS_SWEEP_TICKS, DEFAULT_PLAYGROUND_RANGE, SANDBOX_DIG_DURATION, SEESAW_SEAT_OFFSET_X,
  SEESAW_SEAT_TRIGGER_RADIUS, isInteractivePlaygroundKind, playgroundPromptLabel,
  type BinocularsActivity, type PlaygroundActionTarget, type PlaygroundPropDef,
  type SandboxActivity, type SeesawActivity, type SlideActivity, type SwingActivity,
} from "./playground-types";
import { mapToRide, rideToMap, SLIDE, SWING } from "./ride-geometry";
import { SLIDE_AWAY, SLIDE_DURATION, slideWalkTicks } from "./ride-slide";
import { pickSeesawPartner, sandboxTreasureRoll, swingCheerSlots } from "./playground-poses";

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
  world: World, state: State,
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
      rideToMap(prop, 0, 0.9, SWING.yaw), solid, world.tunables.playerRadius,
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
      swing: 0, from: { x: state.player.x, y: state.player.y },
      pumps: 0, lastPumpTick: -1, returnPoint,
    };
    return { ...base, player: { x: prop.x, y: prop.y + 2 }, facing: "down", party,
      playground: { ...basePg, active } };
  }
  if (prop.kind === "slide") {
    const returnPoint = resolveCollision(
      rideToMap(prop, SLIDE_AWAY.x, SLIDE_AWAY.z, SLIDE.yaw), solid, world.tunables.playerRadius,
    );
    const from = { x: state.player.x, y: state.player.y };
    const walkTicks = slideWalkTicks(mapToRide(prop, from, SLIDE.yaw));
    const active: SlideActivity = {
      kind: "slide", propId: prop.id, tick: 0, duration: walkTicks + SLIDE_DURATION, from,
      walkTicks, returnPoint,
    };
    return { ...base, facing: "right",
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
      swing: 0.65, from: { x: state.player.x, y: state.player.y },
      bounces: 0, lastBounceTick: -1, autoBoarded, returnPoint,
    };
    const seatX = prop.x + (faeSide === "left" ? -SEESAW_SEAT_OFFSET_X : SEESAW_SEAT_OFFSET_X);
    return {
      ...base, player: { x: seatX, y: prop.y + 2 }, facing: faeSide === "left" ? "right" : "left",
      party: restingParty(state.party), playground: { ...basePg, active },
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
    x: Math.min(area.width - 160, prop.x + 260), y: Math.max(160, prop.y - 200),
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
