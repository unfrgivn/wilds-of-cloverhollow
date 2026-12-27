// Types for the slice of rope.js that src/view3d uses.
import type { Object3D, Vector3 } from "three";
export type Rope = {
  group: Object3D;
  hide: () => void;
  /** Lays the rope from `hand` to a loop centred on `at`, hanging by `sag`. */
  lay: (hand: Vector3, at: Vector3, radius: number,
    shape?: { tilt?: number; turn?: number; sag?: number; wave?: number; t?: number }) => void;
};
export function lassoRope(parent: Object3D): Rope;
