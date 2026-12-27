// Types for the slice of stage.js that src/view3d uses.
import type { Object3D, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import type { Area, Direction } from "./src/core";
export type Ground = { x: number; z: number };
export type StagePlace = {
  setNpc: (id: string, px: number, py: number, facing: Direction) => void;
  hideNpcs?: () => void;
  update: (seconds: number, player: Vector3) => void;
};
export type Stage = {
  scene: Scene; place: StagePlace; sky: string; sun: Vector3;
  indoor: boolean; school: boolean; center: Ground;
};
export type StageBuilder = (target: Object3D, kit: unknown, area: Area) => StagePlace;
export type CameraRig = {
  yaw: number; high: boolean; reset: () => void;
  follow: (camera: PerspectiveCamera, stage: Stage, focus: {
    x: number; z: number; y?: number; talking?: boolean; dt: number;
  }) => void;
};
export type FieldAnimal = {
  root: Object3D;
  update: (seconds: number, calm: boolean, dx: number, dz: number, dt: number) => void;
};
export const SUPPORTED: ReadonlySet<string>;
export const INDOOR: ReadonlySet<string>;
export const FACING_YAW: Readonly<Record<Direction, number>>;
export function planFor(area: Area): Ground;
export function stagePoint(area: Area, px: number, py: number): Ground;
export function areaPoint(area: Area, x: number, z: number): { x: number; y: number };
export function buildStage(area: Area, build?: StageBuilder): Stage;
export const SKY_LOW: string;
export function tickWorld(seconds: number): void;
export function disposeStage(stage: Stage): void;
export function fieldAnimal(species: string, scene: Scene, indoor: boolean): FieldAnimal;
export function openSight(root: Object3D): void;
export function aimSight(camera: PerspectiveCamera, renderer: WebGLRenderer,
  at: { x: number; y?: number; z: number }, open?: number): void;
export function createCameraRig(): CameraRig;
