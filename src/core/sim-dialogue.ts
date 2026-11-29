import type { ActionFrame, Event, Point, State, World } from "./types";
import { isArcadeGameId, openArcade, type ArcadeGameId } from "./arcade";
import { revealCharacters, type TextSpeed } from "./battle";
import { applyItemTags } from "./battle-assists";
import { effectiveAreaNpcs } from "./decor";
import { runInk, storyHasKnot } from "./ink";
import { npcLivePoint } from "./npc-stroll";
import { haltedParty, npcVisible, restingParty, spawnParty } from "./party";
import { clearPlaygroundState } from "./playground";
import { clearPuzzleArea } from "./puzzles";
import { inkFacts, rollWild } from "./roam";
import { blankInput } from "./sim-state";
import { restoreFullVitals } from "./vitals";

export const FLUTE_KNOT = "flute";

// A line tagged `travel: <area>.<spawn>` sends Fae there when the
// conversation closes; the target carries forward through the lines after it.
export function dialogueState(
  knot: string,
  result: ReturnType<typeof runInk>,
  carried?: { area: string; spawn: string },
  carriedPlay?: { game: ArcadeGameId; price: number },
  carriedPartnerPoint?: Point,
  carriedShrine?: "encore",
  carriedOpenDecor?: "clubhouse" | "bedroom",
  carriedOpenWorkbench?: "garden" | "workbench",
): State["dialogue"] {
  const tag = result.line?.tags.find((item) => item.startsWith("travel:"));
  const play = result.line?.tags.map((item) =>
    /^play:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(item.trim())).find((item) => item !== null);
  let playValue = carriedPlay;
  const shrine: "encore" | undefined = result.line?.tags.some((item) =>
    /^shrine:\s*encore$/.test(item.trim()))
    ? "encore"
    : carriedShrine;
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
  const [area, spawn, ...rest] = tag?.slice("travel:".length).trim().split(".") ?? [];
  const travel = area !== undefined && spawn !== undefined && rest.length === 0
    ? { area, spawn }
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
    ...(playValue === undefined ? {} : { play: playValue }),
    ...(shrine === undefined ? {} : { shrine }),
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

export function closeDialogue(
  world: World,
  state: State,
  gentleTiming = false,
): { state: State; events: Event[] } {
  const dialogue = state.dialogue;
  if (dialogue === null) return { state, events: [] };
  const play = dialogue.play;
  const opened = play !== undefined && state.arcade === null && state.coins >= play.price
    ? openArcade(world, state, play.game, play.price, gentleTiming) : state;
  if (dialogue.ending === true) {
    const snapshot: State = {
      ...state,
      dialogue: null,
      transition: null,
      battle: null,
      arcade: null,
      finale: null,
    };
    const bedroom = world.areas.bedroom;
    const spawn = bedroom?.spawns.bed;
    if (bedroom === undefined || spawn === undefined)
      throw new Error("Ending content invariant missing bedroom bed spawn");
    if (!storyHasKnot(world.story, "morning_start"))
      throw new Error("Ending content invariant missing morning_start knot");
    if (!storyHasKnot(world.story, "mom"))
      throw new Error("Ending content invariant missing mom knot");
    const morningInk = runInk(
      world.story,
      snapshot.ink,
      { type: "start", knot: "morning_start" },
      inkFacts(world, snapshot),
    ).ink;
    const morningFinale: State["finale"] = "morning";
    const live: State = {
      ...snapshot,
      area: "bedroom",
      player: { x: spawn.x, y: spawn.y },
      facing: spawn.facing,
      safeSpot: { area: "bedroom", spawn: "bed" },
      party: spawnParty(world, morningInk, bedroom, spawn, ["maddie"]),
      ink: morningInk,
      finale: morningFinale,
      dialogue: null,
    };
    const wake = runInk(
      world.story,
      live.ink,
      { type: "start", knot: "mom" },
      inkFacts(world, live),
    );
    const morning = { ...live, ink: wake.ink, dialogue: dialogueState("mom", wake) };
    return { state: morning, events: [{ type: "ending-save", state: snapshot }] };
  }
  if (dialogue.credits === true)
    return { state: { ...state, dialogue: null, finale: "credits" }, events: [] };
  if (dialogue.shrine === "encore") {
    return {
      state: { ...opened, dialogue: null },
      events: [{ type: "open-encore-shrine" }],
    };
  }
  const events: Event[] = [];
  if (dialogue.openDecor !== undefined) {
    events.push({ type: "open-decor", room: dialogue.openDecor });
  }
  if (dialogue.openWorkbench !== undefined) {
    events.push({ type: "open-workbench", tab: dialogue.openWorkbench });
  }
  return { state: {
    ...opened,
    dialogue: null,
    transition:
      dialogue.travel === undefined
        ? opened.transition
        : { target: dialogue.travel, phase: "out", elapsed: 0 },
  }, events };
}

/*
 * Dialogue state machine (spec section 7). Fae is frozen throughout; Maddie
 * keeps counting still ticks so she sits while Fae reads.
 *
 *   typing ──confirm──▶ shown (whole line at once)
 *   typing ──ticks────▶ shown (revealPerTick characters per tick)
 *   shown, choices    ──up/down──▶ move the selection (wraps)
 *   shown, choices    ──confirm / touch choose──▶ Ink choose ▶ next line
 *   shown, no choices ──confirm──▶ Ink next ▶ next line, or closed when ended
 */
export function dialogueStep(
  world: World,
  state: State,
  input: ActionFrame,
  textSpeed: TextSpeed | undefined,
  gentleTiming = false,
): { state: State; events: Event[] } {
  const dialogue = state.dialogue;
  if (dialogue === null) return { state, events: [] };
  const previous = state.previousInput;
  const confirm = input.confirm && !previous.confirm;
  const next: State = {
    ...state,
    tick: state.tick + 1,
    previousInput: { ...input },
    party: restingParty(state.party),
  };
  if (dialogue.revealed < dialogue.text.length) {
    const revealed = confirm
      ? dialogue.text.length
      : revealCharacters(world, textSpeed, dialogue.revealed, dialogue.text.length);
    return { state: { ...next, dialogue: { ...dialogue, revealed } }, events: [] };
  }
  const count = dialogue.choices.length;
  if (count === 0) {
    if (!confirm) return { state: next, events: [] };
    if (dialogue.ended) return closeDialogue(world, next, gentleTiming);
    const result = runInk(
      world.story,
      state.ink,
      { type: "next" },
      inkFacts(world, state),
    );
    const following = result.line === null && result.choices.length === 0
      ? null
      : dialogueState(
          dialogue.knot,
          result,
          dialogue.travel,
          dialogue.play,
          dialogue.partnerPoint,
          dialogue.shrine,
          dialogue.openDecor,
          dialogue.openWorkbench,
        );
    const advanced = applyItemTags(world, { ...next, ink: result.ink }, result.line?.tags ?? []);
    return following === null
      ? closeDialogue(world, advanced, gentleTiming)
      : { state: { ...advanced, dialogue: following }, events: [] };
  }
  const tapped =
    input.choose !== undefined && input.choose >= 0 && input.choose < count
      ? input.choose
      : undefined;
  const chosen = tapped ?? (confirm ? dialogue.selected : undefined);
  if (chosen !== undefined) {
    const result = runInk(
      world.story,
      state.ink,
      {
        type: "choose",
        index: chosen,
      },
      inkFacts(world, state),
    );
    const following = result.line === null && result.choices.length === 0
      ? null
      : dialogueState(
          dialogue.knot,
          result,
          dialogue.travel,
          dialogue.play,
          dialogue.partnerPoint,
          dialogue.shrine,
          dialogue.openDecor,
          dialogue.openWorkbench,
        );
    const advanced = applyItemTags(world, { ...next, ink: result.ink }, result.line?.tags ?? []);
    return following === null
      ? closeDialogue(world, advanced, gentleTiming)
      : { state: { ...advanced, dialogue: following }, events: [] };
  }
  const up = input.move.y < -0.5 && previous.move.y >= -0.5;
  const down = input.move.y > 0.5 && previous.move.y <= 0.5;
  if (!up && !down) return { state: next, events: [] };
  const selected = (dialogue.selected + (down ? 1 : -1) + count) % count;
  return { state: { ...next, dialogue: { ...dialogue, selected } }, events: [] };
}
