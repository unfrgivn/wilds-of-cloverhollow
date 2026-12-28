import type { Object3D } from "three";
/** Something the story takes away once the variable `gone` is true. */
export type Loose = {
  gone: string; held: Object3D;
  /** It floats, and rocks where it lies. */
  bobs?: boolean;
};
