import type {
  Direction, PartyAttention, PartyContent, PartyMember, Point, State, Tunables,
} from "../core";
import { facingToward, selectPartyOverworldPose } from "./animation";
import type { RestSpot } from "./companions";
import {
  companionIdlePose, composePose, idleBreathing, NEUTRAL_POSE, sitSquash, walkPose,
  type MotionPose,
} from "./motion";
import { liftShadowScale, type ShadowTransform } from "./overworld-scenery";
import { PET_REACTION_DURATION } from "./overworld-vfx-math";

export {
  ADULT_NPCS, areaEntityAtlases, computeFlyerVisual, INDOOR_AREAS, liftShadowScale, warmFlashTint,
  type EntityAtlas, type FlyerGlowTransform, type FlyerVisual, type ShadowTransform,
} from "./overworld-scenery";

export {
  computeBackdropTransform, computeCompanionEmoteSpecs, computeGlowTransform, computeLanternBlend,
  computeLanternMote, computeOverworldEmoteInputs, evaluateStarGemGlints, facingBackVector,
  LANTERN_MOTE_COUNT, LANTERN_MOTE_TINTS, PET_REACTION_DURATION, PET_SPARKLE_TINTS,
  spawnFootstepPuffs, spawnNpcFootstepPuff, SURFACE_PUFFS,
  type BackdropTransform, type CompanionEmoteSpec, type FootstepPuff, type StarGemGlint,
} from "./overworld-vfx-math";

export {
  computeCritterShadow, computeNpcOverworldHeight, computeNpcPose, computeNpcShadow,
  computeRoamerBobAndFacing, resolveNpcTextureFrame, resolveNpcWalkOrIdleFrame,
} from "./overworld-render-npc";

export function computeFaePose(
  state: State,
  livingMotion: boolean,
  walkCycleUnits: number,
  playerPos: Point,
  activeRest: { spot: RestSpot; elapsed: number } | null,
  activePet: { id: string; elapsed: number } | null,
): MotionPose {
  let pose: MotionPose = !livingMotion
    ? NEUTRAL_POSE
    : state.motion.moving
      ? walkPose(state.motion.distance, walkCycleUnits, true)
      : activeRest !== null
        ? {
            offsetX: 0,
            offsetY: 2,
            scaleX: 1 - Math.sin(activeRest.elapsed * 0.055) * 0.008,
            scaleY: 1 + Math.sin(activeRest.elapsed * 0.055) * 0.012,
            rotation: Math.sin(activeRest.elapsed * 0.04) * 0.018,
          }
        : idleBreathing(state.tick, 0);
  if (livingMotion && activePet !== null && activePet.elapsed < 22 && !state.motion.moving) {
    const petMember = state.party.find((item) => item.id === activePet.id);
    const nodDir = petMember !== undefined && petMember.x < playerPos.x ? -1 : 1;
    const nod = Math.sin((activePet.elapsed / 22) * Math.PI) * 0.05 * nodDir;
    pose = { ...pose, rotation: pose.rotation + nod };
  }
  return pose;
}

export type PartyFollowerTransform = {
  animation: string;
  frame: number;
  mirror: boolean;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  zIndex: number;
  shadow: ShadowTransform;
};

export type PartyFollowerTransformOptions = {
  activeRest?: boolean;
  partyAttention?: PartyAttention | null;
  dialogueTags?: readonly string[];
  paperFlipPose?: MotionPose;
  worldStory?: Record<string, unknown>;
  hasAnimation?: (animation: string) => boolean;
};

export function computePartyFollowerFacing(
  member: PartyMember,
  content: PartyContent,
  state: State,
  partner: Point | null,
  follow: Tunables["follow"],
  activePet: { id: string; elapsed: number } | null,
): Direction {
  const beingPetted = activePet !== null && activePet.id === member.id;
  const settled =
    !content.sits && !member.motion.moving && member.stillTicks >= follow.settleDelayTicks;
  return beingPetted && !member.motion.moving
    ? facingToward(member, state.player)
    : settled
      ? partner !== null
        ? facingToward(member, partner)
        : state.facing
      : member.facing;
}

export function computePartyFollowerTransform(
  member: PartyMember,
  content: PartyContent,
  state: State,
  index: number,
  pos: Point,
  partner: Point | null,
  shadowAlpha: number,
  livingMotion: boolean,
  follow: Tunables["follow"],
  activePet: { id: string; elapsed: number } | null,
  frameCountFor: (animation: string) => number,
  options?: PartyFollowerTransformOptions,
): PartyFollowerTransform {
  const beingPetted = activePet !== null && activePet.id === member.id;
  const facing = computePartyFollowerFacing(member, content, state, partner, follow, activePet);
  const side = facing === "right" ? "left" : facing;
  let mirror = facing === "right";
  const resting = !member.motion.moving &&
    (!content.sits || member.stillTicks >= follow.sitDelayTicks);
  let animation = resting ? `idle_${side}` : `walk_${side}`;
  const frameCount = frameCountFor(animation);
  let frame = member.motion.moving && frameCount > 0
    ? Math.floor((member.motion.distance / content.walkCycleUnits) * frameCount) % frameCount
    : 0;

  const expressive = selectPartyOverworldPose({
    world: { story: options?.worldStory ?? {} },
    state,
    member,
    facing,
    activeRest: options?.activeRest ?? false,
    beingPetted,
    partyAttention: options?.partyAttention ?? null,
    ...(options?.dialogueTags !== undefined ? { dialogueTags: options.dialogueTags } : {}),
  });
  if (expressive !== null && (options?.hasAnimation?.(expressive.animation) ?? true)) {
    animation = expressive.animation;
    frame = expressive.frame;
    mirror = expressive.mirror;
  }

  let pose: MotionPose = NEUTRAL_POSE;
  if (livingMotion) {
    const isSideBounder = member.id === "acorn-squirrel" &&
      (member.facing === "left" || member.facing === "right");
    if (member.motion.moving) {
      pose = walkPose(member.motion.distance, content.walkCycleUnits, true, isSideBounder);
    } else {
      pose = companionIdlePose(member.id, member.stillTicks, state.tick, index);
      if (content.sits) {
        pose = composePose(pose, sitSquash(member.stillTicks, follow.sitDelayTicks));
      }
    }
    if (beingPetted) {
      const e = activePet.elapsed;
      const decay = Math.max(0, 1 - e / PET_REACTION_DURATION);
      const hop = Math.abs(Math.sin(e / 4.2));
      pose = composePose(pose, {
        offsetX: 0,
        offsetY: -hop * 14 * (0.45 + 0.55 * decay),
        scaleX: 1 + (0.08 * (1 - hop) - 0.06 * hop) * decay,
        scaleY: 1 + (0.08 * hop - 0.06 * (1 - hop)) * decay,
        rotation: Math.sin(e / 3.8) * 0.12 * decay,
      });
    }
  }
  if (options?.paperFlipPose !== undefined) {
    pose = composePose(pose, options.paperFlipPose);
  }
  const baseScale = content.scale ?? 0.5;
  const shadowScale = liftShadowScale(pose.offsetY);
  const shadowWidth = content.box.width * 0.92 * shadowScale;
  return {
    animation,
    frame,
    mirror,
    x: pos.x + pose.offsetX,
    y: pos.y + pose.offsetY,
    scaleX: (mirror ? -baseScale : baseScale) * pose.scaleX,
    scaleY: baseScale * pose.scaleY,
    rotation: pose.rotation,
    zIndex: pos.y,
    shadow: {
      x: pos.x,
      y: pos.y,
      width: shadowWidth,
      height: shadowWidth * 0.38,
      alpha: shadowAlpha * shadowScale,
    },
  };
}
