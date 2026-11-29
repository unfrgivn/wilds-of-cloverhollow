import type { Direction, World } from "../core";
import { fairyHover, idleBreathing, npcLivingPose, type MotionPose } from "./motion-npc";

export { fairyHover, idleBreathing, npcLivingPose, type MotionPose };

export const DEFAULT_WALK_CYCLE_UNITS = 126;

export function resolveCharacterWalkCycleUnits(
  world: Pick<World, "party" | "tunables">,
  characterId: string,
): number {
  return world.party[characterId]?.walkCycleUnits ?? world.tunables.walkCycleUnits;
}

export const NEUTRAL_POSE: MotionPose = {
  offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0,
};

export function composePose(a: MotionPose, b: MotionPose): MotionPose {
  return {
    offsetX: a.offsetX + b.offsetX,
    offsetY: a.offsetY + b.offsetY,
    scaleX: a.scaleX * b.scaleX,
    scaleY: a.scaleY * b.scaleY,
    rotation: a.rotation + b.rotation,
  };
}

export function walkPose(
  distance: number,
  walkCycleUnits: number,
  moving: boolean,
  isSideBounder = false,
): MotionPose {
  if (!moving || walkCycleUnits <= 0) return { ...NEUTRAL_POSE };
  const phase = (((distance / walkCycleUnits) % 1) + 1) % 1;
  const cos4 = Math.cos(phase * Math.PI * 4);
  const scaleY = 1 + 0.022 * cos4;
  const scaleX = 1 - 0.016 * cos4;
  const offsetY = isSideBounder
    ? -Math.sin(((phase * 2) % 1) * Math.PI) * 7
    : -Math.abs(Math.sin(phase * Math.PI * 2)) * 2.5;
  return { offsetX: 0, offsetY, scaleX, scaleY, rotation: 0 };
}

// 8-tick feet-anchored squash-pop right as a sitter settles down.
const SIT_SQUASH_Y: readonly number[] = [0.9, 0.92, 0.97, 1.04, 1.03, 1.01, 0.995, 1.0];
const SIT_SQUASH_X: readonly number[] = [1.07, 1.05, 1.02, 0.97, 0.98, 0.99, 1.003, 1.0];

export function sitSquash(stillTicks: number, sitDelayTicks: number): MotionPose {
  const elapsed = stillTicks - sitDelayTicks;
  if (elapsed < 0 || elapsed >= SIT_SQUASH_Y.length) return { ...NEUTRAL_POSE };
  const index = Math.floor(elapsed);
  return {
    offsetX: 0,
    offsetY: 0,
    scaleX: SIT_SQUASH_X[index] ?? 1,
    scaleY: SIT_SQUASH_Y[index] ?? 1,
    rotation: 0,
  };
}

export function roamerHop(
  tick: number,
  moving: boolean,
  chasing: boolean,
  notice: number,
  noticeTicks: number,
  facing: Direction = "left",
): MotionPose {
  // Playful startle jump right as a roaming critter spots Fae and pops "!".
  if (notice >= noticeTicks && notice < noticeTicks + 12) {
    const progress = (notice - noticeTicks + 1) / 12;
    const arc = Math.sin(progress * Math.PI);
    return {
      offsetX: 0,
      offsetY: -12 * arc,
      scaleX: 1 - 0.06 * arc,
      scaleY: 1 + 0.08 * arc,
      rotation: 0,
    };
  }
  if (!moving) return idleBreathing(tick, 0, 0.015);
  const period = chasing ? 3.2 : 4.5;
  const wave = Math.abs(Math.sin(tick / period));
  const lift = wave * (chasing ? 6 : 4);
  const landing = wave < 0.25 ? 1 - wave / 0.25 : 0;
  const scaleY = 1 - 0.05 * landing + 0.03 * wave;
  const scaleX = 1 + 0.04 * landing - 0.02 * wave;
  const sign = facing === "right" ? 1 : facing === "left" ? -1 : 0;
  const rotation = sign * (chasing ? 0.08 : 0.03);
  return { offsetX: 0, offsetY: -lift, scaleX, scaleY, rotation };
}

export function companionIdlePose(
  id: string,
  stillTicks: number,
  tick: number,
  index: number,
): MotionPose {
  const base = idleBreathing(tick, (index + 1) * 1.3);
  if (stillTicks < 180) return base;

  if (id === "maddie") {
    const wave = Math.sin(tick / 34);
    return {
      offsetX: 0,
      offsetY: 0,
      scaleX: 1.035,
      scaleY: 0.96 + 0.02 * wave,
      rotation: 0,
    };
  }

  if (id === "pond-pup") {
    const local = ((tick + index * 13) % 110 + 110) % 110;
    if (local < 16) {
      const phase = local / 16;
      const arc = Math.sin(phase * Math.PI);
      return {
        offsetX: 0,
        offsetY: -7 * arc,
        scaleX: 1 - 0.03 * arc,
        scaleY: 1 + 0.04 * arc,
        rotation: 0.06 * Math.sin(phase * 3 * Math.PI),
      };
    }
    return {
      ...base,
      rotation: 0.018 * Math.sin(tick / 14 + index),
    };
  }

  if (id === "acorn-squirrel") {
    const local = ((tick + index * 19) % 95 + 95) % 95;
    if (local < 14) {
      const phase = local / 14;
      const hop = Math.abs(Math.sin(phase * Math.PI * 2));
      return {
        offsetX: 0,
        offsetY: -5.5 * hop,
        scaleX: 1 - 0.03 * hop,
        scaleY: 1 + 0.05 * hop,
        rotation: 0.045 * Math.sin(phase * Math.PI * 2),
      };
    }
    return {
      ...idleBreathing(tick, (index + 1) * 1.1, 0.018),
      rotation: 0.015 * Math.sin(tick / 19 + index),
    };
  }

  if (id === "ribbon-bunny") {
    const local = ((tick + index * 23) % 100 + 100) % 100;
    if (local < 16) {
      const phase = local / 16;
      const arc = Math.sin(phase * Math.PI);
      return {
        offsetX: 0,
        offsetY: -6 * arc,
        scaleX: 1 - 0.025 * arc,
        scaleY: 1 + 0.055 * arc,
        rotation: 0.03 * Math.sin(phase * Math.PI * 2),
      };
    }
    return {
      ...idleBreathing(tick, (index + 1) * 1.1, 0.017),
      offsetY: -0.8 * Math.max(0, Math.sin(tick / 20 + index)),
    };
  }

  const sway = Math.sin(tick / 38 + index);
  return {
    offsetX: 1.5 * sway,
    offsetY: base.offsetY,
    scaleX: base.scaleX,
    scaleY: base.scaleY,
    rotation: 0.024 * sway,
  };
}

export const PAPER_FLIP_TICKS = 8;

export type HorizontalFacing = "left" | "right";

export type PaperFlipState = {
  facing: HorizontalFacing | null;
  startTick: number | null;
};

export function isHorizontalFacing(facing: Direction): facing is HorizontalFacing {
  return facing === "left" || facing === "right";
}

export function stepPaperFlip(
  previous: PaperFlipState | undefined,
  facing: Direction,
  tick: number,
): PaperFlipState {
  if (previous === undefined) {
    return { facing: isHorizontalFacing(facing) ? facing : null, startTick: null };
  }
  const activeStart =
    previous.startTick !== null && tick >= previous.startTick ? previous.startTick : null;
  if (!isHorizontalFacing(facing)) return { facing: previous.facing, startTick: activeStart };
  if (previous.facing === null) return { facing, startTick: null };
  if (facing !== previous.facing) return { facing, startTick: tick };
  return { facing: previous.facing, startTick: activeStart };
}

export function paperFlipPose(
  elapsed: number,
  enabled = true,
  duration = PAPER_FLIP_TICKS,
): MotionPose {
  if (!enabled || !Number.isFinite(elapsed) || duration <= 0 || elapsed < 0 || elapsed >= duration)
    return { ...NEUTRAL_POSE };
  const progress = elapsed / duration;
  const card = Math.abs(Math.cos(progress * Math.PI));
  const settle = progress > 0.7 ? Math.sin(((progress - 0.7) / 0.3) * Math.PI) * 0.08 : 0;
  const scaleX = 0.16 + 0.84 * card + settle;
  const arc = Math.sin(progress * Math.PI);
  const scaleY = 1 + 0.038 * arc;
  const offsetY = -1.6 * arc;
  return { offsetX: 0, offsetY, scaleX, scaleY, rotation: 0 };
}
