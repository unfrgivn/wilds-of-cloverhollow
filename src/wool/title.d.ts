// Types for the slice of title.js that src/view3d uses.
import type { Scene } from "three";
export type Spot = { x: number; y: number; z: number };
export type EggKind = "maddie" | "ladybird" | "frog" | "letter" | "kid"
  | "yarn" | "house-lit" | "house-dark";
/** Something a finger can find: a box `wide` by `tall` standing on (x, y, z). */
export type Pokable = Spot & { kind: EggKind; index: number; wide: number; tall: number };
export type TitleSet = {
  scene: Scene;
  height: (x: number, z: number) => number;
  /** Where the last stroke of the name leaves off. */
  end: [number, number, number];
  /** Plants the flowers for one screen shape; does nothing until `key` changes. */
  sow: (
    key: string, at: (u: number, v: number) => Spot,
    clear: readonly (readonly [number, number, number, number])[],
  ) => void;
  pokables: () => Pokable[];
  poke: (kind: EggKind, index: number) => void;
  /** Where Maddie is now; she wanders off to the ball of yarn. */
  cat: Spot;
  state: () => { found: boolean; peeking: boolean; friends: string[] };
  pose: (frame: {
    faeAt: Spot; catAt: Spot; ladyAt: Spot; frogAt: Spot; ballAt: Spot; tailAt: Spot[];
    treesAt: { left: Spot; right: Spot }; friendsAt: ReadonlyMap<string, Spot>;
    clock: number; dt: number; age: number; still: boolean;
  }) => void;
  dispose: () => void;
};
export function title(): TitleSet;
