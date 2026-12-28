import type { Group } from "three";
/** Something to ride: its model, where riders sit, and how it idles. */
export type Vehicle = {
  group: Group; seats: readonly (readonly [number, number, number])[];
  /** `going` is metres a second. */
  sway: (seconds: number, going: number) => void;
};
export type VehicleKind = "bus" | "boat" | "chair" | "fireflies";
export function vehicle(kind: VehicleKind): Vehicle;
/** The mast a chair hangs beside, and the cable up the way it goes. */
export function liftLine(route: readonly (readonly [number, number, number])[]): Group;
