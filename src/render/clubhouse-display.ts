import type { State, World } from "../core";
import {
  ENCORE_TROPHY_PERCH, evaluateBedroomDisplay, evaluateClubhouseDecor,
  evaluateEncoreTrophySparkles, evaluateSunberryMotes, hasSunberryBloom,
  type ClubhouseDecorVisuals, type ClubhouseEncoreTrophyGlow, type ClubhouseEncoreTrophySparkle,
  type ClubhouseFairyBulbSpec, type ClubhousePennantSpec, type ClubhouseRugMotif,
  type ClubhouseRugSpec, type ClubhouseSunberryMote, type RoomDisplayPlacement,
} from "./clubhouse-decor-math";
import {
  evaluateRoomPostcardPerch, KEEPSAKE_RULES, PRIZE_PERCHES, ROOM_POSTCARD_PERCHES,
  type ClubhouseDisplay, type ClubhouseDisplayPlan, type ClubhouseEncoreTrophy,
  type ClubhouseKeepsakeKey, type ClubhouseKeepsakePlacement, type ClubhousePrizePlacement,
  type EvaluatedRoomPostcard, type PinnedPostcardRenderInfo, type PinnedPostcardSource,
  type RoomPostcardArea, type RoomPostcardPerch,
} from "./clubhouse-display-perches";

export {
  ENCORE_TROPHY_PERCH, evaluateBedroomDisplay, evaluateClubhouseDecor,
  evaluateEncoreTrophySparkles, evaluateSunberryMotes, hasSunberryBloom,
  type ClubhouseDecorVisuals, type ClubhouseEncoreTrophyGlow, type ClubhouseEncoreTrophySparkle,
  type ClubhouseFairyBulbSpec, type ClubhousePennantSpec, type ClubhouseRugMotif,
  type ClubhouseRugSpec, type ClubhouseSunberryMote, type RoomDisplayPlacement,
};

export {
  evaluateRoomPostcardPerch, ROOM_POSTCARD_PERCHES,
  type ClubhouseDisplay, type ClubhouseDisplayPlan, type ClubhouseEncoreTrophy,
  type ClubhouseKeepsakeKey, type ClubhouseKeepsakePlacement, type ClubhousePrizePlacement,
  type EvaluatedRoomPostcard, type PinnedPostcardRenderInfo, type PinnedPostcardSource,
  type RoomPostcardArea, type RoomPostcardPerch,
};

/**
 * Pure evaluator mapping owned arcade prizes, unlocked quest keepsakes, and Fae's
 * Dream Encore Star Trophy onto non-blocking Clubhouse perches.
 * Returns empty lists and `encoreTrophy: null` outside `clubhouse`.
 */
export function evaluateClubhouseDisplay(world: World, state: State): ClubhouseDisplay {
  if (state.area !== "clubhouse") {
    return { prizes: [], keepsakes: [], encoreTrophy: null };
  }

  const ownedPrizes = new Set(state.prizes);
  const prizes: ClubhousePrizePlacement[] = [];
  for (const entry of world.arcade.prizes) {
    if (!ownedPrizes.has(entry.id)) continue;
    const perch = PRIZE_PERCHES[entry.id];
    if (perch === undefined) continue;
    prizes.push({
      id: entry.id,
      frame: entry.frame,
      x: perch.x,
      y: perch.y,
      zIndex: perch.zIndex,
      scale: perch.scale,
      rotation: perch.rotation,
    });
  }

  const keepsakes: ClubhouseKeepsakePlacement[] = [];
  for (const rule of KEEPSAKE_RULES) {
    if (rule.unlocked(world, state)) keepsakes.push(rule.placement);
  }

  const total = world.encore?.bosses.length ?? 16;
  const rawEarned = state.encore?.trophies.length ?? 0;
  const earned = Math.min(total, rawEarned);
  const encoreTrophy: ClubhouseEncoreTrophy | null =
    earned <= 0
      ? null
      : {
          x: ENCORE_TROPHY_PERCH.x,
          y: ENCORE_TROPHY_PERCH.y,
          zIndex: ENCORE_TROPHY_PERCH.zIndex,
          scale: ENCORE_TROPHY_PERCH.scale,
          earned,
          total,
          complete: total > 0 && earned >= total,
        };

  return { prizes, keepsakes, encoreTrophy };
}
