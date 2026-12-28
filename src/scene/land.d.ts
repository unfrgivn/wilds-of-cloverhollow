// Types for the slice of land.js that src/view3d uses.
import type { Object3D } from "three";
type Ground = { x: number; z: number };
export type Land = { setPaths: (
  routes: { pts: [number, number][]; width: number }[],
  look: { fill: string; light: string; edge: string; kind?: "plain" | "cobble" | "snow" },
) => void };
export function paintedLand(scene: Object3D, walk: Ground[], bounds: {
  minX: number; maxX: number; minZ: number; maxZ: number;
  cx: number; cz: number; w: number; d: number;
}, look: {
  palette: readonly [string, string, string, string]; sea?: Ground[] | null; hills?: boolean;
  banks?: boolean; hollows?: readonly { poly: Ground[]; deep: number; color: number }[];
  woods?: "green" | "pine" | "snow" | null; tufts?: boolean; seed?: number;
}): Land;
/** How far inside an outline a point is; outside it is negative. */
export function signedDistance(poly: readonly Ground[], x: number, z: number): number;
