// Types for the slice of wool/players.js that src/view3d uses.
import type { Object3D, Scene, Vector3 } from "three";
import type { Area, Direction, RiderPose } from "../core";
import type { HoodPose } from "../motion/hood";
export type Actor = {
  root: Object3D; pos: Vector3; reset: () => void;
  draw: (dx: number, dz: number, seconds: number, dt: number, pose?: {
    grounded?: boolean; vy?: number; faceYaw?: number; attackPose?: number; specialPose?: number;
    talk?: boolean;
    /** One arm thrown out, forward (x) and aside (z): the right unless `left`. */
    toss?: { x: number; z: number; left?: boolean } | null;
    /** Four-legged friends only: curled up asleep. */
    nap?: boolean;
  }) => void;
  /** Poses them on a playground ride standing at (x, z). Critters have no ride pose. */
  ride?: (pose: RiderPose & { turn?: number; shut?: boolean },
    x: number, z: number, seconds: number, dt: number) => void;
  /** Dolls only: where a hand is in the world. */
  hand?: (out: Vector3, left?: boolean) => Vector3;
};
export type Companion = { id: string; species?: string | undefined };
export type FieldAnimal = {
  root: Object3D;
  update: (seconds: number, calm: boolean, dx: number, dz: number, dt: number,
    hood?: HoodPose, fly?: number) => void;
};
export function actor(scene: Object3D, id: string): Actor;
export function companion(scene: Object3D, member: Companion): Actor;
export function fieldAnimal(species: string, scene: Scene, indoor: boolean): FieldAnimal;
export type Crowd = {
  groups: Map<string, { g: Object3D; body: Object3D }>;
  setNpc: (id: string, px: number, py: number, facing: Direction) => void;
  hideNpcs: () => void; update: (seconds: number, player?: { x: number; z: number }) => void;
};
export function createCrowd(scene: Object3D, area: Area,
  toWorld: (px: number, py: number) => { x: number; z: number }): Crowd;
export type CritterKind = "frog" | "pet" | "person" | "small";
export function critterKind(species: string): CritterKind;
export function createCritterModel(species: string, scene: Object3D): {
  root: Object3D; kind: CritterKind;
  draw: (seconds: number, calm: number, pose?: { x?: number; z?: number; dt?: number }) => void;
};
