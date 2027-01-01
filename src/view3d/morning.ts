import type { Object3D } from "three";
import type { Area, Point } from "../core";
import { ALL_OUT, inBed, risen, type InBed } from "../motion/waking-up";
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
};

/** The morning after the dream finds Fae where she fell asleep, Maddie curled up against her. */
export function createMorning(
  parent: Object3D, area: Area, onStage: (x: number, y: number) => { x: number; z: number },
): Morning | null {
  if (area.id !== "bedroom") return null;
  const bed = onStage(BED.x, BED.y); const bedding = beddingOn(groupAt(parent, bed.x, bed.z));
  let pyjamas = false; let asleep = false; let woken = 0; let out: number | null = null;
  return {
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
      bedding(asleep, risen(woken), reducedMotion ? 0 : seconds);
    },
  };
}
