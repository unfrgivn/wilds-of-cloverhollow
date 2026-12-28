import type { Object3D } from "three";
import { cutsceneView, propState, type Area, type State, type World } from "../core";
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
    },
  };
}
