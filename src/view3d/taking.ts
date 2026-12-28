import { Vector3 } from "three";
import type { Loose } from "../wool/finds.js";
import type { ActorFrame } from "./actor-info";
import { HOME } from "./story-rope";

type Ground = { x: number; z: number };
/** She holds it up this long, in seconds, before it goes in the backpack. */
const SHOW = 1.3;
const END = HOME + SHOW;

export type Taking = {
  gone: string;
  update: (frame: ActorFrame, hand: Vector3, feet: Ground, taken: boolean) => void;
};

/** What the story takes flies to her hand and is held up. In a loaded save it is just gone. */
export function createTaking({ gone, held, bobs }: Loose): Taking {
  const home = held.position.clone(); const rest = held.rotation.z;
  const origin = held.parent?.position ?? new Vector3();
  const to = new Vector3(); let had: boolean | null = null; let t = 0;
  return {
    gone,
    update: ({ state, seconds, dt, reducedMotion }, hand, feet, taken) => {
      if (taken && had === false && state.dialogue !== null && !reducedMotion) t = 0;
      else if (taken && had !== true) t = END;
      had = taken; t = taken ? Math.min(END, t + dt) : 0;
      held.visible = t < END;
      if (!held.visible) return;
      const fly = Math.min(1, t / HOME); const u = fly * fly * (3 - 2 * fly);
      // Home on the rope, then up over her head for everybody to see.
      const up = Math.min(1, Math.max(0, t - HOME) / 0.18);
      to.set(hand.x + (feet.x - hand.x) * up, hand.y + 1.75 * up,
        hand.z + (feet.z + 0.3 - hand.z) * up).sub(origin);
      held.position.copy(home).lerp(to, u); held.position.y += Math.sin(u * Math.PI) * 0.6;
      const put = Math.min(1, (END - t) / 0.2);
      held.scale.setScalar((1 - 0.4 * u) * (taken ? put : 1));
      const rocking = bobs === true && !taken && !reducedMotion;
      held.rotation.z = rest * (1 - u) + Math.sin(u * Math.PI) * 0.8 +
        (rocking ? Math.sin(seconds * 1.6) * 0.12 : 0);
      if (rocking) held.position.y += Math.sin(seconds * 2.1) * 0.04;
    },
  };
}
