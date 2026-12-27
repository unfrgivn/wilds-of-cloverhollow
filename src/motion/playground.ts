import {
  binocularsVistaCamera,
  blendPose,
  copyPose,
  createRiderPose,
  mapToRide,
  plankAngle,
  rideToMap,
  SEESAW_REST_TILT,
  seesawPlank,
  seesawRiderPose,
  SLIDE,
  slidePose,
  stand,
  swingAngle,
  swingCheerSlots,
  swingPose,
  SWING,
  type Area,
  type Direction,
  type PlaygroundPropDef,
  type Point,
  type RiderPose,
  type State,
  type VistaCameraState,
} from "../core";

export type PlaygroundRenderInfo = {
  propCount: number;
  activeKind: NonNullable<State["playground"]>["active"] extends infer A
    ? A extends { kind: infer K } ? K | null : null
    : null;
  activePropId: string | null;
  pumps: number;
  bounces: number;
  partnerId: string | null;
  vistaLabel: string | null;
};

export type PlaygroundActorOverride = {
  x: number;
  y: number;
  lift: number;
  facing: Direction;
  pose: "sit" | "cheer" | "walk";
  /** Exactly how the body is placed, in metres from `prop` and turned to the world. */
  rider: RiderPose | null;
  prop: Point;
};

export type PlaygroundEntityOverrides = {
  fae: PlaygroundActorOverride | null;
  party: ReadonlyMap<string, PlaygroundActorOverride>;
  /** The swing seat's angle forward, or the plank's turn, by prop id. */
  moving: ReadonlyMap<string, number>;
  /** Where the camera should rest to show the whole ride, or null to follow Fae. */
  focus: Point | null;
};

const LEAVE_SECONDS = 0.45;
const FRONT: Record<Direction, number> = { down: 0, right: 1.5708, up: 3.14159, left: -1.5708 };

function turn(spot: { x: number; z: number }, yaw: number): void {
  const x = spot.x, z = spot.z, c = Math.cos(yaw), s = Math.sin(yaw);
  spot.x = x * c + z * s; spot.z = z * c - x * s;
}
function turnPose(pose: RiderPose, yaw: number): void {
  if (yaw === 0) return;
  turn(pose.hip, yaw); turn(pose.footA, yaw); turn(pose.footB, yaw);
  turn(pose.handA, yaw); turn(pose.handB, yaw); pose.yaw += yaw;
}

type Rider = {
  over: PlaygroundActorOverride; live: RiderPose; from: RiderPose; to: RiderPose;
  /** Seconds since stepping off, or null while still riding. */
  left: number | null;
};

/**
 * Turns the ride's ticks into bodies and moving parts, smoothly between ticks, and sees a
 * rider off the ride once the rules have let go of them. Keeps its poses from frame to frame.
 */
export function createRideMotion() {
  const riders = new Map<string, Rider>();
  const moving = new Map<string, number>();
  const party = new Map<string, PlaygroundActorOverride>();
  const out: PlaygroundEntityOverrides = { fae: null, party, moving, focus: null };
  let areaId = "";
  let empty: { id: string; clock: number; swing: number } | null = null;

  const riderFor = (id: string, prop: Point): Rider => {
    let rider = riders.get(id);
    if (rider === undefined) {
      const live = createRiderPose();
      rider = {
        live, from: createRiderPose(), to: createRiderPose(), left: null,
        over: {
          x: 0, y: 0, lift: 0, facing: "down", pose: "sit", rider: live, prop,
        },
      };
      riders.set(id, rider);
    }
    rider.left = null; rider.over.prop = prop;
    return rider;
  };
  const show = (id: string, rider: Rider, facing: Direction): void => {
    // Poses are already turned to the world by now.
    const { over, live } = rider, at = rideToMap(over.prop, live.hip.x, live.hip.z);
    over.x = at.x; over.y = at.y; over.facing = facing;
    over.pose = live.sat > 0.5 ? "sit" : "walk";
    if (id === "fae") out.fae = over;
    else party.set(id, over);
  };

  const ride = (
    area: Area, previous: State | undefined, state: State, alpha: number, reduced: boolean,
  ): string | null => {
    const active = state.playground?.active;
    const prop = area.playground?.find((item) => item.id === active?.propId);
    if (active === undefined || prop === undefined) return null;
    const last = previous?.playground?.active;
    const same = last?.propId === active.propId ? last : undefined;
    // Drawn between the previous tick and this one.
    const clock = same === undefined ? active.tick : same.tick + (active.tick - same.tick) * alpha;

    if (active.kind === "swing") {
      const was = same?.kind === "swing" ? same.swing : active.swing;
      const swing = was + (active.swing - was) * alpha;
      const rider = riderFor("fae", prop);
      swingPose(rider.live, mapToRide(prop, active.from, SWING.yaw), clock, swing, reduced);
      turnPose(rider.live, SWING.yaw);
      show("fae", rider, "down");
      moving.set(prop.id, swingAngle(clock, swing, reduced));
      empty = { id: prop.id, clock, swing };
    } else if (active.kind === "slide") {
      const rider = riderFor("fae", prop);
      const from = mapToRide(prop, active.from, SLIDE.yaw);
      slidePose(rider.live, from, clock, active.walkTicks, reduced);
      turnPose(rider.live, SLIDE.yaw);
      show("fae", rider, "right");
    } else if (active.kind === "seesaw") {
      const was = same?.kind === "seesaw" ? same.swing : active.swing;
      const swing = was + (active.swing - was) * alpha;
      // Both ends of the plank in the picture, leaning a little to Fae's.
      const sign = active.faeSide === "left" ? -1 : 1;
      out.focus = { x: prop.x + sign * 12, y: prop.y };
      const fae = riderFor("fae", prop);
      seesawRiderPose(
        fae.live, sign, sign, 0, mapToRide(prop, active.from), clock, swing, reduced,
      );
      show("fae", fae, sign < 0 ? "right" : "left");
      if (state.party.some((member) => member.id === active.partnerId)) {
        const friend = riderFor(active.partnerId, prop);
        seesawRiderPose(
          friend.live, -sign, sign, 1, mapToRide(prop, active.partnerStart), clock, swing,
          reduced,
        );
        show(active.partnerId, friend, sign < 0 ? "left" : "right");
      }
      moving.set(prop.id, seesawPlank(clock, sign, reduced ? Math.min(0.4, swing) : swing));
    } else if (active.kind === "sandbox") {
      const celebrating = active.tick >= 16;
      const u = (active.tick - 16) / 20;
      out.fae = {
        x: state.player.x, y: state.player.y,
        lift: !reduced && celebrating ? Math.max(0, 40 * u * (1 - u)) : 0,
        facing: state.facing, pose: celebrating ? "cheer" : "sit", rider: null, prop,
      };
    }
    return prop.id;
  };

  const cheer = (area: Area, state: State, reduced: boolean): void => {
    const active = state.playground?.active;
    const prop = area.playground?.find((item) => item.id === active?.propId);
    if (active?.kind !== "swing" || prop === undefined) return;
    const age = active.lastPumpTick >= 0 ? state.tick - active.lastPumpTick : 999;
    const hop = !reduced && age >= 0 && age < 16 ? 56 * (age / 16) * (1 - age / 16) : 0;
    for (const slot of swingCheerSlots(prop, state.party)) {
      const member = state.party.find((item) => item.id === slot.id);
      if (member === undefined) continue;
      party.set(member.id, {
        x: member.x, y: member.y, lift: hop, facing: slot.facing, pose: "cheer", rider: null,
        prop,
      });
    }
  };

  /** Hops whoever just left from where they were to where the rules have put them. */
  const seeOff = (state: State, dt: number): void => {
    const riding = state.playground?.active !== undefined;
    for (const [id, rider] of riders) {
      const member = id === "fae" ? undefined : state.party.find((item) => item.id === id);
      const spot = id === "fae" ? state.player : member;
      if (riding && (id === "fae" ? out.fae !== null : party.has(id))) continue;
      if (spot === undefined || riding || (id === "fae" && state.motion.moving)) {
        riders.delete(id); continue;
      }
      if (rider.left === null) { copyPose(rider.from, rider.live); rider.left = 0; }
      rider.left += dt;
      if (rider.left >= LEAVE_SECONDS) { riders.delete(id); continue; }
      const facing = id === "fae" ? state.facing : member?.facing ?? "down";
      const at = mapToRide(rider.over.prop, spot);
      stand(rider.to, at.x, at.z, FRONT[facing]);
      // No hop if the ride already stood her where she is going.
      const a = rider.from.hip, b = rider.to.hip, far = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      blendPose(rider.live, rider.from, rider.to, rider.left / LEAVE_SECONDS,
        -0.3 * Math.min(1, far * 2));
      show(id, rider, facing);
    }
  };

  /** An empty seat swings itself out; an empty plank settles. */
  const settle = (area: Area, busy: string | null, dt: number): void => {
    for (const prop of area.playground ?? []) {
      if (prop.id === busy) continue;
      if (prop.kind === "seesaw") {
        const rest = plankAngle(SEESAW_REST_TILT), now = moving.get(prop.id) ?? rest;
        moving.set(prop.id, now + (rest - now) * (1 - Math.exp(-dt * 6)));
      } else if (prop.kind === "swing") {
        if (empty?.id !== prop.id) { moving.set(prop.id, 0); continue; }
        empty.clock += dt * 60; empty.swing *= Math.exp(-dt * 2.5);
        moving.set(prop.id, swingAngle(empty.clock, empty.swing));
      }
    }
  };

  return {
    update(
      area: Area, previous: State | undefined, state: State, alpha: number, dt: number,
      reducedMotion: boolean,
    ): PlaygroundEntityOverrides {
      if (area.id !== areaId) { areaId = area.id; riders.clear(); moving.clear(); empty = null; }
      out.fae = null; out.focus = null; party.clear();
      const busy = ride(area, previous, state, alpha, reducedMotion);
      cheer(area, state, reducedMotion);
      seeOff(state, dt);
      settle(area, busy, dt);
      return out;
    },
  };
}

/** Evaluates active binocular vista camera focus & zoom, or null when not peeking. */
export function resolvePlaygroundVista(
  state: State,
  playerPos: Point,
  reducedMotion: boolean,
): VistaCameraState | null {
  const active = state.playground?.active;
  if (active === undefined || active.kind !== "binoculars") return null;
  return binocularsVistaCamera(active, playerPos, reducedMotion);
}

/** Pure diagnostic snapshot of active playground props and ride state. */
export function playgroundRenderInfo(area: Area | undefined, state: State): PlaygroundRenderInfo {
  const active = state.playground?.active;
  return {
    propCount: area?.playground?.length ?? 0,
    activeKind: active?.kind ?? null,
    activePropId: active?.propId ?? null,
    pumps: active?.kind === "swing" ? active.pumps : 0,
    bounces: active?.kind === "seesaw" ? active.bounces : 0,
    partnerId: active?.kind === "seesaw" ? active.partnerId : null,
    vistaLabel: active?.kind === "binoculars" ? active.vistaLabel : null,
  };
}
