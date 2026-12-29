import type { Object3D } from "three";
export type Treasure = Record<
  "cross" | "hole" | "heap" | "chest" | "gold" | "lid" | "spade", Object3D
>;
export function treasure(parent: Object3D): Treasure;
