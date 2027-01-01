// Types for the slice of stage.js that src/view3d uses.
import type { Object3D, PerspectiveCamera, Scene, Vector3 } from "three";
import type { Area, Direction } from "../core";
import type { Marks } from "./marks.js";
import type { Turning } from "../wool/creek.js";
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
  /** Things that move once the story says so. */
  turning: readonly Turning[];
  /** The door leaves that swing, by way out. `swing` takes 0 for shut to 1 for open. */
  doors: ReadonlyMap<string, { readonly open: number; swing: (open: number) => void }>;
  indoor: boolean; school: boolean;
  box: { left: number; right: number; back: number; front: number };
  /** Where the scenery stands, so the camera can look round it. */
  solid?: Solid;
};
export type StageBuilder = (target: Object3D, kit: unknown, area: Area) => StagePlace;
export type CameraRig = {
  yaw: number;
  /** 0 is the usual view, 1 the high one, and below 0 is closer in. */
  zoom: number; reset: () => void;
  /** Brings the camera nearer by a pinch's ratio, or farther for one under 1. */
  pinch: (ratio: number) => void;
  follow: (camera: PerspectiveCamera, stage: Stage, focus: {
    x: number; z: number; y?: number; talking?: boolean; dt: number; crowd?: Ground | null;
    /** Tips back to take in something tall. */
    up?: boolean;
    /** Looks at something this many metres off the ground. */
    rise?: number;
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
