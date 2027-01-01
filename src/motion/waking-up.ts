import { createRiderPose, place, type RiderPose } from "../core";

/** How Fae lies and sits in her bed, in metres from the middle of it. */
export type InBed = RiderPose & {
  /** Her face turned aside on its neck, and her eyes shut. */
  turn: number; shut: boolean;
};
/** Seconds to sit up, and to hop from the bed to the floor. */
const RISE = 0.9; const HOP_OUT = 0.6;
/** Maddie waits for Fae to be out of her way. */
export const MADDIE_AFTER = 0.4; export const ALL_OUT = HOP_OUT + MADDIE_AFTER;

/** The line she lies along, across the bed from its middle. */
const LIES = -0.12;

const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
const smooth = (u: number): number => u * u * (3 - 2 * u);

/** How far up she is `t` seconds after she was woken. */
export const risen = (t: number): number => smooth(Math.max(0, Math.min(1, t / RISE)));

/** Asleep on her back at 0, with her face to the reader, and sitting against the pillow at 1. */
export function inBed(up: number): InBed {
  const pose = createRiderPose(); const hipX = mix(-0.72, -0.78, up);
  place(pose.hip, hipX, mix(1.02, 0.98, up), LIES);
  pose.pitch = mix(-1.36, -0.16, up); pose.yaw = mix(Math.PI / 2, 0.95, up);
  place(pose.footA, hipX + 0.45, 1, LIES + 0.12); place(pose.footB, hipX + 0.45, 1, LIES - 0.12);
  place(pose.handA, mix(hipX + 0.1, hipX + 0.3, up), mix(1.1, 1.27, up), LIES - 0.2);
  place(pose.handB, mix(hipX + 0.1, hipX + 0.24, up), mix(1.1, 1.27, up), LIES + 0.22);
  pose.sat = 1;
  return { ...pose, turn: -0.75 * (1 - up), shut: up < 0.35 };
}

/** Where she is on her way from the bed (0) to the rug (1), and how high. */
export function hopOut(t: number): { along: number; lift: number } {
  const u = Math.max(0, Math.min(1, t / HOP_OUT));
  return { along: smooth(u), lift: (1 - u) * 0.75 + Math.sin(u * Math.PI) * 0.45 };
}

/** Seconds for Mom to open the bedroom door, go out and shut it behind her. */
export const MOM_LEAVES = 2.1;
/** Her way out, in area pixels, through the door and clear of the wall behind it. */
const WAY_OUT = 90;

/** How far Mom has gone `t` seconds after the talk, and how wide the door stands, 0 to 1. */
export function momLeaving(t: number): { gone: number; open: number } {
  const between = (a: number, b: number): number =>
    smooth(Math.max(0, Math.min(1, (t - a) / (b - a))));
  return { gone: WAY_OUT * between(0.3, 1.5), open: between(0, 0.45) - between(1.5, MOM_LEAVES) };
}
