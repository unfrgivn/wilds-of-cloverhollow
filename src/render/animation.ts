import {
  effectiveAreaNpcs,
  npcLivePoint,
  npcVisible,
  presentCritters,
  type Battle,
  type Critter,
  type CutscenePose,
  type Direction,
  type PartyAttention,
  type PartyMember,
  type Point,
  type State,
  type World,
} from "../core";
import {
  extractDialogueTags,
  parsePoseTags,
  type DialoguePoseKind,
} from "./animation-tags";
import { maddieIdlePhase } from "./companions";

export {
  extractDialogueTags,
  extractInkOutputTags,
  extractStoryKnotLineTags,
  parsePoseTags,
  type DialoguePoseDirective,
  type DialoguePoseKind,
} from "./animation-tags";

export type AnimationSelection = {
  animation: string;
  frame: number;
  mirror: boolean;
};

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

function faePoseFromDialogueKind(
  pose: DialoguePoseKind,
  facing: Direction,
): AnimationSelection | null {
  if (pose === "cheer") return { animation: "pose_cheer", frame: 0, mirror: false };
  if (pose === "shock") return { animation: "pose_shock", frame: 0, mirror: false };
  if (pose === "sit") return { animation: "pose_sit", frame: 0, mirror: facing === "right" };
  if (pose === "talk") return { animation: "pose_talk", frame: 0, mirror: facing === "right" };
  return null;
}

export function selectFaeOverworldPose(params: {
  world: Pick<World, "story" | "toolEvents">;
  state: State;
  facing: Direction;
  walkFrameCount: number;
  walkCycleUnits: number;
  activeRest: boolean;
  activePet: boolean;
  activeToolEventId?: string | null;
  dialogueTags?: readonly string[];
}): AnimationSelection {
  const {
    world, state, facing, walkFrameCount, walkCycleUnits,
    activeRest, activePet, activeToolEventId, dialogueTags,
  } = params;
  if (state.area === "harness" || state.motion.moving) {
    return selectFaeAnimation(facing, state.motion, walkFrameCount, walkCycleUnits);
  }

  if (state.dialogue !== null) {
    const tags = dialogueTags ?? extractDialogueTags(world, state);
    const directives = parsePoseTags(tags);
    const speakerLower = (state.dialogue.speaker ?? "").trim().toLowerCase();
    const match =
      directives.find((directive) => directive.target === "fae") ??
      directives.find((directive) => directive.target === "party") ??
      (speakerLower === "fae" || speakerLower === ""
        ? directives.find((directive) => directive.target === null)
        : undefined);
    if (match !== undefined) {
      const selected = faePoseFromDialogueKind(match.pose, facing);
      if (selected !== null) return selected;
    }
  }

  const activeEvent =
    activeToolEventId !== undefined && activeToolEventId !== null
      ? world.toolEvents.find((event) => event.id === activeToolEventId)
      : undefined;

  const isFlute =
    (state.dialogue !== null &&
      (state.dialogue.knot === "flute" ||
        state.dialogue.sound === "flute" ||
        state.dialogue.sound?.startsWith("flute-") === true)) ||
    activeEvent?.trigger === "flute";
  if (isFlute) {
    return { animation: "pose_tool_flute", frame: 0, mirror: facing === "right" };
  }

  const isLasso =
    activeEvent?.trigger === "lasso" ||
    (state.dialogue !== null &&
      state.dialogue.speaker === "Fae" &&
      /\blasso\b/i.test(state.dialogue.text) &&
      /\b(twirls?|loops?|pulls?|throws?|reels?|snags?)\b/i.test(state.dialogue.text));
  if (isLasso) {
    return { animation: "pose_tool_lasso", frame: 0, mirror: facing === "right" };
  }

  const isLantern =
    (state.lantern && state.battle === null) || activeEvent?.trigger === "lantern";
  if (isLantern) {
    return { animation: "pose_tool_lantern", frame: 0, mirror: facing === "right" };
  }

  if (activeRest) {
    return { animation: "pose_sit", frame: 0, mirror: facing === "right" };
  }

  if (activePet) {
    return { animation: "pose_cheer", frame: 0, mirror: false };
  }

  if (
    state.dialogue !== null &&
    state.dialogue.speaker === "Fae" &&
    state.dialogue.revealed > 0 &&
    state.dialogue.revealed < state.dialogue.text.length
  ) {
    return { animation: "pose_talk", frame: 0, mirror: facing === "right" };
  }

  return selectFaeAnimation(facing, state.motion, walkFrameCount, walkCycleUnits);
}

export function selectPartyOverworldPose(params: {
  world: Pick<World, "story">;
  state: State;
  member: PartyMember;
  facing: Direction;
  activeRest: boolean;
  beingPetted: boolean;
  partyAttention?: PartyAttention | null;
  dialogueTags?: readonly string[];
}): { animation: CharacterPoseName; frame: 0; mirror: boolean } | null {
  const {
    world, state, member, facing, activeRest, beingPetted, partyAttention, dialogueTags,
  } = params;
  if (
    state.area === "harness" ||
    member.motion.moving ||
    !(member.id in CHARACTER_POSE_ATLASES)
  ) {
    return null;
  }

  const isMaddie = member.id === "maddie";
  const isFriend = member.id === "sue" || member.id === "jordan";

  if (state.dialogue !== null) {
    const tags = dialogueTags ?? extractDialogueTags(world, state);
    const directives = parsePoseTags(tags);
    const speakerLower = (state.dialogue.speaker ?? "").trim().toLowerCase();
    const match =
      directives.find((directive) => directive.target === member.id) ??
      directives.find((directive) => directive.target === "party") ??
      (speakerLower === member.id
        ? directives.find((directive) => directive.target === null)
        : undefined);
    if (match !== undefined) {
      if (isMaddie && match.pose === "cheer") {
        return { animation: "pose_cheer", frame: 0, mirror: facing === "right" };
      }
      if (isFriend) {
        if (match.pose === "cheer") return { animation: "pose_cheer", frame: 0, mirror: false };
        if (match.pose === "shock") return { animation: "pose_shock", frame: 0, mirror: false };
        if (match.pose === "sit") {
          return { animation: "pose_sit", frame: 0, mirror: facing === "right" };
        }
      }
    }
  }

  if (beingPetted && isMaddie) {
    return { animation: "pose_cheer", frame: 0, mirror: facing === "right" };
  }
  if (partyAttention === "celebrate") {
    if (isMaddie) return { animation: "pose_cheer", frame: 0, mirror: facing === "right" };
    if (isFriend) return { animation: "pose_cheer", frame: 0, mirror: false };
  }
  if (activeRest && isFriend) {
    return { animation: "pose_sit", frame: 0, mirror: facing === "right" };
  }
  if (isMaddie && state.dialogue === null && state.battle === null) {
    const phase = maddieIdlePhase(member.stillTicks);
    const mirror = facing === "right";
    if (phase === "stretch") return { animation: "pose_stretch", frame: 0, mirror };
    if (phase === "groom") return { animation: "pose_groom", frame: 0, mirror };
    if (phase === "nap") return { animation: "pose_nap", frame: 0, mirror };
  }

  return null;
}

export function selectBattleActorPose(
  actorId: string,
  battle: Battle,
): { animation: CharacterPoseName; mirror: boolean } | null {
  if (battle.phase !== "soothed" && battle.phase !== "reward") return null;
  if (actorId === "fae" || actorId === "sue" || actorId === "jordan") {
    return { animation: "pose_cheer", mirror: false };
  }
  if (actorId === "maddie") {
    return { animation: "pose_cheer", mirror: true };
  }
  return null;
}

export function poseAtlasIdForCharacter(characterId: string): string | null {
  if (characterId === "milo" || characterId === "milo-hoodie") return "milo";
  return characterId in CHARACTER_POSE_ATLASES ? characterId : null;
}

export function selectCutsceneSpritePose(
  characterId: string,
  pose: CutscenePose,
  facing: Direction,
): { animation: CharacterPoseName; frame: 0; mirror: boolean } | null {
  if (characterId !== "milo" && characterId !== "milo-hoodie") return null;
  if (pose === "cheer" || pose === "hop") {
    return { animation: "pose_cheer", frame: 0, mirror: false };
  }
  if (pose === "shock") return { animation: "pose_shock", frame: 0, mirror: false };
  if (pose === "sit") return { animation: "pose_sit", frame: 0, mirror: facing === "right" };
  if (pose === "wave") return { animation: "pose_shy_wave", frame: 0, mirror: facing === "right" };
  return null;
}

function miloPoseFromDialogueKind(
  pose: DialoguePoseKind,
  facing: Direction,
): { animation: MiloPoseName; frame: 0; mirror: boolean } | null {
  const mirror = facing === "right";
  if (pose === "sit") return { animation: "pose_sit", frame: 0, mirror };
  if (pose === "sketch") return { animation: "pose_sketch", frame: 0, mirror };
  if (pose === "shy_wave") return { animation: "pose_shy_wave", frame: 0, mirror };
  if (pose === "cheer") return { animation: "pose_cheer", frame: 0, mirror: false };
  if (pose === "shock") return { animation: "pose_shock", frame: 0, mirror: false };
  if (pose === "hood_down") return { animation: "pose_hood_down", frame: 0, mirror: false };
  return null;
}

export function selectNpcOverworldPose(params: {
  world: Pick<World, "story">;
  state: State;
  npcId: string;
  facing: Direction;
  cutscenePose?: CutscenePose;
  dialogueTags?: readonly string[];
}): { animation: CharacterPoseName; frame: 0; mirror: boolean } | null {
  const { world, state, npcId, facing, cutscenePose, dialogueTags } = params;
  if (state.area === "harness" || (npcId !== "milo" && npcId !== "milo-hoodie")) return null;
  if (state.dialogue !== null) {
    const directives = parsePoseTags(dialogueTags ?? extractDialogueTags(world, state));
    const speakerLower = (state.dialogue.speaker ?? "").trim().toLowerCase();
    const match =
      directives.find((d) => d.target === npcId) ??
      directives.find((d) => d.target === "milo") ??
      (speakerLower === "milo" ? directives.find((d) => d.target === null) : undefined);
    if (match !== undefined) {
      const selected = miloPoseFromDialogueKind(match.pose, facing);
      if (selected !== null) return selected;
    }
  }
  return cutscenePose !== undefined ? selectCutsceneSpritePose(npcId, cutscenePose, facing) : null;
}

export function critterFrameFacesRight(
  critter: Pick<Critter, "facesRight">,
  frame: string,
): boolean {
  if (critter.facesRight === undefined) return false;
  if (critter.facesRight === "all") return true;
  return critter.facesRight.some((entry) => entry === frame);
}
