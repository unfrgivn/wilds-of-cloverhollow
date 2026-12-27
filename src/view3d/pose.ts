import type { CutscenePose } from "../core";
import { computeCutscenePoseTransform } from "../render/cutscene-math";

/** A cutscene pose as height off the ground and lean. */
export function poseOf(
  pose: CutscenePose | undefined, ticks: number | undefined, reducedMotion: boolean,
): { lift: number; tilt: number } {
  if (pose === undefined) return { lift: 0, tilt: 0 };
  const motion = computeCutscenePoseTransform(pose, ticks ?? 0, reducedMotion);
  return { lift: -motion.offsetY, tilt: -motion.rotation };
}
