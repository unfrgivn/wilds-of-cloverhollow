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

export type SlotIndex = 1 | 2 | 3;

export const SLOT_INDICES: readonly SlotIndex[] = [1, 2, 3];
export const LEGACY_SAVE_KEY = "cloverhollow-save";
export const ACTIVE_SLOT_KEY = "cloverhollow-active-slot";
export const SLOT_META_KEY = "cloverhollow-save-meta";

export function slotStorageKey(slot: SlotIndex): string {
  return `cloverhollow-save-slot-${slot}`;
}

export function isSlotIndex(value: unknown): value is SlotIndex {
  return value === 1 || value === 2 || value === 3;
}

export function parseSlotIndex(raw: string | null): SlotIndex | null {
  if (raw === "1") return 1;
  if (raw === "2") return 2;
  if (raw === "3") return 3;
  return null;
}

export type SlotTheme = {
  slot: SlotIndex;
  label: string;
  paletteName: string;
  ribbonColor: string;
  tintBg: string;
  accentBorder: string;
  dotColor: string;
};

export const SLOT_THEMES: Readonly<Record<SlotIndex, SlotTheme>> = {
  1: {
    slot: 1,
    label: "Bookmark 1",
    paletteName: "Clover Mint",
    ribbonColor: "#a2ce8f",
    tintBg: "#eef8e6",
    accentBorder: "#6b9e56",
    dotColor: "#78b464",
  },
  2: {
    slot: 2,
    label: "Bookmark 2",
    paletteName: "Bubblegum Rose",
    ribbonColor: "#f2b2c6",
    tintBg: "#fdf0f4",
    accentBorder: "#c46b89",
    dotColor: "#de84a2",
  },
  3: {
    slot: 3,
    label: "Bookmark 3",
    paletteName: "Starlight Butter",
    ribbonColor: "#f5dc82",
    tintBg: "#fdf8e4",
    accentBorder: "#c29228",
    dotColor: "#dfb543",
  },
};

const LAND_ACCENTS: Readonly<Record<string, string>> = {
  cloverhollow: "#a2ce8f",
  bay: "#f3b8cb",
  pass: "#a6d4f2",
  trail: "#e8c682",
  forest: "#8ec4a6",
  enchanted: "#cbb6f2",
  hills: "#f4cf7a",
};

const DEFAULT_LAND_ACCENT = "#d9caa8";

export function landAccentColor(landId: string | null | undefined): string {
  if (landId === null || landId === undefined) return DEFAULT_LAND_ACCENT;
  return LAND_ACCENTS[landId] ?? DEFAULT_LAND_ACCENT;
}

export type SlotCrown = "none" | "explorer" | "legend";

export type SlotSummary = {
  slot: SlotIndex;
  occupied: boolean;
  areaId: string | null;
  areaLabel: string;
  landId: string | null;
  landName: string | null;
  landAccent: string;
  partyMemberIds: readonly string[];
  stickerCount: number;
  stickerTotal: number;
  gemCount: number;
  gemTotal: number;
  ribbonCount: number;
  ribbonTotal: number;
  crown: SlotCrown;
  actNumber: CampaignActNumber | null;
  actLabel: string;
  actComplete: boolean;
  partyLevel?: number;
  masteryPercent?: number;
  savedAt: number | null;
  savedLabel: string | null;
  detailLine: string;
  hash: string | null;
  tick: number | null;
};

const MONTHS: readonly string[] = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;

/** Formats a saved timestamp purely and deterministically without reading system time. */
export function formatSavedTimestamp(savedAt: number | null, now?: number): string | null {
  if (savedAt === null || !Number.isFinite(savedAt)) return null;
  if (now !== undefined && Number.isFinite(now)) {
    const diff = now - savedAt;
    if (diff >= 0 && diff < MINUTE_MS) return "Just now";
    if (diff >= 0 && diff < HOUR_MS) return `${Math.floor(diff / MINUTE_MS)}m ago`;
    if (diff >= 0 && diff < DAY_MS) return `${Math.floor(diff / HOUR_MS)}h ago`;
    if (diff >= 0 && diff < WEEK_MS) return `${Math.floor(diff / DAY_MS)}d ago`;
  }
  const date = new Date(savedAt);
  const month = MONTHS[date.getUTCMonth()];
  if (month === undefined) return null;
  return `${month} ${date.getUTCDate()}`;
}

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
    slot,
    occupied: true,
    areaId: state.area,
    areaLabel,
    landId,
    landName: land?.name ?? null,
    landAccent: landAccentColor(area?.land),
    partyMemberIds: partyIdsForSlot(state),
    stickerCount: progress.stickers.owned,
    stickerTotal: progress.stickers.total,
    gemCount: progress.gems.owned,
    gemTotal: progress.gems.total,
    ribbonCount: ribbons.earned,
    ribbonTotal: ribbons.total,
    crown,
    actNumber,
    actLabel,
    actComplete,
    partyLevel: mastery.partyLevel,
    masteryPercent: mastery.masteryPercent,
    savedAt,
    savedLabel: formatSavedTimestamp(savedAt, options?.now),
    detailLine,
    hash: stableHash(state),
    tick: state.tick,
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
