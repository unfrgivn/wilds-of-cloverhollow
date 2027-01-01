import type { ActionFrame, Passage, Point, State, World } from "./types";
import { isArcadeGameId, type ArcadeGameId } from "./arcade";
import { applyItemTags } from "./battle-assists";
import { effectiveAreaNpcs } from "./decor";
import { runInk, storyHasKnot } from "./ink";
import { npcLivePoint } from "./npc-stroll";
import { haltedParty, npcVisible, spawnParty } from "./party";
import { clearPlaygroundState } from "./playground";
import { clearPuzzleArea } from "./puzzles";
import { inkFacts, rollWild } from "./roam";
import { blankInput } from "./sim-state";
import { restoreFullVitals } from "./vitals";

export const FLUTE_KNOT = "flute";

// A line tagged `travel: <area>.<spawn>` sends Fae there when the
// conversation closes; the target carries forward through the lines after it.
// `swing: <area>.<spawn>` does too, but she swings there on the lasso, and
// `rope: <interactable>` puts her lasso round that thing for its own line.
// `errand: <interactable>` sends an animal friend to it.
// `sail: <interactable>` takes everybody out on the ride there, until a `travel:` brings them in.
// `abed` finds Fae asleep in her own bed.
// `look: <x>, <y>` turns the camera to that spot for its own line.
export function dialogueState(
  knot: string,
  result: ReturnType<typeof runInk>,
  carried?: { area: string; spawn: string; by?: Passage },
  carriedPlay?: { game: ArcadeGameId; price: number },
  carriedPartnerPoint?: Point,
  carriedShrine?: "encore",
  carriedOpenDecor?: "clubhouse" | "bedroom",
  carriedOpenWorkbench?: "garden" | "workbench",
): State["dialogue"] {
  const way = result.line?.tags.map((item) => /^(travel|swing|hop):\s*([^.\s]+)\.([^.\s]+)$/
    .exec(item.trim())).find((item) => item !== null);
  const rope = result.line?.tags.find((item) => item.startsWith("rope:"))
    ?.slice("rope:".length).trim();
  const errand = result.line?.tags.find((item) => item.startsWith("errand:"))
    ?.slice("errand:".length).trim();
  const sail = result.line?.tags.find((item) => item.startsWith("sail:"))
    ?.slice("sail:".length).trim();
  const look = result.line?.tags.map((item) =>
    /^look:\s*(\d+)\s*,\s*(\d+)$/.exec(item.trim())).find((item) => item !== null);
  const play = result.line?.tags.map((item) =>
    /^play:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(item.trim())).find((item) => item !== null);
  let playValue = carriedPlay;
  const shrine: "encore" | undefined = result.line?.tags.some((item) =>
    /^shrine:\s*encore$/.test(item.trim()))
    ? "encore"
    : carriedShrine;
  const abed = result.line?.tags.includes("abed") || false;
  const ending = result.line?.tags.includes("ending") || false;
  const credits = result.line?.tags.includes("credits") || false;
  const decorMatch = result.line?.tags
    .map((item) => /^open-decor:\s*(clubhouse|bedroom)$/.exec(item.trim()))
    .find((item) => item !== null);
  const decorRoom = decorMatch?.[1];
  const openDecor: "clubhouse" | "bedroom" | undefined =
    decorRoom === "clubhouse" || decorRoom === "bedroom"
      ? decorRoom
      : carriedOpenDecor;
  const wbMatch = result.line?.tags
    .map((item) => /^open-workbench(?::\s*(garden|workbench))?$/.exec(item.trim()))
    .find((item) => item !== null);
  const wbTab = wbMatch === undefined ? undefined : (wbMatch[1] ?? "workbench");
  const openWorkbench: "garden" | "workbench" | undefined =
    wbTab === "garden" || wbTab === "workbench" ? wbTab : carriedOpenWorkbench;
  const game = play?.[1];
  if (game !== undefined && isArcadeGameId(game))
    playValue = { game, price: Number(play?.[2]) };
  const [, manner, area, spawn] = way ?? [];
  const travel: typeof carried = area !== undefined && spawn !== undefined
    ? { area, spawn, ...(manner === "swing" || manner === "hop" ? { by: manner } : {}) }
    : carried;
  return {
    knot,
    speaker: result.line?.speaker ?? null,
    text: result.line?.text ?? "",
    revealed: 0,
    choices: result.choices,
    selected: 0,
    ended: result.ended,
    ...(result.line?.sound === undefined ? {} : { sound: result.line.sound }),
    ...(travel === undefined ? {} : { travel }),
    ...(rope === undefined ? {} : { rope }),
    ...(errand === undefined ? {} : { errand }),
    ...(sail === undefined ? {} : { sail }),
    ...(look === undefined ? {} : { look: { x: Number(look?.[1]), y: Number(look?.[2]) } }),
    ...(playValue === undefined ? {} : { play: playValue }),
    ...(shrine === undefined ? {} : { shrine }),
    ...(abed ? { abed: true } : {}),
    ...(ending ? { ending: true } : {}),
    ...(credits ? { credits: true } : {}),
    ...(openDecor === undefined ? {} : { openDecor }),
    ...(openWorkbench === undefined ? {} : { openWorkbench }),
    ...(carriedPartnerPoint === undefined ? {} : { partnerPoint: carriedPartnerPoint }),
  };
}

export function runSilentKnot(world: World, state: State, knot: string): State {
  if (!storyHasKnot(world.story, knot)) return state;
  const result = runInk(world.story, state.ink, { type: "start", knot }, inkFacts(world, state));
  return result.line === null && result.choices.length === 0 && result.ended
    ? { ...state, ink: result.ink }
    : state;
}

export function afterArrival(world: World, state: State): State {
  const area = world.areas[state.area];
  let next = state;
  if (area?.land === "hills") next = runSilentKnot(world, next, "arrive_hills");
  if (state.area === "bay") next = runSilentKnot(world, next, "arrive_bay");
  if (state.area === "pass") next = runSilentKnot(world, next, "arrive_pass");
  return next;
}

/** Places Fae and her party back at `state.safeSpot`, preserving progress and party XP. */
export function respawnAtSafeSpot(world: World, state: State): State {
  const targetArea = world.areas[state.safeSpot.area];
  if (targetArea === undefined) {
    throw new Error(`Unknown safeSpot area: ${state.safeSpot.area}`);
  }
  const spawn = targetArea.spawns[state.safeSpot.spawn];
  if (spawn === undefined) {
    throw new Error(`Unknown safeSpot spawn: ${state.safeSpot.spawn}`);
  }
  const xpById = new Map(state.party.map((member) => [member.id, member.xp]));
  const party = spawnParty(
    world, state.ink, targetArea, spawn, state.party.map((member) => member.id),
  ).map((member) => ({ ...member, xp: xpById.get(member.id) ?? 0 }));
  const { cutscene: _cutscene, backLink: _backLink, ...rest } = state;
  const arrived: State = restoreFullVitals(clearPlaygroundState(clearPuzzleArea({
    ...rest,
    area: targetArea.id, player: { x: spawn.x, y: spawn.y }, facing: spawn.facing,
    previousInput: blankInput(), motion: { distance: 0, moving: false },
    transition: null, party, dialogue: null, battle: null, arcade: null, journalOpen: false,
  })));
  const revealed = afterArrival(world, arrived);
  return { ...revealed, ...rollWild(world, revealed, targetArea) };
}

// Opens a conversation at `knot`: a look point's, a person's, or the flute's.
// Its opening line's item tags act at once (spec 7).
export function openTalk(world: World, state: State, input: ActionFrame, knot: string): State {
  const result = runInk(world.story, state.ink, { type: "start", knot }, inkFacts(world, state));
  const area = world.areas[state.area];
  const partnerNpc = area === undefined
    ? undefined
    : effectiveAreaNpcs(world, state, area).find(
        (npc) => npc.knot === knot && npc.stroll !== undefined && npcVisible(world, state, npc),
      );
  const partnerPoint = partnerNpc === undefined
    ? undefined
    : (() => {
        const live = npcLivePoint(state, partnerNpc);
        return { x: live.x, y: live.y };
      })();
  return applyItemTags(world, {
    ...state,
    tick: state.tick + 1,
    ink: result.ink,
    previousInput: { ...input },
    dialogue: dialogueState(knot, result, undefined, undefined, partnerPoint),
    motion: { ...state.motion, moving: false },
    party: haltedParty(state.party),
  }, result.line?.tags ?? []);
}

export function startDialogue(world: World, state: State, knot: string): State {
  return openTalk(world, state, blankInput(), knot);
}

export function openTalkForCutscene(world: World, state: State, knot: string): State {
  const result = runInk(world.story, state.ink, { type: "start", knot }, inkFacts(world, state));
  if (result.line === null && result.choices.length === 0 && result.ended) {
    return { ...state, ink: result.ink, dialogue: null };
  }
  return applyItemTags(world, {
    ...state,
    ink: result.ink,
    dialogue: dialogueState(knot, result),
    motion: { ...state.motion, moving: false },
    party: haltedParty(state.party),
  }, result.line?.tags ?? []);
}
