import type { Object3D } from "three";
import type { Marks } from "../scene/marks.js";
import { cutsceneView, propState, type Area, type State, type World } from "../core";
import { washLeft, washOver, washSize } from "../motion/wash";
import { buildProp } from "./wild-props";
import { wildThemeFor } from "./wild-themes";

type OnStage = (x: number, y: number) => { x: number; z: number };
export type StoryProps = {
  update: (state: State, dt: number, reducedMotion: boolean) => void;
  shown: () => Record<string, boolean>;
};

/** Drawn on the thing they spoil: their own spot is where the flat painting was pinned. */
const SPOILS: Readonly<Record<string, string>> = {
  "tree-scribbles": "ancient-tree", "pond-fizz": "mystic-pond",
};
const BESIDE: Readonly<Record<string, string>> = {
  "stone-lower-right-scribbles": "stone-lower-right",
};

/** Authored props, shown, hidden or swapped as the story's variables change. */
export function createStoryProps(
  world: World, parent: Object3D, area: Area, onStage: OnStage, marks: Marks,
): StoryProps {
  const theme = wildThemeFor(area.id); const tree = theme.trees?.[0] ?? "pine";
  const props = area.props.map((prop) => {
    const stone = area.props.find(({ id }) => id === BESIDE[prop.id]) ?? prop;
    const { x, z } = marks.get(SPOILS[prop.id] ?? "") ?? onStage(stone.x, stone.y);
    const model = buildProp(parent, prop.kind, x, z, tree);
    return { prop, model, full: model.scale.clone(), here: true, away: 0, t: Infinity };
  });
  let seen = ""; let shown: Record<string, boolean> = {};
  return {
    shown: () => shown,
    update: (state, dt, reducedMotion) => {
      const staged = cutsceneView(state)?.propOverrides ?? {};
      const key = `${state.ink}${JSON.stringify(staged)}`;
      if (key !== seen) {
        // It comes and goes while somebody is telling of it. A loaded save finds it done.
        const told = seen !== "" && !reducedMotion &&
          (state.dialogue !== null || state.cutscene !== null);
        seen = key; shown = {};
        for (const item of props) {
          const { prop } = item; const override = staged[prop.id];
          const look = (override === undefined ? undefined : prop.states[override]) ??
            propState(world, state.ink, prop);
          const here = !look.hidden; shown[prop.id] = here;
          if (here === item.here) continue;
          item.here = here; item.t = told ? 0 : Infinity;
          item.away = Math.hypot(prop.x - state.player.x, prop.y - state.player.y);
          item.model.visible = here || told;
        }
      }
      for (const item of props) {
        if (item.t === Infinity) { item.model.scale.copy(item.full); continue; }
        item.t += dt; const unwind: unknown = item.model.userData.unwind;
        if (typeof unwind === "function") {
          unwind(washLeft(item.t, item.away, item.here)); item.model.visible = true;
          if (!washOver(item.t, item.away)) continue;
        }
        const size = washSize(item.t, item.away, item.here);
        item.model.visible = size > 0.01;
        item.model.scale.set(item.full.x * size, item.full.y * size, item.full.z * size);
        if (washOver(item.t, item.away)) { item.t = Infinity; item.model.visible = item.here; }
      }
    },
  };
}
