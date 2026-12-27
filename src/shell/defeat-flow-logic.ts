import type { ActionFrame, State, World } from "../core";
import type { CompanionAudioEffect } from "../platform/audio";
import type { MinigameRecords } from "../platform/minigame-records";
import type { DefeatChoiceId } from "../ui/battle-defeat";
import { continueDetail } from "./title-flow";

export type DefeatInput = {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  confirm: boolean;
  choose?: DefeatChoiceId;
};
export type DefeatAction = DefeatChoiceId | null;

/** The rest screen's buttons wait for the fall to finish, or barely at all when motion is off. */
export function defeatOptionsReady(phaseTicks: number, reducedMotion: boolean): boolean {
  return phaseTicks >= (reducedMotion ? 18 : 112);
}

export type DefeatResult = {
  selected: DefeatChoiceId;
  action: DefeatAction;
};

export function defeatFlow(selected: DefeatChoiceId, input: DefeatInput): DefeatResult {
  if (input.choose !== undefined) {
    return { selected: input.choose, action: input.choose };
  }
  const picked: DefeatChoiceId =
    input.left || input.up
      ? "resume"
      : input.right || input.down
        ? "title"
        : selected;
  if (input.confirm) {
    return { selected: picked, action: picked };
  }
  return { selected: picked, action: null };
}

export function defeatInputFromFrames(
  frame: ActionFrame,
  previous: ActionFrame,
): DefeatInput {
  return {
    up: frame.move.y < -0.5 && previous.move.y >= -0.5,
    down: frame.move.y > 0.5 && previous.move.y <= 0.5,
    left: frame.move.x < -0.5 && previous.move.x >= -0.5,
    right: frame.move.x > 0.5 && previous.move.x <= 0.5,
    confirm: frame.confirm && !previous.confirm,
  };
}

export function defeatEffectForTransition(
  beforeSelected: DefeatChoiceId,
  after: DefeatResult,
): CompanionAudioEffect | null {
  if (after.action !== null) return "title-start";
  if (beforeSelected !== after.selected) return "title-move";
  return null;
}

const DEFAULT_DEFEAT_COACH_TIP =
  "Peek feelings with I, match counters to charge Together!, or pin Bubble Charm & Steady Star!";

function answerCommandLabel(world: Pick<World, "battle">, answer: string): string {
  if (answer === "soothe") return world.battle.commands.soothe.label;
  if (answer === "snack") return world.battle.commands.snack.label;
  return answer.length === 0 ? answer : `${answer.slice(0, 1).toUpperCase()}${answer.slice(1)}`;
}

/** Returns a spoiler-free Maddie coaching hint tailored to a critter's first feeling. */
export function battleDefeatCoachTip(
  world: Pick<World, "critters" | "battle">,
  critterId: string | null,
): string {
  if (critterId === null || critterId === "hooded-kid") return DEFAULT_DEFEAT_COACH_TIP;
  const firstFeeling = world.critters[critterId]?.feelings[0];
  if (firstFeeling === undefined) return DEFAULT_DEFEAT_COACH_TIP;
  const spec = world.battle.feelings[firstFeeling];
  if (spec === undefined) return DEFAULT_DEFEAT_COACH_TIP;
  const commandLabel = answerCommandLabel(world, spec.answer);
  return (
    `Match ${spec.label} with ${commandLabel} to charge Sparkle, ` +
    "or try Bubble Charm & Steady Star pins!"
  );
}

export function defeatResumeDetail(
  world: World,
  state: State,
  saved: State | null,
  records?: MinigameRecords,
): string {
  if (saved !== null) return continueDetail(world, saved, records);
  const areaName = world.areas[state.safeSpot.area]?.name ?? state.safeSpot.area;
  return `${areaName} · safe spot`;
}
