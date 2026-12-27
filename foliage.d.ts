// Types for the slice of foliage.js that src/view3d uses.
import type { Group, Mesh, Object3D } from "three";
export type TreeKind = "green" | "pink" | "autumn" | "pine" | "snow";
export function paintedTree(scene: Object3D, x: number, z: number, scale?: number,
  kind?: TreeKind, yaw?: number): Mesh;
export function paintedBush(scene: Object3D, x: number, z: number, scale?: number,
  kind?: string): Mesh;
export function paintedPalm(scene: Object3D, x: number, z: number, scale?: number,
  seed?: number): Group;
