import type { KeepsakeId } from "./journal";

export type KeepsakeBlessingCategory = "battle" | "explore" | "arcade" | "craft";

export type KeepsakeBlessingSpec = {
  id: KeepsakeId; title: string; category: KeepsakeBlessingCategory;
  accent: string; summary: string; effectNote: string;
};

export type KeepsakeBlessingEntry = KeepsakeBlessingSpec & { active: boolean };

export type DreamBlessingBonuses = {
  calmSparkleBonus: number; fishBiteGrace: number; peekabooStealthGrace: number;
  tacoTipCoins: number; arcadeTicketBonus: number; gardenGrowthBoost: number;
};

export type ActiveBlessingEffects = {
  echoDemoBonusTicks: number; echoInputBonusTicks: number; arcadeTicketBonus: number;
  calmSparkleBonus: number; peekabooStealthGrace: number; tacoTipCoins: number;
  snackHealBonus: number; fishBiteGrace: number; leanStabilityBonus: number;
  overworldSpeedBonus: number; traceReachBonus: number; glowVisibilityBonus: number;
  roamNoticeGrace: number; harmonyTimingBonus: number; fluteAssistCalmBonus: number;
  gardenGrowthBoost: number; jubileeCoinBonus: number;
};

export type KeepsakeBlessingSummary = {
  active: number; total: number; complete: boolean;
  blessings: KeepsakeBlessingEntry[]; bonuses: DreamBlessingBonuses;
};

/** All thirteen Keepsake IDs in canonical Journal display order. */
export const KEEPSAKE_BLESSING_IDS: readonly KeepsakeId[] = [
  "star-crystal", "star-pin", "star-geode", "moon-feather", "taco-badge",
  "clover-wreath", "sea-compass", "alpine-clover", "star-whistle",
  "loft-sketch", "aurora-rubbing", "shell-shard", "festival-ribbon",
] as const;

const KEEPSAKE_ID_SET: ReadonlySet<string> = new Set<string>(KEEPSAKE_BLESSING_IDS);

/** Type guard narrowing a raw string identifier to a canonical KeepsakeId. */
export function isKeepsakeId(id: string): id is KeepsakeId {
  return KEEPSAKE_ID_SET.has(id);
}

/** Exhaustive catalog of Dream Blessings for all thirteen Clubhouse Keepsakes. */
export const KEEPSAKE_BLESSINGS: Readonly<Record<KeepsakeId, KeepsakeBlessingSpec>> = {
  "star-crystal": {
    id: "star-crystal",
    title: "Chime Resonance",
    category: "battle",
    accent: "#94c8f2",
    summary: "Crystal chimes echo clearer during musical battles.",
    effectNote: "Echo notes ring brighter",
  },
  "star-pin": {
    id: "star-pin",
    title: "Lucky Star Arcade",
    category: "arcade",
    accent: "#f2a25c",
    summary: "Arcade counters sparkle with extra lucky cheer.",
    effectNote: "+2 bonus arcade tickets",
  },
  "star-geode": {
    id: "star-geode",
    title: "Prismatic Calm",
    category: "battle",
    accent: "#c894ee",
    summary: "Star Gem light deepens Fae's calming warmth.",
    effectNote: "+5% battle calm sparkle",
  },
  "moon-feather": {
    id: "moon-feather",
    title: "Quiet Footsteps",
    category: "battle",
    accent: "#9ea8e8",
    summary: "Owl-feather hush wraps twilight trails in quiet calm.",
    effectNote: "Quiet twilight feather charm",
  },
  "taco-badge": {
    id: "taco-badge",
    title: "Fiesta Whisk",
    category: "arcade",
    accent: "#e88472",
    summary: "Kitchen shifts feel brisk, sunny, and fragrant.",
    effectNote: "+1 coin per Taco order",
  },
  "clover-wreath": {
    id: "clover-wreath",
    title: "Meadow Vitality",
    category: "explore",
    accent: "#72c77d",
    summary: "Calmed valley friends lend extra resting warmth.",
    effectNote: "Cozy meadow vitality",
  },
  "sea-compass": {
    id: "sea-compass",
    title: "Tide Reader",
    category: "arcade",
    accent: "#5fc9d8",
    summary: "Bubblegum Bay's currents glint when rare fish swim near.",
    effectNote: "+15% fish bite window",
  },
  "alpine-clover": {
    id: "alpine-clover",
    title: "Pinecone Footing",
    category: "battle",
    accent: "#74bf96",
    summary: "Four-leaf mountain luck steadies windy ridge walks.",
    effectNote: "Steadier mountain balance",
  },
  "star-whistle": {
    id: "star-whistle",
    title: "Golden Pass",
    category: "explore",
    accent: "#eab949",
    summary: "Buster's brass whistle charms every Star-Line stop.",
    effectNote: "Free Star-Line Bus charm",
  },
  "loft-sketch": {
    id: "loft-sketch",
    title: "Steady Watercolor",
    category: "craft",
    accent: "#f09bb4",
    summary: "Milo's lines and Rosie's palette brighten every page.",
    effectNote: "Warm sketchbook inspiration",
  },
  "aurora-rubbing": {
    id: "aurora-rubbing",
    title: "Summit Starlight",
    category: "explore",
    accent: "#87b8f0",
    summary: "Northern lights shimmer softly over snowy vistas.",
    effectNote: "Starry alpine shimmer",
  },
  "shell-shard": {
    id: "shell-shard",
    title: "Coastal Harmony",
    category: "craft",
    accent: "#6fd6c4",
    summary: "Tide-pool shells hum in tune with the sea breeze.",
    effectNote: "+4% Great/Dodge & +4 Flute Calm",
  },
  "festival-ribbon": {
    id: "festival-ribbon",
    title: "Sunny Jubilee",
    category: "craft",
    accent: "#f2c44d",
    summary: "Cloverhollow's celebration glows wherever Fae travels.",
    effectNote: "+1 clubhouse garden bloom",
  },
};

/** Returns the canonical Dream Blessing specification for a Clubhouse Keepsake. */
export function keepsakeBlessingFor(id: KeepsakeId): KeepsakeBlessingSpec {
  return KEEPSAKE_BLESSINGS[id];
}
