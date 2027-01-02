// Types for the slice of wool/knit.js that the tests use.
import type { Camera, Group, Object3D, Scene } from "three";
export class Batch {
  add(geometry: unknown, options?: { hair?: number; color?: number }): this;
  mesh(parent: Object3D): Group;
}
export function ball(rx: number): unknown;
/** Sets how much of each fleece is drawn from here, and returns how many fibres that is. */
export function thin(scene: Scene, camera: Camera, share: number, plainPast?: number): number;
