/** Something that turns once the story variable `when` is true. */
export type Turning = {
  when: string;
  /** What to look at while it does, in authored pixels. */
  watch?: { x: number; y: number };
  /** Where Fae stands wondering why it hasn't yet. */
  near?: { x: number; y: number };
  /** Moves it on by `dt` seconds, or straight to its place for Infinity. True while it moves. */
  turn: (on: boolean, dt: number) => boolean;
  /** What it does the whole time, such as drifting. */
  idle?: (seconds: number) => void;
};
