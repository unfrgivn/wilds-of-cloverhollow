// Types for the slice of title.js that src/view3d uses.
import type { Scene } from "three";
export type Spot = { x: number; y: number; z: number };
export type EggKind = "maddie" | "clover" | "frog" | "letter";
/** Something a finger can find: a box `wide` by `tall` standing on (x, y, z). */
export type Pokable = Spot & { kind: EggKind; index: number; wide: number; tall: number };
export type TitleSet = {
  scene: Scene;
  height: (x: number, z: number) => number;
  /** Where the last stroke of the name leaves off. */
  end: [number, number, number];
  pokables: () => Pokable[];
  poke: (kind: EggKind, index: number) => void;
  state: () => { found: boolean; peeking: boolean; friends: string[] };
  pose: (frame: {
    faeAt: Spot; catAt: Spot; cloverAt: Spot; frogAt: Spot; ballAt: Spot; tailAt: Spot[];
    treesAt: { left: Spot; right: Spot }; friendsAt: ReadonlyMap<string, Spot>;
    clock: number; dt: number; age: number; still: boolean;
  }) => void;
  dispose: () => void;
};
export function title(): TitleSet;
