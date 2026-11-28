import type { ActionFrame, Area, Direction, PartyMember, Point, State, World } from "./types";
import { distance, resolveCollision } from "./geometry";
import { faeBox, partyContent, restingParty, visibleFollowerSlot } from "./party";
import { nextRandom } from "./random";
import type { SoundCue } from "./sound";

export type PlaygroundPropKind =
  | "swing" | "slide" | "seesaw" | "sandbox" | "binoculars" | "pennant" | "signpost";

export type InteractivePlaygroundKind = "swing" | "slide" | "seesaw" | "sandbox" | "binoculars";

export type PlaygroundPropDef = {
  id: string;
  kind: PlaygroundPropKind;
  x: number;
  y: number;
  vistaTarget?: Point;
  vistaLabel?: string;
  radius?: number;
};

export type SandboxFindKind =
  | "scallop-shell" | "sea-glass-star" | "sand-dollar" | "clover-pebble";

export type SandboxFindSpec = { kind: SandboxFindKind; label: string; coins: number };

export type SwingActivity = {
  kind: "swing";
  propId: string;
  tick: number;
  amplitude: number;
  pumps: number;
  lastPumpTick: number;
  returnPoint: Point;
};

export type SlideActivity = {
  kind: "slide";
  propId: string;
  tick: number;
  duration: number;
  returnPoint: Point;
};

export type SeesawActivity = {
  kind: "seesaw";
  propId: string;
  tick: number;
  faeSide: "left" | "right";
  partnerId: string;
  partnerStart: Point;
  tilt: number;
  amplitude: number;
  bounces: number;
  lastBounceTick: number;
  autoBoarded: boolean;
  returnPoint: Point;
};

export type SandboxActivity = {
  kind: "sandbox";
  propId: string;
  tick: number;
  duration: number;
  find: SandboxFindKind;
  coinsAwarded: number;
  awarded: boolean;
};

export type BinocularsActivity = {
  kind: "binoculars";
  propId: string;
  tick: number;
  sweepTicks: number;
  vistaTarget: Point;
  vistaLabel: string;
};

export type PlaygroundActivity =
  | SwingActivity | SlideActivity | SeesawActivity | SandboxActivity | BinocularsActivity;

export type PlaygroundState = {
  active?: PlaygroundActivity;
  sandboxDigs?: Record<string, number>;
};

export type PlaygroundActionTarget = { prop: PlaygroundPropDef; point: Point; prompt: string };

export type SwingSeatPose = {
  seatX: number; seatY: number; lift: number; swayNorm: number; tiltNorm: number;
};

export type SlideRiderPose = {
  x: number;
  y: number;
  lift: number;
  phase: "climb" | "crest" | "swoosh" | "land";
  pose: "walk" | "cheer" | "sit";
  landingBurst: boolean;
};

export type SeesawPose = {
  tilt: number;
  faeX: number; faeY: number; faeLift: number;
  partnerX: number; partnerY: number; partnerLift: number;
  partnerHopping: boolean;
};

export type VistaCameraState = { point: Point; zoom: number; progress: number; label: string };

export const DEFAULT_PLAYGROUND_RANGE = 56;
export const SWING_PERIOD = 72;
export const SWING_MIN_AMPLITUDE = 0.34;
export const SWING_MAX_AMPLITUDE = 1.0;
export const SWING_PUMP_BOOST = 0.22;
export const SWING_DECAY_PER_TICK = 0.0022;
export const SLIDE_DURATION = 60;
export const SEESAW_PERIOD = 64;
export const SEESAW_HOP_TICKS = 14;
export const SEESAW_SEAT_OFFSET_X = 54;
export const SEESAW_SEAT_TRIGGER_RADIUS = 20;
export const SANDBOX_DIG_DURATION = 36;
export const SANDBOX_REWARD_TICK = 16;
export const SANDBOX_MAX_PAID_DIGS = 6;
export const BINOCULARS_SWEEP_TICKS = 180;
export const PLAYGROUND_SANDBOX_LOCKET_KNOT = "playground_sandbox_locket";
export const PLAYGROUND_SWING_MEMORY_KNOT = "playground_swing_memory";
export const PLAYGROUND_SWING_MEMORY_VAR = "playground_swing_memory_seen";
export const SWING_MEMORY_MIN_PUMPS = 3;
export const SWING_MEMORY_MIN_AMPLITUDE = 0.85;

export type PlaygroundStoryTrigger = { state: State; knot: string };

export const SANDBOX_TREASURES: readonly SandboxFindSpec[] = [
  { kind: "scallop-shell", label: "Shiny Scallop Shell", coins: 3 },
  { kind: "sea-glass-star", label: "Sea-Glass Star", coins: 4 },
  { kind: "sand-dollar", label: "Sunlit Sand Dollar", coins: 5 },
  { kind: "clover-pebble", label: "Lucky Clover Pebble", coins: 1 },
];

const SWING_PUMP_CHIMES: readonly SoundCue[] = [
  "chime-red", "chime-yellow", "chime-green", "chime-blue",
];

/** True when a playground prop kind accepts direct player interaction. */
export function isInteractivePlaygroundKind(
  kind: PlaygroundPropKind,
): kind is InteractivePlaygroundKind {
  return (
    kind === "swing" || kind === "slide" || kind === "seesaw" ||
    kind === "sandbox" || kind === "binoculars"
  );
}

/** Prompt verb shown over an interactive playground prop. */
export function playgroundPromptLabel(kind: InteractivePlaygroundKind): string {
  if (kind === "swing") return "Swing";
  if (kind === "slide") return "Slide";
  if (kind === "seesaw") return "Seesaw";
  if (kind === "sandbox") return "Dig";
  return "Peek";
}

/** Pure C1-smooth periodic wave in [-1, 1] using quadratic arches only (zero trig). */
export function smoothWave(tick: number, period: number): number {
  if (period <= 0) return 0;
  const half = period / 2;
  const phase = ((tick % period) + period) % period;
  const positive = phase < half;
  const u = (positive ? phase : phase - half) / half;
  const arch = 4 * u * (1 - u);
  return positive ? arch : -arch;
}

function smoothstep(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

/** Computes animated swing-seat world position and pendulum lift from tick and amplitude. */
export function swingSeatPose(
  prop: Pick<PlaygroundPropDef, "x" | "y">,
  tick: number,
  amplitude: number,
): SwingSeatPose {
  const amp = Math.max(0, Math.min(1, amplitude));
  const wave = smoothWave(tick, SWING_PERIOD);
  const lift = 10 + 26 * amp * wave * wave;
  return {
    seatX: prop.x + 14 * amp * wave,
    seatY: prop.y - 6 + 12 * amp * wave - lift,
    lift,
    swayNorm: wave * amp,
    tiltNorm: wave * amp,
  };
}

/** Computes cheering spectator points beside the swing frame for Maddie and party friends. */
export function swingCheerSlots(
  prop: Pick<PlaygroundPropDef, "x" | "y">,
  party: readonly PartyMember[],
): { id: string; point: Point; facing: Direction }[] {
  const offsets: readonly { dx: number; dy: number; facing: Direction }[] = [
    { dx: -82, dy: 16, facing: "right" },
    { dx: 82, dy: 16, facing: "left" },
    { dx: -54, dy: 44, facing: "up" },
    { dx: 54, dy: 44, facing: "up" },
  ];
  const fallback: { dx: number; dy: number; facing: Direction } = {
    dx: -64, dy: 14, facing: "right",
  };
  return party.map((member, index) => {
    const slot = offsets[index % offsets.length] ?? fallback;
    return { id: member.id, point: { x: prop.x + slot.dx, y: prop.y + slot.dy },
      facing: slot.facing };
  });
}

/** Computes Fae's climb, crest, swoosh, and landing-hop pose along the coral park slide. */
export function slideRiderPose(
  prop: Pick<PlaygroundPropDef, "x" | "y">,
  tick: number,
  duration = SLIDE_DURATION,
): SlideRiderPose {
  const climbEnd = Math.floor(duration * 0.36);
  const crestEnd = Math.floor(duration * 0.46);
  const swooshEnd = Math.floor(duration * 0.84);
  const t = Math.max(0, Math.min(duration, tick));

  if (t < climbEnd) {
    const u = climbEnd > 0 ? t / climbEnd : 1;
    const hop = 4 * ((u * 3) % 1) * (1 - ((u * 3) % 1)) * 5;
    return { x: prop.x - 32 + u * 16, y: prop.y + 8 - u * 44, lift: u * 44 + hop,
      phase: "climb", pose: "walk", landingBurst: false };
  }
  if (t < crestEnd) {
    return { x: prop.x - 16, y: prop.y - 38, lift: 46,
      phase: "crest", pose: "cheer", landingBurst: false };
  }
  if (t < swooshEnd) {
    const u = (t - crestEnd) / Math.max(1, swooshEnd - crestEnd);
    const accel = u * u;
    return { x: prop.x - 16 + u * 54, y: prop.y - 38 + accel * 48,
      lift: Math.max(0, 44 * (1 - accel)), phase: "swoosh", pose: "sit", landingBurst: false };
  }
  const u = Math.min(1, (t - swooshEnd) / Math.max(1, duration - swooshEnd));
  return { x: prop.x + 38 + u * 12, y: prop.y + 10 + u * 6, lift: 4 * u * (1 - u) * 14,
    phase: "land", pose: "cheer", landingBurst: t >= swooshEnd && t <= swooshEnd + 10 };
}

/** Picks which party companion hops onto the opposite end of the seesaw. */
export function pickSeesawPartner(
  party: readonly PartyMember[],
  seedTick: number,
): PartyMember | undefined {
  if (party.length === 0) return undefined;
  const eligible = ["maddie", "sue", "jordan"]
    .map((id) => party.find((member) => member.id === id))
    .filter((member): member is PartyMember => member !== undefined);
  const pool = eligible.length > 0 ? eligible : party;
  return pool[Math.abs(seedTick) % pool.length] ?? pool[0];
}

/** Computes seesaw plank tilt, Fae's seat position, and companion hop/seat position. */
export function seesawPose(
  prop: Pick<PlaygroundPropDef, "x" | "y">,
  activity: Pick<SeesawActivity, "tick" | "faeSide" | "partnerStart" | "tilt">,
): SeesawPose {
  const faeSign = activity.faeSide === "left" ? -1 : 1;
  const partnerSign = -faeSign;
  const tilt = Math.max(-1, Math.min(1, activity.tilt));
  const faeX = prop.x + faeSign * SEESAW_SEAT_OFFSET_X;
  const faeLift = 22 - faeSign * tilt * 18;
  const targetPartnerX = prop.x + partnerSign * SEESAW_SEAT_OFFSET_X;
  const targetPartnerLift = 30 - partnerSign * tilt * 20;

  if (activity.tick < SEESAW_HOP_TICKS) {
    const u = smoothstep(activity.tick / SEESAW_HOP_TICKS);
    return {
      tilt, faeX, faeY: prop.y + 2, faeLift,
      partnerX: activity.partnerStart.x + (targetPartnerX - activity.partnerStart.x) * u,
      partnerY: activity.partnerStart.y + (prop.y + 2 - activity.partnerStart.y) * u,
      partnerLift: targetPartnerLift * u + 4 * u * (1 - u) * 32,
      partnerHopping: true,
    };
  }
  return {
    tilt, faeX, faeY: prop.y + 2, faeLift,
    partnerX: targetPartnerX, partnerY: prop.y + 2, partnerLift: targetPartnerLift,
    partnerHopping: false,
  };
}

/** Seeded deterministic sandbox treasure table (zero Math.random). */
export function sandboxTreasureRoll(
  rngRoll: number,
  propId: string,
  digIndex: number,
): SandboxFindSpec {
  let hash = 2166136261;
  for (let i = 0; i < propId.length; i += 1) {
    hash ^= propId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  if (digIndex < 3) {
    return SANDBOX_TREASURES[((hash >>> 0) % 3 + digIndex) % 3] ??
      { kind: "scallop-shell", label: "Shiny Scallop Shell", coins: 3 };
  }
  const coins = digIndex < SANDBOX_MAX_PAID_DIGS ? (rngRoll >= 0.65 ? 2 : 1) : 0;
  return { kind: "clover-pebble", label: "Lucky Clover Pebble", coins };
}

/** Computes smooth scenic camera sweep focus & zoom for brass vista binoculars. */
export function binocularsVistaCamera(
  activity: Pick<BinocularsActivity, "tick" | "sweepTicks" | "vistaTarget" | "vistaLabel">,
  playerPos: Point,
  reducedMotion: boolean,
): VistaCameraState {
  const total = Math.max(30, activity.sweepTicks);
  const t = Math.max(0, Math.min(total, activity.tick));
  const progress = t / total;
  if (reducedMotion) {
    return {
      point: { x: activity.vistaTarget.x, y: activity.vistaTarget.y },
      zoom: 1, progress, label: activity.vistaLabel,
    };
  }
  const glideInEnd = Math.floor(total * 0.25);
  const holdEnd = Math.floor(total * 0.78);
  let blend: number;
  let panX = 0;
  if (t < glideInEnd) blend = smoothstep(t / Math.max(1, glideInEnd));
  else if (t <= holdEnd) {
    blend = 1;
    panX = smoothWave(t - glideInEnd, Math.max(1, holdEnd - glideInEnd)) * 44;
  } else blend = 1 - smoothstep((t - holdEnd) / Math.max(1, total - holdEnd));

  return {
    point: {
      x: playerPos.x + (activity.vistaTarget.x - playerPos.x) * blend + panX,
      y: playerPos.y + (activity.vistaTarget.y - playerPos.y) * blend,
    },
    zoom: 1 - 0.08 * blend,
    progress,
    label: activity.vistaLabel,
  };
}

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
