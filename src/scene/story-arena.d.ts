// Types for the slice of story-arena.js that src/view3d uses.
import type { PerspectiveCamera, Scene } from "three";
import type { Critter } from "../core";
import type { Companion } from "../wool/players.js";
import type { Faint } from "../motion/faint";
import type { Room } from "../motion/frame-fit";
/** What a move, a song, a snack or a helper does when it lands. Seconds and counts. */
export type ArenaEffect = {
  calm?: number; heal?: number; stars?: number; sparkle?: number; sleepy?: number; giddy?: number;
  bubble?: number; distracted?: number; tangled?: number; soften?: number; pop?: number;
  /** Seconds the lasso holds the critter, and the ring it is on its way to catch. */
  held?: number; snare?: number;
};
export type ScreenBox = { left: number; right: number; top: number; bottom: number };
export type ArenaStatus = {
  sleepy: number; giddy: number; bubble: number; distracted: number; tangled: number;
  soften: number; held: number;
};
export type ArenaOrder = { delay: number; tag: string; effect: ArenaEffect };
/** What Fae brings to one tick besides her feet and the two song buttons. */
export type ArenaExtra = {
  song?: { id: string; vfx: string; cost: number; effect: ArenaEffect };
  together?: ArenaEffect | null; orders?: ArenaOrder[]; rescue?: number;
  /** For fights taken in turns: no new rings or refills, and when the next volley starts. */
  hush?: boolean; volleyIn?: number | null;
};
export type ArenaView = {
  id: string; species: string; calm: number; charge: number; x: number; z: number;
  status: ArenaStatus; sparkle: number; due: number;
  /** Where the fizzer's head is on screen, as shares of the width and height. */
  head: { x: number; y: number };
  /** The light left on a fainting Fae: shares of the width and height, its radius in heights. */
  pool: { x: number; y: number; r: number; dark: number } | null;
  hitsTaken: number; dodges: number; hearts: number; heartsMax: number; windy: boolean;
  pulse: { phase: "telegraph" | "burst" } | null;
  /** Where the party and every ring are drawn, as shares of the screen. */
  marks: { zoom: number; rings: ScreenBox[]; party: (ScreenBox & { id: string })[] };
  pulses: {
    x: number; z: number; radius: number; phase: "telegraph" | "burst";
    age: number; telegraph: number;
  }[];
};
export type ArenaRules = {
  goal: number; hearts: number;
  /** Hearts she walks in with. */
  life?: number;
  volley: string; gap: number; telegraph: number;
  secondWind: boolean; mercy: number; comfort: number;
  bubbled: number; distracted: number; hopCalm: number; friends: boolean;
};
export type ArenaEvent = {
  type: "note" | "impact" | "special-start" | "special-hit" | "denied" | "pulse-start" |
    "pulse-dodge" | "pulse-hit" | "pulse-burst" | "second-wind" | "victory" | "defeat" |
    "withdraw" |
    "effect" | "sparkle" | "bubble-pop" | "pulse-pop" | "volley-skip" | "rescue";
  color?: number; jump?: boolean; amount?: number;
  /** The song that was sung, and the look of whatever landed. */
  id?: number | string; tag?: string;
  /** Where a ring is, how wide, and how long it warns. */
  x?: number; z?: number; radius?: number; telegraph?: number;
};
export type Arena = {
  readonly scene: Scene;
  readonly indoor: boolean;
  start: (critter: Critter, options?: { friends?: Critter[]; party?: Companion[];
    calm?: boolean; area?: string; rules?: ArenaRules }) => void;
  tick: (dx: number, dy: number, y: number, primary: boolean, special: boolean,
    extra?: ArenaExtra) => string | null;
  /** The part of the fight the deck plans around, with what happened on the last tick. */
  sight: () => {
    hearts: number; heartsMax: number; due: number; bubble: number; over: boolean;
    events: ArenaEvent[]; charge: number; sparkle: number;
    /** Something of Fae's is still in the air, or something of the critter's is. */
    busy: boolean; ringing: boolean;
  };
  /** Fae twirls the rope and throws it over the critter, or the ring it is popping. */
  lasso: () => void;
  /** Friends run out, do something in the given style and trot back. */
  dash: (ids: readonly string[], style: string) => void;
  draw: (camera: PerspectiveCamera, seconds: number, dt: number,
    options?: { still?: boolean; safe?: Room | null; faint?: Faint | null }) => ArenaView;
  listen: () => ArenaEvent[];
};
export function createArena(): Arena;
