import type { Scene, WebGLRenderer } from "three";
import type { Stage } from "../stage.js";
/** Whether a point in the air is inside the scenery. */
export type Solid = (x: number, y: number, z: number) => boolean;
export function scoutScene(renderer: WebGLRenderer, scene: Scene, box: Stage["box"]): Solid;
