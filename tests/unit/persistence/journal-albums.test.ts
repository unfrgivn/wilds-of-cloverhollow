import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { loadContent } from "../../../src/content/load";
import {
  autosaveNeeded,
  blankInput,
  createState,
  creditsSummary,
  journalNotes,
  journalProgress,
  landAtlasSummaries,
  mapBusRoutes,
  matchesAtlasFilter,
  setInkVariables,
  stableHash,
  startBattle,
  step,
  storySoFar,
  type AtlasFilter,
  type AtlasPinSummary,
  type SoundCue,
  type State,
} from "../../../src/core";
import * as castDirMod from "../../../src/core/cast-directory";
import * as castDirSpecsMod from "../../../src/core/cast-directory-specs";
import { createInkState, runInk } from "../../../src/core/ink";
import {
  STAR_GEM_VARIABLES as STAR_GEM_VARIABLES_DIRECT,
  journalKeepsakes as journalKeepsakesDirect,
  journalStarGems as journalStarGemsDirect,
  starGemsFound as starGemsFoundDirect,
} from "../../../src/core/journal-keepsakes";
import {
  STAR_GEM_VARIABLES,
  journalKeepsakes,
  journalStarGems,
  starGemsFound,
} from "../../../src/core/journal-progress";
import {
  mapBusRoutes as mapBusRoutesDirect,
  storySoFar as storySoFarDirect,
} from "../../../src/core/journal-story-summary";
import { jukeboxTracks, type JukeboxTrack } from "../../../src/core/music";
import * as ribbonsMod from "../../../src/core/ribbons";
import * as ribbonsMasteryMod from "../../../src/core/ribbons-mastery";
import * as ribbonsSpecsMod from "../../../src/core/ribbons-specs";
import * as ribbonsTypesMod from "../../../src/core/ribbons-types";
import { makeSliderButton } from "../../../src/ui/journal-options";
import { makeSliderButton as makeSliderButtonDirect } from "../../../src/ui/journal-options-dom";
import type { CompanionAudioEffect } from "../../../src/platform/audio";
import {
  createJukeboxFavoritesController,
  isTrackFavorited,
  JUKEBOX_FAVORITES_KEY,
  parseFavoriteTracks,
  toggleFavoriteTrackEntry,
  type JukeboxFavoritesStorage,
} from "../../../src/platform/jukebox-favorites";
import {
  addPostcardEntry,
  createPostcardAlbumController,
  createPostcardFrameController,
  createPostcardId,
  isPostcardFrameId,
  parsePostcardAlbum,
  POSTCARD_ALBUM_KEY,
  POSTCARD_ALBUM_LIMIT,
  POSTCARD_FRAME_IDS,
  POSTCARD_FRAME_KEY,
  POSTCARD_FRAMES,
  postcardFrameSpec,
  removePostcardEntry,
  stepPostcardFrameId,
  type PostcardAlbumStorage,
  type PostcardFrameId,
  type SavedPostcard,
} from "../../../src/platform/postcard-album";
import {
  createPostcardStampController,
  isPostcardStampId,
  nextPostcardStamp,
  parsePostcardStampId,
  POSTCARD_STAMP_IDS,
  POSTCARD_STAMP_KEY,
  POSTCARD_STAMP_META,
  type PostcardStampId,
  type PostcardStampStorage,
} from "../../../src/platform/postcard-stamps";
import {
  computeTitleCameraDrift,
  computeTitleEntityPose,
  createTitleClock,
  evaluateTitleAmbientParticles,
  stepTitleClock,
  TITLE_BUTTERFLY_COUNT,
  TITLE_CAMERA_DRIFT_X,
  TITLE_CAMERA_DRIFT_Y,
  TITLE_CAMERA_PERIOD_SEC,
  TITLE_MOTE_COUNT,
  TITLE_PETAL_COUNT,
} from "../../../src/render/title-life";
import {
  buildDiscoveryCardView,
  createDiscoveryController,
  detectUnlockedDiscoveries,
  diffNewDiscoveries,
  DISCOVERY_CATALOG,
  DISCOVERY_IDS,
  isDiscoveryId,
  parseSeenDiscoveries,
  resolveDiscoveryControl,
  resolveDiscoverySteps,
  serializeSeenDiscoveries,
  type DiscoveryId,
} from "../../../src/shell/discoveries";
import {
  buildCreditsView as buildCreditsViewDirect,
  cropCreditFrame as cropCreditFrameDirect,
  resolveCreditPortrait as resolveCreditPortraitDirect,
} from "../../../src/shell/credits-view-model";
import {
  buildCreditsView,
  cropCreditFrame,
  resolveCreditPortrait,
} from "../../../src/shell/journal-view-model";
import { createInputShortcuts, photoKeyAction } from "../../../src/shell/input-shortcuts";
import {
  canBattlePeek,
  canOverworldSteer,
  canPhotoFromJournal,
  canPhotoMode,
  isBannerEligible,
  isJournalShortcutActive,
  isOverworldFree,
  type OverlayGateContext,
  type ShortcutKeyEvent,
} from "../../../src/shell/overlay-gates";
import type { DiscoveryCardOverlay, DiscoveryCardView } from "../../../src/ui/discovery-card";
import { keepsakeIcon, keepsakeMarkup } from "../../../src/ui/icons";
import {
  keepsakeIcon as keepsakeIconDirect,
  keepsakeMarkup as keepsakeMarkupDirect,
} from "../../../src/ui/icons-keepsakes";
import { stepJournalPage } from "../../../src/ui/journal";
import {
  BESTIARY_FILTERS,
  stepBestiaryFilter,
} from "../../../src/ui/journal-bestiary";
import {
  BESTIARY_FILTERS as BESTIARY_FILTERS_DIRECT,
  stepBestiaryFilter as stepBestiaryFilterDirect,
} from "../../../src/ui/journal-bestiary-card";
import {
  BESTIARY_EMBLEM_MARKUP,
  createSilhouetteSvg,
  formatBestiaryEncoreBadge,
  makeBestiarySvg,
  previewBestiaryMatchupOdds,
  resolveBestiaryDetailMastery,
} from "../../../src/ui/journal-bestiary-detail";
import {
  BESTIARY_EMBLEM_MARKUP as BESTIARY_EMBLEM_MARKUP_DIRECT,
  createSilhouetteSvg as createSilhouetteSvgDirect,
  formatBestiaryEncoreBadge as formatBestiaryEncoreBadgeDirect,
  makeBestiarySvg as makeBestiarySvgDirect,
  previewBestiaryMatchupOdds as previewBestiaryMatchupOddsDirect,
  resolveBestiaryDetailMastery as resolveBestiaryDetailMasteryDirect,
} from "../../../src/ui/journal-bestiary-odds";
import {
  CAST_FILTERS,
  filterCast,
  stepCastFilter,
} from "../../../src/ui/journal-cast";
import {
  CAST_FILTERS as CAST_FILTERS_DIRECT,
  filterCast as filterCastDirect,
  stepCastFilter as stepCastFilterDirect,
} from "../../../src/ui/journal-cast-card";
import { HEADER_CHRONICLE_MARKUP } from "../../../src/ui/journal-chronicle";
import {
  HEADER_CHRONICLE_MARKUP as HEADER_CHRONICLE_MARKUP_DIRECT,
} from "../../../src/ui/journal-chronicle-chrome";
import {
  formatTreasuresHubCount,
  isTreasuresDismissKey,
  stepTreasuresShelfIndex,
} from "../../../src/ui/journal-treasures-card";
import {
  formatTreasuresHubCount as formatTreasuresHubCountDirect,
  isTreasuresDismissKey as isTreasuresDismissKeyDirect,
  stepTreasuresShelfIndex as stepTreasuresShelfIndexDirect,
} from "../../../src/ui/journal-treasures-helpers";
import {
  makeJournalButton,
  makeOptionRow,
  syncOptionToggle,
  syncSlider,
  textSpeedLabel,
  wireSlider,
} from "../../../src/ui/journal-options-controls";
import {
  makeJournalButton as makeJournalButtonDirect,
  makeOptionRow as makeOptionRowDirect,
  syncOptionToggle as syncOptionToggleDirect,
  syncSlider as syncSliderDirect,
  textSpeedLabel as textSpeedLabelDirect,
  wireSlider as wireSliderDirect,
} from "../../../src/ui/journal-options-slider";
import {
  GEM_LEDGER_FILTERS,
  createStarGemIcon,
  emptyGemFilterMessage,
  filterStarGems,
  geodePipLabel,
  stepGemLedgerFilter,
  stepGeodePipFocus,
} from "../../../src/ui/journal-gems-ledger";
import {
  GEM_LEDGER_FILTERS as GEM_LEDGER_FILTERS_DIRECT,
  createStarGemIcon as createStarGemIconDirect,
  emptyGemFilterMessage as emptyGemFilterMessageDirect,
  filterStarGems as filterStarGemsDirect,
  geodePipLabel as geodePipLabelDirect,
  stepGemLedgerFilter as stepGemLedgerFilterDirect,
  stepGeodePipFocus as stepGeodePipFocusDirect,
  type GeodePipFocusable,
  type GeodePipStrip,
} from "../../../src/ui/journal-gems-card";
import { isTier3SignatureSkill } from "../../../src/ui/journal-skill-book";
import {
  formatSkillCardSummary,
  isTier3SignatureSkill as isTier3SignatureSkillDirect,
} from "../../../src/ui/journal-skill-book-card";
import {
  formatValleyGameCardSummary as formatValleyGameCardSummaryArcade,
} from "../../../src/ui/journal-arcade";
import {
  formatValleyGameCardSummary as formatValleyGameCardSummaryDirect,
} from "../../../src/ui/journal-arcade-card";
import { parseRibbonProgress } from "../../../src/ui/journal-ribbons";
import {
  parseRibbonProgress as parseRibbonProgressDirect,
} from "../../../src/ui/journal-ribbons-art";
import {
  journalMemberPortraitCast,
  journalMemberPortraitExpression,
  stepJournalPage as stepJournalPageDirect,
} from "../../../src/ui/journal-chrome";
import {
  fieldNoteBlurb,
  fishFieldNote,
  keepsakeFieldNote,
  prizeFieldNote,
  prizeFieldNoteData,
  type JournalFieldNoteSource,
} from "../../../src/ui/journal-field-note-data";
import {
  FIELD_NOTE_FEELING_COUNTERS,
  formatFieldNoteFeelingTooltip,
} from "../../../src/ui/journal-field-note-dialog";
import {
  fieldNoteBlurb as fieldNoteBlurbDirect,
  fishFieldNote as fishFieldNoteDirect,
  keepsakeFieldNote as keepsakeFieldNoteDirect,
  prizeFieldNote as prizeFieldNoteDirect,
  prizeFieldNoteData as prizeFieldNoteDataDirect,
} from "../../../src/ui/journal-field-note-prizes";
import {
  fishWeatherFieldExtra,
  resolveFieldNoteExtra,
} from "../../../src/ui/journal-field-note-extra";
import { bestiaryRegionHint } from "../../../src/core/bestiary";
import { evaluatePuzzleLedger } from "../../../src/core/puzzle-ledger";
import { evaluateStoryChronicle } from "../../../src/core/story-chronicle";
import { fishWeatherBonus } from "../../../src/core/weather-effects";
import { chunkGroups } from "../../../vite.config";
import {
  HEADER_MUSIC_BOX_MARKUP,
  MUSIC_NOTE_MARKUP,
} from "../../../src/ui/journal-jukebox";
import {
  EMPTY_ALBUM_MARKUP,
  HEADER_POSTCARD_ALBUM_MARKUP,
} from "../../../src/ui/journal-postcards";
import {
  formatJournalMeterPercent,
  type JournalMeterTone,
} from "../../../src/ui/journal-meter-bar";
import {
  CLUE_FILTERS,
  emptyClueFilterMessage,
  emptyQuestFilterMessage,
  emptySceneFilterMessage,
  filterClueEntries,
  filterQuestEntries,
  filterSceneEntries,
  QUEST_FILTERS,
  SCENE_FILTERS,
} from "../../../src/ui/journal-chronicle-quests";
import {
  CLUE_FILTERS as CLUE_FILTERS_DIRECT,
  emptyClueFilterMessage as emptyClueFilterMessageDirect,
  emptyQuestFilterMessage as emptyQuestFilterMessageDirect,
  emptySceneFilterMessage as emptySceneFilterMessageDirect,
  filterClueEntries as filterClueEntriesDirect,
  filterQuestEntries as filterQuestEntriesDirect,
  filterSceneEntries as filterSceneEntriesDirect,
  QUEST_FILTERS as QUEST_FILTERS_DIRECT,
  SCENE_FILTERS as SCENE_FILTERS_DIRECT,
} from "../../../src/ui/journal-chronicle-filters";
import { formatPuzzleCardSummary } from "../../../src/ui/journal-chronicle-puzzles";
import {
  chronicleMaddieExpression,
  formatChronicleStopsBadge,
} from "../../../src/ui/journal-chronicle-story";
import {
  drawCloverStamp,
  drawWeatherStamp,
} from "../../../src/ui/postcard-canvas-stamps";
import {
  buildTreasuresCatchPill,
  buildTreasuresKeepsakeCard,
  evaluateTreasuresMastery,
  formatTreasuresExploredChip,
} from "../../../src/ui/journal-treasures-mastery";
import {
  filterWorldAtlasEntries,
  formatExploredAtlasCount,
  stepWorldAtlasFilter,
  worldAtlasFilterOrder,
} from "../../../src/ui/journal-world-atlas";
import {
  filterWorldAtlasEntries as filterWorldAtlasEntriesDirect,
  formatExploredAtlasCount as formatExploredAtlasCountDirect,
  stepWorldAtlasFilter as stepWorldAtlasFilterDirect,
  worldAtlasFilterOrder as worldAtlasFilterOrderDirect,
} from "../../../src/ui/journal-world-atlas-card";
import {
  ATLAS_STAR_GEM_BY_AREA,
  atlasAreaGemStatus,
  atlasRenderSignature,
  biomeSkyLabel,
  buildAtlasAreaSpotlight,
  isAtlasAreaMastered,
  makeAtlasButton,
} from "../../../src/ui/journal-world-atlas-detail";
import {
  ATLAS_STAR_GEM_BY_AREA as ATLAS_STAR_GEM_BY_AREA_DIRECT,
  atlasAreaGemStatus as atlasAreaGemStatusDirect,
  biomeSkyLabel as biomeSkyLabelDirect,
  buildAtlasAreaSpotlight as buildAtlasAreaSpotlightDirect,
  isAtlasAreaMastered as isAtlasAreaMasteredDirect,
  makeAtlasButton as makeAtlasButtonDirect,
} from "../../../src/ui/journal-world-atlas-spot";
import { evaluateWorldAtlas } from "../../../src/core/world-atlas";
import { formatPhotoFrameCaption } from "../../../src/ui/photo-frame-preview";
import {
  SVG_NAMESPACE as MAP_SVG_NAMESPACE,
  atlasBadgeIcon as mapAtlasBadgeIcon,
  atlasFilterIcon as mapAtlasFilterIcon,
  busRoutePath as mapBusRoutePath,
  busStopIcon as mapBusStopIcon,
} from "../../../src/ui/journal-map-helpers";
import {
  SVG_NAMESPACE as MAP_SVG_NAMESPACE_DIRECT,
  atlasBadgeIcon as mapAtlasBadgeIconDirect,
  atlasFilterIcon as mapAtlasFilterIconDirect,
  busRoutePath as mapBusRoutePathDirect,
  busStopIcon as mapBusStopIconDirect,
} from "../../../src/ui/journal-map-icons";
import {
  formatPhotoWeatherChipLabel,
  stampChipLabel,
} from "../../../src/ui/postcard-frame-bar";
import { stationeryPalette } from "../../../src/ui/postcard-frame-paint";
import * as postcardFramePaint from "../../../src/ui/postcard-frame-paint";
import * as postcardFrameShapes from "../../../src/ui/postcard-frame-shapes";
import {
  drawPostcardCornerStamp,
  postcardStampReserve,
  postcardStampScale,
} from "../../../src/ui/postcard-stamp-paint";

const { world, fixtures } = loadContent();
const newGameFixture = fixtures["new-game"];
const plazaFixture = fixtures.plaza;
if (newGameFixture === undefined || plazaFixture === undefined) {
  throw new Error("Missing new-game or plaza fixture");
}

function withStory(
  base: State,
  variables: Record<string, boolean | number>,
  overrides: Partial<State> = {},
): State {
  return { ...base, ...overrides, ink: setInkVariables(base.ink, variables) };
}

function pinById(pins: readonly AtlasPinSummary[], landId: string): AtlasPinSummary {
  const found = pins.find((pin) => pin.landId === landId);
  if (found === undefined) throw new Error(`Missing Atlas pin for land ${landId}`);
  return found;
}

describe("journal notes, autosave triggers, credits summary, and page flip", () => {
  it("opens and closes journal on menu/cancel edges while freezing movement", () => {
    let state = createState(world, newGameFixture);
    state = step(world, state, { ...blankInput(), menu: true }).state;
    expect(state.journalOpen).toBe(true);
    const frozen = step(world, state, { ...blankInput(), move: { x: 1, y: 0 } }).state;
    expect(frozen.player).toEqual(state.player);
    const closed = step(world, frozen, { ...blankInput(), cancel: true }).state;
    expect(closed.journalOpen).toBe(false);
  });

  it("detects autosave triggers on dialogue, journal, and battle exits", () => {
    const state = createState(world, newGameFixture);
    expect(
      autosaveNeeded(state, { ...state, player: { x: state.player.x + 1, y: state.player.y } }),
    ).toBe(false);

    const inDialogue: State = {
      ...state,
      dialogue: {
        knot: "x",
        speaker: null,
        text: "",
        revealed: 0,
        choices: [],
        selected: 0,
        ended: true,
      },
    };
    expect(autosaveNeeded(state, inDialogue)).toBe(false);
    expect(autosaveNeeded(inDialogue, state)).toBe(true);
    expect(autosaveNeeded({ ...state, journalOpen: true }, state)).toBe(true);

    const frog = world.critters["fountain-frog"];
    if (frog === undefined) throw new Error("missing fountain-frog");
    expect(autosaveNeeded({ ...state, battle: startBattle(world, state, frog) }, state)).toBe(true);
  });

  it("lists applicable journal notes newest-first without mutating ink state", () => {
    const fresh = createState(world, newGameFixture);
    expect(journalNotes(world, fresh)).toEqual([]);

    const { story } = world;
    let ink = createInkState(story, 1);
    ink = runInk(story, ink, { type: "start", knot: "window" }).ink;
    ink = runInk(story, ink, { type: "next" }).ink;
    ink = runInk(story, ink, { type: "choose", index: 1 }).ink;
    let board = runInk(story, ink, { type: "start", knot: "notice_board" });
    for (let count = 0; count < 10 && !board.ended; count += 1)
      board = runInk(story, board.ink, { type: "next" });

    const state: State = {
      ...fresh,
      ink: board.ink,
      critters: { ...fresh.critters, "fountain-frog": "calm" },
      stickers: ["fountain-frog"],
    };
    expect(journalNotes(world, state)).toEqual([
      "Purple fizz drips lead out of the plaza to Meadow Park.",
      "The Fountain Frog is calm. Something purple fizzed into his fountain.",
      "A kid in a purple hood was seen in town.",
      "Check the fizzing fountain after school.",
    ]);
    expect(state.ink).toBe(board.ink);
  });

  it("formats creditsSummary categories and wraps stepJournalPage in both directions", () => {
    const empty = createState(world, newGameFixture, 1);
    expect(creditsSummary(world, empty)).toEqual([]);

    const partial = withStory(
      createState(world, plazaFixture, 1),
      { gem_park: true },
      { stickers: ["fountain-frog", "cozy-cat"], caughtFish: { minnow: 1, starfish: 1 } },
    );
    const partialProg = journalProgress(world, partial);
    expect(creditsSummary(world, partial)).toEqual([
      `2/${partialProg.stickers.total} Stickers`,
      `1/${partialProg.gems.total} Star Gems`,
      `2/${partialProg.fish.total} Fish`,
    ]);

    const clubFixture = fixtures.clubhouse;
    if (clubFixture === undefined) throw new Error("missing clubhouse fixture");
    const full = withStory(
      createState(world, clubFixture, 1),
      { gem_park: true, gem_bay: true, cavern_chime_rung: true, sue_compass: true },
      {
        stickers: ["fountain-frog", "starry-owl"],
        prizes: ["frog-plush", "cat-plush"],
        caughtFish: { koi: 1 },
      },
    );
    const fullProg = journalProgress(world, full);
    expect(creditsSummary(world, full)).toEqual([
      `2/${fullProg.stickers.total} Stickers`,
      `2/${fullProg.gems.total} Star Gems`,
      `1/${fullProg.fish.total} Fish`,
      `3/${fullProg.keepsakes.total} Keepsakes`,
      `2/${fullProg.prizes.total} Prizes`,
    ]);

    expect(stepJournalPage("notes", 1)).toBe("map");
    expect(stepJournalPage("map", 1)).toBe("options");
    expect(stepJournalPage("options", 1)).toBe("notes");
    expect(stepJournalPage("notes", -1)).toBe("options");
    expect(stepJournalPage("options", -1)).toBe("map");
    expect(stepJournalPage("map", -1)).toBe("notes");
  });
});

describe("valley atlas story progress and land projections", () => {
  it("tracks Act 1 through Epilogue beats with zero Milo spoilers pre-reveal", () => {
    const bedroom = createState(world, newGameFixture, 1);
    const plaza = createState(world, plazaFixture, 1);

    const preRevealStages: readonly {
      label: string;
      state: State;
      chapter: string;
      goalIncludes: string;
    }[] = [
      { label: "bedroom", state: bedroom, chapter: "Act 1", goalIncludes: "breakfast" },
      {
        label: "ate_breakfast",
        state: withStory(bedroom, { ate_breakfast: true }),
        chapter: "Act 1",
        goalIncludes: "fountain in town plaza",
      },
      {
        label: "calmed fountain-frog",
        state: { ...plaza, critters: { ...plaza.critters, "fountain-frog": "calm" } },
        chapter: "Act 1",
        goalIncludes: "Meadow Park and school",
      },
      {
        label: "club_open",
        state: withStory(plaza, { club_open: true }),
        chapter: "Act 1",
        goalIncludes: "Cloverhollow Arcade",
      },
      {
        label: "art_open -> Caretaker Bramble",
        state: withStory(plaza, { art_open: true }),
        chapter: "Act 1",
        goalIncludes: "Caretaker Bramble",
      },
      {
        label: "bay_road_open",
        state: withStory(plaza, { bay_road_open: true }),
        chapter: "Act 2",
        goalIncludes: "Bubblegum Bay",
      },
      {
        label: "sue_joined",
        state: withStory(plaza, { bay_road_open: true, sue_joined: true }),
        chapter: "Act 2",
        goalIncludes: "Bluebird",
      },
      {
        label: "gull_calmed",
        state: withStory(plaza, { bay_trail_open: true, gull_calmed: true }),
        chapter: "Act 2",
        goalIncludes: "Pinecone Pass",
      },
      {
        label: "visited_pass",
        state: withStory(plaza, { visited_pass: true }),
        chapter: "Act 3",
        goalIncludes: "Jordan",
      },
      {
        label: "has_lantern",
        state: withStory(plaza, { visited_pass: true, has_lantern: true }),
        chapter: "Act 3",
        goalIncludes: "Mountain Lodge",
      },
      {
        label: "clubhouse_claimed",
        state: withStory(plaza, { clubhouse_claimed: true }),
        chapter: "Act 3",
        goalIncludes: "Starey Owl",
      },
      {
        label: "Act 3 complete -> Misty Path",
        state: withStory(
          plaza,
          {
            clubhouse_claimed: true,
            fridge_fixed: true,
            garden_planted: true,
            hollow_crest_awakened: true,
          },
          { critters: { ...plaza.critters, "moon-owl": "calm" } },
        ),
        chapter: "Finale",
        goalIncludes: "Misty Path",
      },
      {
        label: "heard_wish",
        state: withStory(plaza, { seal_open: true, heard_wish: true }),
        chapter: "Finale",
        goalIncludes: "Ancient Tree",
      },
    ];

    for (const stage of preRevealStages) {
      const summary = storySoFar(world, stage.state);
      expect(summary.chapter, stage.label).toBe(stage.chapter);
      expect(summary.goal, stage.label).toContain(stage.goalIncludes);
      expect(summary.goal.length, stage.label).toBeLessThanOrEqual(64);
      expect(summary.chapter).not.toMatch(/milo/i);
      expect(summary.goal).not.toMatch(/milo/i);
    }

    const celebration = storySoFar(
      world,
      withStory(plaza, { heard_wish: true, milo_revealed: true }),
    );
    expect(celebration.chapter).toBe("Celebration");
    expect(celebration.goal).toContain("Wildlife Sanctuary");

    const postFinale = storySoFar(
      world,
      withStory(plaza, { milo_revealed: true, festival_toast_done: true }),
    );
    expect(postFinale.chapter).toBe("Post-Finale");
    expect(postFinale.goal).toContain("valley is calm");

    const morning: State = { ...plaza, finale: "morning" };
    const credits: State = { ...plaza, finale: "credits" };
    for (const epState of [withStory(plaza, { awake: true }), morning, credits]) {
      const ep = storySoFar(world, epState);
      expect(ep.chapter).toBe("Epilogue");
      expect(ep.goal).toContain("Milo");
    }
  });

  it("projects hidden/revealed lands, gems, bosses, bus stops, garden notes, and filters", () => {
    const plaza = createState(world, plazaFixture, 1);
    const pins = landAtlasSummaries(world, plaza);
    expect(pins).toHaveLength(world.lands.length);
    expect(pins.filter((p) => p.revealed).map((p) => p.landId)).toEqual([
      "cloverhollow",
      "bay",
      "pass",
      "trail",
      "forest",
    ]);
    expect(pins.filter((p) => !p.revealed).map((p) => p.landId)).toEqual(["enchanted", "hills"]);

    for (const hiddenId of ["enchanted", "hills"]) {
      const hidden = pinById(pins, hiddenId);
      expect(hidden).toMatchObject({ name: "???", revealed: false, gemsTotal: 0, objectives: [] });
      for (const filter of ["all", "gems", "bosses", "bus"] satisfies readonly AtlasFilter[]) {
        expect(matchesAtlasFilter(hidden, filter)).toBe(false);
      }
    }

    expect(pinById(pins, "cloverhollow")).toMatchObject({
      isCurrent: true,
      busStop: "unlocked",
      gemsTotal: 1,
      gemsRemaining: 1,
    });
    expect(pinById(pins, "trail").activeBosses).toEqual([{ id: "gull", name: "Grumpy Gull" }]);

    const allOpen = withStory(plaza, {
      club_open: true,
      clubhouse_claimed: true,
      art_teacher_out: true,
      principal_out: true,
      lifeguard_back: true,
      keeper_back: true,
      moon_owl_out: true,
      visited_hills: true,
      taco_chef_out: true,
      found_mist_way: true,
      gem_park: true,
      garden_planted: true,
      garden_ripe: true,
    });
    const openPins = landAtlasSummaries(world, allOpen);
    expect(pinById(openPins, "cloverhollow").gemsRemaining).toBe(0);
    expect(matchesAtlasFilter(pinById(openPins, "cloverhollow"), "gems")).toBe(false);
    expect(matchesAtlasFilter(pinById(openPins, "cloverhollow"), "bus")).toBe(true);
    expect(pinById(openPins, "forest").gardenNote).toBe("Garden strawberries ripe!");
    expect(pinById(openPins, "enchanted").activeBosses.map((b) => b.id)).toEqual([
      "hooded-kid",
      "dream-stag",
    ]);
    for (const line of pinById(openPins, "enchanted").objectives) {
      expect(line).not.toMatch(/milo/i);
    }

    const trailComplete: State = withStory(
      plaza,
      { gem_trail: true },
      {
        stickers: world.stickers.catalogue.map((s) => s.id),
        critters: { ...plaza.critters, gull: "calm" },
      },
    );
    expect(pinById(landAtlasSummaries(world, trailComplete), "trail")).toMatchObject({
      stickersComplete: true,
      landComplete: true,
    });
  });
});

describe("living title animation and discovery cards", () => {
  it("steps title clock, bounds camera drift, animates entity poses, and emits particles", () => {
    const live = { titleOpen: true, paused: false, reducedMotion: false };
    expect(stepTitleClock(0, 16, live)).toBeCloseTo(0.016, 6);
    expect(stepTitleClock(1, 5000, live)).toBeCloseTo(1.25, 6);
    expect(stepTitleClock(2.5, 50, { ...live, hidden: true })).toBeCloseTo(2.5, 6);
    expect(stepTitleClock(3.2, 16, { ...live, paused: true })).toBe(0);
    expect(stepTitleClock(3.2, 16, { ...live, reducedMotion: true })).toBe(0);
    expect(stepTitleClock(3.2, 16, { ...live, titleOpen: false })).toBe(0);

    const clock = createTitleClock();
    expect(clock.step(50, live)).toBeCloseTo(0.05, 6);
    expect(clock.effective(true, true, false)).toBe(0);

    const view = { width: 1280, height: 720 };
    const plazaSize = { width: 1750, height: 1100 };
    expect(computeTitleCameraDrift(0, { x: 200, y: 200 }, view, plazaSize)).toEqual({ x: 0, y: 0 });
    expect(computeTitleCameraDrift(4, { x: 200, y: 200 }, view, plazaSize, { paused: true }))
      .toEqual({ x: 0, y: 0 });

    const maxCamX = plazaSize.width - view.width;
    const maxCamY = plazaSize.height - view.height;
    for (let s = 0; s <= 16; s += 1) {
      const sec = (s / 16) * TITLE_CAMERA_PERIOD_SEC;
      const drift = computeTitleCameraDrift(sec, { x: 200, y: 200 }, view, plazaSize);
      expect(Math.abs(drift.x)).toBeLessThanOrEqual(TITLE_CAMERA_DRIFT_X + 1e-6);
      expect(Math.abs(drift.y)).toBeLessThanOrEqual(TITLE_CAMERA_DRIFT_Y + 1e-6);
      const edgeDrift = computeTitleCameraDrift(sec, { x: 0, y: 0 }, view, plazaSize);
      expect(edgeDrift.x).toBeGreaterThanOrEqual(0);
      expect(edgeDrift.x).toBeLessThanOrEqual(maxCamX);
      expect(edgeDrift.y).toBeGreaterThanOrEqual(0);
      expect(edgeDrift.y).toBeLessThanOrEqual(maxCamY);
    }

    expect(computeTitleEntityPose("fae", 0)).toEqual({
      offsetX: 0,
      offsetY: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
    });
    expect(computeTitleEntityPose("fae", 1.2).scaleY).not.toBe(1);
    expect(Math.abs(computeTitleEntityPose("maddie", 1.1).rotation)).toBeGreaterThan(0.005);

    const vp = { x: 0, y: 0, width: 1280, height: 720 };
    expect(evaluateTitleAmbientParticles(2.5, vp, { reducedMotion: true })).toEqual({
      petals: [],
      motes: [],
      butterflies: [],
    });
    const active = evaluateTitleAmbientParticles(1.5, vp);
    expect(active.petals).toHaveLength(TITLE_PETAL_COUNT);
    expect(active.motes).toHaveLength(TITLE_MOTE_COUNT);
    expect(active.butterflies).toHaveLength(TITLE_BUTTERFLY_COUNT);
  });

  it("detects all 9 discoveries, drops stale dash ID, and adapts multi-step tool cards", () => {
    expect(DISCOVERY_IDS).toEqual([
      "lantern",
      "lasso",
      "flute",
      "charm-pins",
      "dual-combos",
      "clubhouse-garden",
      "encore-shrine",
      "skills",
      "valley-map",
    ]);
    expect(Object.keys(DISCOVERY_CATALOG)).toEqual([...DISCOVERY_IDS]);
    expect(isDiscoveryId("dash")).toBe(false);

    const fresh = createState(world, newGameFixture);
    const freshHash = stableHash(fresh);
    expect(detectUnlockedDiscoveries(world, fresh)).toEqual([]);
    expect(stableHash(fresh)).toBe(freshHash);
    expect(detectUnlockedDiscoveries(world, createState(world, plazaFixture))).toEqual([]);

    expect(
      detectUnlockedDiscoveries(world, withStory(fresh, { has_lantern: true })),
    ).toContain("lantern");
    expect(
      detectUnlockedDiscoveries(world, withStory(fresh, { has_lasso: true })),
    ).toContain("lasso");
    expect(
      detectUnlockedDiscoveries(world, withStory(fresh, { has_flute: true })),
    ).toContain("flute");
    expect(
      detectUnlockedDiscoveries(world, { ...fresh, stickers: ["fountain-frog"] }),
    ).toContain("charm-pins");
    expect(
      detectUnlockedDiscoveries(world, withStory(fresh, { sue_joined: true })),
    ).toContain("dual-combos");
    expect(
      detectUnlockedDiscoveries(world, withStory(fresh, { clubhouse_claimed: true })),
    ).toContain("clubhouse-garden");
    expect(
      detectUnlockedDiscoveries(world, {
        ...fresh,
        critters: { ...fresh.critters, "art-teacher": "calm" },
      }),
    ).toContain("encore-shrine");
    expect(
      detectUnlockedDiscoveries(world, { ...fresh, xp: world.levels.thresholds[2] ?? 100 }),
    ).toContain("skills");
    expect(
      detectUnlockedDiscoveries(
        world,
        createState(world, { area: "bay", spawn: "plaza-road", seed: 1 }),
      ),
    ).toContain("valley-map");

    const empty = new Set<DiscoveryId>();
    expect(diffNewDiscoveries(empty, DISCOVERY_IDS, empty, { live: false })).toEqual([]);
    expect(
      diffNewDiscoveries(
        new Set<DiscoveryId>(["flute"]),
        ["lantern", "flute", "charm-pins", "encore-shrine"],
        new Set<DiscoveryId>(["charm-pins"]),
        { live: true },
      ),
    ).toEqual(["lantern", "encore-shrine"]);

    const serialized = serializeSeenDiscoveries(new Set<DiscoveryId>(["flute", "lantern"]));
    expect(parseSeenDiscoveries(serialized)).toEqual(["lantern", "flute"]);
    expect(parseSeenDiscoveries('["dash","lantern","not-real",42,"lantern"]')).toEqual(["lantern"]);
    expect(parseSeenDiscoveries('["dash"]')).toEqual([]);
    expect(parseSeenDiscoveries("{bad json")).toEqual([]);

    const kb = { inputMode: "keyboard" as const, touchActive: false };
    const pad = { inputMode: "gamepad" as const, touchActive: false };
    const touch = { inputMode: "keyboard" as const, touchActive: true };
    for (const id of DISCOVERY_IDS) {
      expect(resolveDiscoveryControl(id, kb).badge).not.toBe(
        resolveDiscoveryControl(id, pad).badge,
      );
      expect(resolveDiscoveryControl(id, touch).dismissHint).toContain("Tap");
    }
    expect(resolveDiscoverySteps("lantern", kb)).toHaveLength(3);
    expect(resolveDiscoverySteps("lasso", pad)).toHaveLength(3);
    expect(resolveDiscoverySteps("flute", touch)).toHaveLength(3);
    expect(resolveDiscoverySteps("charm-pins", kb)).toEqual([]);

    const step0 = buildDiscoveryCardView("lantern", kb, -5);
    expect(step0).toMatchObject({ showBack: false, dismissLabel: "Next →" });
    expect(step0.step?.counter).toBe("1 / 3");
    const step2 = buildDiscoveryCardView("lantern", kb, 99);
    expect(step2).toMatchObject({ showBack: true, dismissLabel: "Got it!" });
    expect(step2.step?.counter).toBe("3 / 3");
  });

  it("steps discovery controller across keyboard/gamepad and blocks competing gates", () => {
    let open = false;
    let latestView: DiscoveryCardView | null = null;
    const getLatestView = (): DiscoveryCardView | null => latestView;
    let onSelectCb: (index: number) => void = () => undefined;
    const cues: SoundCue[] = [];
    const effects: CompanionAudioEffect[] = [];
    const store = new Map<string, string>();
    const card: DiscoveryCardOverlay = {
      isOpen: () => open,
      open: (view) => {
        open = true;
        latestView = view;
      },
      render: (view) => {
        if (view === null || !view.open) open = false;
        else latestView = view;
      },
      close: () => {
        open = false;
      },
      onDismiss: () => undefined,
      onPrimary: () => undefined,
      onBack: () => undefined,
      onSelectStep: (cb) => {
        onSelectCb = cb;
      },
    };
    const initial = createState(world, newGameFixture);
    const controller = createDiscoveryController({
      world,
      card,
      initialState: initial,
      playCue: (cue) => cues.push(cue),
      playEffect: (effect) => effects.push(effect),
      lightHaptic: () => undefined,
      swallow: () => undefined,
      clearTaps: () => undefined,
      invalidate: () => undefined,
      preferenceAdapter: {
        get: async (key) => store.get(key) ?? null,
        set: async (key, value) => {
          store.set(key, value);
        },
      },
      autoBindKeyboard: false,
    });
    const key = (code: string): ShortcutKeyEvent => ({
      code,
      repeat: false,
      target: null,
      preventDefault: () => undefined,
      stopPropagation: () => undefined,
    });

    controller.observe(withStory(initial, { has_lasso: true }), true);
    controller.syncPresentation({
      canShow: true,
      inputMode: "keyboard",
      touchActive: false,
      tick: 100,
    });
    expect(controller.activeId()).toBe("lasso");
    expect(controller.activeStepCount()).toBe(3);
    expect(getLatestView()?.step?.counter).toBe("1 / 3");

    controller.shortcuts().handleKeydown(key("Enter"));
    expect(controller.activeStepIndex()).toBe(1);
    onSelectCb(2);
    expect(controller.activeStepIndex()).toBe(2);
    controller.shortcuts().handleKeydown(key("Space"));
    expect(controller.isOpen()).toBe(false);
    expect(effects.at(-1)).toBe("card-close");

    const openCtx: OverlayGateContext = {
      state: initial,
      titleMode: null,
      qaMenuOpen: false,
      qaConsoleOpen: false,
      qaBlocked: false,
      photoMode: false,
      discoveryOpen: true,
    };
    expect(canPhotoMode(openCtx)).toBe(false);
    expect(canPhotoFromJournal(openCtx)).toBe(false);
    expect(canOverworldSteer(openCtx)).toBe(false);
    expect(isOverworldFree(openCtx, false)).toBe(false);
    expect(isBannerEligible(openCtx, false)).toBe(false);
    expect(isJournalShortcutActive({ ...openCtx, state: { ...initial, journalOpen: true } }))
      .toBe(false);
    const frog = world.critters["fountain-frog"];
    if (frog === undefined) throw new Error("missing fountain-frog");
    expect(
      canBattlePeek({
        ...openCtx,
        state: { ...initial, battle: { ...startBattle(world, initial, frog), phase: "command" } },
      }),
    ).toBe(false);
  });
});

describe("postcard album, stationery frames, corner stamps, and jukebox favorites", () => {
  const SAMPLE_JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/";
  const SAMPLE_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB";

  function makeCard(index: number, dataUrl = SAMPLE_JPEG): SavedPostcard {
    return {
      id: `card-${index}`,
      filename: `cloverhollow-postcard-area-${index}.png`,
      caption: `Area ${index} · Wilds of Cloverhollow`,
      subcaption: "Cloverhollow · with Maddie",
      weather: index % 2 === 0 ? "sunshower" : "clear",
      dataUrl,
    };
  }

  function makeStorage(maxChars?: number): PostcardAlbumStorage & { data: Map<string, string> } {
    const data = new Map<string, string>();
    return {
      data,
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        if (maxChars !== undefined && value.length > maxChars) {
          const err = new Error("Storage quota exceeded");
          err.name = "QuotaExceededError";
          throw err;
        }
        data.set(key, value);
      },
      removeItem: (key) => {
        data.delete(key);
      },
    };
  }

  it("validates postcard album entries, FIFO-evicts at limit and quota, and generates unique IDs",
    () => {
      expect(parsePostcardAlbum(null)).toEqual([]);
      expect(parsePostcardAlbum("{not-json")).toEqual([]);
      const mixed = [
        makeCard(1, SAMPLE_JPEG),
        makeCard(2, SAMPLE_PNG),
        { ...makeCard(3), dataUrl: "https://example.com/evil.png" },
        { ...makeCard(4), dataUrl: "data:image/svg+xml;base64,AAAA" },
        { ...makeCard(5), id: "   " },
        { ...makeCard(7), weather: "hurricane" },
        makeCard(1, SAMPLE_PNG),
        makeCard(8),
        makeCard(9),
        makeCard(10),
        makeCard(11),
        makeCard(12),
      ];
      const parsed = parsePostcardAlbum(JSON.stringify(mixed));
      expect(parsed).toHaveLength(POSTCARD_ALBUM_LIMIT);
      expect(parsed.map((item) => item.id)).toEqual([
        "card-1",
        "card-2",
        "card-8",
        "card-9",
        "card-10",
        "card-11",
      ]);

      let album: SavedPostcard[] = [];
      for (let i = 1; i <= 8; i += 1) album = addPostcardEntry(album, makeCard(i));
      expect(album.map((item) => item.id)).toEqual([
        "card-8",
        "card-7",
        "card-6",
        "card-5",
        "card-4",
        "card-3",
      ]);
      expect(removePostcardEntry(album, "card-7").map((i) => i.id)).toEqual([
        "card-8",
        "card-6",
        "card-5",
        "card-4",
        "card-3",
      ]);

      const cardA = makeCard(1);
      const cardB = makeCard(2);
      const cardC = makeCard(3);
      const storage = makeStorage(JSON.stringify([cardC, cardB]).length + 12);
      const ctrl = createPostcardAlbumController(storage);
      const counts: number[] = [];
      const unsub = ctrl.subscribe((entries) => counts.push(entries.length));
      ctrl.save(cardA);
      ctrl.save(cardB);
      expect(ctrl.save(cardC).map((i) => i.id)).toEqual(["card-3", "card-2"]);
      expect(storage.data.has(POSTCARD_ALBUM_KEY)).toBe(true);
      ctrl.clear();
      expect(ctrl.list()).toEqual([]);
      unsub();
      expect(counts).toEqual([1, 2, 2, 0]);

      expect(createPostcardId("plaza")).not.toBe(createPostcardId("plaza"));
      expect(HEADER_POSTCARD_ALBUM_MARKUP).not.toMatch(/<text\b/i);
      expect(EMPTY_ALBUM_MARKUP).not.toMatch(/<text\b/i);
    },
  );

  it("manages postcard frames, corner stamps, and Photo Mode F/T shortcuts", () => {
    expect(POSTCARD_FRAME_KEY).toBe("cloverhollow-postcard-frame");
    expect(POSTCARD_FRAME_IDS).toEqual(["classic", "meadow", "starlight", "seaside"]);
    expect(Object.keys(POSTCARD_FRAMES)).toEqual([...POSTCARD_FRAME_IDS]);
    expect(postcardFrameSpec("starlight").paper).toBe("#2c2e54");
    expect(stationeryPalette("classic").cloverHalo).toBeNull();
    expect(stationeryPalette("starlight").cloverHalo).not.toBeNull();

    expect(isPostcardFrameId("meadow")).toBe(true);
    expect(isPostcardFrameId("vintage")).toBe(false);
    expect(stepPostcardFrameId("seaside", 1)).toBe("classic");
    expect(stepPostcardFrameId("classic", -1)).toBe("seaside");

    const frameStorage = makeStorage();
    frameStorage.data.set(POSTCARD_FRAME_KEY, "invalid-paper");
    const frameCtrl = createPostcardFrameController(frameStorage);
    const frameSeen: PostcardFrameId[] = [];
    const unsubFrame = frameCtrl.subscribe((f) => frameSeen.push(f));
    expect(frameCtrl.get()).toBe("classic");
    expect(frameCtrl.step(1)).toBe("meadow");
    expect(frameCtrl.set("seaside")).toBe("seaside");
    unsubFrame();
    expect(frameSeen).toEqual(["meadow", "seaside"]);

    expect(POSTCARD_STAMP_KEY).toBe("cloverhollow-postcard-stamp");
    expect(POSTCARD_STAMP_IDS).toEqual(["none", "clover", "paw", "star", "music"]);
    expect(POSTCARD_STAMP_META.clover.label).toBe("Clover Seal");
    expect(isPostcardStampId("paw")).toBe(true);
    expect(parsePostcardStampId("unknown")).toBe("none");
    expect(nextPostcardStamp("music", 1)).toBe("none");
    expect(nextPostcardStamp("none", -1)).toBe("music");
    expect(stampChipLabel("clover")).toBe("✿ Clover");
    expect(postcardStampScale(1362)).toBe(1);
    expect(postcardStampReserve(1362, "none")).toBe(0);
    expect(postcardStampReserve(1362, "clover")).toBeGreaterThan(80);

    let drawCalls = 0;
    const probe = new Proxy<Record<string, unknown>>(
      {},
      { get: () => () => { drawCalls += 1; } },
    );
    Reflect.apply(drawPostcardCornerStamp, undefined, [probe, 1362, 829, "none"]);
    expect(drawCalls).toBe(0);

    const throwingStampStore: PostcardStampStorage = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("quota"); },
      removeItem: () => { throw new Error("blocked"); },
    };
    const stampCtrl = createPostcardStampController(throwingStampStore);
    expect(stampCtrl.step(1)).toBe("clover");
    expect(stampCtrl.get()).toBe("clover");

    expect(photoKeyAction("KeyF")).toBe("frame");
    expect(photoKeyAction("KeyT")).toBe("stamp");
    let photoMode = false;
    const frameDeltas: number[] = [];
    const stampDeltas: number[] = [];
    const shortcuts = createInputShortcuts({
      getContext: () => ({
        state: {
          area: "bay",
          dialogue: null,
          battle: null,
          arcade: null,
          journalOpen: false,
          transition: null,
          finale: null,
          cutscene: undefined,
        },
        titleMode: null,
        qaMenuOpen: false,
        qaConsoleOpen: false,
        qaBlocked: false,
        photoMode,
      }),
      getBattlePeekOpen: () => false,
      setBattlePeek: () => undefined,
      setPhotoMode: (open) => { photoMode = open; },
      snapPostcard: () => undefined,
      onCyclePhotoFrame: (d) => { frameDeltas.push(d ?? 1); },
      onCyclePhotoStamp: (d) => { stampDeltas.push(d ?? 1); },
      journal: {
        hasOpenOverlay: () => false,
        dismissOverlay: () => false,
        stepOverlay: () => false,
        stepPage: () => undefined,
        scrollActivePage: () => false,
        navigateFocus: () => false,
        activateFocused: () => false,
      },
      gamepad: {
        poll: () => [],
        consumeActivity: () => false,
        consumePhotoAction: () => null,
        consumeBumperStep: () => 0,
        consumeNavStep: () => null,
        consumeConfirmEdge: () => false,
        rightStickY: () => 0,
        clearTaps: () => undefined,
      },
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
    });
    const send = (code: string, shiftKey = false) =>
      shortcuts.handleKeydown({
        code,
        repeat: false,
        shiftKey,
        target: null,
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
      });
    send("KeyF");
    send("KeyT");
    expect(frameDeltas).toEqual([]);
    expect(stampDeltas).toEqual([]);
    photoMode = true;
    send("KeyF");
    send("KeyF", true);
    send("KeyT");
    send("KeyT", true);
    expect(frameDeltas).toEqual([1, -1]);
    expect(stampDeltas).toEqual([1, -1]);
  });

  it("persists jukebox favorites cleanly and survives storage errors", () => {
    expect(JUKEBOX_FAVORITES_KEY).toBe("cloverhollow-favorite-tracks");
    expect(parseFavoriteTracks(null)).toEqual([]);
    expect(parseFavoriteTracks("{bad")).toEqual([]);
    expect(
      parseFavoriteTracks(JSON.stringify(["clubhouse", "silent", "mystery", "clubhouse", 42])),
    ).toEqual(["clubhouse", "mystery"]);
    expect(parseFavoriteTracks(JSON.stringify(jukeboxTracks))).toEqual([...jukeboxTracks]);

    const added = toggleFavoriteTrackEntry(["clubhouse"], "mystery");
    expect(added).toEqual(["clubhouse", "mystery"]);
    expect(isTrackFavorited(added, "mystery")).toBe(true);
    expect(isTrackFavorited(added, null)).toBe(false);
    expect(toggleFavoriteTrackEntry(added, "clubhouse")).toEqual(["mystery"]);

    const { data, ...storage } = makeStorage();
    const ctrl = createJukeboxFavoritesController(storage);
    const events: JukeboxTrack[][] = [];
    const unsub = ctrl.subscribe((tracks) => events.push(tracks));
    expect(ctrl.toggle("clubhouse")).toBe(true);
    expect(ctrl.toggle("mystery")).toBe(true);
    expect(data.get(JUKEBOX_FAVORITES_KEY)).toBe('["clubhouse","mystery"]');
    expect(createJukeboxFavoritesController(storage).list()).toEqual(["clubhouse", "mystery"]);
    expect(ctrl.toggle("clubhouse")).toBe(false);
    ctrl.clear();
    expect(ctrl.list()).toEqual([]);
    expect(data.has(JUKEBOX_FAVORITES_KEY)).toBe(false);
    unsub();
    expect(events).toHaveLength(4);

    const failing: JukeboxFavoritesStorage = {
      getItem: () => { throw new Error("SecurityError"); },
      setItem: () => { throw new Error("QuotaExceededError"); },
      removeItem: () => { throw new Error("SecurityError"); },
    };
    const resilient = createJukeboxFavoritesController(failing);
    expect(resilient.toggle("clubhouse")).toBe(true);
    expect(resilient.list()).toEqual(["clubhouse"]);
    resilient.clear();
    expect(resilient.list()).toEqual([]);

    expect(HEADER_MUSIC_BOX_MARKUP).not.toMatch(/<text\b/i);
    expect(MUSIC_NOTE_MARKUP).not.toMatch(/<text\b/i);
  });

  it("guards Field Treasures [/] repeats and returns focus from Blessing chips on ArrowUp", () => {
    const cardSrc = readFileSync("src/ui/journal-treasures-card.ts", "utf8");
    const blessingsSrc = readFileSync("src/ui/journal-blessings.ts", "utf8");
    expect(cardSrc).toContain('key === "[" || event.code === "BracketLeft"');
    expect(cardSrc).toContain('key === "]" || event.code === "BracketRight"');
    expect(cardSrc).toContain("event.repeat && noMod");
    expect(blessingsSrc).toContain('k === "ArrowUp"');
    expect(blessingsSrc).toContain(".journal-treasures-shelf button");

    expect(stepJournalPage).toBe(stepJournalPageDirect);
    const journalSrc = readFileSync("src/ui/journal.ts", "utf8");
    const journalChromeSrc = readFileSync("src/ui/journal-chrome.ts", "utf8");
    expect(journalChromeSrc).not.toContain("./journal\"");
    expect(journalChromeSrc).not.toContain("./journal'");
    expect(journalSrc.split("\n").length).toBeLessThan(275);
    expect(journalChromeSrc.split("\n").length).toBeLessThan(198);

    expect(cropCreditFrame).toBe(cropCreditFrameDirect);
    expect(resolveCreditPortrait).toBe(resolveCreditPortraitDirect);
    expect(buildCreditsView).toBe(buildCreditsViewDirect);
    const journalVmSrc = readFileSync("src/shell/journal-view-model.ts", "utf8");
    const creditsVmSrc = readFileSync("src/shell/credits-view-model.ts", "utf8");
    expect(creditsVmSrc).not.toContain("./journal-view-model");
    expect(journalVmSrc.trimEnd().split("\n").length).toBeLessThan(240);
    expect(creditsVmSrc.trimEnd().split("\n").length).toBeLessThan(190);
  });

  it("projects Field Note Enrichment Plaques for Fish, Boss Encore, Prizes, and Keepsakes", () => {
    const activeModes = [
      "sunshower", "twilight-fireflies", "breeze-petals", "snow-flurry",
    ] as const;
    for (const fishId of ["koi", "starfish", "jelly", "shell", "minnow", "perch"]) {
      const spec = fishWeatherFieldExtra(fishId);
      const matched = activeModes
        .map((mode) => fishWeatherBonus("bay", 0, mode))
        .filter((bonus) => bonus.signatureFishIds.includes(fishId))
        .sort((a, b) => b.signatureWeightMultiplier - a.signatureWeightMultiplier);
      expect(spec.kind).toBe("fish");
      expect(spec.eyebrow).toBe("SKY FORECAST · BUBBLEGUM BAY");
      const best = matched[0];
      if (best !== undefined) {
        const pct = Math.round((best.signatureWeightMultiplier - 1) * 100);
        expect(spec.title).toBe(matched.map((item) => item.label).join(" · "));
        expect(spec.badge).toBe(`+${pct}% Catch Boost`);
      } else {
        expect(spec.title).toBe("All Bay Skies");
        expect(spec.badge).toBe("+15% Active Sky Bite");
      }
    }
    expect(fishWeatherFieldExtra("starfish")).toMatchObject({
      title: "Twilight Fireflies · Rainbow Sunshower",
      badge: "+55% Catch Boost",
    });
    expect(fishWeatherFieldExtra("koi")).toMatchObject({
      title: "Rainbow Sunshower · Blossom Breeze",
      badge: "+50% Catch Boost",
    });
    expect(fishWeatherFieldExtra("jelly")).toMatchObject({
      title: "Twilight Fireflies · Snow Flurry",
      badge: "+55% Catch Boost",
    });
    expect(fishWeatherFieldExtra("shell")).toMatchObject({
      title: "Blossom Breeze · Snow Flurry",
      badge: "+30% Catch Boost",
    });

    const baseView: JournalFieldNoteSource = {
      stickers: [],
      prizesOwned: 5,
      prizesTotal: 13,
      encoreSummary: {
        unlocked: true,
        earned: 2,
        total: 16,
        entries: [
          {
            id: "arcade-keeper",
            name: "Mr. Pip",
            title: "Mr. Pip",
            region: "Cloverhollow Arcade",
            trophyName: "Golden Star Token Trophy",
            won: false,
            stars: 0,
            maxStars: 3,
          },
          {
            id: "gull",
            name: "Lookout Gull",
            title: "Grumpy Gull",
            region: "Cliffside Trail",
            trophyName: "Lookout Weathervane Trophy",
            won: true,
            stars: 3,
            maxStars: 3,
          },
          {
            id: "moon-owl",
            name: "Starry Owl",
            title: "Starey Owl",
            region: "Clover Hills",
            trophyName: "Starry Crescent Trophy",
            won: true,
            stars: 2,
            maxStars: 3,
          },
          {
            id: "hooded-kid",
            name: "Ancient Tree Finale",
            title: "Ancient Tree Finale",
            region: "Enchanted Forest",
            trophyName: "Ancient Tree Dream Prism",
            won: false,
            stars: 0,
            maxStars: 3,
          },
        ],
      },
    };

    expect(resolveFieldNoteExtra(null, baseView)).toBeNull();
    expect(resolveFieldNoteExtra({ kind: "fish", id: "koi" }, null)).toBeNull();
    expect(resolveFieldNoteExtra({ kind: "keepsake", id: "sea-compass" }, baseView)).toBeNull();
    expect(resolveFieldNoteExtra({ kind: "sticker", id: "fountain-frog" }, baseView)).toBeNull();

    const makeWildNote = (stickerId: string, name: string, calms: number, oldFriend: boolean) => ({
      stickerId,
      name,
      chaosName: `Chaotic ${name}`,
      level: 2,
      lands: ["Cloverhollow"],
      calms,
      oldFriend,
      feelings: [{ id: "curious" as const, label: "Curious" }],
      favouriteTreats: ["Sunberry Nectar"],
    });
    const wildView: JournalFieldNoteSource = {
      ...baseView,
      stickers: [
        {
          id: "fountain-frog",
          name: "Fizzy Frog",
          owned: true,
          image: null,
          fieldNote: makeWildNote("fountain-frog", "Fizzy Frog", 1, false),
        },
        {
          id: "pond-pup",
          name: "Pond Pup",
          owned: true,
          image: null,
          fieldNote: makeWildNote("pond-pup", "Pond Pup", 2, false),
        },
        {
          id: "cozy-cat",
          name: "Cozy Cat",
          owned: true,
          image: null,
          fieldNote: makeWildNote("cozy-cat", "Cozy Cat", 3, true),
        },
        {
          id: "ribbon-bunny",
          name: "Ribbon Bunny",
          owned: false,
          image: null,
          fieldNote: makeWildNote("ribbon-bunny", "Ribbon Bunny", 1, false),
        },
        {
          id: "acorn-squirrel",
          name: "Acorn Squirrel",
          owned: true,
          image: null,
          fieldNote: null,
        },
      ],
    };
    expect(resolveFieldNoteExtra({ kind: "sticker", id: "fountain-frog" }, wildView)).toEqual({
      kind: "critter",
      eyebrow: "FIELD SCOUT · CRITTER BOND",
      title: "Budding Valley Friendship",
      badge: "1 Calm",
      summary: bestiaryRegionHint("fountain-frog"),
      accent: "#5c9e64",
      complete: false,
      progress: { current: 1, total: 3, percent: 33, label: "Old Friend bond progress" },
    });
    expect(resolveFieldNoteExtra({ kind: "sticker", id: "pond-pup" }, wildView)).toMatchObject({
      kind: "critter",
      title: "Almost Old Friends!",
      badge: "2 Calms",
      summary: bestiaryRegionHint("pond-pup"),
      complete: false,
      progress: { current: 2, total: 3, percent: 67, label: "Old Friend bond progress" },
    });
    expect(resolveFieldNoteExtra({ kind: "sticker", id: "cozy-cat" }, wildView)).toMatchObject({
      kind: "critter",
      eyebrow: "FIELD SCOUT · CRITTER BOND",
      title: "Old Friend Bond Reached!",
      badge: "★ Old Friend!",
      summary: bestiaryRegionHint("cozy-cat"),
      accent: "#5c9e64",
      complete: true,
      progress: { current: 3, total: 3, percent: 100, label: "Old Friend bond progress" },
    });
    expect(resolveFieldNoteExtra({ kind: "sticker", id: "ribbon-bunny" }, wildView)).toBeNull();
    expect(resolveFieldNoteExtra({ kind: "sticker", id: "acorn-squirrel" }, wildView)).toBeNull();
    expect(
      resolveFieldNoteExtra({ kind: "fish", id: "starfish" }, baseView)?.progress,
    ).toBeUndefined();
    expect(
      resolveFieldNoteExtra({ kind: "fish", id: "minnow" }, baseView)?.progress,
    ).toBeUndefined();

    expect(
      resolveFieldNoteExtra({ kind: "sticker", id: "arcade-keeper" }, baseView),
    ).toMatchObject({
      kind: "encore",
      eyebrow: "DREAM ENCORE · SHRINE BOSS",
      title: "Phase 2: Jackpot Fever!",
      badge: "☆☆☆ · 0/3 ★",
      complete: false,
      progress: { current: 0, total: 3, percent: 0, label: "Dream Encore star mastery" },
    });
    expect(
      resolveFieldNoteExtra({ kind: "sticker", id: "lookout-gull" }, baseView),
    ).toMatchObject({
      kind: "encore",
      title: "Phase 2: Gale-Force Encore!",
      badge: "★★★ · 3/3 ★",
      complete: true,
      progress: { current: 3, total: 3, percent: 100, label: "Dream Encore star mastery" },
    });
    expect(resolveFieldNoteExtra({ kind: "sticker", id: "starry-owl" }, baseView)).toMatchObject({
      kind: "encore",
      title: "Phase 2: Midnight Spotlight!",
      badge: "★★☆ · 2/3 ★",
      complete: false,
      progress: { current: 2, total: 3, percent: 67, label: "Dream Encore star mastery" },
    });

    const hooded = resolveFieldNoteExtra({ kind: "sticker", id: "hooded-kid" }, baseView);
    expect(hooded).toMatchObject({
      kind: "encore",
      title: "Dream Memory Rematch",
      badge: "☆☆☆ · 0/3 ★",
      complete: false,
      progress: { current: 0, total: 3, percent: 0, label: "Dream Encore star mastery" },
    });
    expect(JSON.stringify(hooded)).not.toMatch(/milo/i);

    expect(resolveFieldNoteExtra({ kind: "prize", id: "frog-plush" }, baseView)).toMatchObject({
      kind: "prize",
      eyebrow: "PLUSH COLLECTION · BEDROOM SHELF",
      title: "Bedroom Shelf Display Ready",
      badge: "5/13 Plushes",
      complete: false,
      progress: { current: 5, total: 13, percent: 38, label: "Arcade plush collection" },
    });
    expect(
      resolveFieldNoteExtra(
        { kind: "prize", id: "frog-plush" },
        { ...baseView, prizesOwned: 13, prizesTotal: 13 },
      ),
    ).toMatchObject({
      kind: "prize",
      title: "Complete Arcade Plush Set!",
      badge: "★ 13/13 Complete!",
      complete: true,
      progress: { current: 13, total: 13, percent: 100, label: "Arcade plush collection" },
    });

    const modalGroup = chunkGroups.find((group) => group.name === "ui-journal-modals");
    expect(modalGroup?.test.test("/src/ui/journal-field-note-extra.ts")).toBe(true);
    const extraTs = readFileSync("src/ui/journal-field-note-extra.ts", "utf8");
    const extraCss = readFileSync("src/ui/journal-field-note-extra.css", "utf8");
    const dialogTs = readFileSync("src/ui/journal-field-note-dialog.ts", "utf8");
    const fieldNoteTs = readFileSync("src/ui/journal-field-note.ts", "utf8");
    expect(extraTs).not.toContain("./journal-field-note-dialog");
    expect(extraTs).not.toContain('./journal"');
    expect(extraTs.trimEnd().split("\n").length).toBeLessThan(210);
    expect(extraTs.trimEnd().split("\n").length).toBeLessThanOrEqual(285);
    expect(extraCss.trimEnd().split("\n").length).toBeLessThan(170);
    expect(extraTs).toContain("journal-field-extra-meter");
    expect(extraTs).toContain('"role", "progressbar"');
    expect(extraTs).toContain('"aria-valuetext"');
    expect(extraTs).toContain('"aria-label"');
    expect(extraTs).toContain('"title"');
    expect(dialogTs.trimEnd().split("\n").length).toBeLessThan(205);
    expect(dialogTs).toContain("card: HTMLElement;");
    expect(fieldNoteTs).toContain("modalBracketDelta(event)");
    expect(fieldNoteTs).toContain("applyModalScrollKey([fieldDialog.card], key)");
    expect(fieldNoteTs).toContain("!event.repeat && !event.shiftKey");
    expect(extraCss).toContain(".journal-field-extra-plaque.is-critter");
    expect(extraCss).toContain(".journal-field-extra-meter");
    expect(extraCss).toContain(".journal-field-extra-fill");
    expect(extraCss).toContain("@media (forced-colors: active)");
    expect(extraCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(extraCss).toContain("-webkit-touch-callout: none");
    expect(extraCss).toContain("prefers-reduced-motion: reduce");
    expect(extraCss).toContain('data-reduced-motion="on"');
    expect(extraCss).toContain(":focus-visible");

    expect(modalGroup?.test.test("/src/ui/journal-world-atlas-card.ts")).toBe(true);
    expect(worldAtlasFilterOrder).toBe(worldAtlasFilterOrderDirect);
    expect(stepWorldAtlasFilter).toBe(stepWorldAtlasFilterDirect);
    expect(filterWorldAtlasEntries).toBe(filterWorldAtlasEntriesDirect);
    expect(formatExploredAtlasCount).toBe(formatExploredAtlasCountDirect);
    const atlasTs = readFileSync("src/ui/journal-world-atlas.ts", "utf8");
    const atlasCardTs = readFileSync("src/ui/journal-world-atlas-card.ts", "utf8");
    expect(atlasCardTs).not.toContain('./journal-world-atlas"');
    expect(atlasCardTs).not.toContain("./journal-world-atlas'");
    expect(atlasTs.trimEnd().split("\n").length).toBeLessThan(265);
    expect(atlasCardTs.trimEnd().split("\n").length).toBeLessThan(225);

    // Field Treasures Valley Completion Passport live Explored N/54 chip (Milestone 506)
    expect(formatTreasuresExploredChip([], "plaza")).toEqual({
      count: 1,
      total: 54,
      complete: false,
      text: "Explored 1/54",
    });
    expect(formatTreasuresExploredChip(["plaza", "park", "plaza"], "park")).toEqual({
      count: 2,
      total: 54,
      complete: false,
      text: "Explored 2/54",
    });
    expect(formatTreasuresExploredChip(["harness", "  ", "plaza"], "harness")).toEqual({
      count: 1,
      total: 54,
      complete: false,
      text: "Explored 1/54",
    });
    expect(formatTreasuresExploredChip(["milo-house"], "quiet-house")).toEqual({
      count: 1,
      total: 54,
      complete: false,
      text: "Explored 1/54",
    });
    expect(formatTreasuresExploredChip(["quiet-house"], "milo-house")).toEqual({
      count: 1,
      total: 54,
      complete: false,
      text: "Explored 1/54",
    });
    expect(formatTreasuresExploredChip(["quiet-house", "milo-house"], "plaza")).toEqual({
      count: 2,
      total: 54,
      complete: false,
      text: "Explored 2/54",
    });
    const allPlayableIds = Object.keys(world.areas).filter((id) => id !== "harness");
    expect(formatTreasuresExploredChip(allPlayableIds, "plaza", 54)).toEqual({
      count: 54,
      total: 54,
      complete: true,
      text: "★ Explored 54/54",
    });

    // Core 6 evaluateTreasuresMastery pillars & percent formula remain 100% unchanged
    const plazaState = createState(world, plazaFixture);
    const masteryCheck = evaluateTreasuresMastery({
      stickers: [],
      stickersOwned: 10,
      stickersTotal: 20,
      gems: { found: 3, total: 7 },
      skillBook: {
        learnedTotal: 4,
        totalSkills: 20,
        actors: [],
      },
      chronicle: {
        ...evaluateStoryChronicle(world, plazaState),
        puzzles: evaluatePuzzleLedger(world, plazaState),
      },
      encoreSummary: { unlocked: true, earned: 2, total: 16, entries: [] },
    });
    expect(masteryCheck?.pillars.map((p) => p.id)).toEqual([
      "stickers",
      "gems",
      "ribbons",
      "skills",
      "puzzles",
      "encore",
    ]);
    expect(masteryCheck?.owned).toBe(
      masteryCheck?.pillars.reduce((acc, p) => acc + p.owned, 0),
    );
    expect(masteryCheck?.total).toBe(
      masteryCheck?.pillars.reduce((acc, p) => acc + p.total, 0),
    );
    expect(masteryCheck?.percent).toBe(
      masteryCheck === null ? 0 : Math.round((masteryCheck.owned / masteryCheck.total) * 100),
    );

    const masteryTs = readFileSync("src/ui/journal-treasures-mastery.ts", "utf8");
    const masteryCss = readFileSync("src/ui/journal-treasures-mastery.css", "utf8");
    expect(masteryTs.trimEnd().split("\n").length).toBeLessThan(230);
    expect(masteryCss.trimEnd().split("\n").length).toBeLessThan(130);
    expect(masteryTs).toContain('from "../platform/visited-areas"');
    expect(masteryTs).toContain("journal-mastery-explored");
    expect(masteryCss).toContain(".journal-mastery-explored");
    expect(masteryCss).toContain(".journal-mastery-explored:focus-visible");
    expect(masteryCss).toContain("#6b9e56");
    expect(masteryCss).toContain("-webkit-touch-callout: none");
    expect(masteryCss).toContain("prefers-reduced-motion: reduce");
    expect(masteryCss).toContain('data-reduced-motion="on"');

    expect(modalGroup?.test.test("/src/ui/journal-jukebox-shell.ts")).toBe(true);
    const jukeboxTs = readFileSync("src/ui/journal-jukebox.ts", "utf8");
    const jukeboxShellTs = readFileSync("src/ui/journal-jukebox-shell.ts", "utf8");
    expect(jukeboxTs.trimEnd().split("\n").length).toBeLessThan(240);
    expect(jukeboxShellTs.trimEnd().split("\n").length).toBeLessThan(185);
    expect(jukeboxShellTs).not.toContain('./journal-jukebox"');
    expect(jukeboxShellTs).not.toContain("./journal-jukebox'");
    const keyRIdx = jukeboxTs.indexOf(
      'if (!event.repeat && !event.shiftKey && noMod && event.code === "KeyR")',
    );
    expect(keyRIdx).toBeGreaterThan(-1);
    expect(jukeboxTs.slice(keyRIdx, keyRIdx + 170)).toContain(
      "if (!resetBtn.hidden) { stop(); resetBtn.click(); return true; }",
    );
    for (const tip of [
      "Return to Area Theme (R)",
      "Close Soundtrack Album (Esc)",
      "Shuffle track in category (S)",
      "Toggle Favorite (F)",
      "Pin or unpin Home Record (P)",
      "Previous track (,)",
      "Next track (.)",
      "Filter ${def.label} (${idx + 1})",
    ]) {
      expect(jukeboxShellTs, `tooltip ${tip}`).toContain(tip);
    }

    const loadoutTs = readFileSync("src/ui/journal-badges-loadout.ts", "utf8");
    const postcardsTs = readFileSync("src/ui/journal-postcards.ts", "utf8");
    const shrineFiltersTs = readFileSync("src/ui/encore-shrine-filters.ts", "utf8");
    expect(loadoutTs).toContain(
      'preset.id === "lucky" ? "L" : preset.id === "sparkle" ? "S" : "C"',
    );
    expect(loadoutTs).toContain("btn.title = `Equip ${preset.label} loadout (${hotkey})`");
    expect(loadoutTs).toContain('clearBtn.title = "Unpin all Charm Pins (U)"');
    expect(postcardsTs).toContain('lbPin.title = "Pin or unpin postcard to room walls (P)"');
    expect(postcardsTs).toContain('lbSave.title = "Save postcard as PNG (S)"');
    expect(postcardsTs).toContain('lbRemove.title = "Remove postcard from album"');
    expect(shrineFiltersTs).toContain(
      'setAttribute(btn, "title", `Filter boss memories: ${spec.label} (F / Shift+F)`)',
    );
    expect(shrineFiltersTs.trimEnd().split("\n").length).toBeLessThan(165);

    const matchedStampGroup = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/postcard-canvas-stamps.ts"));
    expect(matchedStampGroup?.name).toBe("ui-overlays");
    const postcardCanvasTs = readFileSync("src/ui/postcard-canvas.ts", "utf8");
    const postcardStampsTs = readFileSync("src/ui/postcard-canvas-stamps.ts", "utf8");
    expect(postcardCanvasTs.trimEnd().split("\n").length).toBeLessThan(170);
    expect(postcardStampsTs.trimEnd().split("\n").length).toBeLessThan(220);
    expect(postcardStampsTs).not.toContain('./postcard-canvas"');
    expect(postcardStampsTs).not.toContain("./postcard-canvas'");
    let stampOps = 0;
    const stampCtx = new Proxy<Record<string, unknown>>(
      {},
      { get: () => () => { stampOps += 1; } },
    );
    Reflect.apply(drawCloverStamp, undefined, [stampCtx, 40, 40, 14, stationeryPalette("classic")]);
    Reflect.apply(drawCloverStamp, undefined, [
      stampCtx, 40, 40, 14, stationeryPalette("starlight"),
    ]);
    for (const mode of [
      "sunshower", "snow-flurry", "breeze-petals", "twilight-fireflies",
    ] as const) {
      Reflect.apply(drawWeatherStamp, undefined, [stampCtx, 90, 40, 15, mode, "#c89b6d"]);
    }
    expect(stampOps).toBeGreaterThan(40);

    // Shared W3C ARIA 1.2 Mastery Progressbars for Valley Merit Ribbons & Heart-to-Hearts (M512)
    expect(formatJournalMeterPercent(0, 20)).toBe(0);
    expect(formatJournalMeterPercent(10, 20)).toBe(50);
    expect(formatJournalMeterPercent(20, 20)).toBe(100);
    expect(formatJournalMeterPercent(3, 6)).toBe(50);
    expect(formatJournalMeterPercent(6, 6)).toBe(100);
    expect(formatJournalMeterPercent(-4, 20)).toBe(0);
    expect(formatJournalMeterPercent(25, 20)).toBe(100);
    expect(formatJournalMeterPercent(4, 0)).toBe(0);
    expect(formatJournalMeterPercent(0, -2)).toBe(0);

    expect(modalGroup?.test.test("/src/ui/journal-meter-bar.ts")).toBe(true);
    const meterTs = readFileSync("src/ui/journal-meter-bar.ts", "utf8");
    const meterCss = readFileSync("src/ui/journal-meter-bar.css", "utf8");
    const ribbonsTs = readFileSync("src/ui/journal-ribbons.ts", "utf8");
    const heartsTs = readFileSync("src/ui/journal-hearts.ts", "utf8");
    const encoreTs = readFileSync("src/ui/journal-encore.ts", "utf8");
    const castTs = readFileSync("src/ui/journal-cast.ts", "utf8");
    const skillBookTs = readFileSync("src/ui/journal-skill-book.ts", "utf8");
    const allMeterTones: readonly JournalMeterTone[] = ["emerald", "rose", "lavender", "sky"];
    for (const tone of allMeterTones) {
      expect(meterCss, `tone ${tone}`).toContain(
        `.journal-meter-bar.is-${tone} .journal-meter-fill`,
      );
    }
    expect(meterCss).toContain(".journal-meter-bar.is-inline");
    for (const forbidden of [
      "./journal-ribbons",
      "./journal-hearts",
      "./journal-encore",
      "./journal-cast",
      "./journal-skill-book",
      './journal"',
    ]) {
      expect(meterTs, `no circular import ${forbidden}`).not.toContain(forbidden);
    }
    expect(meterTs).toContain('setAttribute(track, "role", "progressbar")');
    expect(meterTs.trimEnd().split("\n").length).toBeLessThan(70);
    expect(meterCss.trimEnd().split("\n").length).toBeLessThan(90);
    expect(ribbonsTs.trimEnd().split("\n").length).toBeLessThanOrEqual(350);
    expect(heartsTs.trimEnd().split("\n").length).toBeLessThanOrEqual(350);
    expect(encoreTs.trimEnd().split("\n").length).toBeLessThanOrEqual(350);
    expect(castTs.trimEnd().split("\n").length).toBeLessThanOrEqual(350);
    expect(skillBookTs.trimEnd().split("\n").length).toBeLessThanOrEqual(350);
    expect(ribbonsTs).toContain('createJournalMeterBar(filterBar, "emerald"');
    expect(heartsTs).toContain('createJournalMeterBar(filterBar, "rose"');
    expect(encoreTs).toContain('createJournalMeterBar(filterBar, "lavender"');
    expect(castTs).toContain('createJournalMeterBar(filterBar, "sky"');
    expect(skillBookTs).toContain('createJournalMeterBar(titleWrap, "emerald"');
    expect(skillBookTs).toContain('meter.root.classList.add("is-inline")');
    expect(formatJournalMeterPercent(18, 48)).toBe(38);
    expect(formatJournalMeterPercent(48, 48)).toBe(100);
    expect(formatJournalMeterPercent(11, 22)).toBe(50);
    expect(meterCss).toContain(":focus-visible");
    expect(meterCss).toContain("#6b9e56");
    expect(meterCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(meterCss).toContain("@media (forced-colors: active)");
    expect(meterCss).toContain("prefers-reduced-motion: reduce");
    expect(meterCss).toContain('data-reduced-motion="on"');
    expect(meterCss).toContain("-webkit-touch-callout: none");
    const guardedCssCount = readdirSync("src/ui").filter((f) => f.endsWith(".css")).length;
    expect(guardedCssCount).toBeGreaterThanOrEqual(102);

    // Critterpedia Field Note & Strategy Bestiary shortcut tooltips + pure zero-cycle card split
    expect(dialogTs.trimEnd().split("\n").length).toBeLessThan(205);
    expect(dialogTs).toContain('closeBtn.title = "Close field note (Esc)";');
    expect(dialogTs).toContain('prevBtn.title = "Previous entry (← / [)";');
    expect(dialogTs).toContain('nextBtn.title = "Next entry (→ / ])";');

    expect(modalGroup?.test.test("/src/ui/journal-bestiary-card.ts")).toBe(true);
    expect(BESTIARY_FILTERS).toBe(BESTIARY_FILTERS_DIRECT);
    expect(stepBestiaryFilter).toBe(stepBestiaryFilterDirect);
    const bestiaryTs = readFileSync("src/ui/journal-bestiary.ts", "utf8");
    const bestiaryCardTs = readFileSync("src/ui/journal-bestiary-card.ts", "utf8");
    expect(bestiaryTs.trimEnd().split("\n").length).toBeLessThan(230);
    expect(bestiaryCardTs.trimEnd().split("\n").length).toBeLessThan(170);
    expect(bestiaryCardTs).not.toContain('./journal-bestiary"');
    expect(bestiaryCardTs).not.toContain("./journal-bestiary'");
    expect(bestiaryCardTs).toContain('closeBtn.title = "Close Strategy Bestiary (Esc)";');
    expect(bestiaryCardTs).toContain('prevBtn.title = "Previous critter (←)";');
    expect(bestiaryCardTs).toContain('nextBtn.title = "Next critter (→)";');
    expect(bestiaryCardTs).toContain("btn.title = `Filter ${label} (${idx + 1})`;");

    // Pure zero-cycle journal-skill-book-card headroom split routed into ui-journal-modals
    expect(modalGroup?.test.test("/src/ui/journal-skill-book-card.ts")).toBe(true);
    expect(isTier3SignatureSkill).toBe(isTier3SignatureSkillDirect);
    const skillBookCardTs = readFileSync("src/ui/journal-skill-book-card.ts", "utf8");
    expect(skillBookTs.trimEnd().split("\n").length).toBeLessThan(240);
    expect(skillBookCardTs.trimEnd().split("\n").length).toBeLessThan(120);
    expect(skillBookCardTs).not.toMatch(/from\s+["']\.\/journal-skill-book["']/);

    // Pure zero-cycle journal-keepsakes headroom split routed into core-engine
    const coreGroup = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/core/journal-keepsakes.ts"));
    expect(coreGroup?.name).toBe("core-engine");
    expect(STAR_GEM_VARIABLES).toBe(STAR_GEM_VARIABLES_DIRECT);
    expect(starGemsFound).toBe(starGemsFoundDirect);
    expect(journalStarGems).toBe(journalStarGemsDirect);
    expect(journalKeepsakes).toBe(journalKeepsakesDirect);
    const journalProgressTs = readFileSync("src/core/journal-progress.ts", "utf8");
    const journalKeepsakesTs = readFileSync("src/core/journal-keepsakes.ts", "utf8");
    expect(journalProgressTs.trimEnd().split("\n").length).toBeLessThan(170);
    expect(journalKeepsakesTs.trimEnd().split("\n").length).toBeLessThan(240);
    expect(journalKeepsakesTs).not.toContain('./journal-progress"');
    expect(journalKeepsakesTs).not.toContain("./journal-progress'");

    // 100% (10-of-10) Field Treasures completion albums W3C ARIA 1.2 mastery progressbar closure
    const arcadeTs = readFileSync("src/ui/journal-arcade.ts", "utf8");
    const gemsLedgerTs = readFileSync("src/ui/journal-gems-ledger.ts", "utf8");
    const badgesTs = readFileSync("src/ui/journal-badges.ts", "utf8");
    const atlasCss = readFileSync("src/ui/journal-world-atlas.css", "utf8");
    const tenCompletionAlbums: readonly {
      name: string;
      src: string;
      needle: string;
    }[] = [
      { name: "journal-arcade", src: arcadeTs, needle: '"role", "progressbar"' },
      { name: "journal-gems-ledger", src: gemsLedgerTs, needle: '"role", "progressbar"' },
      {
        name: "journal-ribbons",
        src: ribbonsTs,
        needle: 'createJournalMeterBar(filterBar, "emerald"',
      },
      {
        name: "journal-hearts",
        src: heartsTs,
        needle: 'createJournalMeterBar(filterBar, "rose"',
      },
      {
        name: "journal-encore",
        src: encoreTs,
        needle: 'createJournalMeterBar(filterBar, "lavender"',
      },
      {
        name: "journal-cast",
        src: castTs,
        needle: 'createJournalMeterBar(filterBar, "sky"',
      },
      {
        name: "journal-skill-book",
        src: skillBookTs,
        needle: 'createJournalMeterBar(titleWrap, "emerald"',
      },
      {
        name: "journal-bestiary-card",
        src: bestiaryCardTs,
        needle: 'createJournalMeterBar(filterBar, "emerald"',
      },
      {
        name: "journal-badges",
        src: badgesTs,
        needle: 'createJournalMeterBar(metaWrap, "rose"',
      },
      {
        name: "journal-world-atlas-card",
        src: atlasCardTs,
        needle: 'createJournalMeterBar(titleWrap, "sky"',
      },
    ];
    expect(tenCompletionAlbums).toHaveLength(10);
    for (const album of tenCompletionAlbums) {
      expect(album.src, `${album.name} progressbar wiring`).toContain(album.needle);
    }
    expect(bestiaryTs).toContain("meter.update(view.calmedCount, view.totalCount");
    expect(badgesTs).toContain('meter.root.classList.add("is-inline")');
    expect(badgesTs).toContain("meter.update(view.ownedCount, view.totalCount");
    expect(atlasCardTs).toContain('meter.root.classList.add("is-inline")');
    expect(atlasCardTs).toContain("shell.meter.update(visitedCount, n");
    for (const forbidden of [
      "./journal-bestiary",
      "./journal-badges",
      "./journal-world-atlas",
    ]) {
      expect(meterTs, `no circular import ${forbidden}`).not.toContain(forbidden);
    }
    expect(badgesTs.trimEnd().split("\n").length).toBeLessThanOrEqual(345);
    expect(bestiaryCardTs.trimEnd().split("\n").length).toBeLessThanOrEqual(345);
    expect(atlasCardTs.trimEnd().split("\n").length).toBeLessThanOrEqual(345);
    expect(formatJournalMeterPercent(18, 36)).toBe(50);
    expect(formatJournalMeterPercent(7, 14)).toBe(50);
    expect(formatJournalMeterPercent(27, 54)).toBe(50);
    expect(atlasCss).toMatch(
      /:root\[data-touch="on"\]\s+\.journal-world-atlas-unvisited-btn\s*\{[^}]*min-height:\s*45px/,
    );

    // Pure zero-cycle journal-camp-render headroom split & M552 Visual/ARIA Cohesion
    expect(modalGroup?.test.test("/src/ui/journal-camp-render.ts")).toBe(true);
    const journalCampTs = readFileSync("src/ui/journal-camp.ts", "utf8");
    const journalCampRenderTs = readFileSync("src/ui/journal-camp-render.ts", "utf8");
    const journalCampPolishCss = readFileSync("src/ui/journal-camp-polish.css", "utf8");
    expect(journalCampTs.trimEnd().split("\n").length).toBeLessThan(205);
    expect(journalCampTs.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(journalCampRenderTs.trimEnd().split("\n").length).toBeLessThan(188);
    expect(journalCampRenderTs.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(journalCampRenderTs).not.toContain('./journal-camp"');
    expect(journalCampRenderTs).not.toContain("./journal-camp'");
    expect(journalCampRenderTs).toContain('setAttribute(node, "role", "meter")');
    expect(journalCampRenderTs).toContain('setAttribute(node, "aria-valuemin", "0")');
    expect(journalCampRenderTs).toContain('setAttribute(node, "aria-valuemax", String(max))');
    expect(journalCampRenderTs).toContain('setAttribute(node, "aria-valuenow", String(current))');
    expect(journalCampRenderTs).toContain(
      'setAttribute(node, "aria-valuetext", `${current} of ${max} ${label}`)',
    );
    expect(journalCampRenderTs).toContain(
      'setAttribute(node, "title", `${label}: ${current}/${max}`)',
    );
    expect(journalCampTs).toContain('setAttribute(recover.button, "aria-label", recTip)');
    expect(journalCampTs).toContain('setAttribute(recover.button, "title", recTip)');
    expect(journalCampTs).toContain('setAttribute(snack.button, "aria-label", snkTip)');
    expect(journalCampTs).toContain('setAttribute(snack.button, "title", snkTip)');
    expect(journalCampRenderTs).toContain('syncMeter(pills.life.node, "Life", v.life, v.lifeMax)');
    expect(journalCampRenderTs).toContain(
      'syncMeter(pills.energy.node, "Energy", v.energy, v.energyMax)',
    );
    expect(journalCampRenderTs).toContain(
      'syncMeter(pills.magic.node, "Magic", v.magic, v.magicMax)',
    );
    expect(journalCampRenderTs).toContain("createPortraitMedallionStack(allCastIds, \"happy\"");
    expect(journalCampRenderTs).toContain('className: "journal-camp-all-stack"');
    expect(journalCampRenderTs).toContain("btn.title = opts.ariaLabel;");
    expect(journalCampRenderTs).toContain(
      'pill.classList.toggle("is-revive", item.revives === true);',
    );
    expect(journalCampRenderTs).toContain("pill.title = ariaLabel;");
    expect(journalCampPolishCss).toContain(".journal-camp-all-stack");
    expect(journalCampPolishCss).toContain(".journal-treat-pill.is-revive");
    expect(journalCampPolishCss).toContain("@media (forced-colors: active)");
    expect(journalCampPolishCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(journalCampPolishCss).toContain("#6b9e56");
    expect(journalCampPolishCss).toContain("prefers-reduced-motion: reduce");
    expect(journalCampPolishCss).toContain('data-reduced-motion="on"');
    expect(journalCampPolishCss).toContain("-webkit-touch-callout: none");

    // Pure zero-cycle journal-field-note-prizes headroom split routed into ui-journal-modals
    expect(modalGroup?.test.test("/src/ui/journal-field-note-prizes.ts")).toBe(true);
    expect(prizeFieldNote).toBe(prizeFieldNoteDirect);
    expect(fieldNoteBlurb).toBe(fieldNoteBlurbDirect);
    expect(prizeFieldNoteData).toBe(prizeFieldNoteDataDirect);
    expect(fishFieldNote).toBe(fishFieldNoteDirect);
    expect(keepsakeFieldNote).toBe(keepsakeFieldNoteDirect);
    const fieldNoteDataTs = readFileSync("src/ui/journal-field-note-data.ts", "utf8");
    const fieldNotePrizesTs = readFileSync("src/ui/journal-field-note-prizes.ts", "utf8");
    expect(fieldNoteDataTs.trimEnd().split("\n").length).toBeLessThan(200);
    expect(fieldNotePrizesTs.trimEnd().split("\n").length).toBeLessThan(155);
    expect(fieldNotePrizesTs).not.toMatch(/from\s+["']\.\/journal-field-note-data["']/);

    // Pure zero-cycle journal-story-summary headroom split routed into core-engine
    const storySummaryGroup = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/core/journal-story-summary.ts"));
    expect(storySummaryGroup?.name).toBe("core-engine");
    expect(mapBusRoutes).toBe(mapBusRoutesDirect);
    expect(storySoFar).toBe(storySoFarDirect);
    const journalCoreTs = readFileSync("src/core/journal.ts", "utf8");
    const storySummaryTs = readFileSync("src/core/journal-story-summary.ts", "utf8");
    expect(journalCoreTs.trimEnd().split("\n").length).toBeLessThan(230);
    expect(storySummaryTs.trimEnd().split("\n").length).toBeLessThan(150);
    expect(storySummaryTs).not.toContain('./journal"');
    expect(storySummaryTs).not.toContain("./journal'");

    // Valley Chronicle Spatial Puzzles (0..37) shared W3C ARIA 1.2 mastery meter & filter tooltips
    expect(modalGroup?.test.test("/src/ui/journal-chronicle-puzzles.ts")).toBe(true);
    const chroniclePuzzlesTs = readFileSync("src/ui/journal-chronicle-puzzles.ts", "utf8");
    expect(chroniclePuzzlesTs.trimEnd().split("\n").length).toBeLessThan(135);
    expect(chroniclePuzzlesTs).toContain(
      'import { createJournalMeterBar } from "./journal-meter-bar"',
    );
    expect(chroniclePuzzlesTs).toContain(
      'createJournalMeterBar(root, "emerald", "Cloverhollow spatial puzzles solved")',
    );
    expect(chroniclePuzzlesTs).toContain(
      "btn.title = `Filter ${def.label} spatial puzzles (F / Shift+F)`;",
    );
    expect(chroniclePuzzlesTs).toContain(
      "meter.update(solved, entries.length, `${solved}/${entries.length}`);",
    );
    expect(meterTs).not.toContain("./journal-chronicle-puzzles");
    expect(formatJournalMeterPercent(12, 37)).toBe(32);
    expect(formatJournalMeterPercent(37, 37)).toBe(100);

    // Complete 5-of-5 Valley Chronicle tabs: Quests (0..8 rose), Clues (0..5 lavender),
    // Scenes (0..26 sky) filter bars + shared W3C ARIA 1.2 mastery progressbars (M526)
    const seededChronicle = evaluateStoryChronicle(
      world,
      withStory(
        plazaState,
        {
          star_chart_quest: true,
          kite_chain_done: true,
          milo_beat_school: true,
          milo_beat_plaza: true,
        },
        { cutscenesSeen: ["dawn-wakeup", "plaza-hood-sighting"] },
      ),
    );
    expect(QUEST_FILTERS.map((f) => f.id)).toEqual(["all", "active", "ready", "done"]);
    expect(filterQuestEntries(seededChronicle.quests, "all")).toHaveLength(8);
    expect(filterQuestEntries(seededChronicle.quests, "active").map((q) => q.id)).toEqual([
      "star-chart",
    ]);
    expect(filterQuestEntries(seededChronicle.quests, "done").map((q) => q.id)).toEqual([
      "kite-chain",
    ]);
    expect(filterQuestEntries(seededChronicle.quests, "ready")).toHaveLength(6);
    expect(emptyQuestFilterMessage("active")).toContain("in progress");
    expect(emptyQuestFilterMessage("ready")).toContain("★ Every available town quest");
    expect(emptyQuestFilterMessage("done")).toContain("No town quests completed yet");
    expect(emptyQuestFilterMessage("all")).toBe("No town quests recorded yet.");

    expect(CLUE_FILTERS.map((f) => f.id)).toEqual(["all", "unfound", "found"]);
    expect(filterClueEntries(seededChronicle.clues, "all")).toHaveLength(5);
    expect(filterClueEntries(seededChronicle.clues, "found")).toHaveLength(2);
    expect(filterClueEntries(seededChronicle.clues, "unfound")).toHaveLength(3);
    expect(emptyClueFilterMessage("unfound")).toContain("★ Every quiet clue");
    expect(emptyClueFilterMessage("found")).toContain("No mystery clues found yet");
    expect(emptyClueFilterMessage("all")).toBe("No mystery clues recorded yet.");

    expect(SCENE_FILTERS.map((f) => f.id)).toEqual(["all", "unseen", "seen"]);
    expect(filterSceneEntries(seededChronicle.scenes, "all")).toHaveLength(26);
    expect(filterSceneEntries(seededChronicle.scenes, "seen").length).toBeGreaterThanOrEqual(4);
    expect(filterSceneEntries(seededChronicle.scenes, "unseen").length).toBe(
      26 - filterSceneEntries(seededChronicle.scenes, "seen").length,
    );
    expect(emptySceneFilterMessage("unseen")).toContain("★ Every storybook scene");
    expect(emptySceneFilterMessage("seen")).toContain("No story scenes witnessed yet");
    expect(emptySceneFilterMessage("all")).toBe("No story scenes recorded yet.");

    expect(modalGroup?.test.test("/src/ui/journal-chronicle-quests.ts")).toBe(true);
    const chronicleQuestsTs = readFileSync("src/ui/journal-chronicle-quests.ts", "utf8");
    const chronicleTs = readFileSync("src/ui/journal-chronicle.ts", "utf8");
    const chronicleRibbonTs = readFileSync("src/ui/journal-chronicle-ribbon.ts", "utf8");
    expect(chronicleQuestsTs.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(chronicleTs.trimEnd().split("\n").length).toBeLessThanOrEqual(305);
    expect(chronicleQuestsTs).not.toContain('./journal-chronicle"');
    expect(chronicleQuestsTs).not.toContain("./journal-chronicle'");
    expect(chronicleQuestsTs).not.toMatch(/milo/i);
    expect(meterTs).not.toContain("./journal-chronicle-quests");
    expect(chronicleQuestsTs).toContain('tone: "rose"');
    expect(chronicleQuestsTs).toContain('meterSubject: "Cloverhollow town quests completed"');
    expect(chronicleQuestsTs).toContain('tone: "lavender"');
    expect(chronicleQuestsTs).toContain('meterSubject: "Cloverhollow mystery clues found"');
    expect(chronicleQuestsTs).toContain('tone: "sky"');
    expect(chronicleQuestsTs).toContain('meterSubject: "Cloverhollow story scenes witnessed"');
    expect(chronicleRibbonTs).toContain('setAttribute(track, "role", "progressbar")');
    expect(chroniclePuzzlesTs).toContain(
      'createJournalMeterBar(root, "emerald", "Cloverhollow spatial puzzles solved")',
    );
    expect(formatJournalMeterPercent(3, 8)).toBe(38);
    expect(formatJournalMeterPercent(2, 5)).toBe(40);
    expect(formatJournalMeterPercent(13, 26)).toBe(50);
  });

  it("formats Photo Mode viewfinder frame captions and guards matte preview a11y & routing", () => {
    expect(formatPhotoFrameCaption("Town Plaza", "classic")).toBe("Town Plaza · Classic Cream");
    expect(formatPhotoFrameCaption("Town Plaza", "meadow")).toBe("Town Plaza · Clover Meadow");
    expect(formatPhotoFrameCaption("Town Plaza", "starlight")).toBe("Town Plaza · Starlight Night");
    expect(formatPhotoFrameCaption("Town Plaza", "seaside")).toBe("Town Plaza · Seaside Shell");
    expect(formatPhotoFrameCaption("  Bubblegum Bay  ", "seaside")).toBe(
      "Bubblegum Bay · Seaside Shell",
    );
    expect(formatPhotoFrameCaption("", "classic")).toBe("Classic Cream");
    expect(formatPhotoFrameCaption("   ", "starlight")).toBe("Starlight Night");

    const overlaysGroup = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/photo-frame-preview.ts"));
    expect(overlaysGroup?.name).toBe("ui-overlays");

    const previewTs = readFileSync("src/ui/photo-frame-preview.ts", "utf8");
    const previewCss = readFileSync("src/ui/photo-frame-preview.css", "utf8");
    const photoFlowTs = readFileSync("src/shell/photo-flow.ts", "utf8");
    const frameBarTs = readFileSync("src/ui/postcard-frame-bar.ts", "utf8");

    expect(previewTs.trimEnd().split("\n").length).toBeLessThan(95);
    expect(previewCss.trimEnd().split("\n").length).toBeLessThan(95);
    expect(photoFlowTs.trimEnd().split("\n").length).toBeLessThanOrEqual(155);
    expect(frameBarTs.trimEnd().split("\n").length).toBeLessThanOrEqual(270);
    expect(previewTs).not.toContain("./photo-flow");
    expect(previewTs).not.toContain("./postcard-frame-bar");
    expect(previewTs).not.toContain("./photo-stamp-preview");
    expect(frameBarTs).toContain("btn.title = `Select ${spec.label} postcard frame`;");
    expect(photoFlowTs).toContain("createPhotoFramePreview(deps.uiRoot)");

    const kfMatch = /@keyframes\s+photo-frame-preview-in\s*\{[^}]*\}/.exec(previewCss);
    expect(kfMatch).not.toBeNull();
    expect(kfMatch?.[0] ?? "").not.toMatch(/\bscale\s*\(/i);
    expect(kfMatch?.[0] ?? "").toMatch(/\btranslateY\s*\(/i);
    expect(kfMatch?.[0] ?? "").toMatch(/\bopacity\s*:/i);
    expect(previewCss).toContain(":focus-visible");
    expect(previewCss).toContain("#6b9e56");
    expect(previewCss).toContain("@media (forced-colors: active)");
    expect(previewCss).toContain("prefers-reduced-motion: reduce");
    expect(previewCss).toContain('data-reduced-motion="on"');
    expect(previewCss).toContain("-webkit-touch-callout: none");
    expect(previewCss).toContain(':root:not([data-photo="on"]) .photo-frame-preview');

    const guardedCssCount = readdirSync("src/ui").filter((f) => f.endsWith(".css")).length;
    expect(guardedCssCount).toBeGreaterThanOrEqual(103);

    const journalMapSrc = readFileSync("src/ui/journal-map.ts", "utf8");
    const journalMapControlsSrc = readFileSync("src/ui/journal-map-controls.ts", "utf8");
    expect(journalMapSrc.trimEnd().split("\n").length).toBeLessThan(230);
    expect(journalMapControlsSrc.trimEnd().split("\n").length).toBeLessThan(130);
    expect(journalMapControlsSrc).not.toMatch(/from\s+["']\.\/journal-map["']/);
    expect(journalMapSrc).toContain('from "./journal-map-controls"');
    expect(journalMapSrc).toContain('expandBtn.title = "Open fullscreen valley map (F)";');
    const matchedMapControls = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/journal-map-controls.ts"));
    expect(matchedMapControls?.name).toBe("ui-journal-modals");

    // Postcard Scrapbook filter chip tooltips & OS-modifier-safe horizontal roving focus (M554)
    const postcardFiltersSrc = readFileSync("src/ui/journal-postcards-filters.ts", "utf8");
    expect(postcardFiltersSrc.trimEnd().split("\n").length).toBeLessThan(232);
    expect(postcardFiltersSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(310);
    expect(postcardFiltersSrc).toContain(
      "btn.title = `${chip.label} (${chip.count}) — press F to cycle filters`;",
    );
    expect(postcardFiltersSrc).toContain('filtersEl.addEventListener("keydown", (event) => {');
    expect(postcardFiltersSrc).toContain(
      "if (event.ctrlKey || event.metaKey || event.altKey) return;",
    );
    for (const key of ['"ArrowRight"', '"ArrowLeft"', '"Home"', '"End"']) {
      expect(postcardFiltersSrc, `roving key ${key}`).toContain(key);
    }
    expect(postcardFiltersSrc).toContain("event.stopPropagation();");
    expect(postcardFiltersSrc).toContain("built[next]?.focus({ preventScroll: true });");
    const matchedPostcardFilters = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/journal-postcards-filters.ts"));
    expect(matchedPostcardFilters?.name).toBe("ui-journal-modals");

    expect(GEM_LEDGER_FILTERS).toBe(GEM_LEDGER_FILTERS_DIRECT);
    expect(stepGemLedgerFilter).toBe(stepGemLedgerFilterDirect);
    expect(filterStarGems).toBe(filterStarGemsDirect);
    expect(emptyGemFilterMessage).toBe(emptyGemFilterMessageDirect);
    expect(createStarGemIcon).toBe(createStarGemIconDirect);
    expect(geodePipLabel).toBe(geodePipLabelDirect);
    const gemsLedgerSrc = readFileSync("src/ui/journal-gems-ledger.ts", "utf8");
    const gemsCardSrc = readFileSync("src/ui/journal-gems-card.ts", "utf8");
    expect(gemsLedgerSrc.trimEnd().split("\n").length).toBeLessThan(220);
    expect(gemsCardSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(gemsCardSrc).not.toMatch(/from\s+["']\.\/journal-gems-ledger["']/);
    expect(gemsLedgerSrc).toContain('from "./journal-gems-card"');
    const matchedGemsCard = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/journal-gems-card.ts"));
    expect(matchedGemsCard?.name).toBe("ui-journal-modals");

    expect(keepsakeMarkup).toBe(keepsakeMarkupDirect);
    expect(keepsakeIcon).toBe(keepsakeIconDirect);
    const iconsSrc = readFileSync("src/ui/icons.ts", "utf8");
    const iconsKeepsakesSrc = readFileSync("src/ui/icons-keepsakes.ts", "utf8");
    expect(iconsSrc.trimEnd().split("\n").length).toBeLessThan(100);
    expect(iconsKeepsakesSrc.trimEnd().split("\n").length).toBeLessThan(230);
    expect(iconsKeepsakesSrc).not.toMatch(/from\s+["']\.\/icons["']/);
    expect(iconsKeepsakesSrc).toContain('setAttribute("aria-hidden", "true")');
    expect(iconsSrc).toContain('from "./icons-keepsakes"');
    const matchedIconsKeepsakes = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/icons-keepsakes.ts"));
    expect(matchedIconsKeepsakes?.name).toBe("ui-overlays");

    // Milestone 561: Journal STUFF 4-shelf mastery meters, slot hover tooltips,
    // zero-cycle journal-shelves-slots split, zero-churn meter cache, and NOTES tooltips.
    const matchedShelves = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/journal-shelves.ts"));
    const matchedShelvesSlots = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/journal-shelves-slots.ts"));
    expect(matchedShelves?.name).toBe("ui-journal-modals");
    expect(matchedShelvesSlots?.name).toBe("ui-journal-modals");

    const shelvesSrc = readFileSync("src/ui/journal-shelves.ts", "utf8");
    const shelvesSlotsSrc = readFileSync("src/ui/journal-shelves-slots.ts", "utf8");
    const skillsSrc = readFileSync("src/ui/journal-skills.ts", "utf8");
    const shelfMeterTs = readFileSync("src/ui/journal-meter-bar.ts", "utf8");
    const shelfMeterCss = readFileSync("src/ui/journal-meter-bar.css", "utf8");
    expect(shelvesSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(195);
    expect(shelvesSlotsSrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(skillsSrc.trimEnd().split("\n").length).toBeLessThan(95);
    expect(shelvesSlotsSrc).not.toMatch(/from\s+["']\.\/journal-shelves["']/);
    expect(shelfMeterTs).not.toContain("./journal-shelves");
    expect(shelfMeterTs).toContain('let lastSig = "";');
    expect(shelfMeterTs).toContain("if (sig === lastSig) return;");
    expect(shelfMeterTs).toContain('setStyle(fill, "width", `${pct}%`)');
    expect(shelfMeterCss).toContain(".journal-meter-bar.is-shelf");
    expect(shelfMeterCss).toContain(
      ".journal-meter-bar.is-shelf .journal-meter-track { width: 48px; }",
    );
    expect(shelfMeterCss).toContain(
      ".journal-meter-bar.is-shelf .journal-meter-track { width: 36px; }",
    );
    expect(shelvesSrc).toContain(
      'createJournalMeterBar(\n    stickersHeading, "emerald", "Cloverhollow stickers collected",',
    );
    expect(shelvesSrc).toContain(
      'createJournalMeterBar(prizesHeading, "rose", "Arcade prizes won")',
    );
    expect(shelvesSrc).toContain('"sky", "Bubblegum Bay fish caught"');
    expect(shelvesSrc).toContain('"lavender", "Cloverhollow keepsakes found"');
    expect(shelvesSlotsSrc).toContain('meter.root.classList.add("is-inline", "is-shelf");');
    expect(shelvesSlotsSrc).toContain('setAttribute(root, "title", tooltip);');
    expect(shelvesSlotsSrc).toContain('["tabindex", "role", "aria-label", "title"]');
    expect(shelvesSlotsSrc).toContain("syncInspectableSlot(slot.root, item.owned,");
    expect(shelvesSlotsSrc).toContain("item.source");
    expect(skillsSrc).toContain('setAttribute(vitalsNode, "role", "status");');
    expect(skillsSrc).toContain('setAttribute(vitalsNode, "aria-label", detail);');
    expect(skillsSrc).toContain('setAttribute(vitalsNode, "title", detail);');
    expect(skillsSrc).toContain('setAttribute(nextChip, "title", nextDesc);');
    expect(skillsSrc).toContain('setAttribute(nextChip, "aria-label", nextDesc);');

    // Milestone 564: World Explorer Atlas Spotlight visit badges, ARIA mastery meters & tooltips
    // + Docked Valley Map land pin, bus-stop & story beacon hover tooltips
    const matchedAtlasDetail = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/journal-world-atlas-detail.ts"));
    const matchedMapObjective = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/journal-map-objective.ts"));
    expect(matchedAtlasDetail?.name).toBe("ui-journal-modals");
    expect(matchedMapObjective?.name).toBe("ui-journal-modals");

    const atlasDetailTs = readFileSync("src/ui/journal-world-atlas-detail.ts", "utf8");
    const atlasSpotTs = readFileSync("src/ui/journal-world-atlas-spot.ts", "utf8");
    const atlasDetailCss = readFileSync("src/ui/journal-world-atlas-detail.css", "utf8");
    const atlasCardTs2 = readFileSync("src/ui/journal-world-atlas-card.ts", "utf8");
    const mapControlsTs = readFileSync("src/ui/journal-map-controls.ts", "utf8");
    const mapObjectiveTs = readFileSync("src/ui/journal-map-objective.ts", "utf8");

    expect(atlasDetailTs.trimEnd().split("\n").length).toBeLessThan(160);
    expect(atlasSpotTs.trimEnd().split("\n").length).toBeLessThanOrEqual(195);
    expect(atlasCardTs2.trimEnd().split("\n").length).toBeLessThanOrEqual(225);
    expect(mapControlsTs.trimEnd().split("\n").length).toBeLessThan(130);
    expect(mapObjectiveTs.trimEnd().split("\n").length).toBeLessThan(126);

    expect(atlasDetailTs).not.toMatch(/from\s+["']\.\/journal-world-atlas["']/);
    expect(atlasDetailTs).not.toMatch(/from\s+["']\.\/journal-world-atlas-card["']/);
    expect(atlasSpotTs).not.toMatch(/from\s+["']\.\/journal-world-atlas-detail["']/);
    expect(shelfMeterTs).not.toContain("./journal-world-atlas-detail");
    expect(atlasSpotTs).toContain('import { createJournalMeterBar } from "./journal-meter-bar"');
    expect(atlasDetailTs).toContain(
      'card.title = `Inspect ${entry.name} (${entry.landName})` +\n' +
        '    `${isVisited ? " · Visited" : ""}${mastered ? " · ★ Mastered" : ""}`;',
    );
    expect(atlasSpotTs).toContain(
      'createJournalMeterBar(head, "emerald", `${entry.name} spatial puzzles solved`)',
    );
    expect(atlasSpotTs).toContain(
      'createJournalMeterBar(head, "sky", `${entry.name} wild critters calmed`)',
    );
    expect(atlasSpotTs).toContain('meter.root.classList.add("is-inline", "is-shelf");');
    expect(atlasSpotTs).toContain('root.dataset.spotlightVisit = "here";');
    expect(atlasSpotTs).toContain(
      'element("span", "journal-atlas-spot-visit is-visited", titleRow).textContent = "✓ Visited";',
    );
    expect(atlasSpotTs).toContain('root.dataset.spotlightVisit = "visited";');
    expect(atlasSpotTs).toContain(
      'element("span", "journal-atlas-spot-visit is-unvisited", titleRow).textContent = ' +
        '"◇ Unvisited";',
    );
    expect(atlasSpotTs).toContain('root.dataset.spotlightVisit = "unvisited";');
    expect(atlasSpotTs).toContain('backBtn.title = "Back to World Explorer Atlas (Esc)";');
    expect(atlasSpotTs).toContain('"Previous revealed area (← / [)"');
    expect(atlasSpotTs).toContain('"Next revealed area (→ / ])"');
    expect(atlasSpotTs).toContain("playBtn.title = `Preview ${entry.trackTitle} (L)`;");
    expect(atlasCardTs2).toContain("isAtlasVisited(spot, visitedSet)");

    expect(atlasDetailCss).toContain(".journal-atlas-spot-visit.is-visited");
    expect(atlasDetailCss).toContain(".journal-atlas-spot-visit.is-unvisited");
    expect(atlasDetailCss).toContain(".journal-atlas-spot-col-head .journal-meter-bar.is-shelf");
    expect(atlasDetailCss).toContain("#6b9e56");
    expect(atlasDetailCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(atlasDetailCss).toContain("@media (forced-colors: active)");
    expect(atlasDetailCss).toContain("prefers-reduced-motion: reduce");
    expect(atlasDetailCss).toContain('data-reduced-motion="on"');
    expect(atlasDetailCss).toContain("-webkit-touch-callout: none");

    expect(mapControlsTs).toContain("item.title = `Inspect ${land.name} (Enter / Space)`;");
    expect(mapControlsTs).toContain('setAttribute(stop, "title", label);');
    expect(mapObjectiveTs).toContain('root.removeAttribute("title");');
    expect(mapObjectiveTs).toContain('setAttribute(root, "title", label);');

    // Milestone 566: Rainbow Geode interactive jump pips + Heart-to-Hearts Spotlight & tile
    // tooltips (strict §1.2 Milo-nameless) + Cast Yearbook live voice audition progress sweep.
    expect(
      geodePipLabel({ name: "Sunbeam Star Gem", areaName: "Meadow Park", found: true }),
    ).toBe("Sunbeam Star Gem (Meadow Park) — Jump to Star Gem");
    expect(
      geodePipLabel({ name: "Tidepool Star Gem", areaName: "Bubblegum Bay", found: false }),
    ).toBe("Undiscovered Star Gem (Bubblegum Bay) — Jump to hint");

    const gemsFiltersCss = readFileSync("src/ui/journal-gems-filters.css", "utf8");
    const heartsArtTs = readFileSync("src/ui/journal-hearts-art.ts", "utf8");
    const castVoiceTs = readFileSync("src/ui/journal-cast-voice.ts", "utf8");
    const castVoiceCss = readFileSync("src/ui/journal-cast-voice.css", "utf8");

    expect(gemsCardSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(300);
    expect(gemsLedgerSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(300);
    expect(heartsArtTs.trimEnd().split("\n").length).toBeLessThan(230);
    expect(castVoiceTs.trimEnd().split("\n").length).toBeLessThan(198);

    expect(gemsCardSrc).toContain('const pip = element("button", cls);');
    expect(gemsCardSrc).toContain('pip.type = "button";');
    expect(gemsCardSrc).toContain('setAttribute(pip, "aria-label", label);');
    expect(gemsCardSrc).toContain("pip.title = label;");
    expect(gemsCardSrc).toContain('pip.addEventListener("click", () => onSelect?.(entry.id));');
    expect(gemsCardSrc).toContain("`Undiscovered Star Gem · ${entry.areaName}`");
    expect(gemsLedgerSrc).toContain("const focusGem = (gemId: string): void => {");
    expect(gemsLedgerSrc).toContain('activeFilter = "all";');
    expect(gemsLedgerSrc).toContain('target.classList.add("is-jump-highlight");');
    expect(gemsLedgerSrc).toContain("buildGeodePip(entry, focusGem)");
    expect(gemsLedgerSrc).toContain("(filterGroup.contains(active) || geode.contains(active))");

    expect(gemsFiltersCss).toContain("button.journal-gems-geode-pip");
    expect(gemsFiltersCss).toContain("button.journal-gems-geode-pip:focus-visible");
    expect(gemsFiltersCss).toContain(".journal-gem-tile.is-jump-highlight");
    expect(gemsFiltersCss).toContain("@media (forced-colors: active)");
    expect(gemsFiltersCss).toContain("#6b9e56");
    expect(gemsFiltersCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(gemsFiltersCss).toContain("prefers-reduced-motion: reduce");
    expect(gemsFiltersCss).toContain('data-reduced-motion="on"');
    expect(gemsFiltersCss).toContain("-webkit-touch-callout: none");
    const gemKf = /@keyframes\s+gem-jump-highlight\s*\{[\s\S]*?\n\}/.exec(gemsFiltersCss);
    expect(gemKf).not.toBeNull();
    expect(gemKf?.[0] ?? "").not.toMatch(/\bscale\s*\(/i);

    expect(heartsArtTs).toContain('tile.title = `Read "${titleText}" keepsake memory (Enter)`;');
    expect(heartsArtTs).toContain("tile.title = `Ready to share at ${meta.locationLabel}`;");
    expect(heartsArtTs).toContain("tile.title = `Locked — ${meta.unlockHint}`;");
    expect(heartsArtTs).toContain('backBtn.title = "Back to Heart-to-Hearts album (Esc)";');
    expect(heartsArtTs).toContain('"Previous memory (← / [)"');
    expect(heartsArtTs).toContain('"Next memory (→ / ])"');
    expect(heartsArtTs).not.toContain("Locked — Milo");

    expect(castVoiceTs).toContain("badge.title = `Voice timbre: ${timbre.badge}`;");
    expect(castVoiceTs).toContain('element("span", "journal-cast-voice-progress", voiceBtn)');
    expect(castVoiceTs).toContain('element("span", "journal-cast-voice-progress-fill", progress)');
    expect(castVoiceCss).toContain(".journal-cast-voice-progress");
    expect(castVoiceCss).toContain(".journal-cast-voice-progress-fill");
    expect(castVoiceCss).toContain("@media (forced-colors: active)");
    expect(castVoiceCss).toContain("#6b9e56");
    expect(castVoiceCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(castVoiceCss).toContain("prefers-reduced-motion: reduce");
    expect(castVoiceCss).toContain('data-reduced-motion="on"');
    expect(castVoiceCss).toContain("-webkit-touch-callout: none");
    const voiceKf = /@keyframes\s+journal-cast-voice-sweep\s*\{[\s\S]*?\n\}/.exec(castVoiceCss);
    expect(voiceKf).not.toBeNull();
    expect(voiceKf?.[0] ?? "").not.toMatch(/\bscale\s*\(/i);
    expect(voiceKf?.[0] ?? "").toContain("width: 0%");
    expect(voiceKf?.[0] ?? "").toContain("width: 100%");

    // Milestone 568: Rainbow Star Gems Geode pip horizontal roving keyboard navigation
    // (ArrowLeft/ArrowRight/Home/End + ArrowDown fall-through + held-[/] absorption).
    expect(stepGeodePipFocus).toBe(stepGeodePipFocusDirect);
    expect(gemsCardSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(gemsLedgerSrc.trimEnd().split("\n").length).toBeLessThan(220);
    expect(gemsLedgerSrc).toContain("if (stepGeodePipFocus(geode, active, key))");
    expect(gemsLedgerSrc).toContain(
      'event.code === "BracketLeft" || event.code === "BracketRight"',
    );
    const focusLog: { idx: number; opts?: FocusOptions }[] = [];
    const pips: GeodePipFocusable[] = Array.from({ length: 7 }, (_, idx) => ({
      focus: (opts?: FocusOptions) => { focusLog.push({ idx, opts }); },
    }));
    const outsider: GeodePipFocusable = { focus: () => { focusLog.push({ idx: -1 }); } };
    const strip: GeodePipStrip = {
      contains: (node) => pips.some((pip) => pip === node),
      querySelectorAll: (selector) => (selector === ".journal-gems-geode-pip" ? pips : []),
    };
    expect(stepGeodePipFocus(strip, pips[0] ?? null, "ArrowRight")).toBe(true);
    expect(focusLog.at(-1)).toEqual({ idx: 1, opts: { preventScroll: true } });
    expect(stepGeodePipFocus(strip, pips[6] ?? null, "ArrowRight")).toBe(true);
    expect(focusLog.at(-1)).toEqual({ idx: 0, opts: { preventScroll: true } });
    expect(stepGeodePipFocus(strip, pips[0] ?? null, "ArrowLeft")).toBe(true);
    expect(focusLog.at(-1)).toEqual({ idx: 6, opts: { preventScroll: true } });
    expect(stepGeodePipFocus(strip, pips[2] ?? null, "End")).toBe(true);
    expect(focusLog.at(-1)).toEqual({ idx: 6, opts: { preventScroll: true } });
    expect(stepGeodePipFocus(strip, pips[5] ?? null, "Home")).toBe(true);
    expect(focusLog.at(-1)).toEqual({ idx: 0, opts: { preventScroll: true } });
    const countBeforeFallthrough = focusLog.length;
    expect(stepGeodePipFocus(strip, pips[2] ?? null, "ArrowDown")).toBe(false);
    expect(stepGeodePipFocus(strip, null, "ArrowRight")).toBe(false);
    expect(stepGeodePipFocus(strip, outsider, "ArrowRight")).toBe(false);
    expect(focusLog).toHaveLength(countBeforeFallthrough);

    // Milestone 570: Valley Merit Ribbons per-ribbon ARIA progressbars & tile tooltips +
    // Party Skill Book card summaries, XP valuetext/tooltip & stat tooltips +
    // Dream Encore Trophy Case card summaries & tooltips.
    expect(parseRibbonProgress).toBe(parseRibbonProgressDirect);
    expect(parseRibbonProgress("5/13")).toEqual({ current: 5, total: 13, percent: 38 });
    expect(parseRibbonProgress("20/20")).toEqual({ current: 20, total: 20, percent: 100 });
    expect(parseRibbonProgress(" 3 / 7 ")).toEqual({ current: 3, total: 7, percent: 43 });
    expect(parseRibbonProgress("25/13")).toEqual({ current: 13, total: 13, percent: 100 });
    expect(parseRibbonProgress("0/6")).toEqual({ current: 0, total: 6, percent: 0 });
    expect(parseRibbonProgress("0/1")).toBeNull();
    expect(parseRibbonProgress("0/0")).toBeNull();
    expect(parseRibbonProgress("Ready")).toBeNull();
    expect(parseRibbonProgress("★ Earned")).toBeNull();

    expect(
      formatSkillCardSummary(
        {
          id: "skill:prism-lullaby",
          label: "Prism Lullaby",
          kind: "spell",
          role: "offense",
          scope: "all",
          mpCost: 3,
          unlockLevel: 8,
          learned: true,
          summary: "Bathes every critter in starlight calm.",
          checkKind: "ring",
        },
        true,
      ),
    ).toBe(
      "Prism Lullaby (Spell, 3 MP, All Foes) — Learned at Lv 8: " +
        "Bathes every critter in starlight calm.",
    );
    expect(
      formatSkillCardSummary(
        {
          id: "skill:pebble-toss",
          label: "Pebble Toss",
          kind: "attack",
          role: "offense",
          scope: "single",
          mpCost: 0,
          unlockLevel: 4,
          learned: false,
          summary: "Skips a smooth brook pebble.",
          checkKind: "charge",
        },
        true,
      ),
    ).toBe("Pebble Toss (Attack, Free, Single) — Unlocks at Lv 4: Skips a smooth brook pebble.");
    expect(
      formatSkillCardSummary(
        {
          id: "skill:bubble-chorus",
          label: "Bubble Reef Chorus",
          kind: "spell",
          role: "support",
          scope: "party",
          mpCost: 3,
          unlockLevel: 7,
          learned: false,
          summary: "Refreshes the whole party with seafoam.",
          checkKind: null,
        },
        false,
      ),
    ).toBe(
      "Bubble Reef Chorus (Spell, 3 MP, Party) — Join party to unlock: " +
        "Refreshes the whole party with seafoam.",
    );

    const ribbonsArtTs = readFileSync("src/ui/journal-ribbons-art.ts", "utf8");
    const ribbonsCardTs = readFileSync("src/ui/journal-ribbons-card.ts", "utf8");
    const ribbonsTs = readFileSync("src/ui/journal-ribbons.ts", "utf8");
    const ribbonsCss = readFileSync("src/ui/journal-ribbons.css", "utf8");
    const skillBookCardTs = readFileSync("src/ui/journal-skill-book-card.ts", "utf8");
    const skillBookStatusTs = readFileSync("src/ui/journal-skill-book-status.ts", "utf8");
    const encoreTs = readFileSync("src/ui/journal-encore.ts", "utf8");
    const modalGroup = chunkGroups.find((group) => group.name === "ui-journal-modals");

    expect(ribbonsArtTs.trimEnd().split("\n").length).toBeLessThan(192);
    expect(ribbonsCardTs.trimEnd().split("\n").length).toBeLessThan(85);
    expect(ribbonsTs.trimEnd().split("\n").length).toBeLessThan(210);
    expect(skillBookCardTs.trimEnd().split("\n").length).toBeLessThan(105);
    expect(skillBookStatusTs.trimEnd().split("\n").length).toBeLessThan(165);
    expect(encoreTs.trimEnd().split("\n").length).toBeLessThan(275);
    expect(ribbonsArtTs).not.toMatch(/from\s+["']\.\/journal-ribbons["']/);
    expect(ribbonsCardTs).not.toMatch(/from\s+["']\.\/journal-ribbons["']/);
    expect(ribbonsTs).toContain('from "./journal-ribbons-card"');
    expect(ribbonsCardTs).toContain('button.type = "button";');
    for (const file of [
      "/src/ui/journal-ribbons-art.ts",
      "/src/ui/journal-ribbons-card.ts",
      "/src/ui/journal-ribbons.ts",
      "/src/ui/journal-skill-book-card.ts",
      "/src/ui/journal-skill-book-status.ts",
      "/src/ui/journal-encore.ts",
    ]) {
      expect(modalGroup?.test.test(file), `chunk routing ${file}`).toBe(true);
    }

    expect(ribbonsCardTs).toContain('setAttribute(tile, "aria-label", summary);');
    expect(ribbonsCardTs).toContain('setAttribute(tile, "title", summary);');
    expect(ribbonsCardTs).toContain('element("div", "journal-ribbon-bar", copy)');
    expect(ribbonsCardTs).toContain('setAttribute(bar, "role", "progressbar");');
    expect(ribbonsCardTs).toContain('setAttribute(bar, "aria-valuemin", "0");');
    expect(ribbonsCardTs).toContain("aria-valuetext");
    expect(ribbonsCardTs).toContain('element("span", "journal-ribbon-bar-fill", bar)');
    expect(ribbonsCardTs).toContain(
      'bar.classList.toggle("is-in-progress", progress.current > 0);',
    );
    expect(ribbonsCss).toContain(".journal-ribbon-bar");
    expect(ribbonsCss).toContain(".journal-ribbon-bar-fill");
    expect(ribbonsCss).toContain("@media (forced-colors: active)");
    expect(ribbonsCss).toContain("prefers-reduced-motion: reduce");
    expect(ribbonsCss).toContain('data-reduced-motion="on"');
    expect(ribbonsCss).toContain("#6b9e56");
    expect(ribbonsCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(ribbonsCss).toContain("-webkit-touch-callout: none");

    expect(skillBookCardTs).toContain("formatSkillCardSummary(skill, actorJoined)");
    expect(skillBookCardTs).toContain('setAttribute(card, "aria-label", summary);');
    expect(skillBookCardTs).toContain('setAttribute(card, "title", summary);');
    expect(skillBookStatusTs).toContain('setAttribute(xpTrack, "aria-valuetext", readout);');
    expect(skillBookStatusTs).toContain(
      'setAttribute(xpTrack, "title", `${actor.name} Lv ${actor.level}: ${readout}`);',
    );
    for (const statTip of [
      "Maximum Life leaves: ${stats.lifeMax}",
      "Maximum Energy bolts: ${stats.energyMax}",
      "Maximum Magic stars: ${stats.magicMax}",
      "Base Soothe power: ${stats.power}",
      "Calm defense guard: ${stats.guard}",
    ]) {
      expect(skillBookStatusTs, `stat tooltip ${statTip}`).toContain(statTip);
    }

    const encoreCardTs = readFileSync("src/ui/journal-encore-card.ts", "utf8");
    expect(encoreCardTs).toContain('setAttribute(tile, "aria-label", summary);');
    expect(encoreCardTs).toContain('setAttribute(tile, "title", summary);');
    expect(encoreCardTs).toContain("Unchallenged · Visit Sanctuary Shrine");
    expect(encoreTs).not.toMatch(/milo/i);
    expect(encoreCardTs).not.toMatch(/milo/i);

    // Milestone 571: Valley Chronicle 4-Act Story cards & Grand Campaign Ribbon +
    // Field Treasures Dream Blessings ARIA 1.2 aria-valuetext & hover tooltips.
    const chronicleActsTs = readFileSync("src/ui/journal-chronicle-acts.ts", "utf8");
    const chronicleRibbonTs = readFileSync("src/ui/journal-chronicle-ribbon.ts", "utf8");
    const blessingsTs = readFileSync("src/ui/journal-blessings.ts", "utf8");

    expect(chronicleActsTs.trimEnd().split("\n").length).toBeLessThan(155);
    expect(chronicleActsTs.trimEnd().split("\n").length).toBeLessThanOrEqual(295);
    expect(chronicleRibbonTs.trimEnd().split("\n").length).toBeLessThan(68);
    expect(chronicleRibbonTs.trimEnd().split("\n").length).toBeLessThanOrEqual(295);
    expect(blessingsTs.trimEnd().split("\n").length).toBeLessThan(230);
    expect(blessingsTs.trimEnd().split("\n").length).toBeLessThanOrEqual(295);

    expect(chronicleActsTs).toContain('setAttribute(card, "aria-label", cardSummary);');
    expect(chronicleActsTs).toContain('setAttribute(card, "title", cardSummary);');
    expect(chronicleActsTs).toContain(
      '`Act ${act.act}: ${act.title} (${act.region}) — ${statusText} · `',
    );
    expect(chronicleActsTs).toContain(
      '"aria-valuetext", `${act.doneCount}/${act.totalCount} milestones (${pct}%)`',
    );
    expect(chronicleActsTs).toContain('setAttribute(bar, "title", `${barLabel} (${pct}%)`);');

    expect(chronicleRibbonTs).toContain('"aria-valuetext"');
    expect(chronicleRibbonTs).toContain(
      '`${summary.beatsDone}/${summary.beatsTotal} beats (${pct}%)`',
    );
    expect(chronicleRibbonTs).toContain('setAttribute(track, "title", `${trackLabel} (${pct}%)`);');

    expect(blessingsTs).toContain('meter.setAttribute("aria-valuetext", `0/${totalCount} (0%)`);');
    expect(blessingsTs).toContain('meter.setAttribute("title", initialLabel);');
    expect(blessingsTs).toContain(
      '"aria-valuetext", `${summary.active}/${summary.total} (${pct}%)`',
    );
    expect(blessingsTs).toContain('setAttribute(meter, "title", progressLabel);');

    // Milestone 572: pure zero-cycle journal-arcade-card headroom split in ui-journal-modals
    expect(formatValleyGameCardSummaryArcade).toBe(formatValleyGameCardSummaryDirect);
    const arcadeMainTs = readFileSync("src/ui/journal-arcade.ts", "utf8");
    const arcadeCardTs = readFileSync("src/ui/journal-arcade-card.ts", "utf8");
    expect(arcadeMainTs.trimEnd().split("\n").length).toBeLessThan(225);
    expect(arcadeCardTs.trimEnd().split("\n").length).toBeLessThan(110);
    expect(arcadeCardTs).not.toMatch(/from\s+["']\.\/journal-arcade["']/);
    expect(arcadeCardTs).toContain('btn.type = "button";');
    expect(arcadeCardTs).toContain('svg.setAttribute("aria-hidden", "true");');
    expect(modalGroup?.test.test("/src/ui/journal-arcade-card.ts")).toBe(true);
  });

  it("projects World Explorer Atlas wild critter mastery & Star Gem chips cleanly (M575)", () => {
    expect(Object.keys(ATLAS_STAR_GEM_BY_AREA).sort()).toEqual([
      "bay", "cavern", "hills", "park", "pass", "trail", "woods",
    ]);
    expect(Object.values(ATLAS_STAR_GEM_BY_AREA).sort()).toEqual([...STAR_GEM_VARIABLES].sort());

    const foundSet = new Set(["gem_bay", "gem_woods"]);
    expect(atlasAreaGemStatus("park", foundSet)).toBe("hidden");
    expect(atlasAreaGemStatus("park")).toBe("hidden");
    expect(atlasAreaGemStatus("bay", foundSet)).toBe("found");
    expect(atlasAreaGemStatus("woods", foundSet)).toBe("found");
    expect(atlasAreaGemStatus("plaza", foundSet)).toBeNull();
    expect(atlasAreaGemStatus("bedroom", foundSet)).toBeNull();
    expect(atlasAreaGemStatus("toString", foundSet)).toBeNull();
    expect(atlasAreaGemStatus("constructor", foundSet)).toBeNull();

    const seeded = withStory(
      createState(world, plazaFixture),
      { gem_bay: true, sue_joined: true, bay_road_open: true, found_old_trail: true },
      { stickers: ["pond-pup", "bay-bluebird", "fountain-frog", "lifeguard"] },
    );
    const atlas = evaluateWorldAtlas(world, seeded);
    const foundGems = new Set(
      journalStarGems(world, seeded).filter((g) => g.found).map((g) => g.id),
    );
    for (const areaId of Object.keys(ATLAS_STAR_GEM_BY_AREA)) {
      expect(atlas.entries.some((e) => e.id === areaId), `atlas area ${areaId}`).toBe(true);
    }
    const park = atlas.entries.find((e) => e.id === "park");
    const bay = atlas.entries.find((e) => e.id === "bay");
    const bedroom = atlas.entries.find((e) => e.id === "bedroom");
    expect(park?.critters.length).toBeGreaterThan(0);
    expect(bay?.critters.every((c) => c.calmed)).toBe(true);
    expect(bedroom?.critters.length).toBe(0);
    expect(atlasAreaGemStatus("park", foundGems)).toBe("hidden");
    expect(atlasAreaGemStatus("bay", foundGems)).toBe("found");
    expect(atlasAreaGemStatus("bedroom", foundGems)).toBeNull();
    expect(JSON.stringify(atlas)).not.toMatch(/milo/i);

    const sigBefore = atlasRenderSignature(atlas, "all", null, null, "0:1:plaza", "");
    const sigBay = atlasRenderSignature(atlas, "all", null, null, "0:1:plaza", "gem_bay");
    const sigBoth = atlasRenderSignature(atlas, "all", null, null, "0:1:plaza", "gem_bay,gem_park");
    expect(sigBefore).not.toBe(sigBay);
    expect(sigBay).not.toBe(sigBoth);

    const detailTs = readFileSync("src/ui/journal-world-atlas-detail.ts", "utf8");
    const spotTs = readFileSync("src/ui/journal-world-atlas-spot.ts", "utf8");
    const cardTs = readFileSync("src/ui/journal-world-atlas-card.ts", "utf8");
    const atlasTs = readFileSync("src/ui/journal-world-atlas.ts", "utf8");
    const fieldNoteTs = readFileSync("src/ui/journal-field-note.ts", "utf8");
    const atlasCss = readFileSync("src/ui/journal-world-atlas.css", "utf8");
    const detailCss = readFileSync("src/ui/journal-world-atlas-detail.css", "utf8");

    expect(detailTs).not.toContain("./area-banner-theme");
    expect(detailTs).not.toMatch(/from\s+["']\.\/journal-world-atlas["']/);
    expect(detailTs).not.toMatch(/from\s+["']\.\/journal-world-atlas-card["']/);
    expect(spotTs).not.toContain("./area-banner-theme");
    expect(spotTs).not.toMatch(/from\s+["']\.\/journal-world-atlas-detail["']/);
    expect(detailTs).toContain("is-critters is-done");
    expect(detailTs).toContain("is-gem is-done");
    expect(detailTs).toContain("💎 Star Gem");
    expect(detailTs).toContain("✓ Star Gem");
    expect(spotTs).toContain("💎 Star Gem Hidden");
    expect(spotTs).toContain("✓ Star Gem Found");
    expect(cardTs).toContain("foundGemIds?: ReadonlySet<string>");
    expect(atlasTs).toContain("foundGemIds: latestFoundGems");
    expect(fieldNoteTs).toContain(
      "worldAtlas.open(latestView?.worldAtlas, b, latestView?.starGems)",
    );
    expect(fieldNoteTs).toContain("worldAtlas.sync(view.worldAtlas, view.starGems);");

    expect(atlasCss).toContain(".journal-world-atlas-tag.is-critters");
    expect(atlasCss).toContain(".journal-world-atlas-tag.is-gem");
    expect(atlasCss).toContain(".journal-world-atlas-tag.is-done");
    expect(atlasCss).toContain(".journal-world-atlas-tag.is-gem.is-done");
    expect(atlasCss).toContain("@media (forced-colors: active)");
    expect(detailCss).toContain(".journal-atlas-spot-pill.is-gem");
    expect(detailCss).toContain(".journal-atlas-spot-pill.is-gem.is-done");
    expect(detailCss).toContain("@media (forced-colors: active)");

    for (const [file, maxLines] of [
      ["src/ui/journal-world-atlas-detail.ts", 288],
      ["src/ui/journal-world-atlas-card.ts", 226],
      ["src/ui/journal-world-atlas.ts", 272],
      ["src/ui/journal-field-note.ts", 290],
    ] as const) {
      const count = readFileSync(file, "utf8").trimEnd().split("\n").length;
      expect(count, file).toBeLessThanOrEqual(maxLines);
      expect(count, file).toBeLessThanOrEqual(290);
    }
  });

  it("wires hover tooltips for Charm Pins, Strategy Bestiary & Cast Yearbook (M576)", () => {
    const badgesCardTs = readFileSync("src/ui/journal-badges-card.ts", "utf8");
    const bestiaryTs = readFileSync("src/ui/journal-bestiary.ts", "utf8");
    const castTs = readFileSync("src/ui/journal-cast.ts", "utf8");
    const castCardTs = readFileSync("src/ui/journal-cast-card.ts", "utf8");

    expect(badgesCardTs).toContain("const chipLabel = `Unequip ${entry.name} (${entry.pp} PP)`;");
    expect(badgesCardTs).toContain("chip.title = chipLabel;");
    expect(badgesCardTs).toContain("btn.title = ariaLabel;");
    expect(badgesCardTs).toContain("tag.title = `${entry.name} — ${entry.source}`;");

    expect(bestiaryTs).toContain("itemBtn.title = entry.calmed");
    expect(bestiaryTs).toContain("`${entry.displayName} (Lv ${entry.level ?? 1}) — Calmed`");
    expect(bestiaryTs).toContain(
      '`Mystery ${entry.category === "boss" ? "Mini-Boss" : "Critter"} — ${entry.regionHint}`',
    );
    expect(bestiaryTs).not.toMatch(/milo/i);

    expect(castCardTs).toContain("btn.title = entry.met ? `${entry.displayName} — ${entry.role}`");
    expect(castCardTs).toContain("`Unmet neighbor (${entry.homeArea})`");
    expect(castCardTs).not.toMatch(/milo/i);
    expect(castTs).not.toMatch(/milo/i);

    for (const [file, maxLines] of [
      ["src/ui/journal-badges-card.ts", 245],
      ["src/ui/journal-bestiary.ts", 229],
      ["src/ui/journal-cast.ts", 290],
    ] as const) {
      const count = readFileSync(file, "utf8").trimEnd().split("\n").length;
      expect(count, file).toBeLessThanOrEqual(maxLines);
      expect(count, file).toBeLessThanOrEqual(290);
    }
  });

  it(
    "re-exports postcard-frame-shapes identically from zero-cycle postcard-frame-shapes.ts",
    () => {
    expect(postcardFramePaint.stationeryPalette).toBe(postcardFrameShapes.stationeryPalette);
    expect(postcardFramePaint.drawRoundedRect).toBe(postcardFrameShapes.drawRoundedRect);
    expect(postcardFramePaint.drawFourPointStar).toBe(postcardFrameShapes.drawFourPointStar);
    expect(postcardFramePaint.drawCloverSprig).toBe(postcardFrameShapes.drawCloverSprig);
    expect(postcardFramePaint.drawScallopShell).toBe(postcardFrameShapes.drawScallopShell);

    const paintSrc = readFileSync("src/ui/postcard-frame-paint.ts", "utf8");
    const shapesSrc = readFileSync("src/ui/postcard-frame-shapes.ts", "utf8");
    expect(paintSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(shapesSrc.trimEnd().split("\n").length).toBeLessThan(150);
    expect(shapesSrc).not.toMatch(/from\s+["']\.\/postcard-frame-paint["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/postcard-frame-shapes.ts"));
    expect(matched?.name).toBe("ui-overlays");

    // Milestone 582 / 642: zero-cycle map-fullscreen-inspector.ts headroom split in ui-overlays.
    const mapHudSrc = readFileSync("src/ui/map-fullscreen-hud.ts", "utf8");
    const mapInspectorSrc = readFileSync("src/ui/map-fullscreen-inspector.ts", "utf8");
    expect(mapHudSrc.trimEnd().split("\n").length).toBeLessThan(222);
    expect(mapInspectorSrc.trimEnd().split("\n").length).toBeLessThan(140);
    expect(mapInspectorSrc).not.toMatch(/from\s+["']\.\/map-fullscreen-hud["']/);
    expect(mapHudSrc).toContain('from "./map-fullscreen-inspector"');
    expect(mapInspectorSrc).toContain("createInspectorExploreStatus()");
    expect(mapInspectorSrc).toContain('tourPrevBtn.type = "button";');
    expect(mapInspectorSrc).toContain('tourNextBtn.type = "button";');
    expect(mapInspectorSrc).toContain('inspectorToggleBtn.type = "button";');
    const matchedMapInspector = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/map-fullscreen-inspector.ts"));
    expect(matchedMapInspector?.name).toBe("ui-overlays");

    // Milestone 585: pure zero-cycle ribbons-types.ts headroom split in core-engine.
    expect(ribbonsSpecsMod.MERIT_RIBBON_IDS).toBe(ribbonsTypesMod.MERIT_RIBBON_IDS);
    const ribbonsSpecsSrc = readFileSync("src/core/ribbons-specs.ts", "utf8");
    const ribbonsTypesSrc = readFileSync("src/core/ribbons-types.ts", "utf8");
    expect(ribbonsSpecsSrc.trimEnd().split("\n").length).toBeLessThan(195);
    expect(ribbonsTypesSrc.trimEnd().split("\n").length).toBeLessThan(120);
    expect(ribbonsTypesSrc).not.toMatch(/from\s+["']\.\/ribbons-specs["']/);
    expect(ribbonsSpecsSrc).toContain('from "./ribbons-types"');
    const matchedRibbonsTypes = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/ribbons-types.ts"));
    expect(matchedRibbonsTypes?.name).toBe("core-engine");

    // Milestone 588: Postcard Scrapbook shared W3C ARIA 1.2 rose-gold meter & Lightbox tooltips.
    const pcFiltersTs = readFileSync("src/ui/journal-postcards-filters.ts", "utf8");
    const pcFiltersCss = readFileSync("src/ui/journal-postcards-filters.css", "utf8");
    const pcTs = readFileSync("src/ui/journal-postcards.ts", "utf8");
    const meterSrc = readFileSync("src/ui/journal-meter-bar.ts", "utf8");
    expect(pcFiltersTs.trimEnd().split("\n").length).toBeLessThan(250);
    expect(pcFiltersTs.trimEnd().split("\n").length).toBeLessThanOrEqual(285);
    expect(pcTs.trimEnd().split("\n").length).toBeLessThanOrEqual(285);
    expect(meterSrc).not.toContain("./journal-postcards-filters");
    expect(pcFiltersTs).toContain('import { createJournalMeterBar } from "./journal-meter-bar";');
    expect(pcFiltersTs).toContain(
      'const meter = createJournalMeterBar(root, "rose", "Postcard album slots filled");',
    );
    expect(pcFiltersTs).toContain(
      "meter.update(entries.length, POSTCARD_ALBUM_LIMIT, " +
        "`${entries.length}/${POSTCARD_ALBUM_LIMIT}`);",
    );
    expect(pcFiltersCss).not.toContain(".journal-postcards-meter");
    expect(pcFiltersCss).toContain("@media (forced-colors: active)");
    expect(pcFiltersCss).toContain("#6b9e56");
    expect(pcFiltersCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(pcFiltersCss).toContain("prefers-reduced-motion: reduce");
    expect(pcFiltersCss).toContain('data-reduced-motion="on"');
    expect(pcTs).toContain('lbBack.title = "Back to Postcard Album (Esc)";');
    expect(pcTs).toContain('lbPrev.title = "Previous postcard (← / [)";');
    expect(pcTs).toContain('lbNext.title = "Next postcard (→ / ])";');
    expect(pcTs).toContain("btn.title = `View postcard: ${item.caption}`;");

    // Milestone 594 / Track E19HM: zero-cycle journal-world-atlas-spot.ts split in
    // ui-journal-modals.
    expect(buildAtlasAreaSpotlight).toBe(buildAtlasAreaSpotlightDirect);
    expect(ATLAS_STAR_GEM_BY_AREA).toBe(ATLAS_STAR_GEM_BY_AREA_DIRECT);
    expect(atlasAreaGemStatus).toBe(atlasAreaGemStatusDirect);
    expect(biomeSkyLabel).toBe(biomeSkyLabelDirect);
    expect(makeAtlasButton).toBe(makeAtlasButtonDirect);
    const atlasDetailM592 = readFileSync("src/ui/journal-world-atlas-detail.ts", "utf8");
    const atlasSpotM592 = readFileSync("src/ui/journal-world-atlas-spot.ts", "utf8");
    expect(atlasDetailM592.trimEnd().split("\n").length).toBeLessThan(160);
    expect(atlasSpotM592.trimEnd().split("\n").length).toBeLessThanOrEqual(195);
    expect(atlasSpotM592).not.toMatch(/from\s+["']\.\/journal-world-atlas-detail["']/);
    expect(atlasDetailM592).toContain('from "./journal-world-atlas-spot"');
    const matchedAtlasSpot = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-world-atlas-spot.ts"));
    expect(matchedAtlasSpot?.name).toBe("ui-journal-modals");

    // Milestone 595: Field Treasures Hub Keepsakes & Catch Book shared ARIA 1.2 progressbars,
    // hand-inked SVG charm emblems, and Keepsake / Catch / Stamp hover tooltips.
    expect(typeof buildTreasuresKeepsakeCard).toBe("function");
    expect(typeof buildTreasuresCatchPill).toBe("function");
    const treasuresCardTs = readFileSync("src/ui/journal-treasures-card.ts", "utf8");
    const treasuresHelpersTs = readFileSync("src/ui/journal-treasures-helpers.ts", "utf8");
    const treasuresMasteryTs = readFileSync("src/ui/journal-treasures-mastery.ts", "utf8");
    const treasuresShelfCss = readFileSync("src/ui/journal-treasures-shelf.css", "utf8");
    expect(treasuresCardTs.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
    expect(treasuresCardTs.trimEnd().split("\n").length).toBeLessThanOrEqual(280);
    expect(treasuresMasteryTs.trimEnd().split("\n").length).toBeLessThan(230);
    expect(treasuresMasteryTs.trimEnd().split("\n").length).toBeLessThanOrEqual(280);
    expect(treasuresMasteryTs).not.toMatch(/from\s+["']\.\/journal-treasures-card["']/);
    expect(meterSrc).not.toContain("./journal-treasures-card");
    expect(meterSrc).not.toContain("./journal-treasures-mastery");
    const modalGroup = chunkGroups.find((group) => group.name === "ui-journal-modals");
    expect(modalGroup?.test.test("/src/ui/journal-treasures-card.ts")).toBe(true);
    expect(modalGroup?.test.test("/src/ui/journal-treasures-mastery.ts")).toBe(true);
    expect(treasuresMasteryTs).toContain('import { keepsakeIcon } from "./icons";');
    expect(treasuresMasteryTs).toContain("if (item.unlocked && isKeepsakeId(item.id))");
    expect(treasuresMasteryTs).toContain('element("span", "journal-keepsake-emblem", titleRow)');
    expect(treasuresMasteryTs).toContain("emblem.append(keepsakeIcon(item.id));");
    expect(treasuresMasteryTs).toContain(
      "`${item.name} — ${item.source}: ${item.note}`",
    );
    expect(treasuresMasteryTs).toContain("`Undiscovered keepsake — ${item.source}`");
    expect(treasuresMasteryTs).toContain('setAttribute(pill, "aria-label", label);');
    expect(treasuresMasteryTs).toContain("pill.title = label;");
    expect(treasuresHelpersTs).toContain(
      "const meter = createJournalMeterBar(head, meterTone, meterSubject);",
    );
    expect(treasuresHelpersTs).toContain('meter.root.classList.add("is-inline", "is-shelf");');
    expect(treasuresCardTs).toContain(
      '"CLUBHOUSE KEEPSAKES", "journal-keepsakes-grid", "lavender", "Clubhouse keepsakes unlocked"',
    );
    expect(treasuresCardTs).toContain(
      '"BUBBLEGUM BAY CATCH BOOK", "journal-catch-row", "sky", "Bubblegum Bay fish caught"',
    );
    expect(treasuresHelpersTs).toContain(
      'pill.title = `${label}: ${stamped ? "Stamped!" : "Visit by Star-Line Bus to stamp"}`;',
    );
    expect(treasuresShelfCss).toContain(".journal-keepsake-title-row");
    expect(treasuresShelfCss).toContain(".journal-keepsake-emblem");
    expect(treasuresShelfCss).toContain(
      ".journal-treasures-section-head .journal-meter-bar.is-shelf",
    );
    expect(treasuresShelfCss).toContain("#6b9e56");
    expect(treasuresShelfCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(treasuresShelfCss).toContain("@media (forced-colors: active)");
    expect(treasuresShelfCss).toContain("prefers-reduced-motion: reduce");
    expect(treasuresShelfCss).toContain('data-reduced-motion="on"');
    expect(treasuresShelfCss).toContain("-webkit-touch-callout: none");

    // Milestone 596: Desktop Photo Mode Full Interactive Studio Control Bar
    // (Grid (G), live Sky (W), Snap (Space), × Exit (Esc)) + Album Stamp hover tooltip.
    expect(formatPhotoWeatherChipLabel("auto")).toBe("Sky: Auto");
    expect(formatPhotoWeatherChipLabel("clear")).toBe("Sky: Clear");
    expect(formatPhotoWeatherChipLabel("sunshower")).toBe("Sky: Sunshower");
    expect(formatPhotoWeatherChipLabel("twilight-fireflies")).toBe("Sky: Fireflies");
    expect(formatPhotoWeatherChipLabel("breeze-petals")).toBe("Sky: Petals");
    expect(formatPhotoWeatherChipLabel("snow-flurry")).toBe("Sky: Snow");

    const frameBarTs = readFileSync("src/ui/postcard-frame-bar.ts", "utf8");
    const frameBarCss = readFileSync("src/ui/postcard-frame-bar.css", "utf8");
    const photoFlowTs = readFileSync("src/shell/photo-flow.ts", "utf8");
    expect(frameBarTs.trimEnd().split("\n").length).toBeLessThanOrEqual(270);
    expect(frameBarTs.trimEnd().split("\n").length).toBeLessThanOrEqual(280);
    expect(photoFlowTs.trimEnd().split("\n").length).toBeLessThanOrEqual(155);
    expect(photoFlowTs.trimEnd().split("\n").length).toBeLessThanOrEqual(280);
    expect(frameBarTs).toContain('stampBtn.title = "Cycle postcard corner stamp";');
    expect(frameBarTs).toContain("setCanWeather: (can: boolean) => void;");
    expect(frameBarTs).toContain("setGridActive: (active: boolean) => void;");
    expect(frameBarTs).toContain('element("button", "photo-studio-btn photo-studio-grid", bar)');
    expect(frameBarTs).toContain('element("button", "photo-studio-btn photo-studio-weather", bar)');
    expect(frameBarTs).toContain('element("button", "photo-studio-btn photo-studio-snap", bar)');
    expect(frameBarTs).toContain('element("button", "photo-studio-btn photo-studio-close", bar)');
    expect(frameBarTs).toContain('gridBtn.title = "Toggle framing grid (G)";');
    expect(frameBarTs).toContain('weatherBtn.title = "Cycle sky weather (W)";');
    expect(frameBarTs).toContain('snapBtn.title = "Snap postcard (Space / Enter / Z)";');
    expect(frameBarTs).toContain('closeBtn.title = "Exit photo mode (Esc / P / X)";');
    expect(frameBarTs).toContain("subscribeCozyWeather((mode) => syncWeather(mode));");
    expect(photoFlowTs).toContain("onGrid: toggleGrid,");
    expect(photoFlowTs).toContain("onCycleWeather: () => cycleWeather(1),");
    expect(photoFlowTs).toContain("onSnap: () => { void snap(); },");
    expect(photoFlowTs).toContain("onClose: () => setMode(false),");
    expect(photoFlowTs).toContain("stationeryBar.setCanWeather(");
    expect(photoFlowTs).toContain("stationeryBar.setGridActive(");
    expect(frameBarCss).toContain(".photo-studio-btn");
    expect(frameBarCss).toContain(".photo-studio-grid.is-on");
    expect(frameBarCss).toContain(".photo-studio-weather[hidden] { display: none; }");
    expect(frameBarCss).toContain(".photo-studio-snap");
    expect(frameBarCss).toContain(".photo-studio-close");
    expect(frameBarCss).toContain(".photo-studio-btn:focus-visible");
    expect(frameBarCss).toContain("#6b9e56");
    expect(frameBarCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(frameBarCss).toContain("@media (forced-colors: active)");
    expect(frameBarCss).toContain("prefers-reduced-motion: reduce");
    expect(frameBarCss).toContain('data-reduced-motion="on"');
    expect(frameBarCss).toContain("-webkit-touch-callout: none");

    // Milestone 598: Strategy Bestiary Detail Card live Old Friend Bond & Dream Encore Star Mastery
    // ARIA progressbar + odds & banner hover tooltips.
    expect(
      resolveBestiaryDetailMastery(
        { category: "wild", calms: 1, oldFriend: false }, undefined, false,
      ),
    ).toEqual({
      tone: "emerald",
      current: 1,
      total: 3,
      label: "Bond 1/3",
      ariaSubject: "Old Friend bond progress",
    });
    expect(
      resolveBestiaryDetailMastery(
        { category: "wild", calms: 2, oldFriend: true }, undefined, false,
      ),
    ).toEqual({
      tone: "emerald",
      current: 3,
      total: 3,
      label: "Old Friend 3/3",
      ariaSubject: "Old Friend bond progress",
    });
    expect(
      resolveBestiaryDetailMastery(
        { category: "boss", calms: 1, oldFriend: false },
        { won: true, bestStars: 2 },
        true,
      ),
    ).toEqual({
      tone: "lavender",
      current: 2,
      total: 3,
      label: "Encore 2/3 ★",
      ariaSubject: "Dream Encore star mastery",
    });
    expect(
      resolveBestiaryDetailMastery(
        { category: "boss", calms: 1, oldFriend: false },
        { won: false, bestStars: 0 },
        true,
      ),
    ).toEqual({
      tone: "lavender",
      current: 0,
      total: 3,
      label: "Encore 0/3 ★",
      ariaSubject: "Dream Encore star mastery",
    });
    expect(
      resolveBestiaryDetailMastery(
        { category: "boss", calms: 1, oldFriend: false },
        { won: false, bestStars: 0 },
        false,
      ),
    ).toEqual({
      tone: "emerald",
      current: 1,
      total: 3,
      label: "Bond 1/3",
      ariaSubject: "Old Friend bond progress",
    });

    const bestiaryDetailTs = readFileSync("src/ui/journal-bestiary-detail.ts", "utf8");
    const bestiaryCardTs = readFileSync("src/ui/journal-bestiary-card.ts", "utf8");
    const bestiaryOddsCss = readFileSync("src/ui/journal-bestiary-odds.css", "utf8");
    expect(bestiaryDetailTs.trimEnd().split("\n").length).toBeLessThan(275);
    expect(bestiaryDetailTs.trimEnd().split("\n").length).toBeLessThanOrEqual(280);
    expect(bestiaryCardTs.trimEnd().split("\n").length).toBeLessThan(170);
    expect(bestiaryCardTs.trimEnd().split("\n").length).toBeLessThanOrEqual(280);
    expect(bestiaryDetailTs).toContain(
      'import { createJournalMeterBar } from "./journal-meter-bar";',
    );
    expect(bestiaryDetailTs).not.toMatch(/from\s+["']\.\/journal-bestiary(?:-card)?["']/);
    expect(bestiaryDetailTs).toContain('element("div", "journal-bestiary-mastery-row", copy)');
    expect(bestiaryDetailTs).toContain(
      'textEl("span", "journal-bestiary-mastery-label", mastery.label, row);',
    );
    expect(bestiaryDetailTs).toContain(
      "const meter = createJournalMeterBar(row, mastery.tone, mastery.ariaSubject);",
    );
    expect(bestiaryDetailTs).toContain('meter.root.classList.add("is-inline", "is-shelf");');
    expect(bestiaryDetailTs).toContain(
      "meter.update(mastery.current, mastery.total, `${mastery.current}/${mastery.total}`);",
    );
    expect(bestiaryDetailTs).toContain(
      "row.title = `Your Lv ${odds.level} check odds (${odds.summary}) — ` +",
    );
    expect(bestiaryCardTs).toContain(
      "const mastery = resolveBestiaryDetailMastery(entry, encoreRecord, shrineUnlocked);",
    );
    expect(bestiaryCardTs).toContain(
      "head.append(buildTacticalHeaderCopy(entry, encoreBadge, mastery));",
    );
    expect(bestiaryCardTs).toContain(
      'banner.title = "Open Strategy Bestiary — field notes, weaknesses, and matchup odds";',
    );
    expect(bestiaryOddsCss).toContain(".journal-bestiary-mastery-row");
    expect(bestiaryOddsCss).toContain(".journal-bestiary-mastery-label");
    expect(bestiaryOddsCss).toContain("#6b9e56");
    expect(bestiaryOddsCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(bestiaryOddsCss).toContain("@media (forced-colors: active)");
    expect(bestiaryOddsCss).toContain("prefers-reduced-motion: reduce");
    expect(bestiaryOddsCss).toContain('data-reduced-motion="on"');
    expect(bestiaryOddsCss).toContain("-webkit-touch-callout: none");
    expect(bestiaryOddsCss).not.toMatch(/\bscale\s*\(/i);

    // Milestone 600 / Track E19HP: Zero-cycle journal-map-icons.ts headroom split.
    expect(MAP_SVG_NAMESPACE).toBe(MAP_SVG_NAMESPACE_DIRECT);
    expect(mapBusStopIcon).toBe(mapBusStopIconDirect);
    expect(mapAtlasFilterIcon).toBe(mapAtlasFilterIconDirect);
    expect(mapAtlasBadgeIcon).toBe(mapAtlasBadgeIconDirect);
    expect(mapBusRoutePath).toBe(mapBusRoutePathDirect);
    const mapHelpersSrc = readFileSync("src/ui/journal-map-helpers.ts", "utf8");
    const mapIconsSrc = readFileSync("src/ui/journal-map-icons.ts", "utf8");
    expect(mapHelpersSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(mapIconsSrc.trimEnd().split("\n").length).toBeLessThan(120);
    expect(mapIconsSrc).not.toMatch(/from\s+["']\.\/journal-map-helpers["']/);
    expect(mapIconsSrc).toContain('svg.setAttribute("aria-hidden", "true")');
    expect(mapHelpersSrc).toContain('from "./journal-map-icons"');
    const matchedMapIcons = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-map-icons.ts"));
    expect(matchedMapIcons?.name).toBe("ui-journal-modals");

    // Milestone 601: Field Treasures Hub 100% shelf launcher desktop hover
    // tooltips mirroring live aria-label with zero DOM churn.
    const treasuresCardM600 = readFileSync("src/ui/journal-treasures-card.ts", "utf8");
    const treasuresHelpersM600 = readFileSync("src/ui/journal-treasures-helpers.ts", "utf8");
    expect(treasuresCardM600.trimEnd().split("\n").length).toBeLessThanOrEqual(270);
    expect(treasuresCardM600.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(treasuresHelpersM600).toContain(
      "export function syncShelfButtonTitles(shelf: HTMLElement): void",
    );
    expect(treasuresHelpersM600).toContain('setAttribute(btn, "title", label);');
    expect(treasuresHelpersM600).toContain('setAttribute(btn, "data-shelf-title-synced", "true");');
    expect(treasuresCardM600).toContain("syncShelfButtonTitles(shelf);");

    // Milestone 602: Valley Chronicle Pinned Story Banner Living Maddie Polish
    // (expression-reactive medallion & live route stops pill) + 5-of-5 Chronicle card
    // accessible summaries & hover tooltips.
    expect(chronicleMaddieExpression(undefined, false)).toBe("happy");
    expect(chronicleMaddieExpression([], false)).toBe("happy");
    expect(chronicleMaddieExpression(["Town Plaza"], false)).toBe("happy");
    expect(chronicleMaddieExpression(["Town Plaza", "   "], false)).toBe("happy");
    expect(chronicleMaddieExpression(["Town Plaza", "Meadow Park"], false)).toBe("determined");
    expect(chronicleMaddieExpression(["Bedroom", "Kitchen", "Town Plaza"], false)).toBe(
      "determined",
    );
    expect(chronicleMaddieExpression(["Bedroom", "Kitchen", "Town Plaza"], true)).toBe("happy");

    expect(formatChronicleStopsBadge(undefined, true)).toBe("★ Complete!");
    expect(formatChronicleStopsBadge(["Bedroom", "Kitchen", "Town Plaza"], true)).toBe(
      "★ Complete!",
    );
    expect(formatChronicleStopsBadge(undefined, false)).toBe("★ Here!");
    expect(formatChronicleStopsBadge(["Town Plaza"], false)).toBe("★ Here!");
    expect(formatChronicleStopsBadge(["Town Plaza", "  "], false)).toBe("★ Here!");
    expect(formatChronicleStopsBadge(["Town Plaza", "Meadow Park"], false)).toBe("1 stop");
    expect(
      formatChronicleStopsBadge(["Town Plaza", "Meadow Park", "School", "PE Gym"], false),
    ).toBe("3 stops");
    expect(
      formatChronicleStopsBadge(["A", "B", "C", "D", "E", "F"], false),
    ).toBe("5 stops");

    expect(
      formatPuzzleCardSummary({
        title: "Cavern Prism Bridge",
        areaName: "Crystal Cavern",
        solved: true,
        mechanics: ["UV Lantern", "Prism Mirrors"],
        rewardLabel: "Story Milestone",
      }),
    ).toBe(
      "Cavern Prism Bridge (Crystal Cavern) — Solved · " +
        "UV Lantern, Prism Mirrors · Story Milestone",
    );
    expect(
      formatPuzzleCardSummary({
        title: "Bay Solar Cache",
        areaName: "Bubblegum Bay",
        solved: false,
        mechanics: ["Sunlight Prism", "Sue Co-op"],
        rewardLabel: "15 Coins & 1 Snack",
      }),
    ).toBe(
      "Bay Solar Cache (Bubblegum Bay) — Unsolved · " +
        "Sunlight Prism, Sue Co-op · 15 Coins & 1 Snack",
    );

    const chronicleStoryTs = readFileSync("src/ui/journal-chronicle-story.ts", "utf8");
    const chronicleCss = readFileSync("src/ui/journal-chronicle.css", "utf8");
    const chroniclePuzzlesM602 = readFileSync("src/ui/journal-chronicle-puzzles.ts", "utf8");
    const chronicleQuestsM602 = readFileSync("src/ui/journal-chronicle-quests.ts", "utf8");
    expect(chronicleStoryTs.trimEnd().split("\n").length).toBeLessThan(155);
    expect(chronicleStoryTs.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(chroniclePuzzlesM602.trimEnd().split("\n").length).toBeLessThan(132);
    expect(chroniclePuzzlesM602.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(chronicleQuestsM602.trimEnd().split("\n").length).toBeLessThanOrEqual(274);
    expect(chronicleQuestsM602.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(chronicleStoryTs).toContain("maddieNode.replaceWith(next);");
    expect(chronicleStoryTs).toContain("node.dataset.expression = expr;");
    expect(chronicleStoryTs).toContain('element("span", "journal-chronicle-stops", head)');
    expect(chronicleStoryTs).toContain('stopsPill.classList.toggle("is-here", isHere);');
    expect(chronicleStoryTs).toContain('setAttribute(stopsPill, "title", stopsTitle);');
    expect(chronicleCss).toContain(".journal-chronicle-stops");
    expect(chronicleCss).toContain(".journal-chronicle-stops.is-here");
    expect(chronicleCss).toContain("@media (forced-colors: active)");
    expect(chronicleCss).toContain("#6b9e56");
    expect(chronicleCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(chronicleCss).toContain("prefers-reduced-motion: reduce");
    expect(chronicleCss).toContain('data-reduced-motion="on"');
    expect(chronicleCss).toContain("-webkit-touch-callout: none");
    expect(chroniclePuzzlesM602).toContain("const summary = formatPuzzleCardSummary(entry);");
    expect(chroniclePuzzlesM602).toContain(
      'setAttribute(card, "aria-label", summary); setAttribute(card, "title", summary);',
    );
    expect(
      chronicleQuestsM602.split('setAttribute(card, "aria-label", summary); card.title = summary;')
        .length - 1,
    ).toBe(3);
    expect(chronicleQuestsM602).not.toMatch(/milo/i);
    for (const file of [
      "/src/ui/journal-chronicle-story.ts",
      "/src/ui/journal-chronicle-puzzles.ts",
      "/src/ui/journal-chronicle-quests.ts",
    ]) {
      expect(modalGroup?.test.test(file), `chunk routing ${file}`).toBe(true);
    }

    // Milestone 604: Docked Valley Map Footer & Inspector zero-pixel, zero-churn hover tooltips.
    const mapRoutesM604 = readFileSync("src/ui/journal-map-routes.ts", "utf8");
    const mapInspectorM604 = readFileSync("src/ui/journal-map-inspector.ts", "utf8");
    expect(mapRoutesM604.trimEnd().split("\n").length).toBeLessThan(165);
    expect(mapRoutesM604.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(mapInspectorM604.trimEnd().split("\n").length).toBeLessThan(198);
    expect(mapInspectorM604.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(mapRoutesM604).toContain('legend.title = "Star-Line Bus route stop";');
    expect(mapRoutesM604).toContain(
      'setAttribute(pill, "title", `${subject}: ${owned} of ${total}`);',
    );
    expect(mapRoutesM604).toContain('"Stickers collected"');
    expect(mapRoutesM604).toContain('"Arcade prizes won"');
    expect(mapRoutesM604).toContain('"Bubblegum Bay fish caught"');
    expect(mapRoutesM604).toContain('"Clubhouse keepsakes found"');
    expect(mapRoutesM604).toContain(
      "`Open Field Treasures Hub — ${kept} of ${total} keepsakes unlocked`",
    );
    expect(mapInspectorM604).toContain(
      'if (stat.length > 0) setAttribute(statNode, "title", `${title}: ${stat}`);',
    );
    expect(mapInspectorM604).toContain(
      'else if (statNode.hasAttribute("title")) statNode.removeAttribute("title");',
    );
    for (const file of ["/src/ui/journal-map-routes.ts", "/src/ui/journal-map-inspector.ts"]) {
      expect(modalGroup?.test.test(file), `chunk routing ${file}`).toBe(true);
    }

    // Milestone 608: Journal NOTES party roster expression-reactive watercolor portrait medallions
    // (Fae, Maddie, Sue, Jordan) & supply pill / member stat hover tooltips.
    expect(journalMemberPortraitCast("fae")).toBe("fae");
    expect(journalMemberPortraitCast("FAE")).toBe("fae");
    expect(journalMemberPortraitCast("maddie")).toBe("maddie");
    expect(journalMemberPortraitCast("Sue")).toBe("sue");
    expect(journalMemberPortraitCast("jordan")).toBe("jordan");
    expect(journalMemberPortraitCast("pond-pup")).toBeNull();
    expect(journalMemberPortraitCast("acorn-squirrel")).toBeNull();
    expect(journalMemberPortraitCast("ribbon-bunny")).toBeNull();
    expect(journalMemberPortraitCast("milo")).toBeNull();
    expect(journalMemberPortraitCast("")).toBeNull();

    expect(journalMemberPortraitExpression(undefined)).toBe("happy");
    expect(
      journalMemberPortraitExpression({
        life: 20, lifeMax: 20, energy: 10, energyMax: 10, magic: 8, magicMax: 8,
      }),
    ).toBe("happy");
    expect(
      journalMemberPortraitExpression({
        life: 11, lifeMax: 20, energy: 10, energyMax: 10, magic: 8, magicMax: 8,
      }),
    ).toBe("happy");
    expect(
      journalMemberPortraitExpression({
        life: 10, lifeMax: 20, energy: 10, energyMax: 10, magic: 8, magicMax: 8,
      }),
    ).toBe("worried");
    expect(
      journalMemberPortraitExpression({
        life: 4, lifeMax: 20, energy: 10, energyMax: 10, magic: 8, magicMax: 8,
      }),
    ).toBe("worried");
    expect(
      journalMemberPortraitExpression({
        life: 0, lifeMax: 20, energy: 10, energyMax: 10, magic: 8, magicMax: 8,
      }),
    ).toBe("worried");
    expect(
      journalMemberPortraitExpression({
        life: 0, lifeMax: 0, energy: 0, energyMax: 0, magic: 0, magicMax: 0,
      }),
    ).toBe("happy");

    const chromeM608 = readFileSync("src/ui/journal-chrome.ts", "utf8");
    const journalCssM608 = readFileSync("src/ui/journal.css", "utf8");
    expect(chromeM608.trimEnd().split("\n").length).toBeLessThan(198);
    expect(chromeM608.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(chromeM608).toContain(
      'import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";',
    );
    expect(chromeM608).toContain("medallionSlot.dataset.medallionKey !== key");
    expect(chromeM608).toContain("medallionSlot.dataset.medallionKey = key;");
    expect(chromeM608).toContain("delete medallionSlot.dataset.medallionKey;");
    expect(chromeM608).toContain('className: "journal-member-portrait"');
    expect(chromeM608).toContain("med.dataset.expression = expr;");
    expect(chromeM608).toContain(
      'coins: "Coins carried — spend at Cloverhollow shops & Workbench",',
    );
    expect(chromeM608).toContain(
      'snacks: "Plain Snacks — share in battle or rest at Camp",',
    );
    expect(chromeM608).toContain('gems: "Open Rainbow Star Gem Ledger",');
    expect(chromeM608).toContain(
      'tickets: "Arcade Tickets — win prizes at Cloverhollow Arcade",',
    );
    expect(chromeM608).toContain('setAttribute(root, "title", supplyTitles[kind]);');
    expect(chromeM608).toContain(
      'setAttribute(stats, "title", `${member.name} stats: ${statsText}`);',
    );
    expect(modalGroup?.test.test("/src/ui/journal-chrome.ts")).toBe(true);

    expect(journalCssM608).toContain(".journal-member-head");
    expect(journalCssM608).toContain(".journal-member-medallion-slot");
    expect(journalCssM608).toContain(".journal-member-medallion-slot[hidden]");
    expect(journalCssM608).toContain('.journal-member-portrait[data-expression="worried"]');
    expect(journalCssM608).toContain(".journal-member-portrait { width: 22px; height: 22px; }");
    expect(journalCssM608).toContain("@media (forced-colors: active)");
    expect(journalCssM608).toContain("#6b9e56");
    expect(journalCssM608).toContain("@media (hover: hover) and (pointer: fine)");
    expect(journalCssM608).toContain("prefers-reduced-motion: reduce");
    expect(journalCssM608).toContain('data-reduced-motion="on"');
    expect(journalCssM608).toContain("-webkit-touch-callout: none");

    // Landmark Milestone 610: Critterpedia Field Note tactical Feeling -> Counter pills &
    // complete hover tooltips across Feelings, Favorite Treats, Old Friend & Rare Fish.
    const rawBattle: unknown = JSON.parse(readFileSync("content/battle.json", "utf8"));
    const isRecord = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    if (!isRecord(rawBattle) || !isRecord(rawBattle.feelings)) {
      throw new Error("content/battle.json missing feelings map");
    }
    const feelingKeys = ["zoomy", "curious", "bored", "grumpy", "hungry"] as const;
    expect(Object.keys(rawBattle.feelings).sort()).toEqual([...feelingKeys].sort());
    expect(Object.keys(FIELD_NOTE_FEELING_COUNTERS).sort()).toEqual([...feelingKeys].sort());
    for (const id of feelingKeys) {
      const entry = rawBattle.feelings[id];
      if (!isRecord(entry) || typeof entry.answer !== "string" || typeof entry.label !== "string") {
        throw new Error(`Invalid battle.json feeling ${id}`);
      }
      expect(FIELD_NOTE_FEELING_COUNTERS[id].toLowerCase(), id).toBe(entry.answer);
      expect(formatFieldNoteFeelingTooltip(entry.label, id), id).toBe(
        `${entry.label} feeling — counter with ${FIELD_NOTE_FEELING_COUNTERS[id]} in battle!`,
      );
    }

    const dialogM610 = readFileSync("src/ui/journal-field-note-dialog.ts", "utf8");
    const extraCssM610 = readFileSync("src/ui/journal-field-note-extra.css", "utf8");
    expect(dialogM610.trimEnd().split("\n").length).toBeLessThan(205);
    expect(dialogM610.trimEnd().split("\n").length).toBeLessThanOrEqual(270);
    expect(modalGroup?.test.test("/src/ui/journal-field-note-dialog.ts")).toBe(true);
    expect(dialogM610).toContain("journal-field-feeling-counter");
    expect(dialogM610).toContain("formatFieldNoteFeelingTooltip(f.label, f.id)");
    expect(dialogM610).toContain('setAttribute(pill, "data-feeling", f.id)');
    expect(dialogM610).toContain(
      "Favorite treat: share ${t} in battle for huge calm & rainbow hearts!",
    );
    expect(dialogM610).toContain(
      'oldFriend.title = "Old Friend — calmed 3+ times! Extra warm bond in Cloverhollow.";',
    );
    expect(dialogM610).toContain(
      'if (data.rare) setAttribute(specimen, "title", "Rare Bubblegum Bay catch!");',
    );
    expect(dialogM610).toContain(
      'else if (specimen.hasAttribute("title")) specimen.removeAttribute("title");',
    );
    expect(extraCssM610).toContain(".journal-field-feeling-counter");
    expect(extraCssM610).toContain("#3d6b38");
    expect(extraCssM610).toContain(
      ".journal-field-feeling-counter { color: CanvasText; opacity: 1; }",
    );
    expect(extraCssM610).toContain("@media (forced-colors: active)");
    expect(extraCssM610).toContain("#6b9e56");
    expect(extraCssM610).toContain("@media (hover: hover) and (pointer: fine)");
    expect(extraCssM610).toContain("prefers-reduced-motion: reduce");
    expect(extraCssM610).toContain('data-reduced-motion="on"');
    expect(extraCssM610).toContain("-webkit-touch-callout: none");

    // Milestone 614 / Track E19HV: Zero-cycle journal-bestiary-odds.ts headroom split.
    expect(BESTIARY_EMBLEM_MARKUP).toBe(BESTIARY_EMBLEM_MARKUP_DIRECT);
    expect(makeBestiarySvg).toBe(makeBestiarySvgDirect);
    expect(createSilhouetteSvg).toBe(createSilhouetteSvgDirect);
    expect(previewBestiaryMatchupOdds).toBe(previewBestiaryMatchupOddsDirect);
    expect(formatBestiaryEncoreBadge).toBe(formatBestiaryEncoreBadgeDirect);
    expect(resolveBestiaryDetailMastery).toBe(resolveBestiaryDetailMasteryDirect);
    const bestiaryDetailM614 = readFileSync("src/ui/journal-bestiary-detail.ts", "utf8");
    const bestiaryOddsM614 = readFileSync("src/ui/journal-bestiary-odds.ts", "utf8");
    expect(bestiaryDetailM614.trimEnd().split("\n").length).toBeLessThan(165);
    expect(bestiaryOddsM614.trimEnd().split("\n").length).toBeLessThan(150);
    expect(bestiaryOddsM614).not.toMatch(/from\s+["']\.\/journal-bestiary-detail["']/);
    expect(bestiaryOddsM614).toContain('svg.setAttribute("aria-hidden", "true")');
    expect(bestiaryDetailM614).toContain('from "./journal-bestiary-odds"');
    const matchedBestiaryOdds = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-bestiary-odds.ts"));
    expect(matchedBestiaryOdds?.name).toBe("ui-journal-modals");

    // Milestone 616 / Track E19HW: Three pure zero-cycle headroom splits off tied #1 (265-line)
    // Journal modals (journal-treasures-helpers, journal-cast-card, journal-chronicle-chrome).
    expect(formatTreasuresHubCount).toBe(formatTreasuresHubCountDirect);
    expect(isTreasuresDismissKey).toBe(isTreasuresDismissKeyDirect);
    expect(stepTreasuresShelfIndex).toBe(stepTreasuresShelfIndexDirect);
    expect(treasuresCardTs.trimEnd().split("\n").length).toBeLessThan(200);
    expect(treasuresHelpersTs.trimEnd().split("\n").length).toBeLessThan(105);
    expect(treasuresHelpersTs).not.toMatch(/from\s+["']\.\/journal-treasures-card["']/);
    expect(treasuresCardTs).toContain('from "./journal-treasures-helpers"');
    const matchedTreasuresHelpers = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-treasures-helpers.ts"));
    expect(matchedTreasuresHelpers?.name).toBe("ui-journal-modals");

    expect(CAST_FILTERS).toBe(CAST_FILTERS_DIRECT);
    expect(stepCastFilter).toBe(stepCastFilterDirect);
    expect(filterCast).toBe(filterCastDirect);
    const castM616 = readFileSync("src/ui/journal-cast.ts", "utf8");
    const castCardM616 = readFileSync("src/ui/journal-cast-card.ts", "utf8");
    expect(castM616.trimEnd().split("\n").length).toBeLessThan(200);
    expect(castCardM616.trimEnd().split("\n").length).toBeLessThan(120);
    expect(castCardM616).not.toMatch(/from\s+["']\.\/journal-cast["']/);
    expect(castM616).toContain('from "./journal-cast-card"');
    const matchedCastCard = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-cast-card.ts"));
    expect(matchedCastCard?.name).toBe("ui-journal-modals");

    expect(HEADER_CHRONICLE_MARKUP).toBe(HEADER_CHRONICLE_MARKUP_DIRECT);
    const chronicleM616 = readFileSync("src/ui/journal-chronicle.ts", "utf8");
    const chronicleChromeM616 = readFileSync("src/ui/journal-chronicle-chrome.ts", "utf8");
    expect(chronicleM616.trimEnd().split("\n").length).toBeLessThan(205);
    expect(chronicleChromeM616.trimEnd().split("\n").length).toBeLessThan(115);
    expect(chronicleChromeM616).not.toMatch(/from\s+["']\.\/journal-chronicle["']/);
    expect(chronicleM616).toContain('from "./journal-chronicle-chrome"');
    const matchedChronicleChrome = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-chronicle-chrome.ts"));
    expect(matchedChronicleChrome?.name).toBe("ui-journal-modals");

    // Landmark Milestone 620 / Track E19HY: Pure zero-cycle headroom splits for
    // journal-options-slider.ts & journal-hearts-card.ts routed into ui-journal-modals.
    expect(syncSlider).toBe(syncSliderDirect);
    expect(wireSlider).toBe(wireSliderDirect);
    expect(makeJournalButton).toBe(makeJournalButtonDirect);
    expect(syncOptionToggle).toBe(syncOptionToggleDirect);
    expect(textSpeedLabel).toBe(textSpeedLabelDirect);
    expect(makeOptionRow).toBe(makeOptionRowDirect);
    const optControlsM620 = readFileSync("src/ui/journal-options-controls.ts", "utf8");
    const optSliderM620 = readFileSync("src/ui/journal-options-slider.ts", "utf8");
    expect(optControlsM620.trimEnd().split("\n").length).toBeLessThan(175);
    expect(optSliderM620.trimEnd().split("\n").length).toBeLessThan(120);
    expect(optSliderM620).not.toMatch(/from\s+["']\.\/journal-options-controls["']/);
    expect(optSliderM620).toContain('button.type = "button";');
    expect(optControlsM620).toContain('from "./journal-options-slider"');
    const matchedOptionsSlider = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-options-slider.ts"));
    expect(matchedOptionsSlider?.name).toBe("ui-journal-modals");

    const heartsM620 = readFileSync("src/ui/journal-hearts.ts", "utf8");
    const heartsCardM620 = readFileSync("src/ui/journal-hearts-card.ts", "utf8");
    expect(heartsM620.trimEnd().split("\n").length).toBeLessThan(200);
    expect(heartsCardM620.trimEnd().split("\n").length).toBeLessThan(120);
    expect(heartsCardM620).not.toMatch(/from\s+["']\.\/journal-hearts["']/);
    expect(heartsM620).toContain('from "./journal-hearts-card"');
    const matchedHeartsCard = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-hearts-card.ts"));
    expect(matchedHeartsCard?.name).toBe("ui-journal-modals");

    // Milestone 623 / Track E19HZ: Pure zero-cycle, DOM-free headroom split for
    // journal-chronicle-filters.ts routed cleanly into ui-journal-modals.
    expect(QUEST_FILTERS).toBe(QUEST_FILTERS_DIRECT);
    expect(CLUE_FILTERS).toBe(CLUE_FILTERS_DIRECT);
    expect(SCENE_FILTERS).toBe(SCENE_FILTERS_DIRECT);
    expect(filterQuestEntries).toBe(filterQuestEntriesDirect);
    expect(emptyQuestFilterMessage).toBe(emptyQuestFilterMessageDirect);
    expect(filterClueEntries).toBe(filterClueEntriesDirect);
    expect(emptyClueFilterMessage).toBe(emptyClueFilterMessageDirect);
    expect(filterSceneEntries).toBe(filterSceneEntriesDirect);
    expect(emptySceneFilterMessage).toBe(emptySceneFilterMessageDirect);
    const chronicleQuestsM623 = readFileSync("src/ui/journal-chronicle-quests.ts", "utf8");
    const chronicleFiltersM623 = readFileSync("src/ui/journal-chronicle-filters.ts", "utf8");
    expect(chronicleQuestsM623.trimEnd().split("\n").length).toBeLessThan(180);
    expect(chronicleFiltersM623.trimEnd().split("\n").length).toBeLessThan(120);
    expect(chronicleFiltersM623).not.toMatch(/from\s+["']\.\/journal-chronicle-quests["']/);
    expect(chronicleFiltersM623).not.toMatch(
      /\b(?:document|window)\b|from\s+["']\.\/dom["']/,
    );
    expect(chronicleQuestsM623).toContain('from "./journal-chronicle-filters"');
    const matchedChronicleFilters = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-chronicle-filters.ts"));
    expect(matchedChronicleFilters?.name).toBe("ui-journal-modals");

    // Landmark Milestone 630 / Track E19IC: Zero-cycle journal-encore-card.ts headroom split
    // off tied #1 (260-line) journal-encore.ts routed cleanly into ui-journal-modals.
    const encoreM630 = readFileSync("src/ui/journal-encore.ts", "utf8");
    const encoreCardM630 = readFileSync("src/ui/journal-encore-card.ts", "utf8");
    expect(encoreM630.trimEnd().split("\n").length).toBeLessThan(205);
    expect(encoreCardM630.trimEnd().split("\n").length).toBeLessThan(90);
    expect(encoreCardM630).not.toMatch(/from\s+["']\.\/journal-encore["']/);
    expect(encoreCardM630).toContain('btn.type = "button";');
    expect(encoreCardM630).toContain('svg.setAttribute("aria-hidden", "true");');
    expect(encoreM630).toContain('from "./journal-encore-card"');
    const matchedEncoreCard = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-encore-card.ts"));
    expect(matchedEncoreCard?.name).toBe("ui-journal-modals");

    // Milestone 637 / Track E19IF: Zero-cycle journal-badges-shell.ts headroom split
    // off 259-line journal-badges.ts routed cleanly into ui-journal-modals alongside
    // existing zero-cycle journal-badges-card.ts (<= 245 lines, M576 tooltips intact).
    const badgesM635 = readFileSync("src/ui/journal-badges.ts", "utf8");
    const badgesShellM635 = readFileSync("src/ui/journal-badges-shell.ts", "utf8");
    const badgesCardM635 = readFileSync("src/ui/journal-badges-card.ts", "utf8");
    expect(badgesM635.trimEnd().split("\n").length).toBeLessThan(210);
    expect(badgesShellM635.trimEnd().split("\n").length).toBeLessThan(100);
    expect(badgesCardM635.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(badgesShellM635).not.toMatch(/from\s+["']\.\/journal-badges["']/);
    expect(badgesCardM635).not.toMatch(/from\s+["']\.\/journal-badges["']/);
    expect(badgesShellM635).toContain('card.setAttribute("role", "dialog")');
    expect(badgesShellM635).toContain('card.setAttribute("aria-modal", "true")');
    expect(badgesM635).toContain('from "./journal-badges-shell"');
    const matchedBadgesShell = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-badges-shell.ts"));
    expect(matchedBadgesShell?.name).toBe("ui-journal-modals");
    const matchedBadgesCard = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-badges-card.ts"));
    expect(matchedBadgesCard?.name).toBe("ui-journal-modals");

    // Milestone 639: Ranger Fern's Sky Almanac 6-mode card & control tooltips + starlight note.
    const weatherM637 = readFileSync("src/ui/journal-weather.ts", "utf8");
    const weatherArtM637 = readFileSync("src/ui/journal-weather-art.ts", "utf8");
    expect(weatherM637.trimEnd().split("\n").length).toBeLessThan(210);
    expect(weatherM637.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(weatherArtM637.trimEnd().split("\n").length).toBeLessThan(142);
    expect(weatherArtM637.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(weatherM637).toContain(
      "`${weatherModeLabel(mode)} (${idx + 1}) — ${MODE_META[mode].sub}`",
    );
    expect(weatherM637).toContain("` · ${weatherBattleForecastNote(mode)}`");
    expect(weatherM637).toContain(
      'resetBtn.title = "Reset sky weather to Auto biome schedule (R)";',
    );
    expect(weatherM637).toContain(
      'treasuresBtn.title = "Open Ranger Fern\'s Valley Sky Almanac";',
    );
    expect(weatherArtM637).toContain(
      '"Maddie, Sue, Jordan & pets play with petals, rain, snow, fireflies & starlight!"',
    );

    // Milestone 645: 100% whole-repo progressbar/meter aria-valuetext & hover tooltip closure
    // across Valley Games (`journal-arcade.ts`) and Star Gem Ledger (`journal-gems-ledger.ts`).
    const arcadeM645 = readFileSync("src/ui/journal-arcade.ts", "utf8");
    const gemsM645 = readFileSync("src/ui/journal-gems-ledger.ts", "utf8");
    expect(arcadeM645.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(gemsM645.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(arcadeM645).toContain('setAttribute(meter, "aria-valuetext", "0 of 21 stars (0%)");');
    expect(arcadeM645).toContain(
      'setAttribute(meter, "aria-valuetext", `${starsOf} stars (${pct}%)`);',
    );
    expect(arcadeM645).toContain(
      'setAttribute(meter, "title", `Valley Games stars: ${starsOf} (${pct}%)`);',
    );
    expect(gemsM645).toContain('setAttribute(geode, "aria-valuetext", "0 of 7 Star Gems (0%)");');
    expect(gemsM645).toContain('setAttribute(geode, "aria-valuetext", `${gemsOf} (${pct}%)`);');
    expect(gemsM645).toContain(
      'setAttribute(geode, "title", `Rainbow Geode charge: ${gemsOf} (${pct}%)`);',
    );

    // Milestone 646 / Track E19IJ: 6-file Journal Map, Shrine, Blessings, Passport & Save
    // Bookmarks zero-churn setStyle optimization (zero direct `.style.` mutations remaining).
    const setStyleTargets: readonly (readonly [string, number])[] = [
      ["src/ui/journal-map-controls.ts", 130],
      ["src/ui/journal-map-objective.ts", 126],
      ["src/ui/encore-shrine-filters.ts", 160],
      ["src/ui/journal-blessings.ts", 230],
      ["src/ui/journal-treasures-mastery.ts", 190],
      ["src/ui/save-bookmarks-mastery.ts", 110],
    ];
    for (const [file, maxLines] of setStyleTargets) {
      const src = readFileSync(file, "utf8");
      expect(src.trimEnd().split("\n").length, `${file} line cap`).toBeLessThan(maxLines);
      expect(src, `${file} setStyle call`).toContain("setStyle(");
      expect(src, `${file} zero direct .style.`).not.toContain(".style.");
    }

    // Milestone 649 / Track E19IL: Pure zero-cycle ribbons-mastery.ts & journal-options-dom.ts
    // headroom splits with reference-identical (===) public re-exports and chunk routing.
    expect(ribbonsMod.evaluateExpansionMastery).toBe(ribbonsMasteryMod.evaluateExpansionMastery);
    expect(ribbonsMod.countEncoreTrophies).toBe(ribbonsMasteryMod.countEncoreTrophies);
    expect(ribbonsMod.countDecorCustomizations).toBe(ribbonsMasteryMod.countDecorCustomizations);
    expect(ribbonsMod.countSolvedPuzzles).toBe(ribbonsMasteryMod.countSolvedPuzzles);
    const ribbonsM649 = readFileSync("src/core/ribbons.ts", "utf8");
    const ribbonsMasteryM649 = readFileSync("src/core/ribbons-mastery.ts", "utf8");
    expect(ribbonsM649.trimEnd().split("\n").length).toBeLessThan(165);
    expect(ribbonsMasteryM649.trimEnd().split("\n").length).toBeLessThan(125);
    expect(ribbonsMasteryM649).not.toMatch(/from\s+["']\.\/ribbons["']/);
    expect(ribbonsM649).toContain('from "./ribbons-mastery"');
    const matchedRibbonsMastery = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/ribbons-mastery.ts"));
    expect(matchedRibbonsMastery?.name).toBe("core-engine");

    expect(makeSliderButton).toBe(makeSliderButtonDirect);
    const journalOptsM649 = readFileSync("src/ui/journal-options.ts", "utf8");
    const journalOptsDomM649 = readFileSync("src/ui/journal-options-dom.ts", "utf8");
    expect(journalOptsM649.trimEnd().split("\n").length).toBeLessThan(135);
    expect(journalOptsDomM649.trimEnd().split("\n").length).toBeLessThan(155);
    expect(journalOptsDomM649).not.toMatch(/from\s+["']\.\/journal-options["']/);
    expect(journalOptsM649).toContain('from "./journal-options-dom"');
    expect(journalOptsDomM649).not.toContain(".style.");
    const matchedOptionsDom = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/journal-options-dom.ts"));
    expect(matchedOptionsDom?.name).toBe("ui-journal-modals");

    // Milestone 651: Photo Mode viewfinder frame & corner stamp preview hover tooltips.
    const framePreviewM651 = readFileSync("src/ui/photo-frame-preview.ts", "utf8");
    const stampPreviewM651 = readFileSync("src/ui/photo-stamp-preview.ts", "utf8");
    expect(framePreviewM651.trimEnd().split("\n").length).toBeLessThan(100);
    expect(framePreviewM651.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(stampPreviewM651.trimEnd().split("\n").length).toBeLessThan(108);
    expect(stampPreviewM651.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(framePreviewM651).toContain(
      'setAttribute(tag, "title", `Postcard frame preview: ${captionText} — press F to switch`);',
    );
    expect(framePreviewM651).toContain('tag.removeAttribute("title");');
    expect(stampPreviewM651).toContain(
      'setAttribute(root, "title", `Postcard corner stamp preview: ${meta.label}' +
        " — press T to cycle`);",
    );
    expect(stampPreviewM651.match(/root\.removeAttribute\("title"\);/g)?.length).toBe(2);

    // Milestone 653 / Track E19IM: Permanent 100% Whole-Repo src/ui/journal-*.ts
    // Zero Direct `.style.` Gate (all Journal modules route style writes through setStyle).
    const allJournalFiles = readdirSync("src/ui")
      .filter((name) => name.startsWith("journal-") && name.endsWith(".ts"))
      .sort()
      .map((name) => `src/ui/${name}`);
    expect(allJournalFiles.length).toBeGreaterThanOrEqual(50);
    const journalDirectStyle = allJournalFiles.filter((file) =>
      readFileSync(file, "utf8").includes(".style."),
    );
    expect(journalDirectStyle).toEqual([]);

    // Milestone 655 / Track E19IO: Pure zero-cycle cast-directory-specs.ts headroom split
    // with reference-identical (===) CAST_MEMBER_IDS re-export and core-engine chunk routing.
    expect(castDirMod.CAST_MEMBER_IDS).toBe(castDirSpecsMod.CAST_MEMBER_IDS);
    const castDirSrc = readFileSync("src/core/cast-directory.ts", "utf8");
    const castDirSpecsSrc = readFileSync("src/core/cast-directory-specs.ts", "utf8");
    expect(castDirSrc.trimEnd().split("\n").length).toBeLessThan(85);
    expect(castDirSpecsSrc.trimEnd().split("\n").length).toBeLessThan(200);
    expect(castDirSpecsSrc).not.toMatch(/from\s+["']\.\/cast-directory["']/);
    expect(castDirSrc).toContain('from "./cast-directory-specs"');
    const matchedCastSpecs = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/cast-directory-specs.ts"));
    expect(matchedCastSpecs?.name).toBe("core-engine");

    // Milestone 658: World Explorer Atlas golden ★ Mastered chips, card highlights & complete
    // land filter, header pill & spotlight hover tooltips.
    expect(isAtlasAreaMastered).toBe(isAtlasAreaMasteredDirect);

    // Pure mastery predicate edge cases
    expect(
      isAtlasAreaMastered(
        {
          id: "bay",
          revealed: false,
          puzzlesSolved: 1,
          puzzlesTotal: 1,
          critters: [{ id: "lifeguard", name: "Lifeguard", calmed: true }],
        },
        new Set(["gem_bay"]),
      ),
    ).toBe(false);
    expect(
      isAtlasAreaMastered(
        { id: "bedroom", revealed: true, puzzlesSolved: 0, puzzlesTotal: 0, critters: [] },
        new Set(["gem_bay"]),
      ),
    ).toBe(false);
    expect(
      isAtlasAreaMastered(
        {
          id: "bay",
          revealed: true,
          puzzlesSolved: 0,
          puzzlesTotal: 1,
          critters: [{ id: "lifeguard", name: "Lifeguard", calmed: true }],
        },
        new Set(["gem_bay"]),
      ),
    ).toBe(false);
    expect(
      isAtlasAreaMastered(
        {
          id: "bay",
          revealed: true,
          puzzlesSolved: 1,
          puzzlesTotal: 1,
          critters: [
            { id: "lifeguard", name: "Lifeguard", calmed: true },
            { id: "bay-bluebird", name: "???", calmed: false },
          ],
        },
        new Set(["gem_bay"]),
      ),
    ).toBe(false);
    expect(
      isAtlasAreaMastered(
        {
          id: "bay",
          revealed: true,
          puzzlesSolved: 1,
          puzzlesTotal: 1,
          critters: [{ id: "lifeguard", name: "Lifeguard", calmed: true }],
        },
        new Set(),
      ),
    ).toBe(false);
    expect(
      isAtlasAreaMastered(
        {
          id: "bay",
          revealed: true,
          puzzlesSolved: 1,
          puzzlesTotal: 1,
          critters: [{ id: "lifeguard", name: "Lifeguard", calmed: true }],
        },
        new Set(["gem_bay"]),
      ),
    ).toBe(true);
    expect(
      isAtlasAreaMastered({
        id: "plaza",
        revealed: true,
        puzzlesSolved: 0,
        puzzlesTotal: 0,
        critters: [{ id: "fountain-frog", name: "Fountain Frog", calmed: true }],
      }),
    ).toBe(true);

    // Live world integration + strict §1.2 Milo secrecy in enchanted before milo_revealed
    const m658State = withStory(
      createState(world, plazaFixture),
      {
        gem_bay: true,
        sue_joined: true,
        bay_road_open: true,
        found_old_trail: true,
        found_enchanted: true,
      },
      {
        stickers: ["pond-pup", "bay-bluebird", "fountain-frog", "lifeguard"],
        puzzles: { "bay-solar-cache": true },
      },
    );
    const m658Atlas = evaluateWorldAtlas(world, m658State);
    const m658Gems = new Set(
      journalStarGems(world, m658State).filter((g) => g.found).map((g) => g.id),
    );
    const m658Bay = m658Atlas.entries.find((e) => e.id === "bay");
    const m658Park = m658Atlas.entries.find((e) => e.id === "park");
    const m658Bedroom = m658Atlas.entries.find((e) => e.id === "bedroom");
    const m658Enchanted = m658Atlas.entries.find((e) => e.id === "enchanted");
    expect(m658Bay).toBeDefined();
    expect(m658Park).toBeDefined();
    expect(m658Bedroom).toBeDefined();
    expect(m658Enchanted).toBeDefined();
    if (
      m658Bay === undefined ||
      m658Park === undefined ||
      m658Bedroom === undefined ||
      m658Enchanted === undefined
    ) {
      throw new Error("Missing expected atlas entries");
    }
    expect(isAtlasAreaMastered(m658Bay, m658Gems)).toBe(true);
    expect(isAtlasAreaMastered(m658Bay, new Set())).toBe(false);
    expect(isAtlasAreaMastered(m658Park, m658Gems)).toBe(false);
    expect(isAtlasAreaMastered(m658Bedroom, m658Gems)).toBe(false);
    expect(isAtlasAreaMastered(m658Enchanted, m658Gems)).toBe(false);
    expect(JSON.stringify(m658Atlas)).not.toMatch(/milo/i);

    const spotM658 = readFileSync("src/ui/journal-world-atlas-spot.ts", "utf8");
    const detailM658 = readFileSync("src/ui/journal-world-atlas-detail.ts", "utf8");
    const cardM658 = readFileSync("src/ui/journal-world-atlas-card.ts", "utf8");
    const atlasCssM658 = readFileSync("src/ui/journal-world-atlas.css", "utf8");
    const detailCssM658 = readFileSync("src/ui/journal-world-atlas-detail.css", "utf8");

    expect(spotM658).toContain("export function isAtlasAreaMastered(");
    expect(spotM658).toContain('"journal-atlas-spot-tag is-mastered"');
    expect(spotM658).toContain('setAttribute(masteredTag, "data-atlas-mastered", "true");');
    expect(spotM658).toContain('masteredTag.textContent = "★ Area Mastered";');
    expect(spotM658).toContain(
      '`${puzzle.title} — ${puzzle.solved ? "Solved" : "Unsolved"} · ${puzzle.rewardLabel}`',
    );
    expect(spotM658).toContain("`${critter.name} — calmed!`");
    expect(spotM658).toContain('"Uncalmed wild critter — explore this area to meet them!"');
    expect(spotM658).not.toContain(".style.");

    expect(detailM658).toContain('card.classList.toggle("is-mastered", mastered);');
    expect(detailM658).toContain('if (mastered) setAttribute(card, "data-mastered", "true");');
    expect(detailM658).toContain('const masteredAria = mastered ? ", 100% mastered" : "";');
    expect(detailM658).toContain('" · ★ Mastered"');
    expect(detailM658).toContain('"journal-world-atlas-tag is-mastered"');
    expect(detailM658).toContain('setAttribute(mTag, "data-atlas-mastered", "true");');
    expect(detailM658).toContain('mTag.textContent = "★ Mastered";');
    expect(detailM658).not.toContain(".style.");

    expect(cardM658).toContain('treasuresBtn.title = "Open World Explorer Atlas";');
    expect(cardM658).toContain("btn.title = aria;");
    expect(cardM658).toContain(
      'shell.countPill, "title", `${summary.revealedCount} of ${n} playable areas charted`',
    );
    expect(cardM658).toContain(
      'setAttribute(shell.exploredPill, "title", ' +
        "`${visitedCount} of ${n} areas visited & stamped`);",
    );
    expect(cardM658).not.toContain(".style.");

    expect(atlasCssM658).toContain(".journal-world-atlas-item.is-mastered");
    expect(atlasCssM658).toContain(".journal-world-atlas-tag.is-mastered");
    expect(atlasCssM658).toContain("forced-color-adjust: none; background: Highlight;");
    expect(detailCssM658).toContain(".journal-atlas-spot-tag.is-mastered");
    expect(detailCssM658).toContain("forced-color-adjust: none; background: Highlight;");

    for (const [file, maxLines] of [
      ["src/ui/journal-world-atlas-spot.ts", 195],
      ["src/ui/journal-world-atlas-detail.ts", 132],
      ["src/ui/journal-world-atlas-card.ts", 232],
    ] as const) {
      const count = readFileSync(file, "utf8").trimEnd().split("\n").length;
      expect(count, file).toBeLessThanOrEqual(maxLines);
      expect(count, file).toBeLessThanOrEqual(250);
    }

    // Landmark Milestone 660: Postcard Scrapbook Filter Chip & Lightbox Counter ARIA/Tooltip Parity
    const pcFiltersM660 = readFileSync("src/ui/journal-postcards-filters.ts", "utf8");
    const pcM660 = readFileSync("src/ui/journal-postcards.ts", "utf8");
    expect(pcFiltersM660.trimEnd().split("\n").length).toBeLessThanOrEqual(212);
    expect(pcFiltersM660.trimEnd().split("\n").length).toBeLessThanOrEqual(250);
    expect(pcFiltersM660).not.toContain(".style.");
    expect(pcFiltersM660).toContain(
      "btn.title = `${chip.label} (${chip.count}) — press F to cycle filters`;",
    );
    expect(pcM660.trimEnd().split("\n").length).toBeLessThanOrEqual(250);
    expect(pcM660).not.toContain(".style.");
    expect(pcM660).toContain('sa(lbPos, "role", "status");');
    expect(pcM660).toContain(
      "`Postcard ${activeIdx + 1} of ${pool.length} — ArrowLeft / ArrowRight to browse`",
    );
  });
});
