import { cookZone, type State, type World } from "../core";
import type { MinigameRecordsController } from "../platform/minigame-records";
import type { ArcadeRecordBadge } from "../ui/arcade-popups";

export type ArcadeRecordsStore = Pick<MinigameRecordsController, "submit" | "bestOf">;

export type ArcadeOutcome = {
  record: ArcadeRecordBadge | null;
  fishStreak: number;
  goldenCooked: boolean;
};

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
