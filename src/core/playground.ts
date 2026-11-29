import type { ActionFrame, Area, Direction, PartyMember, Point, State, World } from "./types";
import { distance, resolveCollision } from "./geometry";
import { faeBox, partyContent, restingParty, visibleFollowerSlot } from "./party";
import { nextRandom } from "./random";
import type { SoundCue } from "./sound";
import {
  BINOCULARS_SWEEP_TICKS, DEFAULT_PLAYGROUND_RANGE, PLAYGROUND_SANDBOX_LOCKET_KNOT,
  PLAYGROUND_SWING_MEMORY_KNOT, PLAYGROUND_SWING_MEMORY_VAR, SANDBOX_DIG_DURATION,
  SANDBOX_REWARD_TICK, SEESAW_HOP_TICKS, SEESAW_PERIOD, SEESAW_SEAT_OFFSET_X,
  SEESAW_SEAT_TRIGGER_RADIUS, SLIDE_DURATION, SWING_DECAY_PER_TICK, SWING_MAX_AMPLITUDE,
  SWING_MEMORY_MIN_AMPLITUDE, SWING_MEMORY_MIN_PUMPS, SWING_MIN_AMPLITUDE, SWING_PUMP_BOOST,
  isInteractivePlaygroundKind, playgroundPromptLabel,
  type BinocularsActivity, type PlaygroundActionTarget, type PlaygroundPropDef,
  type PlaygroundState, type PlaygroundStoryTrigger, type SandboxActivity, type SeesawActivity,
  type SlideActivity, type SwingActivity,
} from "./playground-types";
import {
  pickSeesawPartner, sandboxTreasureRoll, seesawPose, slideRiderPose, smoothWave, swingCheerSlots,
} from "./playground-poses";

export * from "./playground-types";
export * from "./playground-poses";

const SWING_PUMP_CHIMES: readonly SoundCue[] = [
  "chime-red", "chime-yellow", "chime-green", "chime-blue",
];

/** Clears transient playground state cleanly on area transitions and respawns. */
export function clearPlaygroundState(state: State): State {
  if (state.playground === undefined) return state;
  const { playground: _cleared, ...rest } = state;
  return rest;
}

function prunePlayground(pg: PlaygroundState): PlaygroundState | undefined {
  const hasDigs = pg.sandboxDigs !== undefined && Object.keys(pg.sandboxDigs).length > 0;
  if (pg.active === undefined && !hasDigs) return undefined;
  return {
    ...(pg.active === undefined ? {} : { active: pg.active }),
    ...(hasDigs ? { sandboxDigs: pg.sandboxDigs } : {}),
  };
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

function repositionPartyAfterRide(
  world: World, solid: Area, player: Point, facing: Direction, party: readonly PartyMember[],
): PartyMember[] {
  const ahead = [{ point: player, box: faeBox }];
  let leader = player;
  return party.map((member, index) => {
    const content = partyContent(world, member.id);
    const slot =
      visibleFollowerSlot(
        solid, leader, leader, world.tunables.follow, content.box, ahead, index > 0,
      ) ?? resolveCollision(player, solid, world.tunables.follow.radius);
    ahead.push({ point: slot, box: content.box });
    leader = slot;
    return {
      ...member, x: slot.x, y: slot.y, facing,
      motion: { ...member.motion, moving: false }, stillTicks: 0, trail: [slot, player],
    };
  });
}

function finishPlaygroundActivity(
  world: World, solid: Area, state: State, input: ActionFrame,
  landAt: Point, facing: Direction, repositionParty: boolean,
): State {
  const player = resolveCollision(landAt, solid, world.tunables.playerRadius);
  const nextPg = prunePlayground({
    ...(state.playground?.sandboxDigs === undefined
      ? {} : { sandboxDigs: state.playground.sandboxDigs }),
  });
  const { playground: _old, ...rest } = state;
  return {
    ...rest,
    ...(nextPg === undefined ? {} : { playground: nextPg }),
    tick: state.tick + 1, player, facing, previousInput: { ...input },
    motion: { ...state.motion, moving: false },
    party: repositionParty
      ? repositionPartyAfterRide(world, solid, player, facing, state.party)
      : restingParty(state.party),
  };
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

/**
 * Checks whether a completed sandbox dig or high swing peak in Cloverhollow Playground
 * should trigger a one-shot story beat. Returns the post-dismount state (with `tick`
 * aligned to `prev.tick` so `openTalk` lands on `prev.tick + 1`) and the Ink knot name.
 */
export function resolvePlaygroundStoryTrigger(
  world: World,
  solid: Area,
  prev: State,
  stepped: State,
  input: ActionFrame,
  hasKnot: (knot: string) => boolean,
): PlaygroundStoryTrigger | undefined {
  if (stepped.area !== "playground") return undefined;
  const prevAct = prev.playground?.active;
  const nextAct = stepped.playground?.active;

  if (
    prevAct?.kind === "sandbox" &&
    prevAct.propId === "park-sandbox" &&
    nextAct === undefined &&
    world.storyVariable(stepped.ink, "playground_locket_found") !== true &&
    ((stepped.playground?.sandboxDigs?.["park-sandbox"] ?? 0) >= 2 ||
      world.storyVariable(stepped.ink, "playground_locket_quest") === true) &&
    hasKnot(PLAYGROUND_SANDBOX_LOCKET_KNOT)
  ) {
    return { state: { ...stepped, tick: prev.tick }, knot: PLAYGROUND_SANDBOX_LOCKET_KNOT };
  }

  if (
    nextAct?.kind === "swing" &&
    nextAct.propId === "park-swing" &&
    nextAct.pumps >= SWING_MEMORY_MIN_PUMPS &&
    nextAct.amplitude >= SWING_MEMORY_MIN_AMPLITUDE &&
    world.storyVariable(stepped.ink, PLAYGROUND_SWING_MEMORY_VAR) !== true &&
    hasKnot(PLAYGROUND_SWING_MEMORY_KNOT)
  ) {
    const dismounted = finishPlaygroundActivity(
      world, solid, stepped, input, nextAct.returnPoint, "down", true,
    );
    return { state: { ...dismounted, tick: prev.tick }, knot: PLAYGROUND_SWING_MEMORY_KNOT };
  }

  return undefined;
}

/** Projects pure playground state transitions into existing cozy acoustic SoundCues. */
export function playgroundSoundCues(previous: State, next: State): SoundCue[] {
  if (previous.area !== next.area) return [];
  const prevAct = previous.playground?.active;
  const nextAct = next.playground?.active;
  if (nextAct === undefined) return [];
  if (prevAct === undefined) {
    if (nextAct.kind === "sandbox") return ["footstep-sand"];
    if (nextAct.kind === "binoculars") return ["chime-blue"];
    return ["choice-select"];
  }
  const cues: SoundCue[] = [];
  if (nextAct.kind === "swing" && prevAct.kind === "swing" && nextAct.pumps > prevAct.pumps) {
    const chime = SWING_PUMP_CHIMES[(nextAct.pumps - 1) % SWING_PUMP_CHIMES.length];
    if (chime !== undefined) cues.push(chime);
  } else if (nextAct.kind === "slide" && prevAct.kind === "slide") {
    const swooshStart = Math.floor(nextAct.duration * 0.46);
    const landStart = Math.floor(nextAct.duration * 0.84);
    if (prevAct.tick < swooshStart && nextAct.tick >= swooshStart) cues.push("lasso-twirl");
    if (prevAct.tick < landStart && nextAct.tick >= landStart) cues.push("chime-yellow");
  } else if (
    nextAct.kind === "seesaw" && prevAct.kind === "seesaw" && nextAct.bounces > prevAct.bounces
  ) {
    cues.push(nextAct.bounces % 2 === 1 ? "chime-green" : "chime-yellow");
  } else if (
    nextAct.kind === "sandbox" && prevAct.kind === "sandbox" && !prevAct.awarded && nextAct.awarded
  ) {
    cues.push("chime-blue");
  }
  return cues;
}
