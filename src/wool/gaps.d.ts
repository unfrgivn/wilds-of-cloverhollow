import type { Object3D } from "three";
type Outline = readonly (readonly [number, number])[];
export const STREAMS: Readonly<Record<string, Outline>>;
/** Where water pours into a stream, in authored pixels, by area. */
export const FALLS: Readonly<Record<string, { at: readonly [number, number]; wide: number }>>;
export const HOLLOWS: Readonly<Record<string,
  readonly { deep: number; color: number; poly: Outline }[]>>;
/** Mist over `wide` by `deep`. Call the result with how far it has parted and the time. */
export function mistBank(parent: Object3D, wide: number, deep: number,
  options?: { tall?: number; thick?: number }): (open: number, seconds: number) => void;
export function brokenDeck(parent: Object3D, wide: number, deep: number): void;
/** A felt stone that comes up as its result goes from 0 to 1. */
export function risingStone(parent: Object3D, wide: number, deep: number, color: number,
  options?: { glow?: boolean; seed?: number }): (up: number) => void;
