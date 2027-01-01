import { areaPoint, type Stage } from "../scene/stage.js";
import { liftLine, vehicle, type Vehicle, type VehicleKind } from "../wool/vehicles.js";
import type { Area, Direction, Point, State } from "../core";
import type { BranchSwing, SwingSpot } from "../motion/branch-swing";
import { arriving, boarded, FAR, hopAboard, pulledAway, rowedOut } from "../motion/journey";

/** A place to step on or off something. `leave` heads off from `at`, which is in area pixels. */
type Berth = {
  kind: VehicleKind; at: Point; leave: readonly [number, number, number]; y?: number;
  /** The spawn it brings people to, and the areas it takes them to. */
  brings: string; bound: readonly string[]; mark?: string;
  /** It comes when somebody waits, instead of lying here. */
  called?: true;
};
const BUS = ["pass", "bay", "plaza"] as const;
const toStops = (home: string): string[] => BUS.filter((area) => area !== home);

const BERTHS: Readonly<Record<string, readonly Berth[]>> = {
  plaza: [{ kind: "bus", at: { x: 878, y: 868 }, leave: [-1, 0, 0], brings: "bus-stop",
    bound: toStops("plaza"), called: true }],
  bay: [
    { kind: "bus", at: { x: 355, y: 562 }, leave: [-1, 0, 0], brings: "bus-stop",
      bound: toStops("bay"), called: true },
    { kind: "boat", at: { x: 1462, y: 590 }, leave: [0.86, 0, -0.5], y: 0.02, brings: "boats",
      bound: ["island"], mark: "bay-boats" },
  ],
  island: [{ kind: "boat", at: { x: 480, y: 906 }, leave: [-0.7, 0, 0.71], y: 0.02,
    brings: "pier", bound: ["bay"], mark: "island-boat" }],
  pass: [
    { kind: "bus", at: { x: 900, y: 882 }, leave: [-1, 0, 0], brings: "bus",
      bound: toStops("pass"), called: true },
    { kind: "chair", at: { x: 470, y: 398 }, leave: [-0.1, 0.36, -0.93], brings: "ski-lift",
      bound: ["summit"], mark: "ski-lift" },
  ],
  summit: [{ kind: "chair", at: { x: 392, y: 868 }, leave: [-0.94, 0.16, 0.3], brings: "lift-top",
    bound: ["pass"], mark: "summit-lift" }],
  "starlight-nexus": [{ kind: "fireflies", at: { x: 1255, y: 825 }, leave: [0, 0.5, -0.2],
    brings: "", bound: ["mist"], called: true }],
  mist: [{ kind: "fireflies", at: { x: 1140, y: 765 }, leave: [0, 0.5, -0.2],
    brings: "root-return", bound: [], called: true }],
};
/** How near the stop, in area pixels, somebody asking brings the bus. */
const CALL = 170;
const MARK_AT: Readonly<Record<VehicleKind, number>> = {
  bus: 3.4, boat: 1.25, chair: 2.4, fireflies: 1.6,
};

/** A bus nobody has called waits this far down the road. */
const AWAY = FAR * 2;
/** Seconds for somebody to come loose from a ride they walk away from. */
const LOOSE = 0.25;

type Docked = {
  berth: Berth; ride: Vehicle; base: { x: number; y: number; z: number };
  yaw: number; facing: Direction; off: number;
};
/** `hold` runs from 1 to 0 once somebody walks off before the ride is in. */
type Trip = {
  dock: Docked; way: "out" | "in"; t: number; hold: number; from: Point;
  /** Only out to look at the water, and then back again. */
  outing?: true;
};
export type JourneyFrame = {
  state: State; seconds: number; dt: number; reducedMotion: boolean;
  /** The first picture of a visit, when everything is found where it belongs. */
  fresh: boolean;
};
export type Journeys = {
  /** Where everybody is while they are carried, or null while they walk. */
  update: (frame: JourneyFrame) => BranchSwing | null;
  /** What to look at meanwhile: the ride that is leaving, or Fae coming in. */
  watching: () => Point | null;
  /** Rides in the picture, and how many metres each is from its berth. */
  info: () => { kind: VehicleKind; off: number }[];
};

export function createJourneys(
  area: Area, stage: Stage, onStage: (x: number, y: number) => { x: number; z: number },
): Journeys {
  const docks = (BERTHS[area.id] ?? []).map((berth): Docked => {
    const ride = vehicle(berth.kind); const { x, z } = onStage(berth.at.x, berth.at.y);
    const base = { x, y: berth.y ?? 0, z }; const [dx, dy, dz] = berth.leave;
    // A bus and a boat point the way they go. Both ends of them look alike.
    const yaw = berth.kind === "bus" || berth.kind === "boat"
      ? Math.atan2(-dz * Math.sign(dx), Math.abs(dx)) : 0;
    ride.group.rotation.y = yaw; stage.scene.add(ride.group);
    if (berth.kind === "chair") {
      stage.scene.add(liftLine([0, 6, 14, 30].map((far) =>
        [base.x + dx * far, base.y + dy * far, base.z + dz * far])));
    }
    if (berth.mark !== undefined) {
      stage.marks.set(berth.mark, { x: base.x, y: base.y + MARK_AT[berth.kind], z: base.z });
    }
    const facing = Math.abs(dx) < 0.3 ? "down" : dx < 0 ? "left" : "right";
    return { berth, ride, base, yaw, facing, off: 0 };
  });
  let aboard: Point | null = null;
  let trip: Trip | null = null; let met: object | null = null;

  /** Somebody has just said they are off, or has just come in. */
  const begin = ({ dialogue, transition, player }: State): void => {
    const bound = dialogue?.travel; const sail = dialogue?.sail;
    if (sail !== undefined && trip === null) {
      const dock = docks.find(({ berth }) => berth.mark === sail);
      if (dock !== undefined) {
        trip = { dock, way: "out", t: 0, hold: 1, from: player, outing: true };
      }
    }
    if (bound !== undefined && trip === null) {
      const dock = docks.find(({ berth }) => berth.bound.includes(bound.area));
      if (dock !== undefined) trip = { dock, way: "out", t: 0, hold: 1, from: player };
    }
    if (transition?.phase !== "in" || transition.target === met) return;
    met = transition.target;
    const dock = docks.find(({ berth }) => berth.brings === transition.target.spawn);
    trip = dock === undefined ? null : { dock, way: "in", t: 0, hold: 1, from: player };
  };

  /** Moves the ride along. Returns the hop clock: seconds since the first one jumped. */
  const travel = (now: Trip, state: State, dt: number): number => {
    const { dock } = now; const count = state.party.length + 1;
    // The travel card holds everything at the first tick; come into sight once it lifts.
    if (state.transition?.phase !== "in" || state.transition.elapsed > 0) now.t += dt;
    if (now.way === "out") {
      // It waits for everybody, and everybody waits for it.
      if (dock.off > 0.4 && now.t < boarded(count)) now.t = 0;
      const gone = now.t - boarded(count);
      const away = now.outing === true ? rowedOut : pulledAway;
      dock.off = gone < 0 ? come(dock.off, dt) : away(gone);
      return now.t;
    }
    const { off, ashore, done } = arriving(now.t, count); dock.off = off;
    const moved = Math.hypot(state.player.x - now.from.x, state.player.y - now.from.y) > 2;
    if (moved || state.dialogue !== null || state.cutscene) now.hold -= dt / LOOSE;
    if (done || now.hold <= 0) trip = null;
    return ashore;
  };

  const seated = (now: Trip, clock: number, state: State): BranchSwing => {
    const { ride, yaw, facing } = now.dock; const { x, y, z } = ride.group.position;
    const c = Math.cos(yaw); const s = Math.sin(yaw);
    const place = (from: Point, turn: number): SwingSpot => {
      const [sx, sy, sz] = ride.seats[turn % ride.seats.length] ?? [0, 0, 0];
      const hop = hopAboard(clock, turn);
      const aboard = (now.way === "out" ? hop.on : 1 - hop.on) * now.hold;
      const ground = onStage(from.x, from.y);
      return {
        ...areaPoint(area, ground.x + (x + sx * c + sz * s - ground.x) * aboard,
          ground.z + (z - sx * s + sz * c - ground.z) * aboard),
        lift: Math.max(0, y + sy) * aboard + hop.lift * now.hold, lean: 0,
      };
    };
    return {
      fae: place(state.player, 0), seated: facing,
      party: new Map(state.party.map((member, i) => [member.id, place(member, i + 1)])),
    };
  };

  return {
    info: () => docks.filter(({ ride }) => ride.group.visible)
      .map(({ berth, off }) => ({ kind: berth.kind, off })),
    watching: () => trip === null ? null : trip.way === "out" && trip.outing !== true
      ? trip.dock.berth.at : aboard,
    update: ({ state, seconds, dt, reducedMotion, fresh }) => {
      if (fresh) for (const dock of docks) dock.off = dock.berth.called === true ? AWAY : 0;
      if (reducedMotion) trip = null; else begin(state);
      if (trip?.way === "out" && state.transition === null &&
        (trip.outing === true ? state.dialogue === null
          : state.dialogue?.travel === undefined)) trip = null;
      const now = trip; let carried: BranchSwing | null = null;
      for (const dock of docks) {
        const { berth, ride, base } = dock; const was = dock.off; let clock: number | null = null;
        if (now?.dock === dock) clock = travel(now, state, dt);
        else if (berth.called !== true || (berth.kind === "bus" && asked(berth, state))) {
          dock.off = reducedMotion ? 0 : come(dock.off, dt);
        } else dock.off = berth.kind === "bus" ? Math.min(AWAY, go(dock.off, dt)) : AWAY;
        const [dx, dy, dz] = berth.leave;
        ride.group.visible = dock.off < AWAY;
        ride.group.position.set(
          base.x + dx * dock.off, base.y + dy * dock.off, base.z + dz * dock.off);
        const pace = dt > 0 ? (dock.off - was) / dt * Math.sign(dx) : 0;
        ride.sway(seconds, Math.max(-8, Math.min(8, pace)));
        if (now !== null && clock !== null) carried = seated(now, clock, state);
      }
      aboard = carried?.fae ?? null;
      return carried;
    },
  };
}

/** Easing in to the berth, and setting off from it again with nobody aboard. */
const come = (off: number, dt: number): number =>
  Math.max(0, off - Math.max(1.2, off * 3.2) * dt);
const go = (off: number, dt: number): number => off + Math.max(1.5, off * 1.4) * dt;
const asked = ({ at }: Berth, { dialogue, player }: State): boolean =>
  dialogue !== null && dialogue.choices.length > 0 &&
  Math.hypot(player.x - at.x, player.y - at.y) < CALL;
