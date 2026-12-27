import type { ActionFrame, Battle, Critter, State, World } from "./types";
import { moveOn } from "./battle-items";
import {
  calmLimit, revealCharacters, taggedGrade, talkContent, talkLine, type TextSpeed,
} from "./battle-view";
import { choicesSettling, settleChoices } from "./choice-settle";
import { withEncoreTalkInk } from "./encore";
import { runInk } from "./ink";
import { inkFacts } from "./roam";

export function stepTalkPhase(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
  critter: Critter,
  input: ActionFrame,
  confirm: boolean,
  textSpeed: TextSpeed | undefined,
  onNextTurn: (world: World, state: State, battle: Battle, critter: Critter) => State,
  settle = false,
): State {
  const talk = next.talk;
  if (talk === undefined || talk === null) return { ...nextBase, battle: next };
  if (talk.revealed < talk.text.length) {
    const revealed = confirm
      ? talk.text.length
      : revealCharacters(world, textSpeed, talk.revealed, talk.text.length);
    return { ...nextBase, battle: { ...next, talk: { ...talk, revealed } } };
  }
  const count = talk.choices.length;
  const tapped = input.choose !== undefined && input.choose >= 0 && input.choose < count
    ? input.choose
    : undefined;
  const settling = settle && count > 0 && choicesSettling(talk);
  const chosen = tapped ?? (confirm && count > 0 && !settling ? talk.selected : undefined);
  if (chosen !== undefined) {
    const result = runInk(
      world.story,
      next.encore?.talkInk ?? state.ink,
      { type: "choose", index: chosen },
      inkFacts(world, state),
    );
    const grade = taggedGrade(result);
    const amount = grade === null ? 0 : talkContent(critter).calm[grade];
    const completedTalk = talk.turn === talkContent(critter).knots.length - 1;
    const updated = { ...talkLine(result, talk), knot: talk.knot, turn: talk.turn, grade };
    const synced = withEncoreTalkInk(next, result.ink);
    return {
      ...nextBase,
      ink: synced.preserveStoryInk ? state.ink : result.ink,
      battle: {
        ...synced.battle,
        talk: updated,
        calm: completedTalk
          ? critter.calmMax
          : Math.min(calmLimit(critter), next.calm + amount),
        lastGrade: grade,
      },
    };
  }
  if (count > 0) {
    const up = input.move.y < -0.5 && state.previousInput.move.y >= -0.5;
    const down = input.move.y > 0.5 && state.previousInput.move.y <= 0.5;
    const list = settling ? settleChoices(talk, confirm, up || down) : talk;
    if (up || down) {
      const selected = (talk.selected + (down ? 1 : -1) + count) % count;
      return { ...nextBase, battle: { ...next, talk: { ...list, selected } } };
    }
    return { ...nextBase, battle: { ...next, talk: list } };
  }
  if (!confirm) return { ...nextBase, battle: next };
  const result = runInk(
    world.story, next.encore?.talkInk ?? state.ink, { type: "next" }, inkFacts(world, state),
  );
  const synced = withEncoreTalkInk(next, result.ink);
  const nextState = { ...nextBase, ink: synced.preserveStoryInk ? state.ink : result.ink };
  if (result.line !== null || result.choices.length > 0)
    return { ...nextState, battle: { ...synced.battle, talk: talkLine(result, talk) } };
  const completed = { ...synced.battle, talk: null, lastGrade: talk.grade };
  if (completed.calm >= critter.calmMax) {
    return {
      ...nextState,
      battle: moveOn({ ...completed, talkMode: false }, critter.lines.soothed, "soothed"),
    };
  }
  return onNextTurn(world, nextState, { ...completed, phase: "command" }, critter);
}
