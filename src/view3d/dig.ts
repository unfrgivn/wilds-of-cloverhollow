import { Group, Vector3 } from "three";
import type { Stage } from "../scene/stage.js";
import type { State, World } from "../core";
import { chestPose, holeDepth, RISE_SECONDS, scoop, SCOOP_SECONDS } from "../motion/dig";
import { treasure } from "../wool/treasure.js";
import type { ActorFrame } from "./actor-info";
import { createSplash } from "./splash";

/** The interactable whose line says she digs. */
const SPOT = "palms";
/** Seconds for the sand to be smoothed back over. */
const FILL = 0.6;

export type Dig = {
  update: (frame: ActorFrame) => void;
  /** 0 with the spade down, 1 with it up; null while nobody digs. */
  swing: () => number | null;
  /** Puts the spade in her hand, once she has been drawn. */
  carry: (hand: (out: Vector3) => Vector3) => void;
  info: () => "digging" | "found" | null;
};

/** The X between the palms, and what comes up from under it. */
export function createDig(world: World, stage: Stage): Dig | null {
  const mark = stage.marks.get(SPOT); if (mark === undefined) return null;
  const root = new Group(); root.position.set(mark.x, 0, mark.z); root.userData.moves = true;
  stage.scene.add(root);
  const { cross, hole, heap, chest, gold, lid, spade } = treasure(root);
  const sand = createSplash(stage.scene, "#f0d29a", false);
  let phase: "digging" | "found" | "filling" | null = null; let t = 0; let deep = 0; let scoops = 0;
  const told = (state: State, name: string): boolean =>
    world.storyVariable(state.ink, name) === true;
  return {
    info: () => phase === "filling" ? null : phase,
    swing: () => phase === "digging" ? scoop(t) : null,
    update: ({ state, previous, dt, reducedMotion }) => {
      sand.update(dt); const found = told(state, "treasure_found"); t += dt;
      if (previous === undefined || reducedMotion) phase = null;
      else if (phase === null) {
        if (state.dialogue?.errand === SPOT && !found) { phase = "digging"; t = 0; scoops = 0; }
      } else if (phase === "digging") {
        // The clunk waits until there is a hole for it to come from.
        if (found && t > SCOOP_SECONDS * 2) { phase = "found"; t = 0; }
        else if (state.dialogue === null && !found) phase = null;
      } else if (phase === "found") {
        if (state.dialogue === null && t > RISE_SECONDS) { phase = "filling"; t = 0; }
      } else if (t > FILL) phase = null;
      if (phase === "digging") {
        deep = holeDepth(t); const now = Math.floor(t / SCOOP_SECONDS + 0.75);
        if (now > scoops) { scoops = now; sand.at(mark.x + 0.5, 0.2, mark.z); }
      } else if (phase === "found") deep = 1;
      else if (phase === "filling") deep = 1 - Math.min(1, t / FILL);
      else deep = 0;
      cross.visible = !found && phase === null && told(state, "has_map");
      hole.visible = heap.visible = deep > 0.01;
      const wide = Math.max(0.01, deep); hole.scale.set(wide, 1, wide);
      heap.scale.set(1, Math.max(0.01, deep), 1);
      const up = phase === "found" ? chestPose(t) : { up: 1, lid: 1 };
      chest.visible = phase === "found" || phase === "filling";
      chest.position.set(0, 0.45 * up.up - 0.35, 0.1); lid.rotation.x = -1.7 * up.lid;
      gold.scale.y = 0.05 + 0.95 * up.lid;
      chest.scale.setScalar(phase === "filling" ? Math.max(0.01, deep) : 1);
      spade.visible = phase === "digging";
    },
    carry: (hand) => {
      if (phase !== "digging") return;
      hand(spade.position).sub(root.position); spade.rotation.z = 0.4 + 0.55 * scoop(t);
    },
  };
}
