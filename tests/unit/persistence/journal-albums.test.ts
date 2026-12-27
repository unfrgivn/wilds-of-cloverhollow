import { describe, expect, it } from "vitest";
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
  type PostcardStampStorage,
} from "../../../src/platform/postcard-stamps";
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
import { stepJournalPage as stepJournalPageDirect } from "../../../src/ui/journal-chrome";
import {
  fieldNoteBlurb,
  fishFieldNote,
  keepsakeFieldNote,
  prizeFieldNote,
  prizeFieldNoteData,
  type JournalFieldNoteSource,
} from "../../../src/ui/journal-field-note-data";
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
  drawCloverStamp,
  drawWeatherStamp,
} from "../../../src/ui/postcard-canvas-stamps";
import {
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
} from "../../../src/ui/journal-world-atlas-detail";
import { evaluateWorldAtlas } from "../../../src/core/world-atlas";
import { formatPhotoFrameCaption } from "../../../src/ui/photo-frame-preview";
import { stampChipLabel } from "../../../src/ui/postcard-frame-bar";
import { stationeryPalette } from "../../../src/ui/postcard-frame-paint";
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

    expect(stepJournalPage).toBe(stepJournalPageDirect);

    expect(cropCreditFrame).toBe(cropCreditFrameDirect);
    expect(resolveCreditPortrait).toBe(resolveCreditPortraitDirect);
    expect(buildCreditsView).toBe(buildCreditsViewDirect);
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

    expect(worldAtlasFilterOrder).toBe(worldAtlasFilterOrderDirect);
    expect(stepWorldAtlasFilter).toBe(stepWorldAtlasFilterDirect);
    expect(filterWorldAtlasEntries).toBe(filterWorldAtlasEntriesDirect);
    expect(formatExploredAtlasCount).toBe(formatExploredAtlasCountDirect);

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

    const allMeterTones: readonly JournalMeterTone[] = ["emerald", "rose", "lavender", "sky"];
    expect(formatJournalMeterPercent(18, 48)).toBe(38);
    expect(formatJournalMeterPercent(48, 48)).toBe(100);
    expect(formatJournalMeterPercent(11, 22)).toBe(50);

    expect(BESTIARY_FILTERS).toBe(BESTIARY_FILTERS_DIRECT);
    expect(stepBestiaryFilter).toBe(stepBestiaryFilterDirect);

    expect(isTier3SignatureSkill).toBe(isTier3SignatureSkillDirect);

    expect(STAR_GEM_VARIABLES).toBe(STAR_GEM_VARIABLES_DIRECT);
    expect(starGemsFound).toBe(starGemsFoundDirect);
    expect(journalStarGems).toBe(journalStarGemsDirect);
    expect(journalKeepsakes).toBe(journalKeepsakesDirect);

    expect(formatJournalMeterPercent(18, 36)).toBe(50);
    expect(formatJournalMeterPercent(7, 14)).toBe(50);
    expect(formatJournalMeterPercent(27, 54)).toBe(50);

    expect(prizeFieldNote).toBe(prizeFieldNoteDirect);
    expect(fieldNoteBlurb).toBe(fieldNoteBlurbDirect);
    expect(prizeFieldNoteData).toBe(prizeFieldNoteDataDirect);
    expect(fishFieldNote).toBe(fishFieldNoteDirect);
    expect(keepsakeFieldNote).toBe(keepsakeFieldNoteDirect);

    expect(mapBusRoutes).toBe(mapBusRoutesDirect);
    expect(storySoFar).toBe(storySoFarDirect);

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

    expect(GEM_LEDGER_FILTERS).toBe(GEM_LEDGER_FILTERS_DIRECT);
    expect(stepGemLedgerFilter).toBe(stepGemLedgerFilterDirect);
    expect(filterStarGems).toBe(filterStarGemsDirect);
    expect(emptyGemFilterMessage).toBe(emptyGemFilterMessageDirect);
    expect(createStarGemIcon).toBe(createStarGemIconDirect);
    expect(geodePipLabel).toBe(geodePipLabelDirect);

    expect(keepsakeMarkup).toBe(keepsakeMarkupDirect);
    expect(keepsakeIcon).toBe(keepsakeIconDirect);

    // Milestone 566: Rainbow Geode interactive jump pips + Heart-to-Hearts Spotlight & tile
    // tooltips (strict §1.2 Milo-nameless) + Cast Yearbook live voice audition progress sweep.
    expect(
      geodePipLabel({ name: "Sunbeam Star Gem", areaName: "Meadow Park", found: true }),
    ).toBe("Sunbeam Star Gem (Meadow Park) — Jump to Star Gem");
    expect(
      geodePipLabel({ name: "Tidepool Star Gem", areaName: "Bubblegum Bay", found: false }),
    ).toBe("Undiscovered Star Gem (Bubblegum Bay) — Jump to hint");

    // Milestone 568: Rainbow Star Gems Geode pip horizontal roving keyboard navigation
    // (ArrowLeft/ArrowRight/Home/End + ArrowDown fall-through + held-[/] absorption).
    expect(stepGeodePipFocus).toBe(stepGeodePipFocusDirect);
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

    // Milestone 572: pure zero-cycle journal-arcade-card headroom split in ui-journal-modals
    expect(formatValleyGameCardSummaryArcade).toBe(formatValleyGameCardSummaryDirect);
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

  });

});
