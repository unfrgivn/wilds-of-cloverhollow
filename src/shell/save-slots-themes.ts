import type { CampaignActNumber } from "../core/campaign-acts";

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
