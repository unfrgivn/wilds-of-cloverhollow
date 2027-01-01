import { Group, type Object3D } from "three";
import { paintedTree } from "../scene/foliage.js";
import type { Area, State } from "../core";
import { calledBy } from "../motion/dawn";
import { bloomOn } from "../wool/bloom.js";
import type { ActorFrame } from "./actor-info";
import { groupAt } from "./parts";

/** How big the Ancient Tree stands beside an ordinary one. */
export const ELDER = 1.75;
/** Seconds from the first thread of gold to the last blossom. */
const LONG = 3.8;
/** The scribbles are off the bark before it starts. */
const AFTER = 1.5;
/** With less motion the thrown blossom hangs where it is this many seconds in. */
const STILL = 3;

export type Waking = {
  /** It is being shown to them, crown and all. */
  watched: () => boolean;
  /** How strongly it is calling Fae awake, 0 to 1. */
  calls: () => number;
  update: (frame: ActorFrame, clear: boolean) => void;
};

/** The dream is calling Fae awake: the tree burns brighter as it is read. */
export const isCalling = (state: State): boolean => calledBy(state.dialogue?.look);

/** The Ancient Tree wakes once the scribbles let go of it. A loaded save finds it in bloom. */
export function createWaking(
  parent: Object3D, area: Area, foot: { x: number; z: number } | undefined,
): Waking | null {
  if (area.id !== "enchanted" || foot === undefined) return null;
  const crown = new Group(); paintedTree(crown, 0, 0, ELDER, "pink");
  const draw = bloomOn(groupAt(parent, foot.x, foot.z), crown, ELDER * 4.9);
  let was: boolean | null = null; let t = 0; let calls = 0; let since = 0;
  let watched = false;
  return {
    watched: () => watched, calls: () => calls,
    update: ({ state, seconds, dt, reducedMotion }, clear) => {
      if (clear && was !== true) {
        t = was === false && state.cutscene !== null && !reducedMotion ? -AFTER : LONG;
      }
      was = clear; watched = clear && (state.cutscene !== null || isCalling(state));
      t = clear ? Math.min(LONG, t + dt) : 0;
      calls += ((isCalling(state) ? 1 : 0) - calls) * (1 - Math.exp(-dt * 3));
      since = calls < 0.01 ? 0 : since + dt;
      if (reducedMotion) draw(Math.max(0, t / LONG), 0, isCalling(state) ? 1 : 0, STILL);
      else draw(Math.max(0, t / LONG), seconds, calls, since);
    },
  };
}
