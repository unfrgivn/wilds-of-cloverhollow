import type { MusicTrack } from "../core";

const F_MAJOR: readonly number[] = [349.23, 392.0, 440.0, 523.25, 587.33, 698.46];
const C_MAJOR: readonly number[] = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const G_MAJOR: readonly number[] = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99];
const D_MAJOR: readonly number[] = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
const EB_MAJOR: readonly number[] = [622.25, 698.46, 783.99, 932.33, 1046.5, 1244.51];
const EB_MAJOR_WARM: readonly number[] = [311.13, 349.23, 392.0, 466.16, 523.25, 622.25];
const A_DORIAN: readonly number[] = [440.0, 493.88, 523.25, 587.33, 659.25, 783.99];
const D_DORIAN: readonly number[] = [293.66, 329.63, 349.23, 392.0, 440.0, 493.88];
const A_MAJOR: readonly number[] = [440.0, 493.88, 554.37, 659.25, 739.99, 880.0];
const BB_MAJOR: readonly number[] = [466.16, 523.25, 587.33, 698.46, 783.99, 932.33];
const F_LYDIAN: readonly number[] = [349.23, 392.0, 440.0, 493.88, 523.25, 659.25];
const D_MINOR_PENTA: readonly number[] = [587.33, 698.46, 783.99, 880.0, 1046.5, 1174.66];

export const TRACK_SCALES: Readonly<Record<MusicTrack, readonly number[]>> = {
  title: F_MAJOR,
  bloom: F_MAJOR,
  road: F_MAJOR,
  canvas: F_MAJOR,
  "enchanted-calm": F_MAJOR,
  talk: F_MAJOR,
  morning: F_MAJOR,
  lodge: F_MAJOR,
  home: C_MAJOR,
  "meadow-park": C_MAJOR,
  loft: C_MAJOR,
  melody: C_MAJOR,
  clubhouse: C_MAJOR,
  battle: C_MAJOR,
  silent: C_MAJOR,
  "morning-home": G_MAJOR,
  school: G_MAJOR,
  cafe: G_MAJOR,
  market: G_MAJOR,
  fishing: G_MAJOR,
  summit: G_MAJOR,
  encore: G_MAJOR,
  bay: D_MAJOR,
  "coastal-trail": D_MAJOR,
  island: D_MAJOR,
  sanctuary: D_MAJOR,
  festival: D_MAJOR,
  pass: EB_MAJOR,
  cottage: EB_MAJOR_WARM,
  hearts: EB_MAJOR_WARM,
  cavern: D_DORIAN,
  woods: A_DORIAN,
  "misty-path": A_DORIAN,
  hills: A_MAJOR,
  cabin: A_MAJOR,
  taco: A_MAJOR,
  arcade: BB_MAJOR,
  parlor: BB_MAJOR,
  enchanted: F_LYDIAN,
  boss: D_MINOR_PENTA,
  mystery: D_MINOR_PENTA,
};
