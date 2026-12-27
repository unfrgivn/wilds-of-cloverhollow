import type { Marks } from "../scene/marks.js";
import {
  targetInteractable, wildMarks, type NpcLifeSnapshot, type Point, type State, type World,
} from "../core";
import {
  computeNoticeMarkViews, computeNpcChatterScreenAnchor, computePromptScreenView,
  type NoticeMarkView, type PromptScreenView,
} from "../render/view-projections";
import type { NpcChatterView } from "../ui/npc-chatter";
import type { Projector } from "./projector";
import { promptName } from "./target-name";

// The 2D rules decide what to show and where in the world. Handing them a camera that
// changes nothing returns those world points untouched, ready for the 3D camera.
const FLAT = { camera: { x: 0, y: 0 }, size: 1000 } as const;
const PROMPT_LIFT = 74;
// Cats and calm critters are knee high.
const PET_LIFT = 38;
const HIDDEN: PromptScreenView = { visible: false, label: "", x: 0, y: 0 };

export function promptOnScreen(
  world: World, state: State, projector: Projector, touch: boolean, resting: boolean,
  marks: Marks | undefined,
): PromptScreenView {
  const area = world.areas[state.area];
  const { camera, size } = FLAT;
  const flat = computePromptScreenView(
    world, state, camera, size, size, size, size, touch, resting,
  );
  if (area === undefined || !flat.visible || state.journalOpen) return HIDDEN;
  const thing = marks?.get(targetInteractable(world, state)?.id ?? "");
  const at = thing !== undefined ? projector.spotToScreen(thing)
    : projector.toScreen(area, flat, flat.label === "PET" ? PET_LIFT : PROMPT_LIFT);
  return at === null ? HIDDEN : { ...flat, ...at, name: promptName(world, state) };
}

export function noticesOnScreen(
  world: World, state: State, projector: Projector,
): NoticeMarkView[] {
  const area = world.areas[state.area];
  if (area === undefined) return [];
  const { camera, size } = FLAT;
  const marked = new Map(wildMarks(world, state).map((item) => [item.key, item]));
  return computeNoticeMarkViews(world, state, camera, size, size, size, size).flatMap((view) => {
    const item = marked.get(view.key);
    const kind = item === undefined ? undefined : world.critters[item.kind];
    if (item === undefined || kind === undefined) return [];
    const at = projector.toScreen(area, item.point, Math.min(70, kind.overworldHeight) + 12);
    return at === null ? [] : [{ ...view, ...at }];
  });
}

export function chatterOnScreen(
  world: World, state: State, projector: Projector, chatter: NpcLifeSnapshot["chatter"],
  suppressNpcId: string | null, prompt: PromptScreenView,
): NpcChatterView | null {
  const area = world.areas[state.area];
  const { camera, size } = FLAT;
  const flat = computeNpcChatterScreenAnchor(
    world, state, chatter, suppressNpcId, camera, size, size, size, size,
  );
  if (area === undefined || flat === null || chatter === null) return null;
  const feet: Point = { x: chatter.x, y: chatter.y };
  const lift = world.party[chatter.npcId]?.sits === true ? 42 : chatter.adult ? 76 : 68;
  const at = projector.toScreen(area, feet, lift);
  // A label names something Fae can do, so a passing remark gives way to it.
  if (at === null) return null;
  const { innerWidth, innerHeight } = window;
  if (prompt.visible && Math.abs(prompt.x - at.x) < Math.max(210, innerWidth * 0.17) &&
    Math.abs(prompt.y - at.y) < Math.max(100, innerHeight * 0.16)) return null;
  return { ...flat, ...at };
}
