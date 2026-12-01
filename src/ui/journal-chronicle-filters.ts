import type { MysteryClueEntry, StorySceneEntry, TownQuestEntry } from "../core/story-chronicle";

export type QuestFilterId = "all" | "active" | "ready" | "done";
export type ClueFilterId = "all" | "unfound" | "found";
export type SceneFilterId = "all" | "unseen" | "seen";
export type ChronicleFilterBar<TEntry, TFilter extends string> = {
  root: HTMLElement; buttons: readonly HTMLButtonElement[];
  sync: (entries: readonly TEntry[], active: TFilter) => void;
};

export const QUEST_FILTERS: readonly { id: QuestFilterId; label: string }[] = [
  { id: "all", label: "All" }, { id: "active", label: "In Progress" },
  { id: "ready", label: "Ready" }, { id: "done", label: "Completed" },
];

export const CLUE_FILTERS: readonly { id: ClueFilterId; label: string }[] = [
  { id: "all", label: "All" }, { id: "unfound", label: "Undiscovered" },
  { id: "found", label: "Found" },
];

export const SCENE_FILTERS: readonly { id: SceneFilterId; label: string }[] = [
  { id: "all", label: "All" }, { id: "unseen", label: "Undiscovered" },
  { id: "seen", label: "Witnessed" },
];

/** Filters Cloverhollow's Town Quests by progress status (`active`, `unstarted`, `done`). */
export function filterQuestEntries(
  quests: readonly TownQuestEntry[], filter: QuestFilterId,
): TownQuestEntry[] {
  if (filter === "all") return [...quests];
  if (filter === "active") return quests.filter((q) => q.status === "active");
  if (filter === "ready") return quests.filter((q) => q.status === "unstarted");
  return quests.filter((q) => q.status === "done");
}

/** Cozy empty-state copy when a Town Quests filter matches zero entries. */
export function emptyQuestFilterMessage(filter: QuestFilterId): string {
  if (filter === "active") {
    return "No town quests are in progress right now — chat with neighbors to lend a hand!";
  }
  if (filter === "ready") return "★ Every available town quest is already started or completed!";
  if (filter === "done") {
    return "No town quests completed yet — check Ready quests to pick your first adventure!";
  }
  return "No town quests recorded yet.";
}

/** Filters Cloverhollow's Purple-Hood Mystery Clues by discovery status. */
export function filterClueEntries(
  clues: readonly MysteryClueEntry[], filter: ClueFilterId,
): MysteryClueEntry[] {
  if (filter === "all") return [...clues];
  return filter === "found" ? clues.filter((c) => c.found) : clues.filter((c) => !c.found);
}

/** Cozy spoiler-safe empty-state copy when a Mystery Clues filter matches zero entries. */
export function emptyClueFilterMessage(filter: ClueFilterId): string {
  if (filter === "unfound") return "★ Every quiet clue across Cloverhollow has been found!";
  if (filter === "found") {
    return "No mystery clues found yet — keep an eye out for sketches and notes around town!";
  }
  return "No mystery clues recorded yet.";
}

/** Filters Cloverhollow's Story Scenes by witnessed status. */
export function filterSceneEntries(
  scenes: readonly StorySceneEntry[], filter: SceneFilterId,
): StorySceneEntry[] {
  if (filter === "all") return [...scenes];
  return filter === "seen" ? scenes.filter((sc) => sc.seen) : scenes.filter((sc) => !sc.seen);
}

/** Cozy spoiler-safe empty-state copy when a Story Scenes filter matches zero entries. */
export function emptySceneFilterMessage(filter: SceneFilterId): string {
  if (filter === "unseen") {
    return "★ Every storybook scene across Cloverhollow has been witnessed!";
  }
  if (filter === "seen") {
    return "No story scenes witnessed yet — explore the valley to fill your storybook!";
  }
  return "No story scenes recorded yet.";
}
