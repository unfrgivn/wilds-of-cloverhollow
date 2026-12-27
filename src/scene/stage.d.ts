// Types for the slice of stage.js that src/view3d uses.
import type { Object3D, PerspectiveCamera, Scene, Vector3 } from "three";
import type { Area, Direction } from "../core";
import type { Marks } from "./marks.js";
import type { Loose } from "../wool/finds.js";
import type { Solid } from "../wool/sight.js";
export type Ground = { x: number; z: number };
export type StagePlace = {
  setNpc: (id: string, px: number, py: number, facing: Direction) => void;
  hideNpcs?: () => void;
  update: (seconds: number, player: Vector3) => void;
};
export type Stage = {
  scene: Scene; place: StagePlace;
  /** Where each interactable's prompt points: the thing itself, not where Fae stands. */
  marks: Marks;
  /** Finds the story has taken away once their variable is set. */
  loose: readonly Loose[];
  indoor: boolean; school: boolean;
  box: { left: number; right: number; back: number; front: number };
  /** Where the scenery stands, so the camera can look round it. */
  solid?: Solid;
};
export type StageBuilder = (target: Object3D, kit: unknown, area: Area) => StagePlace;
export type CameraRig = {
  yaw: number; high: boolean; reset: () => void;
  follow: (camera: PerspectiveCamera, stage: Stage, focus: {
    x: number; z: number; y?: number; talking?: boolean; dt: number; crowd?: Ground | null;
  }) => number;
};
export const SUPPORTED: ReadonlySet<string>;
export const INDOOR: ReadonlySet<string>;
export const FACING_YAW: Readonly<Record<Direction, number>>;
export function planFor(area: Area): Ground;
export function stagePoint(area: Area, px: number, py: number): Ground;
export function areaPoint(area: Area, x: number, z: number): { x: number; y: number };
export function buildStage(
  area: Area, build?: StageBuilder, nameOf?: (id: string) => string,
): Stage;
export function disposeStage(stage: Stage): void;
export function createCameraRig(): CameraRig;
