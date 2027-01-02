import type { Stage } from "../scene/stage.js";
import type { Area, Point } from "../core";
import { AWAKE, napLift, stepNap } from "../motion/cat-nap";
import { snoring } from "../wool/bedding.js";
import type { ActorFrame } from "./actor-info";
import type { Ground } from "./step-back";

/** Where Maddie is drawn while she has other plans than following Fae, in metres. */
export type Napping = {
  x: number; y: number; z: number; asleep: boolean;
  /** How far she went since the last frame, for her legs and her nose. */
  step: Ground;
};
export type CatBed = {
  /** `heels` is where she would be if she came along. */
  update: (frame: ActorFrame, heels: Ground | null) => Napping | null;
};

/** How near a way out, in authored pixels, Fae has to be to be leaving by it. */
const DOORSTEP = 75;

/** The bed a cat may curl up in, where the area has one. */
export function createCatBed(area: Area, stage: Stage): CatBed | null {
  const bed = stage.marks.get("cat_bed");
  if (bed === undefined) return null;
  const doors: Point[] = area.triggers.map(({ polygon }) => ({
    x: polygon.reduce((sum, [x]) => sum + x, 0) / polygon.length,
    y: polygon.reduce((sum, [, y]) => sum + y, 0) / polygon.length,
  }));
  const snore = snoring(stage.scene, 0.7);
  let nap = AWAKE; let last: Ground | null = null;
  return {
    update: (frame, heels) => {
      const { state, previous, waking, reducedMotion, dt } = frame;
      if (heels === null || waking !== null || state.cutscene || previous === undefined) {
        nap = AWAKE; last = null; snore(false, [0, 0, 0], 0); return null;
      }
      const { player } = state;
      nap = stepNap(nap, {
        asked: state.dialogue?.knot === "cat_bed",
        busy: state.dialogue !== null || player.x !== previous.player.x ||
          player.y !== previous.player.y,
        leaving: state.transition !== null || doors.some((door) =>
          Math.hypot(door.x - player.x, door.y - player.y) < DOORSTEP),
        far: Math.hypot(bed.x - heels.x, bed.z - heels.z),
      }, dt, reducedMotion);
      snore(nap.phase === "asleep", [bed.x - 0.1, 0.75, bed.z],
        reducedMotion ? 1 : frame.seconds);
      if (nap.phase === "along") { last = null; return null; }
      const x = heels.x + (bed.x - heels.x) * nap.way;
      const z = heels.z + (bed.z - heels.z) * nap.way;
      const step = last === null ? { x: 0, z: 0 } : { x: x - last.x, z: z - last.z };
      last = { x, z };
      return { x, y: napLift(nap.way), z, asleep: nap.phase === "asleep", step };
    },
  };
}
