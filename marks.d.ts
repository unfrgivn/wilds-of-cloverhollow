import type { Object3D } from "three";
/** Tags where the prompt for `id` points, in `parent`'s own space. */
export function mark(parent: Object3D, id: string, x: number, y: number, z: number): void;
export type Marks = ReadonlyMap<string, { x: number; y: number; z: number }>;
export function collectMarks(scene: Object3D): Marks;
