// Types for the slice of scene-kit.js that src/view3d uses.
import type { Group, Object3D } from "three";
import type { Area } from "./src/core";
type Tint = string | number;
export type Theme = {
  floor?: string; palette?: readonly string[]; wall?: number; trim?: number; wainscot?: number;
  base?: string; baseColor?: number; outer?: number; wild?: number; edge?: number;
  fog?: string; snow?: boolean; tile?: number;
};
export type Ground = { x: number; z: number };
export type Bounds = {
  minX: number; maxX: number; minZ: number; maxZ: number;
  cx: number; cz: number; w: number; d: number; pts: Ground[];
};
export type Doorway = {
  id: string; target: { area: string; spawn: string }; pts: Ground[];
  cx: number; cz: number; w: number; d: number;
};
export type NpcPlacer = {
  setNpc: (id: string, px: number, py: number, facing: string) => void;
  hideNpcs: () => void; update: (seconds: number) => void;
  groups: Map<string, { g: Group; body: Group }>;
};
export function makePerson(look: { id: string; critter?: boolean }): Group;
export function themeFor(id: string): Theme;
export function areaBounds(area: Area): Bounds;
export function pointInArea(area: Area, x: number, z: number): boolean;
export function triggerWorld(area: Area): Doorway[];
export function buildRoom(target: Object3D, area: Area, options?: {
  walls?: boolean; theme?: Theme; sea?: Ground[]; woods?: string | null;
}): unknown;
export function placeNpcs(target: Object3D, area: Area,
  styles?: Record<string, { kid?: boolean; scale?: number; coat?: number; hair?: number;
    dress?: number; skirt?: boolean }>): NpcPlacer;
export function sign(target: Object3D, text: string, x: number, y: number, z: number,
  yaw?: number, options?: { w?: number; h?: number; bg?: string; post?: boolean }): unknown;
export function flowerPatch(target: Object3D, x: number, z: number, radius?: number,
  count?: number, seed?: number): unknown;
export function rock(target: Object3D, x: number, z: number, size?: number, color?: Tint): unknown;
export function fence(target: Object3D, x: number, z: number, length?: number,
  yaw?: number): unknown;
export function bench(target: Object3D, x: number, z: number, yaw?: number): unknown;
export function lamp(target: Object3D, x: number, z: number, height?: number): unknown;
