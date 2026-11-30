import {
  cookZone,
  journalNotes,
  jukeboxTracks,
  levelUpLine,
  newlyLearnedSkills,
  soundtrackFor,
  trackTitles,
  type ActionFrame,
  type Event,
  type JukeboxTrack,
  type SoundtrackState,
  type State,
  type World,
} from "../core";
import { applyHomeRecord } from "../core/music";
import type { SoundPlayContext } from "../platform/audio";
import type { MinigameRecordsController } from "../platform/minigame-records";
import type { ArcadeRecordBadge } from "../ui/arcade-popups";
import type { JukeboxMeta } from "../ui/journal";
import { parseRichText, resolveRichTextProgress } from "../ui/rich-text";
import { extractInkExpression } from "./view-models";

export {
  countBattleStatuses,
  didSwitchBattleTarget,
  hapticForTick,
  playgroundHaptic,
  type HapticTickState,
} from "./feedback-haptics";

export {
  captureAreaPostcard,
  createAreaBannerTracker,
  createNpcChatterSync,
  createRibbonCelebrationSync,
  createToolEventChimeSync,
  deliverAreaPostcard,
  hasOverworldTapAction,
  isOverworldConfirm,
  performOverworldConfirm,
  petEffectForCompanion,
  resolveAreaBannerContext,
  shouldPlayToolEventChime,
  type AreaBannerTracker,
  type RibbonCelebrationSync,
} from "./overworld-feedback";

export type ArcadeRecordsStore = Pick<MinigameRecordsController, "submit" | "bestOf">;

export type ArcadeOutcome = {
  record: ArcadeRecordBadge | null;
  fishStreak: number;
  goldenCooked: boolean;
};

/** Extracts active dialogue or battle speaker and cursor context for voice/choice synthesis. */
export function buildSoundContext(
  state: Pick<State, "dialogue" | "battle"> & Partial<Pick<State, "ink">>,
): SoundPlayContext {
  const activeTalk = state.dialogue ?? state.battle?.talk ?? null;
  const choiceIndex =
    state.dialogue?.selected ?? state.battle?.talk?.selected ?? state.battle?.selected ?? 0;
  if (activeTalk === null) {
    return { speaker: null, text: undefined, revealed: undefined, choiceIndex };
  }
  const parsed = parseRichText(activeTalk.text);
  const progress = resolveRichTextProgress(parsed, activeTalk.revealed);
  const expression = extractInkExpression(state.ink);
  return {
    speaker: activeTalk.speaker,
    text: parsed.plain,
    revealed: parsed.hasMarkup ? progress.visibleChars : activeTalk.revealed,
    choiceIndex,
    ...(expression === "neutral" ? {} : { expression }),
    ...(progress.inPause ? { inPause: true } : {}),
  };
}

/**
 * Resolves minigame result-phase transitions into personal-best record badges,
 * updated fishing streak counts, and Golden Chef completion flags.
 */
export function resolveArcadeOutcome(
  world: Pick<World, "arcade">,
  previous: Pick<State, "area" | "arcade"> & Partial<Pick<State, "prizes">>,
  next: Pick<State, "area" | "arcade"> & Partial<Pick<State, "prizes">>,
  gentleTiming: boolean,
  records: ArcadeRecordsStore,
  fishStreak: number,
  currentRecord: ArcadeRecordBadge | null = null,
): ArcadeOutcome {
  let nextStreak = previous.area !== next.area ? 0 : fishStreak;
  const nextArcade = next.arcade;
  if (nextArcade === null || nextArcade.phase !== "result") {
    return { record: null, fishStreak: nextStreak, goldenCooked: false };
  }
  if (
    previous.arcade === null ||
    previous.arcade.game !== nextArcade.game ||
    previous.arcade.phase === "result"
  ) {
    return { record: currentRecord, fishStreak: nextStreak, goldenCooked: false };
  }
  if (nextArcade.game === "skee") {
    const total = nextArcade.throws.reduce((sum, item) => sum + item.points, 0);
    return { record: records.submit("skee", total), fishStreak: nextStreak, goldenCooked: false };
  }
  if (nextArcade.game === "mole") {
    return {
      record: records.submit("mole", nextArcade.booped),
      fishStreak: nextStreak,
      goldenCooked: false,
    };
  }
  if (nextArcade.game === "comet") {
    return {
      record: records.submit("comet", nextArcade.caught),
      fishStreak: nextStreak,
      goldenCooked: false,
    };
  }
  if (nextArcade.game === "fish") {
    if (nextArcade.caught !== null) {
      nextStreak += 1;
      return {
        record: records.submit("fish", nextStreak),
        fishStreak: nextStreak,
        goldenCooked: false,
      };
    }
    const best = records.bestOf("fish");
    const record = best > 0 ? { best, isNewBest: false } : null;
    return { record, fishStreak: 0, goldenCooked: false };
  }
  if (nextArcade.game === "cook") {
    const zone = cookZone(world.arcade.cook, nextArcade.dish, nextArcade.cooked, gentleTiming);
    if (zone === "golden") {
      return {
        record: records.submit("cook", records.bestOf("cook") + 1),
        fishStreak: nextStreak,
        goldenCooked: true,
      };
    }
    const best = records.bestOf("cook");
    return {
      record: best > 0 ? { best, isNewBest: false } : null,
      fishStreak: nextStreak,
      goldenCooked: false,
    };
  }
  if (nextArcade.game === "taco") {
    if (nextArcade.score > 0) {
      return {
        record: records.submit("taco", nextArcade.score),
        fishStreak: nextStreak,
        goldenCooked: false,
      };
    }
    const best = records.bestOf("taco");
    return {
      record: best > 0 ? { best, isNewBest: false } : null,
      fishStreak: nextStreak,
      goldenCooked: false,
    };
  }
  if (nextArcade.game === "claw") {
    const owned = next.prizes?.length ?? 0;
    const prevOwned = previous.prizes?.length ?? 0;
    return {
      record: owned > 0 ? { best: owned, isNewBest: owned > prevOwned } : null,
      fishStreak: nextStreak,
      goldenCooked: false,
    };
  }
  return { record: currentRecord, fishStreak: nextStreak, goldenCooked: false };
}

/** Formats all level-up events emitted by a simulation tick into dialogue notice lines. */
export function collectLevelUpNotices(
  world: Pick<World, "party"> & Partial<Pick<World, "skills">>,
  events: readonly Event[],
): string[] {
  const notices: string[] = [];
  for (const event of events) {
    if (event.type !== "level-up") continue;
    const friend = event.member !== "fae";
    const name = friend ? (world.party[event.member]?.name ?? event.member) : "Fae";
    const learned = newlyLearnedSkills(world, event.member, event.from, event.to)
      .map((skill) => skill.label);
    notices.push(levelUpLine(name, event.from, event.to, event.deltas, friend, learned));
  }
  return notices;
}

/** True when player input or an overlay transition should stand Fae up from a rest spot. */
export function shouldClearRest(
  input: ActionFrame,
  previous: Pick<State, "area">,
  next: State,
): boolean {
  return (
    input.move.x !== 0 || input.move.y !== 0 || input.cancel || input.menu ||
    previous.area !== next.area || next.dialogue !== null || next.battle !== null ||
    next.arcade !== null || next.journalOpen || next.transition !== null || next.finale !== null
  );
}

/** Steps the Journal Music Box track forward or backward with wrap-around. */
export function stepJukeboxTrack(
  world: World,
  state: State,
  current: JukeboxTrack | null,
  delta: -1 | 1,
  titleOpen: boolean,
  homeRecord: JukeboxTrack | null = null,
): JukeboxTrack | null {
  const projected = soundtrackFor(world, state, { titleOpen });
  const baseTrack =
    current ?? (titleOpen ? projected : applyHomeRecord(state, projected, homeRecord)).track;
  const currentIndex = baseTrack === "silent" ? -1 : jukeboxTracks.indexOf(baseTrack);
  const startIndex = currentIndex >= 0 ? currentIndex : delta > 0 ? -1 : 0;
  const nextIndex = (startIndex + delta + jukeboxTracks.length) % jukeboxTracks.length;
  return jukeboxTracks[nextIndex] ?? null;
}

/** Computes the active soundtrack and Journal Music Box metadata for the current frame. */
export function resolveSoundtrack(
  world: World,
  state: State,
  jukeboxTrack: JukeboxTrack | null,
  titleOpen: boolean,
  homeRecord: JukeboxTrack | null = null,
): { soundtrack: SoundtrackState; jukebox: JukeboxMeta } {
  const projected = soundtrackFor(world, state, { titleOpen });
  const base = titleOpen ? projected : applyHomeRecord(state, projected, homeRecord);
  const soundtrack: SoundtrackState =
    jukeboxTrack !== null
      ? { ...base, track: jukeboxTrack, duck: false, title: trackTitles[jukeboxTrack] }
      : base;
  const index =
    jukeboxTrack !== null
      ? jukeboxTracks.indexOf(jukeboxTrack)
      : soundtrack.track === "silent"
        ? -1
        : jukeboxTracks.indexOf(soundtrack.track);
  return {
    soundtrack,
    jukebox: { active: jukeboxTrack !== null, index, total: jukeboxTracks.length },
  };
}

/** Memoizes Ink-derived Journal notes across the state slices that affect them. */
export function createJournalNotesCache(world: World): (state: State) => string[] {
  let cache: {
    ink: string;
    critters: State["critters"];
    stickers: State["stickers"];
    coins: number;
    notes: string[];
  } | null = null;
  return (state) => {
    if (
      cache === null ||
      cache.ink !== state.ink ||
      cache.critters !== state.critters ||
      cache.stickers !== state.stickers ||
      cache.coins !== state.coins
    ) {
      cache = {
        ink: state.ink,
        critters: state.critters,
        stickers: state.stickers,
        coins: state.coins,
        notes: journalNotes(world, state),
      };
    }
    return cache.notes;
  };
}
