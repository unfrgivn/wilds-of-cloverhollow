// Types for the slice of wool/frame.js that src/view3d uses.
import type { DirectionalLight, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { Budget } from "./budget";
import type { Rate, Thermal } from "./pace";
export type Wool = {
  indoor: boolean; dark: boolean; sun: DirectionalLight;
  /** Everything that presses the grass down: x, height, z and reach. */
  feet: [number, number, number, number][];
  /** How far the lens focuses, and the spot the light follows. */
  focus: number; at: { x: number; z: number };
};
export type Flowers = { wake: (x: number, z: number, reach: number, now: number) => number };
export type WoolPipeline = {
  fit: () => void;
  /** `rate` is null for a frame outside the live loop. */
  render: (scene: Scene, camera: PerspectiveCamera, rate?: Rate | null, now?: number) => void;
  /** Whether a screen refresh at `now` should be drawn at all. */
  due: (rate: Rate, now: number) => boolean;
  stats: () => {
    quality: number; ms: number; hairs: number; cap: 30 | 60; budget: Budget["name"];
    thermal: Thermal | null;
  };
  /** Takes in how warm the device says it is. */
  feel: (thermal: Thermal) => void;
};
export function createWoolPipeline(renderer: WebGLRenderer,
  options?: { steady?: boolean; budget?: Budget }): WoolPipeline;
export function tickWool(seconds: number): void;
export function ripple(x: number, z: number): void;
export function sweep(x: number, z: number, delay?: number, speed?: number): void;
export function settle(): void;
export function woolOf(scene: Scene): Wool;
export function flowersOf(scene: Scene): Flowers | null;
