// Types for mill-world.js, the scenes at the end of the first chapter.
import type { Object3D } from "three";
import type { Area } from "./src/core";
import type { StagePlace } from "./stage.js";
export const MILL_SCENES: ReadonlySet<string>;
export type MillPlace = StagePlace & {
  /** Sets the wheel, gears and bell going once the story has freed them. */
  run: (on: boolean) => void;
};
export function millWorld(target: Object3D, area: Area): MillPlace;
