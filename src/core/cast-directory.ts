import type { World } from "./types";
import {
  CAST_MEMBER_IDS, CAST_SPECS, type CastDirectoryState, type CastDirectorySummary,
  type CastEntryId, type CastEvalContext, type CastGroup, type CastMemberId,
  type CastYearbookEntry,
} from "./cast-directory-specs";

export {
  CAST_MEMBER_IDS,
  type CastDirectoryState,
  type CastDirectorySummary,
  type CastEntryId,
  type CastGroup,
  type CastMemberId,
  type CastYearbookEntry,
};

const UNMET_BIO = "Explore Cloverhollow to meet this neighbor and unlock all 5 portraits!";
const MYSTERY_BIO = "Keep exploring Cloverhollow to meet this mystery friend!";

/**
 * Evaluates Fae's 22-character Cloverhollow Cast Yearbook from live state and
 * Ink variables, enforcing strict spec.md §1.2 secrecy prior to `milo_revealed`.
 */
export function evaluateCastDirectory(
  world: Pick<World, "storyVariable">,
  state: CastDirectoryState,
): CastDirectorySummary {
  const storyVar = (name: string): unknown => world.storyVariable(state.ink, name);
  const isSet = (flag: string): boolean => storyVar(flag) === true;
  const partyIds = new Set(state.party.map((member) => member.id));
  const stickerIds = new Set(state.stickers);
  const sceneIds = new Set(state.cutscenesSeen ?? []);

  const ctx: CastEvalContext = {
    isSet,
    storyVar,
    inParty: (id) => partyIds.has(id),
    isCalmed: (id) => state.critters[id] === "calm" || stickerIds.has(id),
    inArea: (...areas) => areas.includes(state.area),
    seenScene: (id) => sceneIds.has(id),
    hasPrizes: (state.prizes?.length ?? 0) > 0,
  };

  let metCount = 0;
  const entries: CastYearbookEntry[] = CAST_SPECS.map((item) => {
    const met = item.isMet(ctx);
    if (met) metCount += 1;
    if (!met && item.secret === true) {
      return {
        id: "mystery-friend",
        portraitId: null,
        displayName: "???",
        role: "Mystery Friend",
        homeArea: "Somewhere in the Valley",
        group: item.group,
        met: false,
        statusLabel: "Unmet",
        bio: MYSTERY_BIO,
        accent: item.accent,
      };
    }
    return {
      id: item.id,
      portraitId: met ? item.id : null,
      displayName: met ? item.displayName : "???",
      role: item.role,
      homeArea: item.homeArea,
      group: item.group,
      met,
      statusLabel: item.status(ctx, met),
      bio: met ? item.bio : UNMET_BIO,
      accent: item.accent,
    };
  });

  return { metCount, totalCount: 22, complete: metCount === 22, entries };
}
