import type { Marks } from "../scene/marks.js";
import {
  targetInteractable, targetPlaygroundProp, targetPuzzleAction, wildMarks,
  type NpcLifeSnapshot, type Point, type State, type World,
} from "../core";
import { findPettableCompanion, findRestSpot } from "../core/rest";
import { findPebbleSkipSpot } from "../motion/beach";
import { isOverworldClear } from "../motion/overworld";
import { findNearbySanctuaryCritter } from "../motion/sanctuary";
import type { NpcChatterView } from "../ui/npc-chatter";
import type { Projector } from "./projector";
import { promptName } from "./target-name";

export type PromptScreenView = {
  visible: boolean; label: string; name?: string; x: number; y: number;
  tone?: "default" | "heart";
};
export type NoticeMarkView = { key: string; mark: "?" | "!"; x: number; y: number };
/** What the action key would do, and the spot in the world it would do it to. */
export type Prompt = { label: string; point: Point; tone?: "heart" };

const PROMPT_LIFT = 74;
// Cats and calm critters are knee high.
const PET_LIFT = 38;
const HIDDEN: PromptScreenView = { visible: false, label: "", x: 0, y: 0 };

export function promptFor(
  world: World, state: State, touchUi = false, resting = false,
): Prompt | null {
  const target = targetInteractable(world, state) ?? targetPuzzleAction(world, state) ??
    targetPlaygroundProp(world, state);
  if (target !== undefined) {
    return target.prompt === "Heart"
      ? { label: "♥ HEART", point: target.point, tone: "heart" }
      : { label: (target.prompt ?? "Look").toUpperCase(), point: target.point };
  }
  if (!isOverworldClear(state) || resting) return null;
  const restSpot = findRestSpot(world, state);
  const companion = findPettableCompanion(world, state);
  if (touchUi) {
    if (restSpot !== null) return { label: "SIT", point: { x: restSpot.seatX, y: restSpot.seatY } };
    if (companion !== null) return { label: "PET", point: { x: companion.x, y: companion.y } };
  } else if (companion !== null || restSpot !== null) return null;
  const skipSpot = findPebbleSkipSpot(world, state);
  if (skipSpot !== null) return { label: "SKIP", point: { x: skipSpot.x, y: skipSpot.y } };
  const critter = touchUi ? findNearbySanctuaryCritter(world, state) : null;
  return critter === null ? null : { label: "PET", point: critter.point };
}

export function promptOnScreen(
  world: World, state: State, projector: Projector, touch: boolean, resting: boolean,
  marks: Marks | undefined,
): PromptScreenView {
  const area = world.areas[state.area];
  const prompt = promptFor(world, state, touch, resting);
  if (area === undefined || prompt === null || state.journalOpen) return HIDDEN;
  const { label, point, tone } = prompt;
  const thing = marks?.get(targetInteractable(world, state)?.id ?? "");
  const at = thing !== undefined ? projector.spotToScreen(thing)
    : projector.toScreen(area, point, label === "PET" ? PET_LIFT : PROMPT_LIFT);
  if (at === null) return HIDDEN;
  const name = promptName(world, state);
  return { visible: true, label, ...at, name, ...(tone ? { tone } : {}) };
}

/** Recurring critters' "?" and "!" marks, over their heads. */
export function noticesOnScreen(
  world: World, state: State, projector: Projector,
): NoticeMarkView[] {
  const area = world.areas[state.area];
  if (
    area === undefined || state.battle !== null || state.dialogue !== null ||
    state.arcade !== null || state.journalOpen || state.transition !== null
  ) return [];
  return wildMarks(world, state).flatMap(({ key, mark, kind, point }) => {
    const critter = world.critters[kind];
    if (critter === undefined) return [];
    const at = projector.toScreen(area, point, Math.min(70, critter.overworldHeight) + 12);
    return at === null ? [] : [{ key, mark, ...at }];
  });
}

export function chatterOnScreen(
  world: World, state: State, projector: Projector, chatter: NpcLifeSnapshot["chatter"],
  suppressNpcId: string | null, prompt: PromptScreenView,
): NpcChatterView | null {
  const area = world.areas[state.area];
  if (
    area === undefined || chatter === null || chatter.alpha <= 0.01 ||
    chatter.npcId === suppressNpcId || state.battle !== null || state.arcade !== null ||
    state.dialogue !== null || state.journalOpen || state.transition !== null ||
    state.finale === "credits"
  ) return null;
  const lift = world.party[chatter.npcId]?.sits === true ? 42 : chatter.adult ? 76 : 68;
  const at = projector.toScreen(area, { x: chatter.x, y: chatter.y }, lift);
  // A label names something Fae can do, so a passing remark gives way to it.
  if (at === null) return null;
  const { innerWidth, innerHeight } = window;
  if (prompt.visible && Math.abs(prompt.x - at.x) < Math.max(210, innerWidth * 0.17) &&
    Math.abs(prompt.y - at.y) < Math.max(100, innerHeight * 0.16)) return null;
  const { npcId, speakerName, text, tone, alpha } = chatter;
  return { visible: true, npcId, speakerName, text, tone, alpha, ...at };
}
