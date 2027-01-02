/** Maddie in a room with her own bed: at Fae's heels, on her way in, asleep, or coming back. */
export type CatNap = {
  phase: "along" | "going" | "asleep" | "coming";
  /** Seconds Fae has stood about, and how far Maddie is from her (0) to the bed (1). */
  still: number; way: number;
};
export type NapCue = {
  /** Fae is at the cat bed, talking about it. */
  asked: boolean;
  /** Fae took a step, or is in a talk or a scene. */
  busy: boolean;
  /** Fae is off out of the room. */
  leaving: boolean;
  /** Metres from Fae's heels to the bed. */
  far: number;
};
export const AWAKE: CatNap = { phase: "along", still: 0, way: 0 };
/** Seconds of nothing going on before a cat goes to bed by herself. */
export const DULL = 6;
/** Metres a second, at a trot. */
const TROT = 2.1;

export function stepNap(nap: CatNap, cue: NapCue, dt: number, reducedMotion: boolean): CatNap {
  const pace = reducedMotion ? 1 : dt * TROT / Math.max(0.4, cue.far);
  if (nap.phase === "along" || nap.phase === "coming") {
    const still = cue.busy || cue.leaving ? 0 : nap.still + dt;
    if (!cue.leaving && (cue.asked || still >= DULL)) return { ...nap, phase: "going", still: 0 };
    const way = Math.max(0, nap.way - pace);
    return { phase: way > 0 ? "coming" : "along", still, way };
  }
  if (cue.leaving) return { ...nap, phase: "coming", still: 0 };
  const way = Math.min(1, nap.way + pace);
  return { phase: way < 1 ? "going" : "asleep", still: 0, way };
}

/** Metres off the floor: a hop over the rim, then down on the cushion. */
export function napLift(way: number): number {
  const hop = Math.max(0, (way - 0.75) / 0.25);
  return hop * 0.12 + Math.sin(hop * Math.PI) * 0.28;
}
