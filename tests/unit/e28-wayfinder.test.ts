import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, type State } from "../../src/core";
import { startBattle } from "../../src/core/battle";
import { setInkVariables } from "../../src/core/ink";
import {
  areaWayfinderEdges,
  findAreaRoute,
  polygonCentroid,
  resolveWayfinder,
  resolveWayfinderObjective,
} from "../../src/core/wayfinder";
import { STAR_GEM_VARIABLES } from "../../src/core/journal-progress";
import {
  gamepadFrame,
  GamepadInput,
  gamepadWayfinderPressed,
  type StandardGamepad,
} from "../../src/platform/gamepad";
import type { PreferenceAdapter } from "../../src/platform/preference-store";
import {
  WAYFINDER_PREF_KEY,
  createWayfinderPrefController,
  parseWayfinderPref,
  serializeWayfinderPref,
  type WayfinderPreference,
} from "../../src/platform/wayfinder-pref";
import {
  GUIDING_BUTTERFLY_DURATION_MS,
  GUIDING_BUTTERFLY_MAX_REACH,
  GUIDING_BUTTERFLY_REDUCED_REACH,
  computeButterflyDestination,
  sampleGuidingButterfly,
  type GuidingButterflyFlight,
} from "../../src/render/guiding-butterfly";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
  type ShortcutJournalControl,
} from "../../src/shell/input-shortcuts";
import { hudHintKeys } from "../../src/ui/hud-hints";
import { bindOptionsCallbacks, defaultOptionsCallbacks } from "../../src/ui/journal-options";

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
  const ink = options?.variables !== undefined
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

describe("e28 wayfinder — geometry, area graph, and BFS routing", () => {
  it("computes polygonCentroid accurately and handles empty polygons", () => {
    expect(polygonCentroid([])).toEqual({ x: 0, y: 0 });
    expect(polygonCentroid([[100, 200]])).toEqual({ x: 100, y: 200 });
    expect(
      polygonCentroid([
        [0, 0],
        [100, 0],
        [100, 60],
        [0, 60],
      ]),
    ).toEqual({ x: 50, y: 30 });
  });

  it("lists unlocked door triggers in order and omits locked doors and missing targets", () => {
    const freshPlaza = makeState({ area: "plaza" });
    const freshEdges = areaWayfinderEdges(world, freshPlaza, "plaza");
    const freshTargets = freshEdges.map((edge) => edge.to);

    expect(freshTargets).toEqual([
      "kitchen", "park", "school", "cafe", "market", "parlor", "playground",
    ]);
    expect(freshTargets).not.toContain("lane");
    expect(freshTargets).not.toContain("arcade");
    expect(freshTargets).not.toContain("bay");
    expect(freshTargets).not.toContain("pass");
    expect(freshEdges.every((edge) => edge.kind === "door")).toBe(true);

    const openPlaza = makeState({
      area: "plaza",
      variables: { club_open: true, bay_road_open: true },
    });
    const openTargets = areaWayfinderEdges(world, openPlaza, "plaza").map((edge) => edge.to);
    expect(openTargets).toEqual([
      "kitchen",
      "park",
      "school",
      "lane",
      "arcade",
      "cafe",
      "market",
      "parlor",
      "playground",
    ]);
  });

  it("gates Star-Line Bus, Ski Lift, and Rowboat transit edges on story progress", () => {
    const plazaBusLocked = areaWayfinderEdges(world, makeState({ area: "plaza" }), "plaza")
      .filter((edge) => edge.kind === "transit");
    expect(plazaBusLocked).toEqual([]);

    const plazaBusOpen = areaWayfinderEdges(
      world,
      makeState({ area: "plaza", variables: { visited_bay: true, rode_bus: true } }),
      "plaza",
    ).filter((edge) => edge.kind === "transit");
    expect(plazaBusOpen.map((edge) => edge.to)).toEqual(["bay", "pass"]);
    expect(plazaBusOpen[0]?.point).toEqual(
      world.areas.plaza?.npcs.find((npc) => npc.id === "bus-stop")?.point,
    );

    const passLocked = areaWayfinderEdges(world, makeState({ area: "pass" }), "pass")
      .filter((edge) => edge.kind === "transit");
    expect(passLocked.map((edge) => edge.to)).toEqual(["plaza"]);

    const passUnlocked = areaWayfinderEdges(
      world,
      makeState({
        area: "pass",
        variables: { sue_joined: true },
        critters: { "lodge-keeper": "calm" },
      }),
      "pass",
    ).filter((edge) => edge.kind === "transit");
    expect(passUnlocked.map((edge) => edge.to)).toEqual(["plaza", "bay", "summit"]);

    const bayLocked = areaWayfinderEdges(world, makeState({ area: "bay" }), "bay")
      .filter((edge) => edge.kind === "transit");
    expect(bayLocked.map((edge) => edge.to)).toEqual(["plaza"]);

    const bayUnlocked = areaWayfinderEdges(
      world,
      makeState({ area: "bay", variables: { sue_joined: true, visited_pass: true } }),
      "bay",
    ).filter((edge) => edge.kind === "transit");
    expect(bayUnlocked.map((edge) => edge.to)).toEqual(["plaza", "pass", "island"]);

    const summitBack = areaWayfinderEdges(world, makeState({ area: "summit" }), "summit");
    expect(summitBack.map((edge) => ({ to: edge.to, kind: edge.kind }))).toEqual([
      { to: "pass", kind: "transit" },
    ]);

    const islandBack = areaWayfinderEdges(world, makeState({ area: "island" }), "island");
    expect(islandBack.map((edge) => ({ to: edge.to, kind: edge.kind }))).toEqual([
      { to: "bay", kind: "transit" },
    ]);
  });

  it("finds deterministic shortest BFS routes and returns null when unreachable", () => {
    const start = makeState({ area: "bedroom" });
    expect(findAreaRoute(world, start, "bedroom", "bedroom")).toEqual({
      path: ["bedroom"],
      firstEdge: null,
    });

    const toPlaza = findAreaRoute(world, start, "bedroom", "plaza");
    expect(toPlaza?.path).toEqual(["bedroom", "kitchen", "plaza"]);
    expect(toPlaza?.firstEdge?.to).toBe("kitchen");
    expect(toPlaza?.firstEdge?.kind).toBe("door");

    // Truly locked destinations are unreachable (return null).
    const freshPlaza = makeState({ area: "plaza" });
    expect(findAreaRoute(world, freshPlaza, "plaza", "arcade")).toBeNull();
    expect(findAreaRoute(world, freshPlaza, "plaza", "summit")).toBeNull();
    expect(findAreaRoute(world, freshPlaza, "plaza", "island")).toBeNull();
    expect(findAreaRoute(world, freshPlaza, "plaza", "enchanted")).toBeNull();
    expect(findAreaRoute(world, freshPlaza, "plaza", "nowhere")).toBeNull();
    expect(findAreaRoute(world, makeState({ area: "school" }), "school", "plaza")).toBeNull();

    // Before bay_road_open (and with hills -> woods -> pass closed), bay is unreachable from plaza.
    expect(findAreaRoute(world, freshPlaza, "plaza", "bay")).toBeNull();
    expect(
      findAreaRoute(
        world,
        makeState({ area: "plaza", variables: { club_open: true } }),
        "plaza",
        "bay",
      ),
    ).toBeNull();

    // Once bay_road_open is true (but bay not yet visited), route goes on foot along the east road.
    const onFoot = findAreaRoute(
      world,
      makeState({ area: "plaza", variables: { bay_road_open: true } }),
      "plaza",
      "bay",
    );
    expect(onFoot?.path).toEqual(["plaza", "lane", "crossing", "boardwalk", "bay"]);
    expect(onFoot?.firstEdge?.kind).toBe("door");

    // Once visited_bay is true, Star-Line Bus gives a 1-hop transit shortcut.
    const byBus = findAreaRoute(
      world,
      makeState({ area: "plaza", variables: { bay_road_open: true, visited_bay: true } }),
      "plaza",
      "bay",
    );
    expect(byBus?.path).toEqual(["plaza", "bay"]);
    expect(byBus?.firstEdge?.kind).toBe("transit");
  });
});

function expectAnchor(
  areaId: string,
  kind: "npc" | "interactable" | "critter" | "glow",
  id: string,
): { x: number; y: number } {
  const area = world.areas[areaId];
  if (area === undefined) throw new Error(`Missing area ${areaId}`);
  const found =
    kind === "npc"
      ? area.npcs.find((item) => item.id === id)
      : kind === "interactable"
        ? area.interactables.find((item) => item.id === id)
        : kind === "critter"
          ? area.critters.find((item) => item.id === id) ??
            area.recurring?.dens.find((item) => item.kinds.includes(id))
          : area.glows.find((item) => item.id === id);
  if (found === undefined) throw new Error(`Missing ${kind} ${areaId}.${id}`);
  return found.point;
}

describe("e28 wayfinder — story progression, secrecy, gems, and resolveWayfinder", () => {
  it("tracks every main story chapter from new-game through celebration and epilogue", () => {
    const allGems: Record<string, boolean> = Object.fromEntries(
      STAR_GEM_VARIABLES.map((gem) => [gem, true]),
    );

    const chapters: {
      name: string;
      state: State;
      area: string;
      point: { x: number; y: number };
      hintIncludes: string;
      preReveal: boolean;
    }[] = [
      {
        name: "bedroom morning",
        state: makeState({ area: "bedroom" }),
        area: "kitchen",
        point: expectAnchor("kitchen", "npc", "mom"),
        hintIncludes: "pancakes downstairs",
        preReveal: true,
      },
      {
        name: "kitchen breakfast",
        state: makeState({ area: "kitchen" }),
        area: "kitchen",
        point: expectAnchor("kitchen", "npc", "mom"),
        hintIncludes: "breakfast with Mom",
        preReveal: true,
      },
      {
        name: "plaza fountain after breakfast",
        state: makeState({ area: "kitchen", variables: { ate_breakfast: true } }),
        area: "plaza",
        point: expectAnchor("plaza", "critter", "fountain-frog"),
        hintIncludes: "fizzing pink fountain",
        preReveal: true,
      },
      {
        name: "school hallway after fountain frog calmed",
        state: makeState({
          area: "plaza",
          variables: { ate_breakfast: true },
          critters: { "fountain-frog": "calm" },
        }),
        area: "school",
        point: expectAnchor("school", "npc", "nurse"),
        hintIncludes: "school hallway",
        preReveal: true,
      },
      {
        name: "plaza raccoon after hall pass",
        state: makeState({
          area: "school",
          variables: { ate_breakfast: true, hall_pass: true },
          critters: { "fountain-frog": "calm" },
        }),
        area: "plaza",
        point: expectAnchor("plaza", "critter", "school-raccoon"),
        hintIncludes: "chattering raccoon",
        preReveal: true,
      },
      {
        name: "park tree house after knows_password",
        state: makeState({
          area: "plaza",
          variables: { ate_breakfast: true, hall_pass: true, knows_password: true },
        }),
        area: "park",
        point: expectAnchor("park", "interactable", "tree-house"),
        hintIncludes: "secret password",
        preReveal: true,
      },
      {
        name: "plaza arcade after club_open",
        state: makeState({
          area: "park",
          variables: { club_open: true },
        }),
        area: "arcade",
        point: expectAnchor("arcade", "critter", "arcade-keeper"),
        hintIncludes: "plaza arcade",
        preReveal: true,
      },
      {
        name: "school megaphone after arcade-keeper calmed (before principal)",
        state: makeState({
          area: "arcade",
          variables: { club_open: true },
          critters: { "arcade-keeper": "calm" },
        }),
        area: "school",
        point: expectAnchor("school", "interactable", "megaphone"),
        hintIncludes: "megaphone",
        preReveal: true,
      },
      {
        name: "principal critter once principal_out",
        state: makeState({
          area: "school",
          variables: { club_open: true, principal_out: true },
          critters: { "arcade-keeper": "calm" },
        }),
        area: "school",
        point: expectAnchor("school", "critter", "principal"),
        hintIncludes: "Principal Mr. Bell",
        preReveal: true,
      },
      {
        name: "back to Ms. Maple after arcade-keeper and principal calmed",
        state: makeState({
          area: "school",
          variables: { club_open: true },
          critters: { "arcade-keeper": "calm", principal: "calm" },
        }),
        area: "school",
        point: expectAnchor("school", "npc", "teacher"),
        hintIncludes: "Ms. Maple",
        preReveal: true,
      },
      {
        name: "classroom story time",
        state: makeState({
          area: "school",
          variables: { story_time: true },
        }),
        area: "classroom",
        point: expectAnchor("classroom", "npc", "teacher"),
        hintIncludes: "Ms. Maple",
        preReveal: true,
      },
      {
        name: "gym Coach Ash before gym_quest",
        state: makeState({
          area: "east-hall",
          variables: { story_time: true, pe_time: true },
        }),
        area: "gym",
        point: expectAnchor("gym", "npc", "coach"),
        hintIncludes: "Coach Ash",
        preReveal: true,
      },
      {
        name: "gym pup during gym_quest while uncalmed",
        state: makeState({
          area: "gym",
          variables: { pe_time: true, gym_quest: true },
        }),
        area: "gym",
        point: expectAnchor("gym", "critter", "gym-pup"),
        hintIncludes: "Coach Ash",
        preReveal: true,
      },
      {
        name: "gym Coach Ash after gym-pup calmed",
        state: makeState({
          area: "gym",
          variables: { pe_time: true, gym_quest: true },
          critters: { "gym-pup": "calm" },
        }),
        area: "gym",
        point: expectAnchor("gym", "npc", "coach"),
        hintIncludes: "Coach Ash",
        preReveal: true,
      },
      {
        name: "music room bird while uncalmed",
        state: makeState({
          area: "east-hall",
          variables: { pe_time: true, coach_thanked: true, music_time: true },
        }),
        area: "music",
        point: expectAnchor("music", "critter", "music-bird"),
        hintIncludes: "Ms. Willow",
        preReveal: true,
      },
      {
        name: "music room teacher after music-bird calmed",
        state: makeState({
          area: "music",
          variables: { pe_time: true, coach_thanked: true, music_time: true },
          critters: { "music-bird": "calm" },
        }),
        area: "music",
        point: expectAnchor("music", "npc", "music-teacher"),
        hintIncludes: "Ms. Willow",
        preReveal: true,
      },
      {
        name: "playing field stash on recess",
        state: makeState({
          area: "gym",
          variables: { has_flute: true, coach_thanked: true, recess: true },
        }),
        area: "field",
        point: expectAnchor("field", "interactable", "stash"),
        hintIncludes: "playing field",
        preReveal: true,
      },
      {
        name: "east hall art room door after stash_found",
        state: makeState({
          area: "field",
          variables: { recess: true, stash_found: true },
        }),
        area: "east-hall",
        point: expectAnchor("east-hall", "interactable", "art-room"),
        hintIncludes: "art room",
        preReveal: true,
      },
      {
        name: "east hall Ms. Rowan once art_teacher_out",
        state: makeState({
          area: "east-hall",
          variables: { recess: true, stash_found: true, art_teacher_out: true },
        }),
        area: "east-hall",
        point: expectAnchor("east-hall", "critter", "art-teacher"),
        hintIncludes: "Ms. Rowan",
        preReveal: true,
      },
      {
        name: "school basement Caretaker Bramble after Ms. Rowan calmed",
        state: makeState({
          area: "east-hall",
          variables: { recess: true, stash_found: true, art_open: true },
          critters: { "art-teacher": "calm" },
        }),
        area: "school-basement",
        point: expectAnchor("school-basement", "critter", "custodian"),
        hintIncludes: "Caretaker Bramble",
        preReveal: true,
      },
      {
        name: "old cloverhollow mill gearhouse after Caretaker Bramble calmed",
        state: makeState({
          area: "east-hall",
          variables: { recess: true, stash_found: true, art_open: true },
          critters: { "art-teacher": "calm", custodian: "calm" },
        }),
        area: "mill-gearhouse",
        point: expectAnchor("mill-gearhouse", "interactable", "gearhouse-gears"),
        hintIncludes: "Old Cloverhollow Mill",
        preReveal: true,
      },
      {
        name: "old mill bell loft once mill_gears_solved",
        state: makeState({
          area: "mill-gearhouse",
          variables: { art_open: true, mill_gears_solved: true },
          critters: { "art-teacher": "calm", custodian: "calm" },
        }),
        area: "mill-loft",
        point: expectAnchor("mill-loft", "critter", "mill-keeper"),
        hintIncludes: "Millkeeper Bram",
        preReveal: true,
      },
      {
        name: "old mill bell loft treasure chest after Bram calmed (before bell keepsake)",
        state: makeState({
          area: "mill-loft",
          variables: { art_open: true, mill_gears_solved: true },
          critters: { "art-teacher": "calm", custodian: "calm", "mill-keeper": "calm" },
        }),
        area: "mill-loft",
        point: expectAnchor("mill-loft", "interactable", "mill-brass-bell"),
        hintIncludes: "Brass Mill Bell",
        preReveal: true,
      },
      {
        name: "clover hills taco flyer after Ms. Rowan, Bramble & Bram calmed",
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
        area: "hills",
        point: expectAnchor("hills", "interactable", "taco-flyer"),
        hintIncludes: "Chef Mateo",
        preReveal: true,
      },
      {
        name: "clover hills Chef Mateo once taco_chef_out",
        state: makeState({
          area: "hills",
          variables: { art_open: true, mill_bell_keepsake: true, taco_chef_out: true },
          critters: { "art-teacher": "calm", custodian: "calm", "mill-keeper": "calm" },
        }),
        area: "hills",
        point: expectAnchor("hills", "critter", "taco-chef"),
        hintIncludes: "Chef Mateo",
        preReveal: true,
      },
      {
        name: "east road to Bubblegum Bay and Sue after bay_road_open",
        state: makeState({
          area: "plaza",
          variables: { bay_road_open: true },
        }),
        area: "bay",
        point: expectAnchor("bay", "npc", "sue"),
        hintIncludes: "Bubblegum Bay",
        preReveal: true,
      },
      {
        name: "bay bluebird after sue_joined (before bluebird_calmed)",
        state: makeState({
          area: "bay",
          variables: { bay_road_open: true, sue_joined: true },
        }),
        area: "bay",
        point: expectAnchor("bay", "interactable", "shells"),
        hintIncludes: "fizzy bluebird",
        preReveal: true,
      },
      {
        name: "bay picnic / Ms. Coral after bluebird_calmed",
        state: makeState({
          area: "bay",
          variables: { bay_road_open: true, sue_joined: true, bluebird_calmed: true },
        }),
        area: "bay",
        point: expectAnchor("bay", "interactable", "picnic"),
        hintIncludes: "Ms. Coral",
        preReveal: true,
      },
      {
        name: "bay lifeguard critter once lifeguard_back",
        state: makeState({
          area: "bay",
          variables: {
            bay_road_open: true,
            sue_joined: true,
            bluebird_calmed: true,
            lifeguard_back: true,
          },
        }),
        area: "bay",
        point: expectAnchor("bay", "critter", "lifeguard"),
        hintIncludes: "Ms. Coral",
        preReveal: true,
      },
      {
        name: "bay dock bottle treasure hunt after lifeguard calmed",
        state: makeState({
          area: "bay",
          variables: { bay_road_open: true, sue_joined: true, bluebird_calmed: true },
          critters: { lifeguard: "calm" },
        }),
        area: "bay",
        point: expectAnchor("bay", "interactable", "dock-end"),
        hintIncludes: "bottle",
        preReveal: true,
      },
      {
        name: "bay palms dig once has_map is set",
        state: makeState({
          area: "bay",
          variables: {
            bay_road_open: true,
            sue_joined: true,
            bluebird_calmed: true,
            has_map: true,
          },
          critters: { lifeguard: "calm" },
        }),
        area: "bay",
        point: expectAnchor("bay", "interactable", "palms"),
        hintIncludes: "pirate treasure",
        preReveal: true,
      },
      {
        name: "Whispering Kelp Cove Captain Anchor after treasure_found",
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
        area: "kelp-cove",
        point: expectAnchor("kelp-cove", "critter", "harbor-master"),
        hintIncludes: "Captain Anchor",
        preReveal: true,
      },
      {
        name: "Starlight Island shells after Captain Anchor calmed",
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
        area: "island",
        point: expectAnchor("island", "interactable", "island-shells"),
        hintIncludes: "Starlight Island",
        preReveal: true,
      },
      {
        name: "Sunken Sea-Glass Grotto entry after island_shells_solved",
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
        area: "grotto-entry",
        point: expectAnchor("grotto-entry", "interactable", "grotto-entry-tablet"),
        hintIncludes: "Sea-Glass Grotto",
        preReveal: true,
      },
      {
        name: "Pearl Chorus Sanctuary Sculptor Marina once grotto_vault_solved",
        state: makeState({
          area: "grotto-vault",
          variables: {
            sue_joined: true,
            bluebird_calmed: true,
            treasure_found: true,
            island_shells_solved: true,
            grotto_entry_solved: true,
            grotto_vault_solved: true,
          },
          critters: { lifeguard: "calm", "harbor-master": "calm" },
        }),
        area: "grotto-heart",
        point: expectAnchor("grotto-heart", "critter", "glass-sculptor"),
        hintIncludes: "Sculptor Marina",
        preReveal: true,
      },
      {
        name: "Pearl Chorus Sanctuary treasure chest after Marina calmed (before pearl)",
        state: makeState({
          area: "grotto-heart",
          variables: {
            sue_joined: true,
            bluebird_calmed: true,
            treasure_found: true,
            island_shells_solved: true,
            grotto_entry_solved: true,
            grotto_vault_solved: true,
          },
          critters: { lifeguard: "calm", "harbor-master": "calm", "glass-sculptor": "calm" },
        }),
        area: "grotto-heart",
        point: expectAnchor("grotto-heart", "interactable", "sea-glass-chorus-pearl"),
        hintIncludes: "Sea-Glass Chorus Pearl",
        preReveal: true,
      },
      {
        name: "Cliffside Trail Lookout Gull after bay_trail_open",
        state: makeState({
          area: "bay",
          variables: { bay_trail_open: true },
        }),
        area: "trail",
        point: expectAnchor("trail", "critter", "gull"),
        hintIncludes: "Lookout Gull",
        preReveal: true,
      },
      {
        name: "north to Pinecone Pass after gull_calmed",
        state: makeState({
          area: "trail",
          variables: { bay_trail_open: true, gull_calmed: true },
        }),
        area: "pass",
        point: expectAnchor("pass", "npc", "jordan"),
        hintIncludes: "Pinecone Pass",
        preReveal: true,
      },
      {
        name: "meet Jordan after visited_pass",
        state: makeState({
          area: "pass",
          variables: { sue_joined: true, visited_pass: true },
        }),
        area: "pass",
        point: expectAnchor("pass", "npc", "jordan"),
        hintIncludes: "team up with Jordan",
        preReveal: true,
      },
      {
        name: "calm Hiker Hamster after jordan_joined",
        state: makeState({
          area: "pass",
          variables: { visited_pass: true, jordan_joined: true },
        }),
        area: "pass",
        point: expectAnchor("pass", "critter", "hamster"),
        hintIncludes: "Hiker Hamster",
        preReveal: true,
      },
      {
        name: "mountain lodge door after has_lantern (before Mrs. Flurry calmed)",
        state: makeState({
          area: "pass",
          variables: { visited_pass: true, has_lantern: true },
        }),
        area: "pass",
        point: expectAnchor("pass", "interactable", "lodge-door"),
        hintIncludes: "Mountain Lodge",
        preReveal: true,
      },
      {
        name: "mountain lodge Mrs. Flurry once keeper_back",
        state: makeState({
          area: "pass",
          variables: { visited_pass: true, has_lantern: true, keeper_back: true },
        }),
        area: "pass",
        point: expectAnchor("pass", "critter", "lodge-keeper"),
        hintIncludes: "Mrs. Flurry",
        preReveal: true,
      },
      {
        name: "Crystal Cavern glowing mural after lodge-keeper calmed",
        state: makeState({
          area: "pass",
          variables: { visited_pass: true, has_lantern: true },
          critters: { "lodge-keeper": "calm" },
        }),
        area: "cavern",
        point: expectAnchor("cavern", "glow", "cavern-mural-glow"),
        hintIncludes: "Crystal Cavern",
        preReveal: true,
      },
      {
        name: "Hall of UV Prisms after cavern_bridge_lit (before Quartz Guardian)",
        state: makeState({
          area: "cavern",
          variables: { visited_pass: true, has_lantern: true, cavern_bridge_lit: true },
          critters: { "lodge-keeper": "calm" },
        }),
        area: "cavern-mirrors",
        point: expectAnchor("cavern-mirrors", "interactable", "cavern-mirrors-tablet"),
        hintIncludes: "UV Prisms",
        preReveal: true,
      },
      {
        name: "Geode Heart Chamber Quartz Guardian once cavern_resonance_solved",
        state: makeState({
          area: "cavern-resonance",
          variables: {
            visited_pass: true,
            has_lantern: true,
            cavern_bridge_lit: true,
            cavern_mirrors_solved: true,
            cavern_resonance_solved: true,
          },
          critters: { "lodge-keeper": "calm" },
        }),
        area: "cavern-heart",
        point: expectAnchor("cavern-heart", "critter", "quartz-guardian"),
        hintIncludes: "Quartz Guardian Stag",
        preReveal: true,
      },
      {
        name: "Geode Heart Chamber treasure chest after Quartz Guardian calmed (before fork)",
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
        area: "cavern-heart",
        point: expectAnchor("cavern-heart", "interactable", "prism-tuning-fork"),
        hintIncludes: "Prism Tuning Fork",
        preReveal: true,
      },
      {
        name: "lantern clues at pass after lodge-keeper, cavern mural & Quartz Guardian",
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
        area: "pass",
        point: expectAnchor("pass", "glow", "old-trail-marker"),
        hintIncludes: "blacklight lantern",
        preReveal: true,
      },
      {
        name: "whispering woods clubhouse after found_old_trail",
        state: makeState({
          area: "pass",
          variables: { has_lantern: true, found_old_trail: true },
        }),
        area: "woods",
        point: expectAnchor("woods", "interactable", "clubhouse"),
        hintIncludes: "Whispering Woods",
        preReveal: true,
      },
      {
        name: "whispering woods moon perch after clubhouse_claimed (before Starey Owl)",
        state: makeState({
          area: "woods",
          variables: { found_old_trail: true, clubhouse_claimed: true },
        }),
        area: "woods",
        point: expectAnchor("woods", "interactable", "moon-perch"),
        hintIncludes: "moon perch",
        preReveal: true,
      },
      {
        name: "whispering woods Starey Owl once moon_owl_out",
        state: makeState({
          area: "woods",
          variables: { found_old_trail: true, clubhouse_claimed: true, moon_owl_out: true },
        }),
        area: "woods",
        point: expectAnchor("woods", "critter", "moon-owl"),
        hintIncludes: "Starey Owl",
        preReveal: true,
      },
      {
        name: "clubhouse fridge fix-up after Starey Owl calmed",
        state: makeState({
          area: "woods",
          variables: { found_old_trail: true, clubhouse_claimed: true },
          critters: { "moon-owl": "calm" },
        }),
        area: "clubhouse",
        point: expectAnchor("clubhouse", "interactable", "club-fridge"),
        hintIncludes: "fridge",
        preReveal: true,
      },
      {
        name: "clubhouse garden planting after fridge_fixed",
        state: makeState({
          area: "clubhouse",
          variables: { found_old_trail: true, clubhouse_claimed: true, fridge_fixed: true },
          critters: { "moon-owl": "calm" },
        }),
        area: "clubhouse",
        point: expectAnchor("clubhouse", "interactable", "club-garden"),
        hintIncludes: "strawberry",
        preReveal: true,
      },
      {
        name: "Ancient Hollow Heartwood Crest after fridge_fixed and garden_planted",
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
        area: "ancient-hollow",
        point: expectAnchor("ancient-hollow", "interactable", "heartwood-stone"),
        hintIncludes: "Heartwood Crest",
        preReveal: true,
      },
      {
        name: "misty path band after full Act 3 & Ancient Hollow completion",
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
        area: "mist",
        point: expectAnchor("mist", "interactable", "mist-band"),
        hintIncludes: "Misty Path",
        preReveal: true,
      },
      {
        name: "misty path seal after found_mist_way",
        state: makeState({
          area: "mist",
          variables: { recess: true, stash_found: true, found_mist_way: true },
        }),
        area: "mist",
        point: expectAnchor("mist", "interactable", "seal"),
        hintIncludes: "unseal the forest gate",
        preReveal: true,
      },
      {
        name: "Woven Root Labyrinth after seal_open (before starlight_nexus_cleared)",
        state: makeState({
          area: "mist",
          variables: { found_mist_way: true, seal_open: true },
        }),
        area: "root-entry",
        point: expectAnchor("root-entry", "interactable", "root-prisms-sign"),
        hintIncludes: "Root Labyrinth",
        preReveal: true,
      },
      {
        name: "Heartwood Sanctuary Gate Dreamweaver Stag after canopy_lock_solved",
        state: makeState({
          area: "canopy-bridges",
          variables: {
            found_mist_way: true,
            seal_open: true,
            root_labyrinth_solved: true,
            canopy_lock_solved: true,
          },
        }),
        area: "starlight-nexus",
        point: expectAnchor("starlight-nexus", "critter", "dream-stag"),
        hintIncludes: "Dreamweaver Stag",
        preReveal: true,
      },
      {
        name: "enchanted forest ancient tree after starlight_nexus_cleared",
        state: makeState({
          area: "mist",
          variables: { found_mist_way: true, seal_open: true, starlight_nexus_cleared: true },
        }),
        area: "enchanted",
        point: expectAnchor("enchanted", "interactable", "ancient-tree"),
        hintIncludes: "Enchanted Forest",
        preReveal: true,
      },
      {
        name: "calm hooded kid after heard_wish",
        state: makeState({
          area: "enchanted",
          variables: { seal_open: true, heard_wish: true },
        }),
        area: "enchanted",
        point: expectAnchor("enchanted", "critter", "hooded-kid"),
        hintIncludes: "Ancient Tree",
        preReveal: true,
      },
      {
        name: "sanctuary celebration after milo_revealed",
        state: makeState({
          area: "enchanted",
          variables: { heard_wish: true, milo_revealed: true },
        }),
        area: "sanctuary",
        point: expectAnchor("sanctuary", "npc", "fern"),
        hintIncludes: "Wildlife Sanctuary",
        preReveal: false,
      },
      {
        name: "sanctuary celebration when hooded-kid calmed",
        state: makeState({
          area: "enchanted",
          variables: { heard_wish: true },
          critters: { "hooded-kid": "calm" },
        }),
        area: "sanctuary",
        point: expectAnchor("sanctuary", "npc", "fern"),
        hintIncludes: "Jubilee",
        preReveal: false,
      },
      {
        name: "sanctuary celebration when forest_fizzy is false",
        state: makeState({
          area: "plaza",
          variables: { forest_fizzy: false },
        }),
        area: "sanctuary",
        point: expectAnchor("sanctuary", "npc", "fern"),
        hintIncludes: "Wildlife Sanctuary",
        preReveal: false,
      },
      {
        name: "all 7 star gems -> Barnaby at Cafe",
        state: makeState({
          area: "plaza",
          variables: { festival_toast_done: true, ...allGems },
        }),
        area: "cafe",
        point: expectAnchor("cafe", "npc", "barnaby"),
        hintIncludes: "Grandpa Barnaby",
        preReveal: false,
      },
      {
        name: "morning epilogue when awake",
        state: makeState({
          area: "bedroom",
          variables: { awake: true, dreaming: false },
        }),
        area: "kitchen",
        point: expectAnchor("kitchen", "npc", "milo-hoodie"),
        hintIncludes: "Milo",
        preReveal: false,
      },
      {
        name: "morning epilogue when state.finale is morning",
        state: makeState({
          area: "kitchen",
          finale: "morning",
        }),
        area: "kitchen",
        point: expectAnchor("kitchen", "npc", "milo-hoodie"),
        hintIncludes: "Milo",
        preReveal: false,
      },
    ];

    for (const chapter of chapters) {
      const obj = resolveWayfinderObjective(world, chapter.state);
      expect(obj.area, chapter.name).toBe(chapter.area);
      expect(obj.targetPoint, chapter.name).toEqual(chapter.point);
      expect(obj.complete, chapter.name).toBe(false);
      expect(obj.label.length, chapter.name).toBeGreaterThan(0);
      expect(obj.maddieHint, chapter.name).toContain(chapter.hintIncludes);
      if (chapter.preReveal) {
        // Strict §1.2 secrecy rule: never mention Milo before milo_revealed.
        expect(obj.maddieHint.toLowerCase(), chapter.name).not.toContain("milo");
        expect(obj.label.toLowerCase(), chapter.name).not.toContain("milo");
      }
    }
  });

  it(
    "picks the nearest reachable uncollected Star Gem in post-finale with canonical tie-break",
    () => {
    // Standing in hills: gem_hills is 0 hops away vs gem_park 1 hop away.
    const inHills = makeState({
      area: "hills",
      variables: { festival_toast_done: true, has_lantern: true },
    });
    const hillsObj = resolveWayfinderObjective(world, inHills);
    expect(hillsObj.area).toBe("hills");
    expect(hillsObj.targetPoint).toEqual(expectAnchor("hills", "interactable", "hills-gem"));
    expect(hillsObj.complete).toBe(false);

    // Standing in pass with gem_pass already collected and has_lantern true:
    // gem_cavern (1 hop) and gem_trail (1 hop) tie at 1 hop -> gem_trail precedes gem_cavern!
    const inPassTie = makeState({
      area: "pass",
      variables: {
        festival_toast_done: true,
        has_lantern: true,
        gem_pass: true,
      },
    });
    const passTieObj = resolveWayfinderObjective(world, inPassTie);
    expect(passTieObj.area).toBe("trail");
    expect(passTieObj.targetPoint).toEqual(expectAnchor("trail", "interactable", "trail-gem"));

    // Once gem_trail is also collected, gem_cavern is the unique 1-hop gem from pass.
    const inPassCavern = makeState({
      area: "pass",
      variables: {
        festival_toast_done: true,
        has_lantern: true,
        gem_pass: true,
        gem_trail: true,
        found_old_trail: false,
      },
    });
    const passCavernObj = resolveWayfinderObjective(world, inPassCavern);
    expect(passCavernObj.area).toBe("cavern");
    expect(passCavernObj.targetPoint).toEqual(expectAnchor("cavern", "glow", "cavern-gem-glow"));

    // When trapped in kitchen (dreaming: false), no gem is reachable -> picks first uncollected.
    const trapped = makeState({
      area: "kitchen",
      variables: {
        festival_toast_done: true,
        dreaming: false,
        gem_park: true,
      },
    });
    const trappedObj = resolveWayfinderObjective(world, trapped);
    expect(trappedObj.area).toBe("bay");
    expect(trappedObj.targetPoint).toEqual(expectAnchor("bay", "interactable", "bay-gem"));
  });

  it("returns 100% Cloverhollow Complete after all 7 Star Gems and gem_reward_all", () => {
    const allGems: Record<string, boolean> = Object.fromEntries(
      STAR_GEM_VARIABLES.map((gem) => [gem, true]),
    );
    const doneState = makeState({
      area: "cafe",
      variables: {
        festival_toast_done: true,
        gem_reward_all: true,
        ...allGems,
      },
    });
    const result = resolveWayfinder(world, doneState);
    expect(result.complete).toBe(true);
    expect(result.reachable).toBe(true);
    expect(result.via).toBe("complete");
    expect(result.currentArea).toBe("cafe");
    expect(result.targetArea).toBe("cafe");
    expect(result.nextPoint).toEqual(doneState.player);
    expect(result.path).toEqual(["cafe"]);
    expect(result.label).toBe("Cloverhollow Complete");
    expect(result.maddieHint).toContain("explored all of Cloverhollow");
  });

  it("resolves via here, door, transit, and degrades gracefully when unreachable", () => {
    // via: "here" when already in objective area
    const inPlaza = makeState({
      area: "plaza",
      variables: { ate_breakfast: true },
    });
    const hereRes = resolveWayfinder(world, inPlaza);
    expect(hereRes.via).toBe("here");
    expect(hereRes.reachable).toBe(true);
    expect(hereRes.complete).toBe(false);
    expect(hereRes.path).toEqual(["plaza"]);
    expect(hereRes.nextPoint).toEqual(expectAnchor("plaza", "critter", "fountain-frog"));

    // via: "door" when routing across doors
    const inBedroom = makeState({ area: "bedroom" });
    const doorRes = resolveWayfinder(world, inBedroom);
    expect(doorRes.via).toBe("door");
    expect(doorRes.reachable).toBe(true);
    expect(doorRes.path).toEqual(["bedroom", "kitchen"]);
    const hallDoor = world.areas.bedroom?.triggers.find((t) => t.id === "hall-door");
    if (hallDoor === undefined) throw new Error("hall-door missing");
    expect(doorRes.nextPoint).toEqual(polygonCentroid(hallDoor.polygon));

    // via: "transit" when bus is the shortest route to objective
    const busRes = resolveWayfinder(
      world,
      makeState({
        area: "plaza",
        variables: { bay_road_open: true, visited_bay: true },
      }),
    );
    expect(busRes.via).toBe("transit");
    expect(busRes.reachable).toBe(true);
    expect(busRes.path).toEqual(["plaza", "bay"]);
    expect(busRes.nextPoint).toEqual(expectAnchor("plaza", "npc", "bus-stop"));

    // via: "unreachable" when objective is behind a locked exit (e.g., school without hall_pass)
    const stuckInSchool = makeState({
      area: "school",
      variables: { ate_breakfast: true },
    });
    const unreachableRes = resolveWayfinder(world, stuckInSchool);
    expect(unreachableRes.via).toBe("unreachable");
    expect(unreachableRes.reachable).toBe(false);
    expect(unreachableRes.complete).toBe(false);
    expect(unreachableRes.currentArea).toBe("school");
    expect(unreachableRes.targetArea).toBe("plaza");
    expect(unreachableRes.nextPoint).toEqual(stuckInSchool.player);
    expect(unreachableRes.path).toEqual(["school"]);
    expect(unreachableRes.maddieHint.length).toBeGreaterThan(0);
    expect(unreachableRes.maddieHint.toLowerCase()).not.toContain("milo");
  });

  it("connects all 54 playable areas to and from plaza when story flags and transit unlock", () => {
    const playableAreas = Object.keys(world.areas).filter((id) => id !== "harness");
    expect(playableAreas).toHaveLength(54);

    const fullyUnlocked = makeState({
      area: "plaza",
      variables: {
        dreaming: true,
        hall_pass: true,
        club_open: true,
        bay_road_open: true,
        visited_bay: true,
        sue_joined: true,
        bluebird_calmed: true,
        bay_trail_open: true,
        gull_calmed: true,
        visited_pass: true,
        rode_bus: true,
        has_lantern: true,
        found_old_trail: true,
        lodge_open: true,
        jordan_joined: true,
        clubhouse_claimed: true,
        story_time: true,
        pe_time: true,
        music_time: true,
        art_open: true,
        recess: true,
        stash_found: true,
        seal_open: true,
        mill_gears_solved: true,
        root_labyrinth_solved: true,
        canopy_lock_solved: true,
        starlight_nexus_cleared: true,
        cavern_bridge_lit: true,
        cavern_mirrors_solved: true,
        cavern_resonance_solved: true,
        cavern_deep_cleared: true,
        island_shells_solved: true,
        grotto_entry_solved: true,
        grotto_vault_solved: true,
      },
      critters: { "lodge-keeper": "calm" },
    });

    for (const areaId of playableAreas) {
      const fromPlaza = findAreaRoute(world, fullyUnlocked, "plaza", areaId);
      expect(fromPlaza, `plaza -> ${areaId}`).not.toBeNull();
      expect(fromPlaza?.path[0]).toBe("plaza");
      expect(fromPlaza?.path[fromPlaza.path.length - 1]).toBe(areaId);

      const toPlaza = findAreaRoute(world, fullyUnlocked, areaId, "plaza");
      expect(toPlaza, `${areaId} -> plaza`).not.toBeNull();
      expect(toPlaza?.path[0]).toBe(areaId);
      expect(toPlaza?.path[toPlaza.path.length - 1]).toBe("plaza");

      if (areaId !== "plaza") {
        expect(Number.isFinite(fromPlaza?.firstEdge?.point.x)).toBe(true);
        expect(Number.isFinite(fromPlaza?.firstEdge?.point.y)).toBe(true);
        expect(Number.isFinite(toPlaza?.firstEdge?.point.x)).toBe(true);
        expect(Number.isFinite(toPlaza?.firstEdge?.point.y)).toBe(true);
      }
    }

    // Verify Ski Lift (summit <-> pass) and Rowboat (island <-> bay) round-trips.
    const toSummit = findAreaRoute(world, fullyUnlocked, "pass", "summit");
    expect(toSummit?.path).toEqual(["pass", "summit"]);
    expect(toSummit?.firstEdge?.kind).toBe("transit");
    expect(toSummit?.firstEdge?.point).toEqual(expectAnchor("pass", "interactable", "ski-lift"));

    const fromSummit = findAreaRoute(world, fullyUnlocked, "summit", "pass");
    expect(fromSummit?.path).toEqual(["summit", "pass"]);
    expect(fromSummit?.firstEdge?.kind).toBe("transit");
    expect(fromSummit?.firstEdge?.point).toEqual(
      expectAnchor("summit", "interactable", "summit-lift"),
    );

    const toIsland = findAreaRoute(world, fullyUnlocked, "bay", "island");
    expect(toIsland?.path).toEqual(["bay", "island"]);
    expect(toIsland?.firstEdge?.kind).toBe("transit");
    expect(toIsland?.firstEdge?.point).toEqual(expectAnchor("bay", "interactable", "bay-boats"));

    const fromIsland = findAreaRoute(world, fullyUnlocked, "island", "bay");
    expect(fromIsland?.path).toEqual(["island", "bay"]);
    expect(fromIsland?.firstEdge?.kind).toBe("transit");
    expect(fromIsland?.firstEdge?.point).toEqual(
      expectAnchor("island", "interactable", "island-boat"),
    );
  });

  it("never traverses locked doors or locked transit links until unlocked", () => {
    const fresh = makeState({ area: "plaza" });
    const hasEdge = (state: State, from: string, to: string, kind?: "door" | "transit"): boolean =>
      areaWayfinderEdges(world, state, from).some(
        (edge) => edge.to === to && (kind === undefined || edge.kind === kind),
      );

    expect(hasEdge(fresh, "plaza", "lane", "door")).toBe(false);
    expect(hasEdge(fresh, "plaza", "arcade", "door")).toBe(false);
    expect(hasEdge(fresh, "school", "plaza", "door")).toBe(false);
    expect(hasEdge(fresh, "pass", "woods", "door")).toBe(false);
    expect(hasEdge(fresh, "hills", "woods", "door")).toBe(false);
    expect(hasEdge(fresh, "woods", "pass", "door")).toBe(false);
    expect(hasEdge(fresh, "bay", "trail", "door")).toBe(false);
    expect(hasEdge(fresh, "trail", "pass", "door")).toBe(false);
    expect(hasEdge(fresh, "bay", "island", "transit")).toBe(false);
    expect(hasEdge(fresh, "pass", "summit", "transit")).toBe(false);
    expect(hasEdge(fresh, "plaza", "bay", "transit")).toBe(false);
    expect(hasEdge(fresh, "plaza", "pass", "transit")).toBe(false);
    expect(hasEdge(fresh, "field", "mist", "door")).toBe(false);
    expect(hasEdge(fresh, "mist", "enchanted", "door")).toBe(false);

    const awakeKitchen = makeState({ area: "kitchen", variables: { dreaming: false } });
    expect(hasEdge(awakeKitchen, "kitchen", "plaza", "door")).toBe(false);

    // Unlock each link and confirm it appears (and verify old triggers stay locked).
    expect(hasEdge(makeState({ variables: { club_open: true } }), "plaza", "lane", "door")).toBe(
      false,
    );
    expect(hasEdge(makeState({ variables: { club_open: true } }), "plaza", "arcade", "door")).toBe(
      true,
    );
    expect(
      hasEdge(makeState({ variables: { bay_road_open: true } }), "plaza", "lane", "door"),
    ).toBe(true);
    expect(
      hasEdge(makeState({ variables: { bluebird_calmed: true } }), "bay", "trail", "door"),
    ).toBe(false);
    expect(
      hasEdge(makeState({ variables: { bay_trail_open: true } }), "bay", "trail", "door"),
    ).toBe(true);
    expect(
      hasEdge(makeState({ variables: { gull_calmed: true } }), "trail", "pass", "door"),
    ).toBe(true);
    expect(hasEdge(makeState({ variables: { hall_pass: true } }), "school", "plaza", "door")).toBe(
      true,
    );
    expect(
      hasEdge(makeState({ variables: { found_old_trail: true } }), "pass", "woods", "door"),
    ).toBe(true);
    expect(
      hasEdge(makeState({ variables: { found_old_trail: true } }), "hills", "woods", "door"),
    ).toBe(true);
    expect(
      hasEdge(makeState({ variables: { found_old_trail: true } }), "woods", "pass", "door"),
    ).toBe(true);
    expect(
      hasEdge(makeState({ variables: { sue_joined: true } }), "bay", "island", "transit"),
    ).toBe(true);
    expect(
      hasEdge(makeState({ critters: { "lodge-keeper": "calm" } }), "pass", "summit", "transit"),
    ).toBe(true);
    expect(
      hasEdge(makeState({ variables: { sue_joined: true } }), "plaza", "bay", "transit"),
    ).toBe(true);
    expect(hasEdge(makeState({ variables: { rode_bus: true } }), "plaza", "pass", "transit")).toBe(
      true,
    );
  });

  it("falls back to area center when a synthetic area lacks the expected anchor", () => {
    const emptyKitchen = world.areas.kitchen;
    if (emptyKitchen === undefined) throw new Error("kitchen missing");
    const syntheticWorld = {
      areas: {
        kitchen: {
          ...emptyKitchen,
          npcs: [],
          interactables: [],
          critters: [],
          glows: [],
        },
      },
      storyVariable: world.storyVariable,
    };
    const obj = resolveWayfinderObjective(syntheticWorld, makeState({ area: "kitchen" }));
    expect(obj.area).toBe("kitchen");
    expect(obj.targetPoint).toEqual({
      x: emptyKitchen.width / 2,
      y: emptyKitchen.height / 2,
    });
  });
});

describe("e28 wayfinder-pref — persisted Guiding Butterfly preference", () => {
  it("parses raw, JSON, and corrupt values while defaulting safely to on", () => {
    expect(WAYFINDER_PREF_KEY).toBe("cloverhollow-wayfinder");
    expect(parseWayfinderPref(null)).toBe("on");
    expect(parseWayfinderPref("")).toBe("on");
    expect(parseWayfinderPref("   ")).toBe("on");
    expect(parseWayfinderPref("{corrupt-json")).toBe("on");
    expect(parseWayfinderPref("maybe")).toBe("on");
    expect(parseWayfinderPref('{"wayfinder":"unknown"}')).toBe("on");

    expect(parseWayfinderPref("on")).toBe("on");
    expect(parseWayfinderPref("off")).toBe("off");
    expect(parseWayfinderPref(" off ")).toBe("off");
    expect(parseWayfinderPref('"off"')).toBe("off");
    expect(parseWayfinderPref('"on"')).toBe("on");
    expect(parseWayfinderPref("false")).toBe("off");
    expect(parseWayfinderPref("true")).toBe("on");
    expect(parseWayfinderPref('{"pref":"off"}')).toBe("off");
    expect(parseWayfinderPref('{"enabled":false}')).toBe("off");
    expect(parseWayfinderPref('{"enabled":true}')).toBe("on");

    expect(parseWayfinderPref(serializeWayfinderPref("on"))).toBe("on");
    expect(parseWayfinderPref(serializeWayfinderPref("off"))).toBe("off");
  });

  it("persists in FIFO order, notifies subscribers, and hydrates across controllers", async () => {
    const backing = new Map<string, string>();
    const writes: string[] = [];
    const adapter: PreferenceAdapter = {
      get: async (key) => backing.get(key) ?? null,
      set: async (key, value) => {
        await Promise.resolve();
        writes.push(value);
        backing.set(key, value);
      },
    };

    const first = createWayfinderPrefController(adapter, { syncDom: false });
    expect(first.get()).toBe("on");
    expect(first.isEnabled()).toBe(true);
    await first.ready;
    expect(first.get()).toBe("on");

    const seen: WayfinderPreference[] = [];
    const unsubscribe = first.subscribe((pref) => seen.push(pref));

    expect(first.toggle()).toBe("off");
    expect(first.get()).toBe("off");
    expect(first.isEnabled()).toBe(false);

    first.set("on");
    expect(first.toggle()).toBe("off");
    unsubscribe();
    first.set("on");
    first.set("off");

    expect(seen).toEqual(["off", "on", "off"]);
    expect(first.get()).toBe("off");

    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(writes).toEqual([
      serializeWayfinderPref("off"),
      serializeWayfinderPref("on"),
      serializeWayfinderPref("off"),
      serializeWayfinderPref("on"),
      serializeWayfinderPref("off"),
    ]);
    expect(backing.get(WAYFINDER_PREF_KEY)).toBe(serializeWayfinderPref("off"));

    const second = createWayfinderPrefController(adapter, { syncDom: false });
    const hydrated: WayfinderPreference[] = [];
    second.subscribe((pref) => hydrated.push(pref));
    await second.ready;
    expect(second.get()).toBe("off");
    expect(second.isEnabled()).toBe(false);
    expect(hydrated).toEqual(["off"]);
  });

  it(
    "preserves user changes made before ready resolves and recovers from storage errors",
    async () => {
      const deferred: { resolve: ((value: string | null) => void) | null } = { resolve: null };
      let savedValue: string | null = null;
      let failFirstSet = true;

      const adapter: PreferenceAdapter = {
        get: () =>
          new Promise<string | null>((resolve) => {
            deferred.resolve = resolve;
          }),
        set: async (_key, value) => {
          if (failFirstSet) {
            failFirstSet = false;
            throw new Error("quota exceeded");
          }
          savedValue = value;
        },
      };

      const controller = createWayfinderPrefController(adapter, { syncDom: false });
      // User turns off before async load finishes.
      controller.set("off");
      expect(controller.get()).toBe("off");

      // Stale storage resolves with "on", but dirty user choice ("off") must win.
      deferred.resolve?.(serializeWayfinderPref("on"));
      await controller.ready;
      expect(controller.get()).toBe("off");

      // First write rejected, second write must still succeed cleanly.
      controller.set("on");
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(savedValue).toBe(serializeWayfinderPref("on"));
    },
  );
});

function makePad(options: {
  mapping?: string;
  pressedIndices?: readonly number[];
  buttonCount?: number;
} = {}): StandardGamepad {
  const count = options.buttonCount ?? 16;
  const pressedSet = new Set(options.pressedIndices ?? []);
  return {
    mapping: options.mapping ?? "standard",
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: count }, (_, index) => ({
      pressed: pressedSet.has(index),
      value: pressedSet.has(index) ? 1 : 0,
    })),
  };
}

function makeStubJournal(): ShortcutJournalControl {
  return {
    hasOpenOverlay: () => false,
    dismissOverlay: () => false,
    stepOverlay: () => false,
    stepPage: () => undefined,
    scrollActivePage: () => false,
    navigateFocus: () => false,
    activateFocused: () => false,
  };
}

function makeStubGamepad(onWayfinderEdge: () => boolean): ShortcutGamepadSource {
  return {
    poll: () => [],
    consumeActivity: () => false,
    consumePhotoAction: () => null,
    consumeBumperStep: () => 0,
    consumeNavStep: () => null,
    consumeConfirmEdge: () => false,
    consumeWayfinderEdge: onWayfinderEdge,
    rightStickY: () => 0,
    clearTaps: () => undefined,
  };
}

function makeGateContext(overrides?: {
  photoMode?: boolean;
  journalOpen?: boolean;
  dialogueOpen?: boolean;
  battleOpen?: boolean;
}): OverlayGateContext {
  const base = createState(world, newGameFixture);
  const frog = world.critters["fountain-frog"];
  if (frog === undefined) throw new Error("fountain-frog missing");
  const state: State = {
    ...base,
    journalOpen: overrides?.journalOpen === true,
    dialogue:
      overrides?.dialogueOpen === true
        ? {
            speaker: "Mom",
            text: "Hello!",
            revealed: 6,
            choices: [],
            selected: 0,
            knot: "mom",
            ended: false,
          }
        : null,
    battle: overrides?.battleOpen === true ? startBattle(world, base, frog) : null,
  };
  return {
    state,
    titleMode: null,
    photoMode: overrides?.photoMode === true,
    shrineOpen: false,
    decorPickerOpen: false,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    loading: false,
  };
}

describe("e28 guiding-butterfly — deterministic arc, hover, complete, and Reduced Motion", () => {
  it("clamps long outdoor vectors to maxReach while preserving exact heading", () => {
    const origin = { x: 200, y: 300 };
    expect(computeButterflyDestination(origin, { x: 350, y: 300 }, false)).toEqual({
      x: 350,
      y: 300,
    });

    const far = computeButterflyDestination(origin, { x: 2200, y: 300 }, false);
    expect(far.x).toBeCloseTo(200 + GUIDING_BUTTERFLY_MAX_REACH, 5);
    expect(far.y).toBeCloseTo(300, 5);

    const diagonal = computeButterflyDestination(origin, { x: 1400, y: 1200 }, false);
    expect(Math.hypot(diagonal.x - origin.x, diagonal.y - origin.y)).toBeCloseTo(
      GUIDING_BUTTERFLY_MAX_REACH,
      5,
    );

    expect(computeButterflyDestination(origin, { x: 2200, y: 300 }, true)).toEqual({
      x: 200,
      y: 274,
    });
  });

  it("samples launch arc, welcoming pause/twinkle, fade-out, and inactive bounds", () => {
    const flight: GuidingButterflyFlight = {
      origin: { x: 100, y: 400 },
      target: { x: 900, y: 400 },
      area: "plaza",
      targetArea: "bay",
      complete: false,
      startMs: 1000,
      durationMs: GUIDING_BUTTERFLY_DURATION_MS,
    };

    expect(sampleGuidingButterfly(flight, 999, false).active).toBe(false);
    expect(
      sampleGuidingButterfly(flight, 1000 + GUIDING_BUTTERFLY_DURATION_MS, false).active,
    ).toBe(false);

    // Phase 1: lifted Bézier launch arc with rhythmic wing flapping (0.34..1.0)
    const midLaunch = sampleGuidingButterfly(flight, 1000 + 1160, false);
    expect(midLaunch.active).toBe(true);
    expect(midLaunch.x).toBeGreaterThan(150);
    expect(midLaunch.x).toBeLessThan(100 + GUIDING_BUTTERFLY_MAX_REACH);
    expect(midLaunch.y).toBeLessThan(380); // Arched upward above baseline
    expect(midLaunch.wingScaleX).toBeGreaterThanOrEqual(0.33);
    expect(midLaunch.wingScaleX).toBeLessThanOrEqual(1.01);

    const wingSamples = new Set<number>();
    for (let dt = 200; dt <= 1600; dt += 35) {
      const s = sampleGuidingButterfly(flight, 1000 + dt, false);
      expect(s.wingScaleX).toBeGreaterThanOrEqual(0.33);
      expect(s.wingScaleX).toBeLessThanOrEqual(1.01);
      wingSamples.add(Number(s.wingScaleX.toFixed(2)));
    }
    expect(wingSamples.size).toBeGreaterThan(4);

    // Phase 2: welcoming hover near clamped destination with strong twinkle (0.55..1.0)
    const dest = computeButterflyDestination(flight.origin, flight.target, false);
    const hover = sampleGuidingButterfly(flight, 1000 + 2800, false);
    expect(hover.active).toBe(true);
    expect(Math.abs(hover.x - dest.x)).toBeLessThanOrEqual(11);
    expect(Math.abs(hover.y - dest.y)).toBeLessThanOrEqual(12);
    expect(hover.alpha).toBe(1);
    expect(hover.twinkle).toBeGreaterThanOrEqual(0.55);
    expect(hover.twinkle).toBeLessThanOrEqual(1);

    // Phase 3: gentle upward drift and smooth alpha fade-out
    const fadeStart = sampleGuidingButterfly(flight, 1000 + 3400, false);
    const fadeLate = sampleGuidingButterfly(flight, 1000 + 3900, false);
    expect(fadeStart.alpha).toBeGreaterThan(fadeLate.alpha);
    expect(fadeLate.alpha).toBeGreaterThan(0);
    expect(fadeLate.alpha).toBeLessThan(0.25);
    expect(fadeLate.y).toBeLessThan(fadeStart.y);
  });

  it("flutters in a celebratory figure-8 when complete and fades gently", () => {
    const completeFlight: GuidingButterflyFlight = {
      origin: { x: 500, y: 360 },
      target: { x: 500, y: 360 },
      area: "cafe",
      targetArea: "cafe",
      complete: true,
      startMs: 0,
      durationMs: GUIDING_BUTTERFLY_DURATION_MS,
    };

    const xs = new Set<number>();
    for (let t = 200; t <= 2600; t += 200) {
      const s = sampleGuidingButterfly(completeFlight, t, false);
      expect(s.active).toBe(true);
      expect(Math.abs(s.x - 500)).toBeLessThanOrEqual(27);
      expect(Math.abs(s.y - 330)).toBeLessThanOrEqual(13);
      xs.add(Math.round(s.x));
    }
    expect(xs.size).toBeGreaterThan(4);

    const late = sampleGuidingButterfly(completeFlight, 3800, false);
    expect(late.alpha).toBeLessThan(0.3);
  });

  it("renders a calm stationary golden beacon with zero flapping under Reduced Motion", () => {
    const flight: GuidingButterflyFlight = {
      origin: { x: 100, y: 300 },
      target: { x: 900, y: 300 },
      area: "plaza",
      targetArea: "bay",
      complete: false,
      startMs: 500,
      durationMs: GUIDING_BUTTERFLY_DURATION_MS,
    };

    const early = sampleGuidingButterfly(flight, 500 + 400, true);
    const mid = sampleGuidingButterfly(flight, 500 + 2200, true);
    const late = sampleGuidingButterfly(flight, 500 + 3800, true);

    expect(early.reducedMotion).toBe(true);
    expect(early.x).toBeCloseTo(100 + GUIDING_BUTTERFLY_REDUCED_REACH, 5);
    expect(early.y).toBeCloseTo(300, 5);
    expect(mid.x).toBe(early.x);
    expect(mid.y).toBe(early.y);
    expect(late.x).toBe(early.x);
    expect(late.y).toBe(early.y);

    for (const s of [early, mid, late]) {
      expect(s.wingScaleX).toBe(1);
      expect(s.rotation).toBe(0);
      expect(s.haloAlpha).toBeCloseTo(0.72, 5);
      expect(s.twinkle).toBeCloseTo(0.85, 5);
    }
    expect(early.alpha).toBe(1);
    expect(mid.alpha).toBe(1);
    expect(late.alpha).toBeGreaterThan(0);
    expect(late.alpha).toBeLessThan(0.5);
  });
});

describe("e28 gamepad, shortcuts, HUD, journal options & file budgets", () => {
  it("detects R3 and LB+Y wayfinder presses and suppresses menu/lasso on LB+Y chord", () => {
    expect(gamepadWayfinderPressed([])).toBe(false);
    expect(gamepadWayfinderPressed([makePad()])).toBe(false);
    expect(gamepadWayfinderPressed([makePad({ mapping: "xinput", pressedIndices: [11] })])).toBe(
      false,
    );
    expect(gamepadWayfinderPressed([makePad({ pressedIndices: [11] })])).toBe(true);
    expect(gamepadWayfinderPressed([makePad({ pressedIndices: [4] })])).toBe(false);
    expect(gamepadWayfinderPressed([makePad({ pressedIndices: [3] })])).toBe(false);
    expect(gamepadWayfinderPressed([makePad({ pressedIndices: [4, 3] })])).toBe(true);

    // LB+Y chord suppresses menu (Y) and lasso (LB) in gamepadFrame so neither misfires.
    const chordFrame = gamepadFrame([makePad({ pressedIndices: [4, 3] })]);
    expect(chordFrame.menu).toBe(false);
    expect(chordFrame.lasso).toBeUndefined();

    // Solo Y and solo LB still work normally.
    expect(gamepadFrame([makePad({ pressedIndices: [3] })]).menu).toBe(true);
    expect(gamepadFrame([makePad({ pressedIndices: [4] })]).lasso).toBe(true);

    // Edge-triggered consumeWayfinderEdge() in GamepadInput.
    let pads: readonly StandardGamepad[] = [];
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: { addEventListener: (): void => undefined },
      configurable: true,
    });
    try {
      const input = new GamepadInput(() => pads);
      input.poll();
      expect(input.consumeWayfinderEdge()).toBe(false);

      // Rising edge on R3 (11)
      pads = [makePad({ pressedIndices: [11] })];
      input.poll();
      expect(input.consumeWayfinderEdge()).toBe(true);
      expect(input.consumeWayfinderEdge()).toBe(false);
      // Held press does not repeat
      input.poll();
      expect(input.consumeWayfinderEdge()).toBe(false);

      // Release, then rising edge on LB+Y (4+3)
      pads = [makePad()];
      input.poll();
      pads = [makePad({ pressedIndices: [4, 3] })];
      input.poll();
      expect(input.consumeWayfinderEdge()).toBe(true);
    } finally {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
      });
    }
  });

  it("triggers onAskMaddie via KeyH & gamepad in free overworld, suppressed on overlays", () => {
    let context = makeGateContext();
    let pendingPadEdge = false;
    let calls = 0;

    const shortcuts = createInputShortcuts({
      getContext: () => context,
      getBattlePeekOpen: () => false,
      setBattlePeek: () => undefined,
      setPhotoMode: () => undefined,
      snapPostcard: () => undefined,
      journal: makeStubJournal(),
      gamepad: makeStubGamepad(() => {
        const edge = pendingPadEdge;
        pendingPadEdge = false;
        return edge;
      }),
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
      onAskMaddie: () => {
        calls += 1;
      },
    });

    const fireKeyH = (): void => {
      shortcuts.handleKeydown({
        code: "KeyH",
        repeat: false,
        target: null,
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
      });
    };

    // Free overworld: KeyH and gamepad edge both summon Maddie.
    fireKeyH();
    expect(calls).toBe(1);
    pendingPadEdge = true;
    shortcuts.pollGamepad();
    expect(calls).toBe(2);

    // Suppressed when dialogue, journal, battle, or photo mode is open.
    for (const blocked of [
      makeGateContext({ dialogueOpen: true }),
      makeGateContext({ journalOpen: true }),
      makeGateContext({ battleOpen: true }),
      makeGateContext({ photoMode: true }),
    ]) {
      context = blocked;
      fireKeyH();
      pendingPadEdge = true;
      shortcuts.pollGamepad();
    }
    expect(calls).toBe(2);
  });

  it("exposes askMaddie keys, Journal OPTIONS callback, CSS guards & zero SVG text", () => {
    expect(hudHintKeys("keyboard").askMaddie).toBe("H");
    expect(hudHintKeys("gamepad").askMaddie).toBe("R3");

    const callbacks = defaultOptionsCallbacks();
    const handlers = bindOptionsCallbacks(callbacks);
    let toggled = 0;
    handlers.onToggleWayfinder(() => {
      toggled += 1;
    });
    callbacks.onToggleWayfinder();
    expect(toggled).toBe(1);

    const rootDir = resolve(__dirname, "../..");
    const maddieCss = readFileSync(resolve(rootDir, "src/ui/maddie-hint.css"), "utf8");
    const hudCss = readFileSync(resolve(rootDir, "src/ui/hud-hints.css"), "utf8");
    const maddieTs = readFileSync(resolve(rootDir, "src/ui/maddie-hint.ts"), "utf8");

    const requiredOverlays = [
      'data-photo="on"',
      'data-battle="open"',
      'data-defeat="open"',
      'data-dialogue="open"',
      'data-journal="open"',
      'data-title="open"',
      'data-credits="open"',
      'data-arcade="open"',
      'data-cutscene="open"',
      'data-shrine="open"',
      'data-decor="open"',
      'data-workbench="open"',
      'data-flute-wheel="open"',
      'data-travel-vignette="open"',
      'data-qa-console="open"',
    ];
    for (const selector of requiredOverlays) {
      expect(maddieCss, `maddie-hint.css missing ${selector}`).toContain(selector);
      expect(hudCss, `hud-hints.css missing ${selector}`).toContain(selector);
    }

    for (const css of [maddieCss, hudCss]) {
      expect(css).toContain("@media (prefers-reduced-motion: reduce)");
      expect(css).toContain(':root[data-reduced-motion="on"]');
    }

    // Zero SVG <text> nodes in hand-inked icon builders.
    expect(maddieTs).not.toMatch(/svgElement\(\s*"text"/);
    expect(maddieTs).not.toMatch(/<text\b/i);
  });

  it("enforces strict line budgets across src/ui/*.ts, src/render/*.ts, and src/main.ts", () => {
    const rootDir = resolve(__dirname, "../..");
    const countLines = (filePath: string): number =>
      readFileSync(filePath, "utf8").trimEnd().split("\n").length;

    const mainLines = countLines(resolve(rootDir, "src/main.ts"));
    expect(mainLines, `src/main.ts has ${mainLines} lines`).toBeLessThan(890);

    for (const dir of ["src/ui", "src/render"]) {
      const fullDir = resolve(rootDir, dir);
      for (const entry of readdirSync(fullDir)) {
        if (!entry.endsWith(".ts")) continue;
        const lines = countLines(resolve(fullDir, entry));
        expect(lines, `${dir}/${entry} has ${lines} lines`).toBeLessThan(600);
      }
    }
  });
});
