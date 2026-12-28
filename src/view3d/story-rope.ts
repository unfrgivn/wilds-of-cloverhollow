import { Vector3, type Object3D } from "three";
import type { State } from "../core";
import type { Marks } from "../scene/marks.js";
import { lassoRope } from "../wool/rope.js";

const THROW = 0.34;
/** Seconds the rope takes home, along with whatever it caught. */
export const HOME = 0.5;
export type StoryRope = { update: (state: State, hand: Vector3, dt: number) => void };

/** Fae's lasso while she talks: round whatever the line ropes, and up while she swings from it. */
export function createStoryRope(parent: Object3D, marks: Marks): StoryRope {
  const rope = lassoRope(parent); const loop = new Vector3(); const end = new Vector3();
  let on: string | null = null; let out = 0; let clock = 0;
  return {
    update: (state, hand, dt) => {
      const swinging = state.transition?.by === "swing";
      const named = state.dialogue?.rope ?? (swinging ? on : null);
      const mark = named === null
        ? undefined : marks.get(`rope:${named}`) ?? marks.get(named);
      if (mark !== undefined) {
        if (on !== named) { on = named; out = 0; }
        end.set(mark.x, mark.y, mark.z); out = Math.min(1, out + dt / THROW);
      } else { on = null; out = Math.max(0, out - dt / HOME); }
      if (out === 0) { rope.hide(); return; }
      clock += dt; const u = out * out * (3 - 2 * out);
      loop.copy(hand).lerp(end, u); loop.y += Math.sin(u * Math.PI) * 0.6;
      rope.lay(hand, loop, 0.5 - 0.2 * u, {
        turn: (1 - u) * 9, sag: 0.4 * (1 - u),
        wave: swinging ? 0 : 0.012 + 0.05 * (1 - u), t: clock,
      });
    },
  };
}
