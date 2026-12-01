import {
  journalProgress,
  stableHash,
  STAR_GEM_VARIABLES,
  valleyCompletion,
  type State,
  type World,
} from "../core";
import { evaluateCampaignActs, type CampaignActNumber } from "../core/campaign-acts";
import { evaluateMeritRibbons, MERIT_RIBBON_IDS } from "../core/ribbons";
import { defaultMinigameRecords, type MinigameRecords } from "../platform/minigame-records";
import { evaluateSlotMastery } from "./save-slots-mastery";
import {
  formatSavedTimestamp, landAccentColor, SLOT_THEMES,
  type SlotCrown, type SlotIndex, type SlotSummary,
} from "./save-slots-themes";

export {
  ACTIVE_SLOT_KEY, formatSavedTimestamp, isSlotIndex, landAccentColor, LEGACY_SAVE_KEY,
  parseSlotIndex, SLOT_INDICES, SLOT_META_KEY, SLOT_THEMES, slotStorageKey,
  type SlotCrown, type SlotIndex, type SlotSummary, type SlotTheme,
} from "./save-slots-themes";

/** Returns Fae followed by unique party member IDs in party order. */
export function partyIdsForSlot(state: State): readonly string[] {
  const seen = new Set<string>(["fae"]);
  const ids: string[] = ["fae"];
  for (const member of state.party) {
    if (!seen.has(member.id)) {
      seen.add(member.id);
      ids.push(member.id);
    }
  }
  return ids;
}

/** Projects a save slot's state (or empty slot) into a pure storybook bookmark summary. */
export function summarizeSlot(
  world: World,
  slot: SlotIndex,
  state: State | null,
  options?: { records?: MinigameRecords; savedAt?: number | null; now?: number },
): SlotSummary {
  if (state === null) {
    return {
      slot,
      occupied: false,
      areaId: null,
      areaLabel: "Empty Bookmark",
      landId: null,
      landName: null,
      landAccent: SLOT_THEMES[slot].ribbonColor,
      partyMemberIds: [],
      stickerCount: 0,
      stickerTotal: world.stickers.catalogue.length,
      gemCount: 0,
      gemTotal: STAR_GEM_VARIABLES.length,
      ribbonCount: 0,
      ribbonTotal: MERIT_RIBBON_IDS.length,
      crown: "none",
      actNumber: null,
      actLabel: "",
      actComplete: false,
      savedAt: null,
      savedLabel: null,
      detailLine: "Open page · ready for a new journey",
      hash: null,
      tick: null,
    };
  }

  const area = world.areas[state.area];
  const areaLabel = area?.name ?? state.area;
  const landId = area?.land ?? null;
  const land = landId !== null ? world.lands.find((entry) => entry.id === landId) : undefined;
  const progress = journalProgress(world, state);
  const completion = valleyCompletion(progress);
  const ribbons = evaluateMeritRibbons(world, state, options?.records ?? defaultMinigameRecords());
  const mastery = evaluateSlotMastery(world, state, {
    stickersOwned: progress.stickers.owned, stickersTotal: progress.stickers.total,
    gemsFound: progress.gems.owned, gemsTotal: progress.gems.total,
    ribbonsEarned: ribbons.earned, ribbonsTotal: ribbons.total,
  });
  const crown: SlotCrown = completion.complete
    ? options?.records !== undefined && ribbons.complete
      ? "legend"
      : "explorer"
    : "none";

  let detailLine: string;
  if (crown === "legend") {
    detailLine = `${areaLabel} · ★ ${ribbons.total}/${ribbons.total} Valley Legend`;
  } else if (crown === "explorer") {
    detailLine = `${areaLabel} · ★ 100% Valley Explorer`;
  } else {
    const count = state.stickers.length;
    const parts = [`${areaLabel} · ${count} sticker${count === 1 ? "" : "s"}`];
    const highlights: string[] = [];
    if (progress.gems.owned > 0) {
      highlights.push(`${progress.gems.owned}/${progress.gems.total} gems`);
    }
    if (progress.keepsakes.owned > 0) {
      highlights.push(
        `${progress.keepsakes.owned} keepsake${progress.keepsakes.owned === 1 ? "" : "s"}`,
      );
    }
    if (progress.fish.owned > 0) {
      highlights.push(`${progress.fish.owned} fish`);
    }
    parts.push(...highlights.slice(0, 2));
    detailLine = parts.join(" · ");
  }

  const campaign = evaluateCampaignActs(world, state);
  const actNumber: CampaignActNumber = campaign.currentAct;
  const actComplete = campaign.complete;
  const actLabel = actComplete ? "★ Complete" : `Act ${actNumber}`;
  const savedAt = options?.savedAt ?? null;
  return {
    slot, occupied: true, areaId: state.area, areaLabel, landId, landName: land?.name ?? null,
    landAccent: landAccentColor(area?.land), partyMemberIds: partyIdsForSlot(state),
    stickerCount: progress.stickers.owned, stickerTotal: progress.stickers.total,
    gemCount: progress.gems.owned, gemTotal: progress.gems.total,
    ribbonCount: ribbons.earned, ribbonTotal: ribbons.total, crown, actNumber, actLabel,
    actComplete, partyLevel: mastery.partyLevel, masteryPercent: mastery.masteryPercent,
    savedAt, savedLabel: formatSavedTimestamp(savedAt, options?.now), detailLine,
    hash: stableHash(state), tick: state.tick,
  };
}

/** Pure 32-bit FNV-1a hex digest (8 lowercase hex characters). */
export function rawDigest(raw: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
