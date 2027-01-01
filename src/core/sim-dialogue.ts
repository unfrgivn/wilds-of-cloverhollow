import type { ActionFrame, Event, State, World } from "./types";
import { openArcade } from "./arcade";
import { revealCharacters, type TextSpeed } from "./battle";
import { applyItemTags } from "./battle-assists";
import { choicesSettling, settleChoices } from "./choice-settle";
import { runInk, storyHasKnot } from "./ink";
import { restingParty, spawnParty } from "./party";
import { inkFacts } from "./roam";
import {
  FLUTE_KNOT, afterArrival, dialogueState, openTalk, openTalkForCutscene, respawnAtSafeSpot,
  runSilentKnot, startDialogue,
} from "./sim-dialogue-open";

export {
  FLUTE_KNOT, afterArrival, dialogueState, openTalk, openTalkForCutscene, respawnAtSafeSpot,
  runSilentKnot, startDialogue,
};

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
    const spawn = bedroom?.spawns.bedside;
    if (bedroom === undefined || spawn === undefined)
      throw new Error("Ending content invariant missing bedroom bedside spawn");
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
      safeSpot: { area: "bedroom", spawn: "bedside" },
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
  const { travel } = dialogue;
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
      travel === undefined
        ? opened.transition
        : { target: { area: travel.area, spawn: travel.spawn }, phase: "out", elapsed: 0,
          // Nobody leaves town on foot from a chat: something carries them off first.
          ...(travel.by === undefined && travel.area === state.area ? {}
            : { by: travel.by ?? "ride" }) },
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
 *                       (live play: a confirm waits for the list to settle)
 *   shown, no choices ──confirm──▶ Ink next ▶ next line, or closed when ended
 */
export function dialogueStep(
  world: World,
  state: State,
  input: ActionFrame,
  textSpeed: TextSpeed | undefined,
  gentleTiming = false,
  settle = false,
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
    const result = runInk(world.story, state.ink, { type: "next" }, inkFacts(world, state));
    const following = result.line === null && result.choices.length === 0 ? null : dialogueState(
      dialogue.knot, result, dialogue.travel, dialogue.play, dialogue.partnerPoint,
      dialogue.shrine, dialogue.openDecor, dialogue.openWorkbench,
    );
    const advanced = applyItemTags(world, { ...next, ink: result.ink }, result.line?.tags ?? []);
    return following === null
      ? closeDialogue(world, advanced, gentleTiming)
      : { state: { ...advanced, dialogue: following }, events: [] };
  }
  const tapped = input.choose !== undefined && input.choose >= 0 && input.choose < count
    ? input.choose : undefined;
  const settling = settle && choicesSettling(dialogue);
  const chosen = tapped ?? (confirm && !settling ? dialogue.selected : undefined);
  if (chosen !== undefined) {
    const result = runInk(
      world.story, state.ink, { type: "choose", index: chosen }, inkFacts(world, state),
    );
    const following = result.line === null && result.choices.length === 0 ? null : dialogueState(
      dialogue.knot, result, dialogue.travel, dialogue.play, dialogue.partnerPoint,
      dialogue.shrine, dialogue.openDecor, dialogue.openWorkbench,
    );
    const advanced = applyItemTags(world, { ...next, ink: result.ink }, result.line?.tags ?? []);
    return following === null
      ? closeDialogue(world, advanced, gentleTiming)
      : { state: { ...advanced, dialogue: following }, events: [] };
  }
  const up = input.move.y < -0.5 && previous.move.y >= -0.5;
  const down = input.move.y > 0.5 && previous.move.y <= 0.5;
  const moved = up || down;
  const list = settling ? settleChoices(dialogue, confirm, moved) : dialogue;
  if (!moved) return { state: { ...next, dialogue: list }, events: [] };
  const selected = (dialogue.selected + (down ? 1 : -1) + count) % count;
  return { state: { ...next, dialogue: { ...list, selected } }, events: [] };
}
