/** Lowering a hood: both hands up, back it goes, a wipe of the eyes, glasses on. Seconds. */
export const HOOD_SECONDS = 4.4;

export type HoodPose = {
  /** 0 is up over the hair, 1 lies down the back. */
  back: number;
  /** How far both hands are up at the hood. */
  reach: number;
  /** How far the right sleeve is at the eyes. */
  wipe: number;
  /** How far the right hand is at the glasses, putting them on. */
  don: number;
  /** 0 is no glasses, 1 is glasses on. */
  glasses: number;
};

const ramp = (t: number, from: number, to: number): number => {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
};

export function hoodPose(t: number): HoodPose {
  return {
    back: ramp(t, 0.6, 1.4), reach: ramp(t, 0, 0.5) - ramp(t, 1.35, 1.8),
    wipe: ramp(t, 1.85, 2.2) - ramp(t, 2.95, 3.25),
    don: ramp(t, 3.35, 3.75) - ramp(t, 3.95, HOOD_SECONDS), glasses: ramp(t, 3.35, 3.75),
  };
}
