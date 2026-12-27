import { triggerLasso } from "./puzzles-lasso";
import { nearbyResonanceBell } from "./puzzles-queries";
import type { State, World } from "./types";
import { fluteTierBonuses } from "./workbench";

export type ToolReach = { flute: boolean; lasso: boolean };

/** Which of Fae's tools would do something from where she stands, facing as she does. */
export function toolsInReach(world: World, state: State): ToolReach {
  const area = world.areas[state.area];
  const puzzles = area?.puzzles;
  if (area === undefined || puzzles === undefined) return { flute: false, lasso: false };
  const owns = (tool: string): boolean => world.storyVariable(state.ink, tool) === true;
  const targets = [puzzles.grapples, puzzles.mirrors, puzzles.pushables];
  // Throwing the rope in a copy of the state asks the real rule, not a second version of it.
  const thrown = state.puzzleArea?.lasso === undefined && owns("has_lasso") &&
    targets.some((list) => (list?.length ?? 0) > 0)
    ? triggerLasso(world, area, () => area, state, state.previousInput).puzzleArea?.lasso
    : undefined;
  const { bellRadiusScale } = fluteTierBonuses(state);
  return {
    flute: owns("has_flute") &&
      nearbyResonanceBell(area, state.player, bellRadiusScale) !== undefined,
    lasso: thrown !== undefined && thrown.kind !== "miss",
  };
}
