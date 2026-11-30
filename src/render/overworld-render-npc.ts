import type { Critter, Direction, Npc, Point, PresentCritter, State } from "../core";
import {
  DEFAULT_WALK_CYCLE_UNITS,
  fairyHover,
  idleBreathing,
  NEUTRAL_POSE,
  roamerHop,
  type MotionPose,
} from "./motion";
import { ADULT_NPCS, liftShadowScale, type ShadowTransform } from "./overworld-scenery";

export function resolveNpcTextureFrame(
  animations: Record<string, string[]> | undefined,
  facing: Direction,
  idleTicks: readonly number[],
  tick: number,
): { animation: string; mirror: boolean; frameName: string | undefined } {
  const wanted = `idle_${facing}`;
  const mirror =
    facing === "right" &&
    animations?.[wanted] === undefined &&
    animations?.idle_left !== undefined;
  const animation = mirror
    ? "idle_left"
    : animations?.[wanted] !== undefined
      ? wanted
      : "idle_down";
  const names = animations?.[animation] ?? [];
  let index = 0;
  if (animation === "idle_down" && names.length === idleTicks.length && idleTicks.length > 0) {
    const cycle = idleTicks.reduce((sum, ticks) => sum + ticks, 0);
    let left = tick % cycle;
    while (left >= (idleTicks[index] ?? cycle)) {
      left -= idleTicks[index] ?? cycle;
      index += 1;
    }
  }
  return { animation, mirror, frameName: names[index] ?? names[0] };
}

export function resolveNpcWalkOrIdleFrame(
  animations: Record<string, string[]> | undefined,
  facing: Direction,
  idleTicks: readonly number[],
  tick: number,
  cutsceneMoving: boolean,
  liveDistance: number,
  walkCycleUnits = DEFAULT_WALK_CYCLE_UNITS,
): { mirror: boolean; frameName: string | undefined } {
  if (cutsceneMoving) {
    const wantedWalk = `walk_${facing}`;
    const walkMirror = facing === "right" &&
      animations?.[wantedWalk] === undefined && animations?.walk_left !== undefined;
    const walkAnim = walkMirror ? "walk_left"
      : animations?.[wantedWalk] !== undefined ? wantedWalk : undefined;
    const walkFrames = walkAnim === undefined ? undefined : animations?.[walkAnim];
    if (walkFrames !== undefined && walkFrames.length > 0) {
      const stride = walkCycleUnits > 0 ? walkCycleUnits : DEFAULT_WALK_CYCLE_UNITS;
      const idx = Math.floor((liveDistance / stride) * walkFrames.length) % walkFrames.length;
      return { mirror: walkMirror, frameName: walkFrames[idx] ?? walkFrames[0] };
    }
  }
  const resolved = resolveNpcTextureFrame(animations, facing, idleTicks, tick);
  return { mirror: resolved.mirror, frameName: resolved.frameName };
}

export function computeNpcOverworldHeight(npc: Npc, critter: Critter | undefined): number {
  if (critter !== undefined) return critter.overworldHeight;
  if (npc.id === "oliver" || npc.id.startsWith("fairy-")) return 72;
  return ADULT_NPCS.has(npc.id) ? 132 : 114;
}

export function computeNpcPose(
  npcId: string,
  npcIndex: number,
  tick: number,
  livingMotion: boolean,
): MotionPose {
  if (!livingMotion || npcId === "bus-stop") return NEUTRAL_POSE;
  if (npcId.startsWith("fairy-")) return fairyHover(tick, npcIndex);
  return idleBreathing(tick, (npcIndex + 1) * 0.9);
}

export function computeNpcShadow(
  npcId: string,
  point: Point,
  pose: MotionPose,
  shadowAlpha: number,
  adultOverride?: boolean,
): ShadowTransform {
  if (npcId.startsWith("fairy-")) {
    const altScale = liftShadowScale(pose.offsetY);
    return {
      x: point.x,
      y: point.y + 8,
      width: 28 * altScale,
      height: 12 * altScale,
      alpha: 0.24 * altScale,
    };
  }
  const isAdult = adultOverride ?? ADULT_NPCS.has(npcId);
  const width = npcId === "oliver" ? 34 : isAdult ? 52 : 48;
  const hopScale = liftShadowScale(pose.offsetY);
  return {
    x: point.x,
    y: point.y,
    width: width * hopScale,
    height: width * 0.38 * hopScale,
    alpha: shadowAlpha * hopScale,
  };
}

export function computeRoamerBobAndFacing(
  critter: PresentCritter,
  state: State,
  index: number,
  point: Point,
  noticeTicks: number,
  livingMotion: boolean,
): { calm: boolean; frame: "calm_idle_01" | "chaos_idle_01"; flipX: boolean; pose: MotionPose } {
  const calm = critter.mood === "calm";
  const frame = calm ? "calm_idle_01" : "chaos_idle_01";
  const roamer = critter.wild;
  const talking = calm && state.dialogue !== null && state.dialogue.knot === critter.kind.calmKnot;
  const flipX = talking
    ? state.player.x > point.x
    : roamer !== null && roamer.facing === "right";
  const pose = !livingMotion
    ? NEUTRAL_POSE
    : roamer !== null
      ? roamerHop(
          state.tick,
          roamer.moving,
          roamer.notice >= noticeTicks,
          roamer.notice,
          noticeTicks,
          roamer.facing,
        )
      : idleBreathing(state.tick, (index + 1) * 1.1, calm ? 0.012 : 0.02);
  return { calm, frame, flipX, pose };
}

export function computeCritterShadow(
  point: Point,
  overworldHeight: number,
  offsetY: number,
  shadowAlpha: number,
): ShadowTransform {
  const baseWidth = Math.min(76, Math.max(36, overworldHeight * 0.56));
  const hopScale = liftShadowScale(offsetY);
  return {
    x: point.x,
    y: point.y,
    width: baseWidth * hopScale,
    height: baseWidth * 0.38 * hopScale,
    alpha: shadowAlpha * hopScale,
  };
}
