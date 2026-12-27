import type { Object3D } from "three";
import { cutsceneView, propState, type Area, type State, type World } from "../core";
import { groupAt, part } from "./parts";
import { buildProp } from "./wild-props";
import { wildThemeFor } from "./wild-themes";

type OnStage = (x: number, y: number) => { x: number; z: number };
export type StoryProps = { update: (state: State) => void; shown: () => Record<string, boolean> };

/** Authored props, shown, hidden or swapped as the story's variables change. */
export function createStoryProps(
  world: World, parent: Object3D, area: Area, onStage: OnStage,
): StoryProps {
  const theme = wildThemeFor(area.id); const tree = theme.trees?.[0] ?? "pine";
  const props = area.props.map((prop) => {
    const { x, z } = onStage(prop.x, prop.y);
    return { prop, model: buildProp(parent, prop.kind, x, z, tree) };
  });
  // Water or a drop that the story has not bridged yet.
  const gaps = (area.crossings ?? []).map((crossing) => {
    const xs = crossing.polygon.map(([x]) => x); const ys = crossing.polygon.map(([, y]) => y);
    const low = onStage(Math.min(...xs), Math.min(...ys));
    const high = onStage(Math.max(...xs), Math.max(...ys));
    const at = groupAt(parent, (low.x + high.x) / 2, (low.z + high.z) / 2);
    const wide = high.x - low.x; const deep = high.z - low.z;
    part(at, "box", area.id === "mist" ? "#55506f" : "#7cc6d6", [0, 0.01, 0], [wide, 0.02, deep],
      { glow: 0.12, cast: false });
    return { crossing, posts: [-1, 1].map((side) => part(at, "rod", "#a87c57",
      [side * (wide / 2 + 0.12), 0.4, -deep / 2], [0.16, 0.8, 0.16])) };
  });
  let seen = ""; let shown: Record<string, boolean> = {};
  return {
    shown: () => shown,
    update: (state) => {
      const staged = cutsceneView(state)?.propOverrides ?? {};
      const key = `${state.ink}${JSON.stringify(staged)}`; if (key === seen) return;
      seen = key; shown = {};
      for (const { prop, model } of props) {
        const override = staged[prop.id];
        const look = (override === undefined ? undefined : prop.states[override]) ??
          propState(world, state.ink, prop);
        model.visible = !look.hidden; shown[prop.id] = model.visible;
      }
      for (const { crossing, posts } of gaps) {
        const open = world.storyVariable(state.ink, crossing.opens) === true;
        for (const post of posts) post.visible = open;
      }
    },
  };
}
