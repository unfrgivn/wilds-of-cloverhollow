import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  formatWhereNext,
  resolveStoryHint,
  STAR_GEM_VARIABLES,
  type State,
  type StoryHint,
} from "../../src/core";
import { setInkVariables } from "../../src/core/ink";
import { stableHash } from "../../src/core/sim-state";
import type { WayfinderEdge } from "../../src/core/wayfinder";
import { MADDIE_HINT_DURATION_MS } from "../../src/ui/maddie-hint";

const content = loadContent();
const world = content.world;
const loadedFixture = content.fixtures["new-game"];
if (loadedFixture === undefined) throw new Error("new-game fixture missing");
const newGameFixture = loadedFixture;

function makeState(options?: {
  area?: string;
  variables?: Record<string, boolean | number>;
  critters?: Partial<State["critters"]>;
  finale?: State["finale"];
}): State {
  const base = createState(world, newGameFixture);
  const area = options?.area ?? base.area;
  const targetArea = world.areas[area];
  const firstSpawn = targetArea !== undefined ? Object.values(targetArea.spawns)[0] : undefined;
  const player = firstSpawn !== undefined ? { x: firstSpawn.x, y: firstSpawn.y } : base.player;
  const ink =
    options?.variables !== undefined
      ? setInkVariables(base.ink, options.variables)
      : base.ink;
  const critters: State["critters"] = { ...base.critters };
  if (options?.critters !== undefined) {
    for (const [id, mood] of Object.entries(options.critters)) {
      if (mood !== undefined) critters[id] = mood;
    }
  }
  return {
    ...base,
    area,
    player,
    ink,
    critters,
    finale: options?.finale ?? null,
  };
}

function assertNoMiloLeak(hint: StoryHint, label: string): void {
  const fields: readonly [string, string][] = [
    ["chapter", hint.chapter],
    ["objective", hint.objective],
    ["whereNext", hint.whereNext],
    ["whatToDo", hint.whatToDo],
    ["maddieLine", hint.maddieLine],
  ];
  for (const [field, value] of fields) {
    expect(value.toLowerCase(), `${label}.${field} must not reveal Milo`).not.toContain("milo");
  }
}

describe("story-hint — main story progression, Milo secrecy, and pure resolution", () => {
  it(
    "covers every main story stage with chapter, whereNext, whatToDo, and strict §1.2 secrecy",
    () => {
    const allGems: Record<string, boolean> = Object.fromEntries(
      STAR_GEM_VARIABLES.map((gem) => [gem, true]),
    );

    const stages: {
      name: string;
      state: State;
      chapter: string;
      targetArea: string;
      whatIncludes: string;
      preReveal: boolean;
      complete?: boolean;
    }[] = [
      {
        name: "1. morning bedroom",
        state: makeState({ area: "bedroom" }),
        chapter: "Act 1",
        targetArea: "kitchen",
        whatIncludes: "Mom",
        preReveal: true,
      },
      {
        name: "2. kitchen breakfast",
        state: makeState({ area: "kitchen" }),
        chapter: "Act 1",
        targetArea: "kitchen",
        whatIncludes: "breakfast",
        preReveal: true,
      },
      {
        name: "3. plaza fountain",
        state: makeState({ area: "plaza", variables: { ate_breakfast: true } }),
        chapter: "Act 1",
        targetArea: "plaza",
        whatIncludes: "Chaos Frog",
        preReveal: true,
      },
      {
        name: "4. school hallway after fountain frog calmed",
        state: makeState({
          area: "plaza",
          variables: { ate_breakfast: true },
          critters: { "fountain-frog": "calm" },
        }),
        chapter: "Act 1",
        targetArea: "school",
        whatIncludes: "nurse",
        preReveal: true,
      },
      {
        name: "5. hall pass -> plaza raccoon",
        state: makeState({
          area: "school",
          variables: { ate_breakfast: true, hall_pass: true },
          critters: { "fountain-frog": "calm" },
        }),
        chapter: "Act 1",
        targetArea: "plaza",
        whatIncludes: "raccoon",
        preReveal: true,
      },
      {
        name: "6. tree house password in meadow park",
        state: makeState({
          area: "plaza",
          variables: { ate_breakfast: true, hall_pass: true, knows_password: true },
        }),
        chapter: "Act 1",
        targetArea: "park",
        whatIncludes: "password",
        preReveal: true,
      },
      {
        name: "7. plaza arcade after club_open",
        state: makeState({
          area: "plaza",
          variables: { club_open: true },
        }),
        chapter: "Act 1",
        targetArea: "arcade",
        whatIncludes: "Arcade Keeper",
        preReveal: true,
      },
      {
        name: "8a. school megaphone after arcade keeper calmed (before principal)",
        state: makeState({
          area: "arcade",
          variables: { club_open: true },
          critters: { "arcade-keeper": "calm" },
        }),
        chapter: "Act 1",
        targetArea: "school",
        whatIncludes: "Principal Mr. Bell",
        preReveal: true,
      },
      {
        name: "8b. back to school for story time after principal calmed",
        state: makeState({
          area: "school",
          variables: { club_open: true },
          critters: { "arcade-keeper": "calm", principal: "calm" },
        }),
        chapter: "Act 1",
        targetArea: "school",
        whatIncludes: "Ms. Maple",
        preReveal: true,
      },
      {
        name: "9. classroom story time",
        state: makeState({
          area: "school",
          variables: { story_time: true },
        }),
        chapter: "Act 1",
        targetArea: "classroom",
        whatIncludes: "story time",
        preReveal: true,
      },
      {
        name: "10a. school gym before gym_quest",
        state: makeState({
          area: "east-hall",
          variables: { story_time: true, pe_time: true },
        }),
        chapter: "Act 1",
        targetArea: "gym",
        whatIncludes: "Coach Ash",
        preReveal: true,
      },
      {
        name: "10b. school gym during gym_quest while gym-pup uncalmed",
        state: makeState({
          area: "gym",
          variables: { pe_time: true, gym_quest: true },
        }),
        chapter: "Act 1",
        targetArea: "gym",
        whatIncludes: "fizzy pup",
        preReveal: true,
      },
      {
        name: "10c. school gym after gym-pup calmed",
        state: makeState({
          area: "gym",
          variables: { pe_time: true, gym_quest: true },
          critters: { "gym-pup": "calm" },
        }),
        chapter: "Act 1",
        targetArea: "gym",
        whatIncludes: "rainbow lasso",
        preReveal: true,
      },
      {
        name: "11a. music room while music-bird uncalmed",
        state: makeState({
          area: "east-hall",
          variables: { pe_time: true, coach_thanked: true, music_time: true },
        }),
        chapter: "Act 1",
        targetArea: "music",
        whatIncludes: "songbird",
        preReveal: true,
      },
      {
        name: "11b. music room after music-bird calmed",
        state: makeState({
          area: "music",
          variables: { pe_time: true, coach_thanked: true, music_time: true },
          critters: { "music-bird": "calm" },
        }),
        chapter: "Act 1",
        targetArea: "music",
        whatIncludes: "Ms. Willow",
        preReveal: true,
      },
      {
        name: "12. playing field stash on recess",
        state: makeState({
          area: "gym",
          variables: { has_flute: true, coach_thanked: true, recess: true },
        }),
        chapter: "Act 1",
        targetArea: "field",
        whatIncludes: "stash",
        preReveal: true,
      },
      {
        name: "13. school art room after stash_found",
        state: makeState({
          area: "field",
          variables: { recess: true, stash_found: true },
        }),
        chapter: "Act 1",
        targetArea: "east-hall",
        whatIncludes: "Ms. Rowan",
        preReveal: true,
      },
      {
        name: "13b. school basement Caretaker Bramble after Ms. Rowan calmed",
        state: makeState({
          area: "east-hall",
          variables: { recess: true, stash_found: true, art_open: true },
          critters: { "art-teacher": "calm" },
        }),
        chapter: "Act 1",
        targetArea: "school-basement",
        whatIncludes: "Caretaker Bramble",
        preReveal: true,
      },
      {
        name: "13c. old cloverhollow mill after Caretaker Bramble calmed",
        state: makeState({
          area: "east-hall",
          variables: { recess: true, stash_found: true, art_open: true },
          critters: { "art-teacher": "calm", custodian: "calm" },
        }),
        chapter: "Act 1",
        targetArea: "mill-gearhouse",
        whatIncludes: "Old Cloverhollow Mill",
        preReveal: true,
      },
      {
        name: "13d-0. mill loft treasure chest after Millkeeper Bram calmed",
        state: makeState({
          area: "mill-loft",
          variables: { recess: true, stash_found: true, art_open: true, mill_gears_solved: true },
          critters: { "art-teacher": "calm", custodian: "calm", "mill-keeper": "calm" },
        }),
        chapter: "Act 1",
        targetArea: "mill-loft",
        whatIncludes: "Brass Mill Bell",
        preReveal: true,
      },
      {
        name: "13d. clover hills Chef Mateo after Ms. Rowan, Bramble & Bram calmed",
        state: makeState({
          area: "east-hall",
          variables: {
            recess: true,
            stash_found: true,
            art_open: true,
            mill_bell_keepsake: true,
          },
          critters: { "art-teacher": "calm", custodian: "calm", "mill-keeper": "calm" },
        }),
        chapter: "Act 1",
        targetArea: "hills",
        whatIncludes: "Chef Mateo",
        preReveal: true,
      },
      {
        name: "14. east road to bubblegum bay & sue",
        state: makeState({
          area: "plaza",
          variables: { bay_road_open: true },
        }),
        chapter: "Act 2",
        targetArea: "bay",
        whatIncludes: "Sue",
        preReveal: true,
      },
      {
        name: "15a. bay bluebird after sue joined",
        state: makeState({
          area: "bay",
          variables: { bay_road_open: true, sue_joined: true },
        }),
        chapter: "Act 2",
        targetArea: "bay",
        whatIncludes: "Bay Bluebird",
        preReveal: true,
      },
      {
        name: "15b. bay beach picnic / Ms. Coral after bluebird calmed",
        state: makeState({
          area: "bay",
          variables: { bay_road_open: true, sue_joined: true, bluebird_calmed: true },
        }),
        chapter: "Act 2",
        targetArea: "bay",
        whatIncludes: "Ms. Coral",
        preReveal: true,
      },
      {
        name: "15c. bay pirate treasure hunt after Ms. Coral calmed",
        state: makeState({
          area: "bay",
          variables: { bay_road_open: true, sue_joined: true, bluebird_calmed: true },
          critters: { lifeguard: "calm" },
        }),
        chapter: "Act 2",
        targetArea: "bay",
        whatIncludes: "bottle",
        preReveal: true,
      },
      {
        name: "15d. kelp cove Captain Anchor after treasure_found",
        state: makeState({
          area: "bay",
          variables: {
            bay_road_open: true,
            sue_joined: true,
            bluebird_calmed: true,
            treasure_found: true,
          },
          critters: { lifeguard: "calm" },
        }),
        chapter: "Act 2",
        targetArea: "kelp-cove",
        whatIncludes: "Captain Anchor",
        preReveal: true,
      },
      {
        name: "15e. starlight island seashell chime after Captain Anchor calmed",
        state: makeState({
          area: "bay",
          variables: {
            bay_road_open: true,
            sue_joined: true,
            bluebird_calmed: true,
            treasure_found: true,
          },
          critters: { lifeguard: "calm", "harbor-master": "calm" },
        }),
        chapter: "Act 2",
        targetArea: "island",
        whatIncludes: "Starlight Island",
        preReveal: true,
      },
      {
        name: "15f. sunken sea-glass grotto after island_shells_solved",
        state: makeState({
          area: "island",
          variables: {
            bay_road_open: true,
            sue_joined: true,
            bluebird_calmed: true,
            treasure_found: true,
            island_shells_solved: true,
          },
          critters: { lifeguard: "calm", "harbor-master": "calm" },
        }),
        chapter: "Act 2",
        targetArea: "grotto-entry",
        whatIncludes: "Sunken Sea-Glass Grotto",
        preReveal: true,
      },
      {
        name: "16a. cliffside trail lookout gull after bay_trail_open",
        state: makeState({
          area: "bay",
          variables: { bay_trail_open: true },
        }),
        chapter: "Act 2",
        targetArea: "trail",
        whatIncludes: "Lookout Gull",
        preReveal: true,
      },
      {
        name: "16b. north to pinecone pass after gull_calmed",
        state: makeState({
          area: "trail",
          variables: { bay_trail_open: true, gull_calmed: true },
        }),
        chapter: "Act 2",
        targetArea: "pass",
        whatIncludes: "Jordan",
        preReveal: true,
      },
      {
        name: "17a. meet jordan at pinecone pass",
        state: makeState({
          area: "pass",
          variables: { sue_joined: true, visited_pass: true },
        }),
        chapter: "Act 3",
        targetArea: "pass",
        whatIncludes: "Jordan",
        preReveal: true,
      },
      {
        name: "17b. calm hiker hamster at pinecone pass after jordan_joined",
        state: makeState({
          area: "pass",
          variables: { visited_pass: true, jordan_joined: true },
        }),
        chapter: "Act 3",
        targetArea: "pass",
        whatIncludes: "Hiker Hamster",
        preReveal: true,
      },
      {
        name: "18a. mountain lodge Mrs. Flurry after has_lantern",
        state: makeState({
          area: "pass",
          variables: { visited_pass: true, has_lantern: true },
        }),
        chapter: "Act 3",
        targetArea: "pass",
        whatIncludes: "Mrs. Flurry",
        preReveal: true,
      },
      {
        name: "18b. crystal cavern mural after Mrs. Flurry calmed",
        state: makeState({
          area: "pass",
          variables: { visited_pass: true, has_lantern: true },
          critters: { "lodge-keeper": "calm" },
        }),
        chapter: "Act 3",
        targetArea: "cavern",
        whatIncludes: "Crystal Cavern",
        preReveal: true,
      },
      {
        name: "18c. hall of UV prisms after cavern_bridge_lit",
        state: makeState({
          area: "cavern",
          variables: { visited_pass: true, has_lantern: true, cavern_bridge_lit: true },
          critters: { "lodge-keeper": "calm" },
        }),
        chapter: "Act 3",
        targetArea: "cavern-mirrors",
        whatIncludes: "UV Prisms",
        preReveal: true,
      },
      {
        name: "18c-2. Geode Heart Chamber treasure chest after Quartz Guardian calmed",
        state: makeState({
          area: "cavern-heart",
          variables: {
            visited_pass: true,
            has_lantern: true,
            cavern_bridge_lit: true,
            cavern_mirrors_solved: true,
            cavern_resonance_solved: true,
          },
          critters: { "lodge-keeper": "calm", "quartz-guardian": "calm" },
        }),
        chapter: "Act 3",
        targetArea: "cavern-heart",
        whatIncludes: "Prism Tuning Fork",
        preReveal: true,
      },
      {
        name: "18d. lantern clues at pinecone pass after Quartz Guardian calmed",
        state: makeState({
          area: "pass",
          variables: {
            visited_pass: true,
            has_lantern: true,
            cavern_bridge_lit: true,
            prism_tuning_fork: true,
          },
          critters: { "lodge-keeper": "calm", "quartz-guardian": "calm" },
        }),
        chapter: "Act 3",
        targetArea: "pass",
        whatIncludes: "blacklight lantern",
        preReveal: true,
      },
      {
        name: "19. whispering woods clubhouse",
        state: makeState({
          area: "pass",
          variables: { has_lantern: true, found_old_trail: true },
        }),
        chapter: "Act 3",
        targetArea: "woods",
        whatIncludes: "clubhouse",
        preReveal: true,
      },
      {
        name: "19b. starey owl in whispering woods after clubhouse_claimed",
        state: makeState({
          area: "woods",
          variables: { found_old_trail: true, clubhouse_claimed: true },
        }),
        chapter: "Act 3",
        targetArea: "woods",
        whatIncludes: "Starey Owl",
        preReveal: true,
      },
      {
        name: "19c. clubhouse fridge fix-up after Starey Owl calmed",
        state: makeState({
          area: "woods",
          variables: { found_old_trail: true, clubhouse_claimed: true },
          critters: { "moon-owl": "calm" },
        }),
        chapter: "Act 3",
        targetArea: "clubhouse",
        whatIncludes: "fridge",
        preReveal: true,
      },
      {
        name: "19d. clubhouse garden planting after fridge_fixed",
        state: makeState({
          area: "clubhouse",
          variables: { found_old_trail: true, clubhouse_claimed: true, fridge_fixed: true },
          critters: { "moon-owl": "calm" },
        }),
        chapter: "Act 3",
        targetArea: "clubhouse",
        whatIncludes: "strawberries",
        preReveal: true,
      },
      {
        name: "19e. ancient hollow Heartwood Crest after fridge & garden",
        state: makeState({
          area: "clubhouse",
          variables: {
            found_old_trail: true,
            clubhouse_claimed: true,
            fridge_fixed: true,
            garden_planted: true,
          },
          critters: { "moon-owl": "calm" },
        }),
        chapter: "Act 3",
        targetArea: "ancient-hollow",
        whatIncludes: "Heartwood Crest",
        preReveal: true,
      },
      {
        name: "20a. misty path 3-tool crossing after full Act 3 & Hollow completion",
        state: makeState({
          area: "clubhouse",
          variables: {
            found_old_trail: true,
            clubhouse_claimed: true,
            fridge_fixed: true,
            garden_planted: true,
            hollow_crest_awakened: true,
          },
          critters: { "moon-owl": "calm" },
        }),
        chapter: "Finale",
        targetArea: "mist",
        whatIncludes: "lantern, lasso, and flute",
        preReveal: true,
      },
      {
        name: "20b. misty path seal after found_mist_way",
        state: makeState({
          area: "mist",
          variables: { clubhouse_claimed: true, found_mist_way: true },
        }),
        chapter: "Finale",
        targetArea: "mist",
        whatIncludes: "unseal",
        preReveal: true,
      },
      {
        name: "20c. root labyrinth after seal_open (before starlight_nexus_cleared)",
        state: makeState({
          area: "mist",
          variables: { found_mist_way: true, seal_open: true },
        }),
        chapter: "Finale",
        targetArea: "root-entry",
        whatIncludes: "Root Labyrinth",
        preReveal: true,
      },
      {
        name: "21. enchanted forest after starlight_nexus_cleared",
        state: makeState({
          area: "mist",
          variables: { found_mist_way: true, seal_open: true, starlight_nexus_cleared: true },
        }),
        chapter: "Finale",
        targetArea: "enchanted",
        whatIncludes: "Ancient Tree",
        preReveal: true,
      },
      {
        name: "22. ancient tree hooded kid after heard_wish",
        state: makeState({
          area: "enchanted",
          variables: { seal_open: true, heard_wish: true },
        }),
        chapter: "Finale",
        targetArea: "enchanted",
        whatIncludes: "purple hood",
        preReveal: true,
      },
      {
        name: "23. sanctuary jubilee after milo_revealed",
        state: makeState({
          area: "enchanted",
          variables: { heard_wish: true, milo_revealed: true },
        }),
        chapter: "Celebration",
        targetArea: "sanctuary",
        whatIncludes: "Wildlife Sanctuary",
        preReveal: false,
      },
      {
        name: "24. post-finale star gem hunt",
        state: makeState({
          area: "park",
          variables: { festival_toast_done: true, has_lantern: true },
        }),
        chapter: "Post-Finale",
        targetArea: "park",
        whatIncludes: "blacklight lantern",
        preReveal: false,
      },
      {
        name: "25. grandpa barnaby after all 7 star gems",
        state: makeState({
          area: "plaza",
          variables: { festival_toast_done: true, ...allGems },
        }),
        chapter: "Post-Finale",
        targetArea: "cafe",
        whatIncludes: "Grandpa Barnaby",
        preReveal: false,
      },
      {
        name: "26. 100% cloverhollow complete",
        state: makeState({
          area: "cafe",
          variables: { festival_toast_done: true, gem_reward_all: true, ...allGems },
        }),
        chapter: "Complete",
        targetArea: "cafe",
        whatIncludes: "Star Gem",
        preReveal: false,
        complete: true,
      },
      {
        name: "27a. morning epilogue via awake",
        state: makeState({
          area: "bedroom",
          variables: { awake: true, dreaming: false },
        }),
        chapter: "Epilogue",
        targetArea: "kitchen",
        whatIncludes: "Milo",
        preReveal: false,
      },
      {
        name: "27b. morning epilogue via finale state",
        state: makeState({
          area: "kitchen",
          finale: "morning",
        }),
        chapter: "Epilogue",
        targetArea: "kitchen",
        whatIncludes: "Milo",
        preReveal: false,
      },
    ];

    for (const stage of stages) {
      const beforeHash = stableHash(stage.state);
      const hint = resolveStoryHint(world, stage.state);
      const afterHash = stableHash(stage.state);

      expect(afterHash, `${stage.name} must not mutate state`).toBe(beforeHash);
      expect(hint.chapter, stage.name).toBe(stage.chapter);
      expect(hint.targetArea, stage.name).toBe(stage.targetArea);
      expect(hint.objective.length, stage.name).toBeGreaterThan(0);
      expect(hint.whereNext.length, stage.name).toBeGreaterThan(0);
      expect(hint.whatToDo, stage.name).toContain(stage.whatIncludes);
      expect(hint.maddieLine.length, stage.name).toBeGreaterThan(0);
      expect(hint.complete, stage.name).toBe(stage.complete === true);
      expect(hint.routeNames.length, stage.name).toBe(hint.route.length);

      if (stage.preReveal) {
        assertNoMiloLeak(hint, stage.name);
      }
    }
  });

  it(
    "formats whereNext for here, door, long route, transit, unreachable, and complete",
    () => {
    // 1. here
    const hereHint = resolveStoryHint(
      world,
      makeState({ area: "plaza", variables: { ate_breakfast: true } }),
    );
    expect(hereHint.via).toBe("here");
    expect(hereHint.whereNext).toBe("Right here in Town plaza");
    expect(hereHint.route).toEqual(["plaza"]);
    expect(hereHint.routeNames).toEqual(["Town plaza"]);

    // 2. single-hop door (bedroom -> kitchen)
    const singleHop = resolveStoryHint(world, makeState({ area: "bedroom" }));
    expect(singleHop.via).toBe("door");
    expect(singleHop.whereNext).toBe("Head to Kitchen");
    expect(singleHop.route).toEqual(["bedroom", "kitchen"]);
    expect(singleHop.routeNames).toEqual(["Fae's bedroom", "Kitchen"]);

    // 3. multi-hop door (plaza -> lane -> crossing -> boardwalk -> bay = 4 hops, not compacted)
    const fourHops = resolveStoryHint(
      world,
      makeState({ area: "plaza", variables: { bay_road_open: true } }),
    );
    expect(fourHops.via).toBe("door");
    expect(fourHops.route).toEqual(["plaza", "lane", "crossing", "boardwalk", "bay"]);
    expect(fourHops.whereNext).toBe(
      "Head to Sunberry Lane → Willowbrook Crossing → Salt-Marsh Boardwalk → Bubblegum Bay",
    );

    // 4. compacted long door route (> 4 hops: bedroom -> ... -> bay = 6 hops)
    const sixHops = resolveStoryHint(
      world,
      makeState({ area: "bedroom", variables: { bay_road_open: true } }),
    );
    expect(sixHops.via).toBe("door");
    expect(sixHops.route).toEqual([
      "bedroom",
      "kitchen",
      "plaza",
      "lane",
      "crossing",
      "boardwalk",
      "bay",
    ]);
    expect(sixHops.whereNext).toBe("Head to Kitchen → Town plaza → … → Bubblegum Bay");

    // 5. Star-Line Bus transit (1 hop: plaza -> bay)
    const busSingle = resolveStoryHint(
      world,
      makeState({ area: "plaza", variables: { bay_road_open: true, visited_bay: true } }),
    );
    expect(busSingle.via).toBe("transit");
    expect(busSingle.whereNext).toBe("Take the Star-Line Bus to Bubblegum Bay");

    // 6. Star-Line Bus transit followed by additional hops (plaza -> pass -> woods)
    const busMulti = resolveStoryHint(
      world,
      makeState({
        area: "plaza",
        variables: { rode_bus: true, has_lantern: true, found_old_trail: true },
      }),
    );
    expect(busMulti.via).toBe("transit");
    expect(busMulti.route).toEqual(["plaza", "pass", "woods"]);
    expect(busMulti.whereNext).toBe(
      "Take the Star-Line Bus to Pinecone Pass → The Whispering Woods",
    );

    // 7. Ski Lift transit (summit -> pass)
    const liftHint = resolveStoryHint(
      world,
      makeState({
        area: "summit",
        variables: { visited_pass: true },
        critters: { "lodge-keeper": "calm" },
      }),
    );
    expect(liftHint.via).toBe("transit");
    expect(liftHint.whereNext).toBe("Ride the Ski Lift to Pinecone Pass");

    // Direct formatWhereNext test for uphill ski-lift trigger
    const uphillLiftEdge: WayfinderEdge = {
      from: "pass",
      to: "summit",
      point: { x: 0, y: 0 },
      kind: "transit",
      triggerId: "ski-lift",
      label: "Alpine Summit Overlook",
    };
    expect(
      formatWhereNext(
        world,
        { area: "pass" },
        { complete: false, via: "transit", path: ["pass", "summit"], targetArea: "summit" },
        uphillLiftEdge,
      ),
    ).toBe("Ride the Ski Lift to Alpine Summit Overlook");

    // 8. Rowboat transit (island -> bay)
    const boatHint = resolveStoryHint(
      world,
      makeState({ area: "island", variables: { club_open: true, sue_joined: true } }),
    );
    expect(boatHint.via).toBe("transit");
    expect(boatHint.whereNext).toBe("Take the Rowboat to Bubblegum Bay");

    // Direct formatWhereNext test for outbound bay-boats trigger + compacted long transit route
    const outboundBoatEdge: WayfinderEdge = {
      from: "bay",
      to: "island",
      point: { x: 0, y: 0 },
      kind: "transit",
      triggerId: "bay-boats",
      label: "Starlight Island",
    };
    expect(
      formatWhereNext(
        world,
        { area: "bay" },
        { complete: false, via: "transit", path: ["bay", "island"], targetArea: "island" },
        outboundBoatEdge,
      ),
    ).toBe("Take the Rowboat to Starlight Island");

    const longBusEdge: WayfinderEdge = {
      from: "plaza",
      to: "bay",
      point: { x: 0, y: 0 },
      kind: "transit",
      triggerId: "bus-stop:bay",
      label: "Bubblegum Bay",
    };
    expect(
      formatWhereNext(
        world,
        { area: "plaza" },
        {
          complete: false,
          via: "transit",
          path: ["plaza", "bay", "trail", "pass", "woods", "clubhouse"],
          targetArea: "clubhouse",
        },
        longBusEdge,
      ),
    ).toBe("Take the Star-Line Bus to Bubblegum Bay → Cliffside Trail → … → Clubhouse");

    // Generic transit fallback
    const genericTransitEdge: WayfinderEdge = {
      from: "plaza",
      to: "bay",
      point: { x: 0, y: 0 },
      kind: "transit",
      triggerId: "star-ferry",
      label: "Bubblegum Bay",
    };
    expect(
      formatWhereNext(
        world,
        { area: "plaza" },
        { complete: false, via: "transit", path: ["plaza", "bay"], targetArea: "bay" },
        genericTransitEdge,
      ),
    ).toBe("Take transit to Bubblegum Bay");

    // 9. unreachable (trapped in school without hall_pass while objective is plaza)
    const unreachableHint = resolveStoryHint(
      world,
      makeState({ area: "school", variables: { ate_breakfast: true } }),
    );
    expect(unreachableHint.via).toBe("unreachable");
    expect(unreachableHint.reachable).toBe(false);
    expect(unreachableHint.whereNext).toBe("Head toward Town plaza");

    // 10. complete
    const allGems: Record<string, boolean> = Object.fromEntries(
      STAR_GEM_VARIABLES.map((gem) => [gem, true]),
    );
    const completeHint = resolveStoryHint(
      world,
      makeState({
        area: "cafe",
        variables: { festival_toast_done: true, gem_reward_all: true, ...allGems },
      }),
    );
    expect(completeHint.via).toBe("complete");
    expect(completeHint.complete).toBe(true);
    expect(completeHint.whereNext).toBe("Cloverhollow is calm — explore anywhere you like!");
  });

  it("sets Maddie hint duration to 5500ms for comfortable WHERE + TRY reading", () => {
    expect(MADDIE_HINT_DURATION_MS).toBe(5500);
  });
});
