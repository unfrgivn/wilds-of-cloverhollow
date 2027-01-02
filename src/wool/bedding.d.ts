import type { Object3D } from "three";
/** Fae's quilt with her under it, round the middle of the bed. `up` is how far she has sat up. */
export function beddingOn(parent: Object3D): (shown: boolean, up: number, seconds: number) => void;
/** Three z's that drift up from a sleeper's head at `from`, in metres under `parent`. */
export function snoring(parent: Object3D, size?: number):
  (shown: boolean, from: readonly [number, number, number], seconds: number) => void;
