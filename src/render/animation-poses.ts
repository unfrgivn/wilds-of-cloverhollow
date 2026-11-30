import {
  effectiveAreaNpcs, npcLivePoint, npcVisible, presentCritters, type Direction, type Point,
  type State, type World,
} from "../core";
import type { DialoguePoseKind } from "./animation-tags";

export type AnimationSelection = { animation: string; frame: number; mirror: boolean };

export const CHARACTER_POSE_ATLASES: Readonly<Record<string, string>> = {
  fae: "assets/characters/fae/fae-poses.json",
  maddie: "assets/characters/maddie/maddie-poses.json",
  sue: "assets/characters/sue/sue-poses.json",
  jordan: "assets/characters/jordan/jordan-poses.json",
  milo: "assets/characters/milo/milo-poses.json",
};

export type FaePoseName =
  | "pose_cheer" | "pose_shock" | "pose_sit" | "pose_talk"
  | "pose_tool_lantern" | "pose_tool_lasso" | "pose_tool_flute";

export type MaddiePoseName = "pose_groom" | "pose_stretch" | "pose_nap" | "pose_cheer";
export type FriendPoseName = "pose_cheer" | "pose_shock" | "pose_sit";
export type MiloPoseName =
  | "pose_sit" | "pose_cheer" | "pose_shock" | "pose_sketch" | "pose_shy_wave" | "pose_hood_down";
export type CharacterPoseName = FaePoseName | MaddiePoseName | FriendPoseName | MiloPoseName;

export function facingToward(from: Point, to: Point): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
}

export function dialoguePartner(world: World, state: State): Point | null {
  if (state.dialogue === null) return null;
  const knot = state.dialogue.knot;
  const area = world.areas[state.area];
  const npc =
    area === undefined
      ? undefined
      : effectiveAreaNpcs(world, state, area).find(
          (item) => npcVisible(world, state, item) && item.knot === knot,
        );
  if (npc !== undefined) {
    const live = npcLivePoint(state, npc);
    return { x: live.x, y: live.y };
  }
  const calm = presentCritters(world, state)
    .filter((item) => item.mood === "calm" && item.kind.calmKnot === knot)
    .sort((a, b) =>
      (a.point.x - state.player.x) ** 2 + (a.point.y - state.player.y) ** 2 -
      ((b.point.x - state.player.x) ** 2 + (b.point.y - state.player.y) ** 2))[0];
  return calm?.point ?? null;
}

export function dialogueFacing(world: World, state: State): Direction | null {
  const partner = dialoguePartner(world, state);
  return partner === null ? null : facingToward(state.player, partner);
}

export function selectFaeAnimation(
  facing: Direction,
  motion: State["motion"],
  frameCount: number,
  walkCycleUnits: number,
): AnimationSelection {
  const side = facing === "right" ? "left" : facing;
  const mirror = facing === "right";
  if (!motion.moving) {
    return { animation: `idle_${side}`, frame: 0, mirror };
  }
  const progress = motion.distance / walkCycleUnits;
  const frame = Math.floor(progress * frameCount) % frameCount;
  return { animation: `walk_${side}`, frame, mirror };
}

export function faePoseFromDialogueKind(
  pose: DialoguePoseKind,
  facing: Direction,
): AnimationSelection | null {
  if (pose === "cheer") return { animation: "pose_cheer", frame: 0, mirror: false };
  if (pose === "shock") return { animation: "pose_shock", frame: 0, mirror: false };
  if (pose === "sit") return { animation: "pose_sit", frame: 0, mirror: facing === "right" };
  if (pose === "talk") return { animation: "pose_talk", frame: 0, mirror: facing === "right" };
  return null;
}
