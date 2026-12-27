import {
  targetInteractable, targetPlaygroundProp, targetPuzzleAction, wildMarks,
  type NpcLifeSnapshot, type Point, type State, type World,
} from "../core";
import type { NpcChatterView } from "../ui/npc-chatter";
import { worldToScreen } from "./camera";
import { findPettableCompanion, findRestSpot } from "./companions";
import { findNearbySanctuaryCritter, findPebbleSkipSpot } from "./micro-delights";

export type PromptScreenView = {
  visible: boolean; label: string; name?: string; x: number; y: number;
  tone?: "default" | "heart";
};
export type NoticeMarkView = { key: string; mark: "?" | "!"; x: number; y: number };
export type DialogueRenderInfo = {
  open: boolean; speaker: string | null; revealed: number;
  length: number; choices: string[]; selected: number;
};

export const PEBBLE_SKIP_PROMPT_LIFT_Y = 144;

/** Projects the active overworld interaction prompt into CSS screen coordinates. */
export function computePromptScreenView(
  world: World, state: State, camera: Point | undefined,
  viewWidth: number, viewHeight: number, canvasWidth: number, canvasHeight: number,
  touchUi = false, isResting = false,
): PromptScreenView {
  const hidden: PromptScreenView = { visible: false, label: "", x: 0, y: 0 };
  if (camera === undefined) return hidden;
  const project = (worldPoint: Point): Point =>
    worldToScreen(worldPoint, camera, viewWidth, viewHeight, canvasWidth, canvasHeight);
  const show = (label: string, worldPoint: Point, tone?: "heart"): PromptScreenView => {
    const point = project(worldPoint);
    return { visible: true, label, x: point.x, y: point.y, ...(tone ? { tone } : {}) };
  };
  const target = targetInteractable(world, state) ?? targetPuzzleAction(world, state) ??
    targetPlaygroundProp(world, state);
  if (target !== undefined) {
    const isHeart = target.prompt === "Heart";
    const label = isHeart ? "♥ HEART" : (target.prompt ?? "Look").toUpperCase();
    return show(label, target.point, isHeart ? "heart" : undefined);
  }
  const clear =
    state.battle === null && state.arcade === null && state.dialogue === null &&
    state.transition === null && !state.journalOpen && state.finale === null &&
    state.cutscene === undefined;
  if (!clear || isResting) return hidden;
  const restSpot = findRestSpot(world, state);
  const companion = findPettableCompanion(world, state);
  if (touchUi) {
    if (restSpot !== null) return show("SIT", { x: restSpot.seatX, y: restSpot.seatY });
    if (companion !== null) return show("PET", { x: companion.x, y: companion.y });
  } else if (companion !== null || restSpot !== null) return hidden;
  const skipSpot = findPebbleSkipSpot(world, state);
  if (skipSpot !== null) {
    return show("SKIP", { x: skipSpot.x, y: skipSpot.y - PEBBLE_SKIP_PROMPT_LIFT_Y });
  }
  const critter = touchUi ? findNearbySanctuaryCritter(world, state) : null;
  return critter !== null ? show("PET", critter.point) : hidden;
}

/** Projects the active ambient NPC chatter bubble into CSS px, or returns null when hidden. */
export function computeNpcChatterScreenAnchor(
  world: Pick<World, "party">,
  state: Pick<State, "battle" | "arcade" | "dialogue" | "journalOpen" | "transition" | "finale">,
  chatter: NpcLifeSnapshot["chatter"],
  suppressNpcId: string | null,
  camera: Point | undefined,
  viewWidth: number, viewHeight: number, canvasWidth: number, canvasHeight: number,
  zoom = 1,
): NpcChatterView | null {
  if (
    chatter === null || camera === undefined || chatter.alpha <= 0.01 ||
    chatter.npcId === suppressNpcId || state.battle !== null || state.arcade !== null ||
    state.dialogue !== null || state.journalOpen || state.transition !== null ||
    state.finale === "credits"
  ) {
    return null;
  }
  const partyMember = world.party[chatter.npcId];
  const headOffset = partyMember !== undefined
    ? partyMember.box.height + 18 : chatter.adult ? 166 : 154;
  const point = worldToScreen(
    { x: chatter.x, y: chatter.y - headOffset },
    camera, viewWidth, viewHeight, canvasWidth, canvasHeight, zoom,
  );
  return {
    visible: true, npcId: chatter.npcId, speakerName: chatter.speakerName,
    text: chatter.text, tone: chatter.tone, x: point.x, y: point.y, alpha: chatter.alpha,
  };
}

/** Projects recurring critters' "?" and "!" notice marks into CSS screen coordinates. */
export function computeNoticeMarkViews(
  world: World, state: State, camera: Point | undefined,
  viewWidth: number, viewHeight: number, canvasWidth: number, canvasHeight: number,
): NoticeMarkView[] {
  if (
    camera === undefined || state.battle !== null || state.dialogue !== null ||
    state.arcade !== null || state.journalOpen || state.transition !== null
  ) {
    return [];
  }
  return wildMarks(world, state).flatMap((item) => {
    const kind = world.critters[item.kind];
    if (kind === undefined) return [];
    const head = { x: item.point.x, y: item.point.y - kind.overworldHeight - 6 };
    const point = worldToScreen(head, camera, viewWidth, viewHeight, canvasWidth, canvasHeight);
    return [{ key: item.key, mark: item.mark, x: point.x, y: point.y }];
  });
}

/** Projects the active dialogue slice into `DialogueRenderInfo`. */
export function computeDialogueRenderInfo(state: Pick<State, "dialogue">): DialogueRenderInfo {
  const d = state.dialogue;
  return {
    open: d !== null, speaker: d?.speaker ?? null, revealed: d?.revealed ?? 0,
    length: d?.text.length ?? 0, choices: d?.choices ?? [], selected: d?.selected ?? 0,
  };
}
