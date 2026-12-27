// Types for the pure rules of the live battle, for the tests that drive them.
import type { ArenaExtra, ArenaEvent, ArenaRules, ArenaStatus } from "./story-arena.js";

export type Ring = {
  id: number; x: number; z: number; radius: number; age: number; warn?: number;
  hit: boolean; resolved: boolean; caught?: boolean;
};
export type Combat = {
  rules: ArenaRules; calm: number; hearts: number; charge: number; time: number;
  shots: number; specials: number; hitsTaken: number; sparkle: number; nextPulse: number;
  status: ArenaStatus; pulses: Ring[]; active: boolean;
  waiting: unknown[]; pending: unknown[]; notes: unknown[]; casting: unknown;
};
export const RACCOON: { readonly x: number; readonly z: number; readonly r: number };
export const LASSO: { readonly cinch: number; readonly hold: number };
export function createCombat(rules?: Partial<ArenaRules>): Combat;
export function stepCombat(
  state: Combat, dt: number, player: { x: number; y: number; z: number },
  input?: ArenaExtra & { primary?: boolean; special?: boolean },
): { state: Combat; events: ArenaEvent[]; outcome: string | null };
