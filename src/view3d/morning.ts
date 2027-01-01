import type { Object3D } from "three";
import type { Area, Point, World } from "../core";
import { ALL_OUT, inBed, MOM_LEAVES, momLeaving, risen, type InBed } from "../motion/waking-up";
import { beddingOn } from "../wool/bedding.js";
import type { ActorFrame } from "./actor-info";
import { groupAt } from "./parts";

/** The middle of Fae's bed, and what to look at while she is in it, in area pixels. */
const BED = { x: 303, y: 331 }; const LOOK = { x: 385, y: 275 };

/** Waking from the dream: still in bed, or hopping out of it `out` seconds ago. */
export type Waking = {
  bed: { x: number; z: number }; fae: InBed; up: number; out: number | null;
};
export type Morning = {
  update: (frame: ActorFrame) => void; now: () => Waking | null;
  /** She stays in her pyjamas until she leaves the room. */
  pyjamas: () => boolean;
  watching: () => Point | null;
  /** Mom on her way out to the kitchen, in area pixels. */
  momAt: () => Point | null;
};

/** The morning after the dream finds Fae where she fell asleep, Maddie curled up against her. */
export function createMorning(
  world: World, parent: Object3D, area: Area,
  onStage: (x: number, y: number) => { x: number; z: number },
): Morning | null {
  if (area.id !== "bedroom") return null;
  const bed = onStage(BED.x, BED.y); const bedding = beddingOn(groupAt(parent, bed.x, bed.z));
  let pyjamas = false; let asleep = false; let woken = 0; let out: number | null = null;
  const door = parent.getObjectByName("bedroom-door");
  const mom = area.npcs.find(({ id }) => id === "mom");
  let upstairs = false; let leaving: number | null = null;
  return {
    momAt: () => leaving === null || mom === undefined
      ? null : { x: mom.point.x, y: mom.point.y - momLeaving(leaving).gone },
    pyjamas: () => pyjamas,
    now: () => asleep || out !== null
      ? { bed, fae: inBed(risen(woken)), up: risen(woken), out } : null,
    watching: () => asleep ? LOOK : null,
    update: ({ state, previous, dt, seconds, reducedMotion }) => {
      if (state.dialogue?.abed === true) {
        asleep = true; pyjamas = true; woken = 0; out = null;
      } else if (previous === undefined) { asleep = false; pyjamas = false; out = null; }
      // She sits up at the first thing she says herself.
      if (asleep && (woken > 0 || state.dialogue?.speaker === "Fae")) {
        woken += reducedMotion ? Infinity : dt;
      }
      if (asleep && state.dialogue === null) { asleep = false; out = reducedMotion ? null : 0; }
      else if (out !== null) { out += dt; if (out >= ALL_OUT) out = null; }
      const here = world.storyVariable(state.ink, "mom_upstairs") === true;
      if (here || previous === undefined || reducedMotion) leaving = null;
      else if (upstairs) leaving = 0;
      else if (leaving !== null) { leaving += dt; if (leaving >= MOM_LEAVES) leaving = null; }
      upstairs = here;
      const open = leaving === null ? 0 : momLeaving(leaving).open;
      if (door !== undefined) door.rotation.y = -1.7 * open;
      bedding(asleep, risen(woken), reducedMotion ? 0 : seconds);
    },
  };
}
