/** Fae out of hearts: the dark closes round her, she spins, and down she goes. */
export type Faint = {
  /** 0 is the whole picture, 1 a pool of light with only her in it. */
  dark: number;
  /** How far she has spun, in radians, and how far she leans as she loses her balance. */
  spin: number; sway: number;
  /** 0 on her feet, 1 on the ground. */
  down: number;
  shut: boolean;
  /** Stars round her head, 0 to 1, and then she is fast asleep. */
  dizzy: number; asleep: boolean;
};

/** In ticks. The rest screen's buttons come up at 112 (`defeatOptionsReady`). */
export const FAINT = { dark: 26, spin: 12, wobble: 76, fall: 88, land: 102 };
const TURNS = 3;

const ramp = (from: number, to: number, at: number): number =>
  Math.max(0, Math.min(1, (at - from) / (to - from)));
const smooth = (u: number): number => u * u * (3 - 2 * u);

export function faintAt(ticks: number, reducedMotion: boolean): Faint {
  if (reducedMotion) {
    return { dark: 1, spin: 0, sway: 0, down: 1, shut: true, dizzy: 0, asleep: true };
  }
  const turned = ramp(FAINT.spin, FAINT.wobble, ticks);
  // Fast at first, and slower as her head swims. She ends up facing the reader.
  const spin = (1 - (1 - turned) ** 1.7) * TURNS * Math.PI * 2;
  const fallen = ramp(FAINT.fall, FAINT.land, ticks);
  // She tips faster and faster, and bounces once.
  const bounce = Math.sin(ramp(FAINT.land, FAINT.land + 10, ticks) * Math.PI) * 0.06;
  const reeling = ramp(FAINT.spin, FAINT.fall, ticks) * (1 - fallen);
  return {
    dark: smooth(ramp(0, FAINT.dark, ticks)), spin,
    sway: 0.2 * reeling * Math.sin(ticks * 0.21),
    down: fallen ** 2 - bounce, shut: ticks >= FAINT.fall,
    dizzy: ramp(FAINT.spin, FAINT.spin + 12, ticks) *
      (1 - ramp(FAINT.land, FAINT.land + 14, ticks)),
    asleep: ticks >= FAINT.land + 20,
  };
}
