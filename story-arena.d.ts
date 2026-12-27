// Types for the slice of story-arena.js that src/view3d uses.
import type { PerspectiveCamera, Scene } from "three";
import type { Critter } from "./src/core";
import type { Companion } from "./wool/players.js";
export type ArenaView = {
  id: string; species: string; calm: number; charge: number; x: number; z: number;
  hitsTaken: number; dodges: number; hearts: number; heartsMax: number; windy: boolean;
  pulse: { phase: "telegraph" | "burst" } | null;
  pulses: {
    x: number; z: number; radius: number; phase: "telegraph" | "burst";
    age: number; telegraph: number;
  }[];
};
export type ArenaRules = {
  goal: number; hearts: number; volley: string; gap: number; telegraph: number;
  secondWind: boolean; mercy: number; comfort: number;
};
export type ArenaEvent = {
  type: "note" | "impact" | "special-start" | "special-hit" | "denied" | "pulse-start" |
    "pulse-dodge" | "pulse-hit" | "pulse-burst" | "second-wind" | "victory" | "defeat" | "withdraw";
  color?: number; jump?: boolean;
};
export type Arena = {
  readonly scene: Scene;
  readonly indoor: boolean;
  start: (critter: Critter, options?: { friends?: Critter[]; party?: Companion[];
    calm?: boolean; area?: string; rules?: ArenaRules }) => void;
  tick: (dx: number, dy: number, y: number, primary: boolean, special: boolean) => string | null;
  draw: (camera: PerspectiveCamera, seconds: number, dt: number,
    options?: { still?: boolean }) => ArenaView;
  listen: () => ArenaEvent[];
};
export function createArena(): Arena;
