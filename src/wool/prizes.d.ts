import type { Object3D } from "three";
export type PrizeKind = "aqua" | "citrine" | "amber" | "clover" | "tin" | "acorn" | "pouch";
export function prize(parent: Object3D, kind: PrizeKind): void;
