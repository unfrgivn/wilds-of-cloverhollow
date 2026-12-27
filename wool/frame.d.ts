// Types for the slice of wool/frame.js that src/view3d uses.
import type { DirectionalLight, PerspectiveCamera, Scene, WebGLRenderer } from "three";
export type Wool = {
  indoor: boolean; dark: boolean; sun: DirectionalLight;
  /** Everything that presses the grass down: x, height, z and reach. */
  feet: [number, number, number, number][];
  /** How far the lens focuses, and the spot the light follows. */
  focus: number; at: { x: number; z: number };
};
export type Flowers = { wake: (x: number, z: number, reach: number, now: number) => number };
export type WoolPipeline = {
  fit: () => void; render: (scene: Scene, camera: PerspectiveCamera) => void;
  stats: () => { quality: number; ms: number; hairs: number };
};
export function createWoolPipeline(renderer: WebGLRenderer,
  options?: { steady?: boolean }): WoolPipeline;
export function tickWool(seconds: number): void;
export function ripple(x: number, z: number): void;
export function sweep(x: number, z: number, delay?: number, speed?: number): void;
export function settle(): void;
export function woolOf(scene: Scene): Wool;
export function flowersOf(scene: Scene): Flowers | null;
