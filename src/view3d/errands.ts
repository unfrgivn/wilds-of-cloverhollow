import { Group, Vector3 } from "three";
import { areaPoint, type Stage } from "../scene/stage.js";
import type { Area, Point, State, World } from "../core";
import { errandPose, errandSeconds, runSeconds, type ErrandWay } from "../motion/errand";
import { prize, type PrizeKind } from "../wool/prizes.js";
import type { ActorFrame } from "./actor-info";
import { createSplash } from "./splash";

type Errand = {
  who: string; way: ErrandWay; brings: PrizeKind;
  /** The story variable that is set as the animal comes back. */
  gone: string;
  /** From the thing's mark to the very spot, across and nearer the camera, in metres. */
  spot: readonly [number, number];
  /** How far short of the spot the run ends, and how high a climb goes. */
  short: number; height: number;
  /** The side it comes back on, where the nearest one to it is hidden from us. */
  side?: 1 | -1;
};
const DIVE = { who: "pond-pup", way: "dive", height: 0 } as const;
const HOLE = {
  who: "ribbon-bunny", way: "burrow", spot: [0, 0.3], short: 0.8, height: 0.12,
} as const;
/** By the interactable a line is tagged with. */
const ERRANDS: Readonly<Record<string, Errand>> = {
  pond: { ...DIVE, brings: "tin", gone: "pond_tin", spot: [0, 0], short: 1.5 },
  "bay-gem": { ...DIVE, brings: "aqua", gone: "gem_bay", spot: [0, 0.1], short: 1.15,
    side: 1 },
  "crystal-spring": { ...DIVE, brings: "pouch", gone: "cavern_spring_found", spot: [0, 0],
    short: 1.5 },
  "trail-gem": { ...HOLE, brings: "citrine", gone: "gem_trail" },
  "hills-gem": { ...HOLE, brings: "clover", gone: "gem_hills" },
  "lookout-cache": { who: "acorn-squirrel", way: "behind", brings: "tin",
    gone: "lookout_cache_found", spot: [0, -0.75], short: 1, height: 0, side: 1 },
  knothole: { who: "acorn-squirrel", way: "climb", brings: "acorn", gone: "acorn_found",
    spot: [0, 0], short: 0.35, height: 2.05 },
  "woods-gem": { who: "acorn-squirrel", way: "climb", brings: "amber", gone: "gem_woods",
    spot: [0, 0.5], short: 0.3, height: 1.6 },
};

/** Seconds for the prize to pass from mouth to hand, and until it has been put away. */
const GIVE = 0.4; const HELD_SECONDS = 1.9;
/** Prizes are drawn this much larger than life, to be seen at all. */
const BIG = 1.4; const CARRIED = 0.95;

/** Where an animal on an errand is drawn, in metres. */
export type OnErrand = {
  id: string; x: number; y: number; z: number; pitch: number; size: number; hidden: boolean;
  /** The way it is going, for its legs and its nose. */
  heading: { x: number; z: number };
};
/** Fae's arm with the prize: how far up it is, and which arm. */
export type Holding = { up: number; left: boolean };
export type Errands = {
  update: (frame: ActorFrame, fae: Ground) => OnErrand | null;
  /** Carries what was fetched, once everybody has been drawn. */
  carry: (frame: ActorFrame, hand: (out: Vector3, left: boolean) => Vector3) => void;
  holding: () => Holding | null;
  /** Where the prize is, once it is hers. */
  held: () => Vector3 | null;
  /** Where it has gone, and how high up that is. */
  watching: () => { at: Point; lift: number } | null;
  info: () => { id: string; way: "out" | "home" } | null;
  /** Where somebody at `at` stands so as not to be in the way. */
  makeRoom: (id: string, at: Ground) => Ground;
};
const show = new Vector3();
const smooth = (t: number): number => {
  const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u);
};
/** From nothing to all of the way, over the last of the time it is held. */
const putAway = (shown: number): number => smooth((shown - HELD_SECONDS) / 0.35 + 1);
type Ground = { x: number; z: number };
type Trip = {
  errand: Errand; to: { x: number; z: number }; held: Group; way: "out" | "home";
  t: number; metres: number; shown: number; from: Vector3; splashed: boolean;
  /** Where she is drawn. */
  fae: Ground;
  /** Seconds since it gave Fae the thing and set off for its own place. */
  settling: number;
  /** Everybody has read on and may be walking off: no more posing, and hurry. */
  late: boolean;
  /** Which side of the thing it came from: the others stand on the other. */
  side: number;
};
/** Half as wide as the way in is kept clear, in metres. */
const CLEAR = 1.3;

export function createErrands(
  world: World, area: Area, stage: Stage, onStage: (x: number, y: number) => Ground,
): Errands {
  let trip: Trip | null = null; let sent: string | undefined; let at: OnErrand | null = null;
  const wet = createSplash(stage.scene, "#bfeef2", true);
  const dry = createSplash(stage.scene, "#8a6238", false);
  const end = (): void => {
    if (trip !== null) stage.scene.remove(trip.held);
    trip = null; at = null;
  };
  const begin = (state: State): void => {
    const id = state.dialogue?.errand; const fresh = id !== sent; sent = id;
    if (id === undefined || !fresh || trip !== null) return;
    const errand = ERRANDS[id]; const mark = stage.marks.get(id);
    if (errand === undefined || mark === undefined) return;
    const held = new Group(); prize(held, errand.brings); held.visible = false;
    stage.scene.add(held);
    const to = { x: mark.x + errand.spot[0], z: mark.z + errand.spot[1] };
    trip = { errand, to, held, way: "out", t: 0, metres: 0, shown: 0, from: new Vector3(),
      splashed: false, settling: 0, side: 0, fae: to, late: false };
  };

  return {
    info: () => trip === null ? null : { id: trip.errand.who, way: trip.way },
    watching: () => {
      if (at === null || trip === null || trip.late) return null;
      // Then the prize comes to Fae, wherever she stepped aside to.
      const { to } = trip;
      return trip.way === "home" && trip.t < runSeconds(trip.metres)
        ? { at: areaPoint(area, trip.fae.x, trip.fae.z), lift: 0 }
        : { at: areaPoint(area, to.x, to.z), lift: trip.errand.height * 0.45 };
    },
    holding: () => trip === null || trip.settling === 0 || trip.late ||
      trip.shown >= HELD_SECONDS ? null
      : { up: smooth(trip.shown / GIVE) * (1 - putAway(trip.shown)), left: trip.side > 0 },
    held: () => trip === null || trip.settling === 0 || !trip.held.visible
      ? null : trip.held.position,
    makeRoom: (id, spot) => {
      if (trip === null || trip.side === 0 || trip.late) return spot;
      const { to, side } = trip; const off = spot.x - to.x;
      const clear = Math.max(CLEAR, trip.errand.short + 0.25);
      if (Math.abs(off) > clear || Math.abs(spot.z - to.z) > 3.4) return spot;
      const way = id === "fae" ? -side : Math.sign(off) || side;
      return { x: to.x + way * clear, z: spot.z + (id === "fae" ? 0.2 : 0.5) };
    },
    update: ({ state, previous, dt: passed, reducedMotion }, fae) => {
      wet.update(passed); dry.update(passed);
      if (previous === undefined || reducedMotion) end();
      if (reducedMotion) { sent = state.dialogue?.errand; return null; }
      begin(state); if (trip === null) return null;
      trip.late = state.dialogue === null; const dt = passed * (trip.late ? 2.5 : 1);
      const { errand, to } = trip; const friend = state.party.find(({ id }) => id === errand.who);
      if (friend === undefined) { end(); return null; }
      const place = onStage(friend.x, friend.y); trip.fae = { x: fae.x, z: fae.z };
      if (trip.side === 0) trip.side = errand.side ?? (place.x < to.x ? -1 : 1);
      // It brings the thing to Fae first, and then goes back to where it was.
      const beside = { x: fae.x + trip.side * 0.55, z: fae.z + 0.8 };
      const home = trip.way === "out" ? place : beside;
      const gap = Math.max(0.01, Math.hypot(to.x - home.x, to.z - home.z));
      const across = { x: (to.x - home.x) / gap, z: (to.z - home.z) / gap };
      // Up a trunk and down a hole they go in from the front.
      const front = errand.way === "climb" || errand.way === "burrow";
      const foot = front ? { x: to.x, z: to.z + errand.short }
        : { x: to.x - across.x * errand.short, z: to.z - across.z * errand.short };
      const run = Math.hypot(foot.x - home.x, foot.z - home.z);
      if (trip.metres === 0) trip.metres = run;
      const long = errandSeconds(errand.way, trip.metres);
      const found = world.storyVariable(state.ink, errand.gone) === true;
      if (trip.way === "out") {
        trip.t = Math.min(long, trip.t + dt);
        if (trip.t === long && (found || trip.late)) {
          trip.way = "home"; trip.metres = run; trip.splashed = false;
        }
      } else trip.t = Math.max(0, trip.t - dt);
      if (trip.way === "home" && trip.t === 0) {
        trip.settling += dt; const dx = place.x - beside.x; const dz = place.z - beside.z;
        const metres = Math.hypot(dx, dz) || 1; const wait = trip.settling - HELD_SECONDS;
        const u = Math.max(0, Math.min(1, wait / runSeconds(metres)));
        if (u === 1) { end(); return null; }
        const heading = u > 0 ? { x: dx / metres, z: dz / metres } : { x: 0, z: 0 };
        at = { id: errand.who, x: beside.x + dx * u, y: 0, z: beside.z + dz * u, pitch: 0, size: 1,
          hidden: false, heading };
        return at;
      }
      const pose = errandPose(errand.way, trip.t, trip.metres, errand.height);
      const x = home.x + (foot.x - home.x) * pose.along + (to.x - foot.x) * pose.into;
      const z = home.z + (foot.z - home.z) * pose.along + (to.z - foot.z) * pose.into;
      const back = trip.way === "home" ? -1 : 1; const inside = pose.into > 0;
      const dx = inside ? to.x - foot.x : foot.x - home.x;
      const dz = inside ? to.z - foot.z : foot.z - home.z; const size = Math.hypot(dx, dz) || 1;
      const under = errand.way === "dive" ? pose.into > 0.95 : pose.into > 0.6;
      if (under === (trip.way === "out") && !trip.splashed) {
        trip.splashed = true;
        if (errand.way === "dive") wet.at(to.x, 0.1, to.z);
        if (errand.way === "burrow") dry.at(to.x, 0.15, to.z + 0.3);
      }
      at = { id: errand.who, x, y: pose.lift, z, size: pose.size, hidden: pose.hidden,
        pitch: errand.way === "climb" ? pose.pitch : pose.pitch * back,
        heading: { x: (dx / size) * back, z: (dz / size) * back } };
      return at;
    },
    carry: ({ dt }, hand) => {
      if (trip === null || trip.way === "out") return;
      const { held, from } = trip;
      if (at !== null && trip.settling === 0) {
        // In its mouth, up where everybody can see.
        held.visible = !at.hidden; held.scale.setScalar(at.size * CARRIED);
        held.position.set(at.x + at.heading.x * 0.42, at.y + 0.34,
          at.z + at.heading.z * 0.42 + 0.12);
        from.copy(held.position); return;
      }
      trip.shown += dt; held.visible = trip.shown < HELD_SECONDS;
      hand(show, trip.side > 0); show.y += 0.2;
      held.position.copy(from).lerp(show, smooth(trip.shown / GIVE));
      held.scale.setScalar((CARRIED + (BIG - CARRIED) * smooth(trip.shown / GIVE)) *
        (1 - 0.9 * putAway(trip.shown))); held.rotation.y += dt * 1.6;
    },
  };
}
