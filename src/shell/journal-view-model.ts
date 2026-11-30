import {
  carriedTreats, critterFieldNote, heartToHeartSummary, journalFish, journalKeepsakes,
  journalProgress, journalStarGems, landAtlasSummaries, landFieldGuide, landStickerProgress,
  mapBusRoutes, mapLandName, starGemsFound, storySoFar, treasuresSummary, valleyCompletion,
  type HeartToHeartSummary, type Point, type State, type TextSpeed, type World,
} from "../core";
import { evaluateCastDirectory, type CastDirectorySummary } from "../core/cast-directory";
import { encoreJournalSummary, type JournalEncoreSummary } from "../core/encore";
import {
  countDecorCustomizations,
  countEncoreTrophies,
  countSolvedPuzzles,
  evaluateExpansionMastery,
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
import type { JournalInputMode, JournalView, JukeboxMeta } from "../ui/journal";
import type { JournalBestiaryEntry, JournalBestiaryRenderView } from "../ui/journal-bestiary";
import {
  buildBadgesView,
  buildBestiaryView,
  buildJournalMembers,
  type JournalArt,
} from "./credits-view-model";
import { buildJournalVitalsView } from "./vitals-flow";

export type { JournalBestiaryEntry, JournalBestiaryRenderView as JournalBestiaryView };
export {
  buildCreditsView,
  cropCreditFrame,
  resolveCreditPortrait,
  type AtlasFrameResolver,
  type JournalArt,
  type StickerPrizeArt,
} from "./credits-view-model";

export type JournalViewParams = {
  world: World; state: State; notes: string[]; mapCentres: Record<string, Point>; art: JournalArt;
  muted: boolean; level: AudioLevel; musicMuted: boolean; musicLevel: AudioLevel;
  ambienceMuted: boolean; nowPlaying: string; jukebox?: JukeboxMeta;
  arcadeRecords?: MinigameRecords; gentleTiming: boolean; keyHints: boolean;
  wayfinderEnabled?: boolean; textSpeed: TextSpeed; reducedMotion: boolean;
  hasLantern: boolean; hasFlute: boolean; hasLasso: boolean;
  inputMode?: JournalInputMode; canPhoto?: boolean;
};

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
