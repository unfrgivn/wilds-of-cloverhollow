// Types for the slice of party.js that src/view3d uses.
import type { Object3D, Vector3 } from "three";
export type Actor = {
  root: Object3D; pos: Vector3; reset: () => void;
  draw: (dx: number, dz: number, seconds: number, dt: number, pose?: {
    grounded?: boolean; vy?: number; faceYaw?: number;
    attackPose?: number; specialPose?: number;
  }) => void;
};
export function actor(scene: Object3D, name: "fae" | "maddie"): Actor;
