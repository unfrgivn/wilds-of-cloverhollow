import {
  buildBestiarySummary,
  carriedTreats,
  creditEntries,
  creditsSummary,
  critterFieldNote,
  currentMemberVitals,
  heartToHeartSummary,
  journalBadges,
  journalFish,
  journalKeepsakes,
  journalProgress,
  journalStarGems,
  landAtlasSummaries,
  landFieldGuide,
  landStickerProgress,
  levelForXp,
  mapBusRoutes,
  mapLandName,
  maxMemberVitals,
  memberSkillsInfo,
  starGemsFound,
  statsForCommand,
  storySoFar,
  treasuresSummary,
  valleyCompletion,
  type HeartToHeartSummary,
  type Point,
  type State,
  type TextSpeed,
  type World,
} from "../core";
import { evaluateCastDirectory, type CastDirectorySummary } from "../core/cast-directory";
import { encoreJournalSummary, type JournalEncoreSummary } from "../core/encore";
import {
  countDecorCustomizations,
  countEncoreTrophies,
  countSolvedPuzzles,
  evaluateExpansionMastery,
  evaluateMeritRibbons,
  type ExpansionMasteryFacts,
} from "../core/ribbons";
import {
  evaluateStoryChronicleWithHint,
  type StoryChronicleSummary,
} from "../core/story-chronicle";
import { evaluatePartySkillBook, type PartySkillBookSummary } from "../core/skills";
import { resolveMapLandmarks } from "../core/map-landmarks";
import { evaluateWorldAtlas, type WorldAtlasSummary } from "../core/world-atlas";
import type { AudioLevel } from "../platform/audio-settings";
import type { MinigameRecords } from "../platform/minigame-records";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import type { AtlasFrame, AtlasImage } from "../ui/atlas";
import { DEFAULT_ENDING_POSTCARD, type CreditsView } from "../ui/credits";
import type { JournalInputMode, JournalView, JukeboxMeta } from "../ui/journal";
import type { JournalBestiaryEntry, JournalBestiaryRenderView } from "../ui/journal-bestiary";
import type { BestiaryEncoreRecord } from "../ui/journal-bestiary-detail";
import { cropPortraitFrame, expressionPortraitSource } from "../ui/portraits";
import { buildJournalVitalsView } from "./vitals-flow";

export type { JournalBestiaryEntry, JournalBestiaryRenderView as JournalBestiaryView };

export type StickerPrizeArt = {
  stickerArt: (critterId: string, frameName: string) => AtlasImage | null;
  prizeArt: (frameName: string) => AtlasImage | null;
};

export type JournalArt = StickerPrizeArt & {
  fishArt: (frameName: string) => AtlasImage | null;
  badgeArt?: (frameName: string) => AtlasImage | null;
};

export type AtlasFrameResolver = {
  atlasFrame: (file: string, frameName: string) => AtlasImage | null;
};

/**
 * Tightly crops small animal party frames (`<= 280x280`, where the figure sits in the lower half)
 * so they fill Credits cards at the same scale as larger character and critter frames.
 */
export function cropCreditFrame(frame: AtlasFrame): AtlasFrame {
  if (frame.w > 280 || frame.h > 280) return frame;
  const w = Math.max(1, Math.min(frame.w, Math.round(frame.w * 0.64)));
  const h = Math.max(1, Math.min(frame.h, Math.round(frame.h * 0.58)));
  const x = Math.max(
    frame.x,
    Math.min(frame.x + frame.w - w, Math.round(frame.x + frame.w * 0.18)),
  );
  const y = Math.max(
    frame.y,
    Math.min(frame.y + frame.h - h, Math.round(frame.y + frame.h * 0.4)),
  );
  return { x, y, w, h };
}

export type JournalViewParams = {
  world: World;
  state: State;
  notes: string[];
  mapCentres: Record<string, Point>;
  art: JournalArt;
  muted: boolean;
  level: AudioLevel;
  musicMuted: boolean;
  musicLevel: AudioLevel;
  ambienceMuted: boolean;
  nowPlaying: string;
  jukebox?: JukeboxMeta;
  arcadeRecords?: MinigameRecords;
  gentleTiming: boolean;
  keyHints: boolean;
  wayfinderEnabled?: boolean;
  textSpeed: TextSpeed;
  reducedMotion: boolean;
  hasLantern: boolean;
  hasFlute: boolean;
  hasLasso: boolean;
  inputMode?: JournalInputMode;
  canPhoto?: boolean;
};

function buildBadgesView(world: World, state: State, art: JournalArt): JournalView["badges"] {
  const view = journalBadges(world, state);
  return {
    ...view,
    coins: state.coins,
    entries: view.entries.map((entry) => ({
      ...entry,
      image: art.badgeArt?.(entry.frame) ?? null,
    })),
  };
}

function buildBestiaryView(
  world: World,
  state: State,
  art: JournalArt,
  equippedBadgeIds: readonly string[],
  encoreSummary?: JournalEncoreSummary,
): JournalBestiaryRenderView {
  const summary = buildBestiarySummary(world, state);
  const encoreByCritter: Record<string, BestiaryEncoreRecord> = {};
  for (const item of encoreSummary?.entries ?? []) {
    encoreByCritter[item.id] = { won: item.won, bestStars: item.stars };
  }
  return {
    ...summary,
    equippedBadgeIds,
    encoreUnlocked: encoreSummary?.unlocked === true,
    encoreByCritter,
    entries: summary.entries.map((entry) => ({
      ...entry,
      image: entry.calmed ? art.stickerArt(entry.critterId, entry.frame) : null,
    })),
  };
}

function buildJournalMembers(world: World, state: State): NonNullable<JournalView["members"]> {
  const faeLevel = levelForXp(world.levels, state.xp);
  return [
    {
      id: "fae",
      name: "Fae",
      level: faeLevel,
      xp: state.xp,
      startXp: world.levels.thresholds[faeLevel - 1] ?? 0,
      nextXp: world.levels.thresholds[faeLevel] ?? state.xp,
      stats: statsForCommand(world.levels, "soothe", faeLevel),
      vitals: {
        ...currentMemberVitals(world, state, "fae"),
        ...maxMemberVitals(world, state, "fae"),
      },
      friend: false,
      skills: memberSkillsInfo(world, "fae", faeLevel),
    },
    ...state.party.map((member) => {
      const party = world.party[member.id];
      const level = levelForXp(world.levels, member.xp);
      const isFighter = party?.command !== undefined && party.command !== null;
      return {
        id: member.id,
        name: party?.name ?? member.id,
        level,
        xp: member.xp,
        startXp: world.levels.thresholds[level - 1] ?? 0,
        nextXp: world.levels.thresholds[level] ?? member.xp,
        stats: statsForCommand(world.levels, party?.command?.id ?? "soothe", level),
        ...(isFighter
          ? {
              vitals: {
                ...currentMemberVitals(world, state, member.id),
                ...maxMemberVitals(world, state, member.id),
              },
              skills: memberSkillsInfo(world, member.id, level),
            }
          : {}),
        friend: true,
      };
    }),
  ];
}

/** Builds the complete DOM JournalView from core state, map centres, and atlas resolvers. */
export function buildJournalView(
  params: JournalViewParams,
): JournalView & {
  castDirectory?: CastDirectorySummary;
  worldAtlas?: WorldAtlasSummary;
  chronicle?: StoryChronicleSummary;
  skillBook?: PartySkillBookSummary;
  heartToHearts?: HeartToHeartSummary;
  encoreSummary?: JournalEncoreSummary;
  encoreTrophies?: number;
  decorCount?: number;
  puzzlesSolved?: number;
  expansionMastery?: ExpansionMasteryFacts;
} {
  const { world, state, mapCentres, art } = params;
  const open = state.journalOpen;
  const isStorySet = (variable: string): boolean =>
    world.storyVariable(state.ink, variable) === true;
  const currentLand = world.areas[state.area]?.land ?? null;
  const chronicle = open ? evaluateStoryChronicleWithHint(world, state) : undefined;
  const badges = open ? buildBadgesView(world, state, art) : undefined;
  const encoreSummary = open ? encoreJournalSummary(world, state) : undefined;
  const storyHint = chronicle?.storyHint;
  const storyTargetLand =
    storyHint !== undefined && !storyHint.complete
      ? world.areas[storyHint.targetArea]?.land
      : undefined;
  const storyObjective =
    open &&
    params.wayfinderEnabled !== false &&
    storyHint !== undefined &&
    !storyHint.complete &&
    storyTargetLand !== undefined
      ? {
          landId: storyTargetLand,
          chapter: storyHint.chapter,
          whereNext: storyHint.whereNext,
          whatToDo: storyHint.whatToDo,
        }
      : null;
  return {
    visible: open,
    notes: open ? params.notes : [],
    vitals: open ? buildJournalVitalsView(world, state) : undefined,
    treats: open ? carriedTreats(world, state) : [],
    stickers: open
      ? Array.from({ length: world.stickers.slots }, (_, index) => {
          const sticker = world.stickers.catalogue[index];
          if (sticker === undefined) {
            return { id: `empty-${index}`, name: "", owned: false, image: null };
          }
          const owned = state.stickers.includes(sticker.id);
          return {
            id: sticker.id,
            name: sticker.name,
            owned,
            image: owned ? art.stickerArt(sticker.critter, sticker.frame) : null,
            fieldNote: owned
              ? critterFieldNote(world, state, sticker.id, getCozyWeatherMode())
              : null,
            bestiaryClue: !owned,
          };
        })
      : [],
    prizes: open
      ? world.arcade.prizes.map((prize) => {
          const owned = state.prizes.includes(prize.id);
          return {
            id: prize.id,
            name: prize.name,
            owned,
            image: owned ? art.prizeArt(prize.frame) : null,
          };
        })
      : [],
    arcadeRecords: open ? params.arcadeRecords : undefined,
    fish: open
      ? journalFish(world, state).map((item) => ({
          id: item.id,
          name: item.name,
          owned: item.owned,
          rare: item.rare,
          coins: item.coins,
          snacks: item.snacks,
          blurb: item.blurb,
          image: item.owned ? art.fishArt(item.frame) : null,
        }))
      : [],
    keepsakes: open ? journalKeepsakes(world, state) : [],
    lands: open
      ? world.lands.map((land) => ({
          ...land,
          name: mapLandName(land, currentLand, isStorySet),
          ...(mapCentres[land.id] ?? { x: 0, y: 0 }),
        }))
      : [],
    currentLand,
    landProgress: open ? landStickerProgress(world, state) : {},
    landGuides: open
      ? Object.fromEntries(
          world.lands.map((land) => [land.id, landFieldGuide(world, state, land.id)]),
        )
      : {},
    busRoutes: open ? mapBusRoutes(world.lands, isStorySet) : [],
    storySoFar: open ? storySoFar(world, state) : undefined,
    storyObjective,
    atlasPins: open ? landAtlasSummaries(world, state) : [],
    landmarks: open ? resolveMapLandmarks(world, state) : [],
    stickersOwned: state.stickers.length,
    stickersTotal: world.stickers.catalogue.length,
    prizesOwned: state.prizes.length,
    prizesTotal: world.arcade.prizes.length,
    coins: state.coins,
    snacks: state.snacks,
    tickets: state.tickets,
    gems: open ? starGemsFound(world, state) : undefined,
    starGems: open ? journalStarGems(world, state) : undefined,
    badges,
    bestiary: open
      ? buildBestiaryView(world, state, art, badges?.equippedIds ?? [], encoreSummary)
      : undefined,
    valleyComplete: open ? valleyCompletion(journalProgress(world, state)).complete : false,
    muted: params.muted,
    level: params.level,
    musicMuted: params.musicMuted,
    musicLevel: params.musicLevel,
    ambienceMuted: params.ambienceMuted,
    nowPlaying: params.nowPlaying,
    jukebox: params.jukebox,
    gentleTiming: params.gentleTiming,
    keyHints: params.keyHints,
    ...(params.wayfinderEnabled === undefined ? {} : { wayfinderEnabled: params.wayfinderEnabled }),
    textSpeed: params.textSpeed,
    reducedMotion: params.reducedMotion,
    treasures: open ? treasuresSummary(world, state) : undefined,
    castDirectory: open ? evaluateCastDirectory(world, state) : undefined,
    worldAtlas: open ? evaluateWorldAtlas(world, state) : undefined,
    chronicle,
    skillBook: open ? evaluatePartySkillBook(world, state) : undefined,
    heartToHearts: open ? heartToHeartSummary(world, state) : undefined,
    encoreSummary,
    encoreTrophies: open ? countEncoreTrophies(state.encore) : 0,
    decorCount: open ? countDecorCustomizations(state.decor) : 0,
    puzzlesSolved: open ? countSolvedPuzzles(state.puzzles) : 0,
    expansionMastery: open ? evaluateExpansionMastery(world, state) : undefined,
    hasLantern: params.hasLantern,
    hasFlute: params.hasFlute,
    hasLasso: params.hasLasso,
    inputMode: params.inputMode,
    ...(params.canPhoto === undefined ? {} : { canPhoto: params.canPhoto }),
    members: open ? buildJournalMembers(world, state) : [],
  };
}

function normalizeCreditPortraitName(name: string): string {
  const trimmed = name.trim();
  const lower = trimmed.toLowerCase();
  if (lower === "hooded kid") return "milo";
  if (lower.startsWith("calm ")) return trimmed.slice(5).trim();
  if (lower.startsWith("fizzy ")) return trimmed.slice(6).trim();
  return trimmed;
}

/**
 * Resolves a hand-painted `"happy"` watercolor bust portrait for cast members
 * in Ending Credits, falling back cleanly to the entry's cropped sticker/sprite
 * art for wild critters or when portrait atlases are unavailable.
 */
export function resolveCreditPortrait(
  entry: { name: string; image: { atlas: string; frame: string } },
  art: AtlasFrameResolver,
): AtlasImage | null {
  const source = expressionPortraitSource(normalizeCreditPortraitName(entry.name), "happy");
  if (source !== null) {
    const portrait = art.atlasFrame(source.atlas, source.frame);
    if (portrait !== null) {
      return { ...portrait, frame: cropPortraitFrame(portrait.frame, "bust") };
    }
  }
  const fallback = art.atlasFrame(entry.image.atlas, entry.image.frame);
  return fallback === null ? null : { ...fallback, frame: cropCreditFrame(fallback.frame) };
}

/** Projects the credits finale state and cropped character frames onto CreditsView. */
export function buildCreditsView(
  world: World,
  state: State,
  art: AtlasFrameResolver,
  records?: MinigameRecords,
): CreditsView {
  const visible = state.finale === "credits";
  const ribbons = visible ? evaluateMeritRibbons(world, state, records) : null;
  return {
    visible,
    entries: visible
      ? creditEntries(world, state).map((entry) => ({
          ...entry,
          image: resolveCreditPortrait(entry, art),
        }))
      : [],
    summary: visible
      ? creditsSummary(world, state, {
          ribbonsEarned: ribbons?.earned,
          ribbonsTotal: ribbons?.total,
        })
      : [],
    postcard: visible ? DEFAULT_ENDING_POSTCARD : null,
  };
}
