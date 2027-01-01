import type { Object3D } from "three";
/**
 * Gold thread, blossom and petals for a tree `tall` high at the parent's origin.
 * `crown` is a copy of it, read for where its leaves are.
 */
export function bloomOn(parent: Object3D, crown: Object3D, tall: number):
  (woken: number, seconds: number, calls?: number, since?: number) => void;
