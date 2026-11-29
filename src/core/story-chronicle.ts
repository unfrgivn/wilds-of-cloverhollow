import {
  evaluateCampaignActs,
  type CampaignActsState,
  type CampaignActsSummary,
} from "./campaign-acts";
import { evaluatePuzzleLedger, type PuzzleLedgerSummary } from "./puzzle-ledger";
import {
  CLUE_SPECS,
  QUEST_SPECS,
  SCENE_SPECS,
  type MysteryClueId,
  type TownQuestId,
} from "./story-chronicle-specs";
import {
  resolveStoryHint,
  type StoryHint,
  type StoryHintState,
  type StoryHintWorld,
} from "./story-hint";
import type { State, World } from "./types";

export type { MysteryClueId, TownQuestId };
export type TownQuestStatus = "unstarted" | "active" | "done";

export type TownQuestStep = {
  label: string;
  done: boolean;
};

export type TownQuestEntry = {
  id: TownQuestId;
  title: string;
  giver: string;
  startArea: string;
  status: TownQuestStatus;
  steps: readonly TownQuestStep[];
  rewardNote: string;
  completions?: number;
};

export type MysteryClueEntry = {
  id: MysteryClueId;
  title: string;
  areaLabel: string;
  found: boolean;
  note: string;
  hint: string;
};

export type StorySceneEntry = {
  id: string;
  title: string;
  areaLabel: string;
  seen: boolean;
  hint: string;
};

export type StoryChronicleSummary = {
  questsDone: number;
  questsTotal: number;
  cluesFound: number;
  cluesTotal: number;
  mysterySolved: boolean;
  scenesSeen: number;
  scenesTotal: number;
  quests: readonly TownQuestEntry[];
  clues: readonly MysteryClueEntry[];
  scenes: readonly StorySceneEntry[];
  storyHint?: StoryHint;
  campaign?: CampaignActsSummary;
  puzzles?: PuzzleLedgerSummary;
};

/** Canonical list of all 23 choreographed cutscene IDs tracked by the Chronicle. */
export const STORY_SCENE_CUTSCENE_IDS: readonly string[] = SCENE_SPECS
  .filter((spec) => spec.flagOnly !== true)
  .map((spec) => spec.cutsceneId);

/**
 * Evaluates Fae's Town Quests (8), Purple-Hood Mystery Clues (5), and
 * Story Scenes (26: 23 choreographed cutscenes + Playground Swings + 2 echoes)
 * with strict §1.2 spoiler masking pre-reveal.
 */
export function evaluateStoryChronicle(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "ink" | "cutscenesSeen"> & CampaignActsState,
): StoryChronicleSummary {
  const isSet = (flag: string): boolean => world.storyVariable(state.ink, flag) === true;
  const readCount = (name: string): number => {
    const raw = world.storyVariable(state.ink, name);
    if (typeof raw === "number" && Number.isFinite(raw)) return Math.max(0, Math.floor(raw));
    if (typeof raw === "string") {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) return Math.max(0, Math.floor(parsed));
    }
    return 0;
  };
  const mysterySolved = isSet("milo_revealed");
  const seenSet = new Set(state.cutscenesSeen ?? []);

  const quests: TownQuestEntry[] = QUEST_SPECS.map((spec) => {
    const done = isSet(spec.doneFlag);
    const steps: TownQuestStep[] = spec.steps.map((step) => ({
      label: step.label,
      done: done || isSet(step.flag),
    }));
    const started = isSet(spec.startFlag) || steps.some((step) => step.done);
    const status: TownQuestStatus = done ? "done" : started ? "active" : "unstarted";
    const completions =
      spec.completionsVar === undefined ? undefined : readCount(spec.completionsVar);
    return {
      id: spec.id,
      title: spec.title,
      giver: spec.giver,
      startArea: spec.startArea,
      status,
      steps,
      rewardNote: spec.rewardNote,
      ...(completions === undefined ? {} : { completions }),
    };
  });

  const clues: MysteryClueEntry[] = CLUE_SPECS.map((spec) => ({
    id: spec.id,
    title: spec.title,
    areaLabel: mysterySolved && spec.revealedAreaLabel !== undefined
      ? spec.revealedAreaLabel
      : spec.areaLabel,
    found: isSet(spec.flag),
    note: mysterySolved && spec.revealedNote !== undefined ? spec.revealedNote : spec.note,
    hint: spec.hint,
  }));

  const scenes: StorySceneEntry[] = SCENE_SPECS.map((spec) => ({
    id: !mysterySolved && spec.maskedId !== undefined ? spec.maskedId : spec.cutsceneId,
    title: spec.title,
    areaLabel: mysterySolved && spec.revealedAreaLabel !== undefined
      ? spec.revealedAreaLabel
      : spec.areaLabel,
    seen: seenSet.has(spec.cutsceneId) || (spec.flag !== undefined && isSet(spec.flag)),
    hint: spec.hint,
  }));

  return {
    questsDone: quests.filter((quest) => quest.status === "done").length,
    questsTotal: quests.length,
    cluesFound: clues.filter((clue) => clue.found).length,
    cluesTotal: clues.length,
    mysterySolved,
    scenesSeen: scenes.filter((scene) => scene.seen).length,
    scenesTotal: scenes.length,
    quests,
    clues,
    scenes,
    campaign: evaluateCampaignActs(world, state),
  };
}

/**
 * Evaluates Fae's Valley Chronicle together with her current structured Main Story
 * guidance (`resolveStoryHint`), preserving strict §1.2 pre-reveal secrecy.
 */
export function evaluateStoryChronicleWithHint(
  world: Pick<World, "storyVariable"> & StoryHintWorld,
  state: Pick<State, "ink" | "cutscenesSeen"> &
    StoryHintState &
    CampaignActsState &
    Partial<Pick<State, "puzzles">>,
): StoryChronicleSummary {
  return {
    ...evaluateStoryChronicle(world, state),
    storyHint: resolveStoryHint(world, state),
    puzzles: evaluatePuzzleLedger(world, state),
  };
}
