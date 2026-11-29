import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  BOSS_SET_PIECES,
  buildEncoreShrineView,
  createState,
  inkFacts,
  isEncoreBossUnlocked,
  npcVisible,
  runInk,
  setInkVariables,
  startEncoreBattle,
  type State,
} from "../../src/core";
import {
  evaluateMeritRibbons,
  evaluateMeritRibbonsFromJournal,
  MERIT_RIBBON_IDS,
  type MeritRibbonId,
} from "../../src/core/ribbons";
import { SANCTUARY_HOP_STYLES } from "../../src/render/micro-delights";
import { buildJournalView } from "../../src/shell/view-models";
import { speakerPortraitSource } from "../../src/ui/portraits";
import { importErrors } from "../../tools/purity";

const { world, fixtures } = loadContent();

const EXPANSION_BOSSES = [
  { critterId: "custodian", trophyId: "bramble-brass-broom", region: "School Basement" },
  { critterId: "mill-keeper", trophyId: "bram-mill-bell", region: "Old Mill Bell Loft" },
  { critterId: "harbor-master", trophyId: "anchor-tide-buoy", region: "Whispering Kelp Cove" },
  {
    critterId: "glass-sculptor",
    trophyId: "marina-chorus-pearl",
    region: "Sunken Sea-Glass Grotto",
  },
  {
    critterId: "quartz-guardian",
    trophyId: "quartz-tuning-fork",
    region: "Crystal Cavern Geode Heart",
  },
  { critterId: "ski-captain", trophyId: "holt-thermal-beacon", region: "Pinecone Hot Springs" },
  { critterId: "dream-stag", trophyId: "dream-antler-chime", region: "Heartwood Sanctuary Gate" },
] as const;

const EXPANSION_SANCTUARY_ROAMERS = [
  { npcId: "sanctuary-otter", species: "otter", knot: "pet_otter" },
  { npcId: "sanctuary-pelican", species: "pelican", knot: "pet_pelican" },
  { npcId: "sanctuary-echo-fox", species: "echo-fox", knot: "pet_echo_fox" },
  { npcId: "sanctuary-quartz-badger", species: "quartz-badger", knot: "pet_quartz_badger" },
  { npcId: "sanctuary-star-moth", species: "star-moth", knot: "pet_star_moth" },
] as const;

function runKnot(
  state: State,
  knot: string,
  choices: readonly number[] = [],
): { ink: string; lines: string[]; speakers: (string | null)[]; sounds: string[] } {
  const facts = inkFacts(world, state);
  const queue = [...choices];
  let result = runInk(world.story, state.ink, { type: "start", knot }, facts);
  const lines: string[] = [];
  const speakers: (string | null)[] = [];
  const sounds: string[] = [];
  const collect = (): void => {
    if (result.line !== null) {
      lines.push(result.line.text);
      speakers.push(result.line.speaker);
      if (result.line.sound !== undefined) sounds.push(result.line.sound);
    }
  };
  collect();
  for (let guard = 0; guard < 80 && !result.ended; guard += 1) {
    if (result.choices.length > 0) {
      const pick = queue.shift() ?? result.choices.length - 1;
      result = runInk(world.story, result.ink, { type: "choose", index: pick }, facts);
    } else {
      result = runInk(world.story, result.ink, { type: "next" }, facts);
    }
    collect();
  }
  return { ink: result.ink, lines, speakers, sounds };
}

function buildOpenJournal(state: State) {
  return buildJournalView({
    world,
    state: { ...state, journalOpen: true },
    notes: [],
    mapCentres: {},
    art: { stickerArt: () => null, prizeArt: () => null, fishArt: () => null },
    muted: false,
    level: 1,
    musicMuted: false,
    musicLevel: 1,
    ambienceMuted: false,
    nowPlaying: "Cloverhollow",
    gentleTiming: false,
    keyHints: true,
    textSpeed: "cozy",
    reducedMotion: false,
    hasLantern: true,
    hasFlute: true,
    hasLasso: true,
  });
}

describe("Phase D: Full-World Expansion Cohesion (Encore, Sanctuary, Keepsakes, Ribbons)", () => {
  it(
    "registers all 16 Encore bosses in content/encore.json and BOSS_SET_PIECES with §1.2 secrecy",
    () => {
    const encore = world.encore;
    expect(encore).toBeDefined();
    if (encore === undefined) return;

    expect(BOSS_SET_PIECES).toHaveLength(16);
    expect(encore.bosses).toHaveLength(16);
    expect(new Set(encore.bosses.map((b) => b.critterId))).toEqual(new Set(BOSS_SET_PIECES));
    expect(new Set(encore.bosses.map((b) => b.trophyId)).size).toBe(16);

    for (const expected of EXPANSION_BOSSES) {
      const spec = encore.bosses.find((b) => b.critterId === expected.critterId);
      expect(spec, `missing encore boss ${expected.critterId}`).toBeDefined();
      expect(spec?.trophyId).toBe(expected.trophyId);
      expect(spec?.region).toBe(expected.region);
      expect(spec?.isFinale).toBe(false);
      expect(world.critters[expected.critterId]).toBeDefined();
      expect(spec?.title.toLowerCase()).not.toContain("milo");
      expect(spec?.blurb.toLowerCase()).not.toContain("milo");
      expect(spec?.encoreIntro.toLowerCase()).not.toContain("milo");
    }

    // Calming one expansion boss unlocks ONLY that boss in the Shrine pre-reveal,
    // and can launch a real Encore rematch cleanly.
    const fresh = createState(world, { area: "sanctuary", spawn: "entrance", seed: 1 });
    const withStag: State = {
      ...fresh,
      critters: { ...fresh.critters, "dream-stag": "calm" },
      stickers: ["dream-stag"],
    };
    const partial = buildEncoreShrineView(world, withStag);
    expect(partial.totalBosses).toBe(16);
    expect(partial.starsTotal).toBe(48);
    expect(partial.unlockedBosses).toBe(1);
    expect(
      isEncoreBossUnlocked(world, withStag, { critterId: "dream-stag", isFinale: false }),
    ).toBe(true);
    expect(startEncoreBattle(world, withStag, "dream-stag").battle).not.toBeNull();

    // Shrine dialogue reports "1 of 16" pre-reveal and never mentions Milo.
    const shrineDlg = runKnot(withStag, "dream_shrine", [1]);
    expect(shrineDlg.lines.join(" ")).toContain("1 of 16");
    expect(shrineDlg.lines.join(" ").toLowerCase()).not.toContain("milo");
  });

  it(
    "places all 5 expansion roamers in Sanctuary with valid pet knots, portraits, and post-finale",
    () => {
    const sanctuary = world.areas.sanctuary;
    expect(sanctuary).toBeDefined();
    if (sanctuary === undefined) return;

    const fresh = createState(world, { area: "sanctuary", spawn: "entrance", seed: 1 });
    const preRevealText: string[] = [];

    for (const roamer of EXPANSION_SANCTUARY_ROAMERS) {
      const npc = sanctuary.npcs.find((entry) => entry.id === roamer.npcId);
      expect(npc, `${roamer.npcId} missing`).toBeDefined();
      if (npc === undefined) continue;
      expect(npc.visibleWhenCalmed).toBe(roamer.species);
      expect(npc.knot).toBe(roamer.knot);
      expect(npc.prompt).toBe("Pet");
      expect(SANCTUARY_HOP_STYLES[roamer.npcId]).toBeDefined();
      expect(npcVisible(world, fresh, npc)).toBe(false);

      const calmed: State = {
        ...fresh,
        calms: { ...fresh.calms, [roamer.species]: 1 },
      };
      expect(npcVisible(world, calmed, npc)).toBe(true);

      const pet = runKnot(calmed, roamer.knot);
      expect(pet.lines.length).toBeGreaterThanOrEqual(1);
      expect(pet.sounds.some((s) => s === "chime-green" || s === "chime-yellow")).toBe(true);
      expect(speakerPortraitSource(world, pet.speakers[0] ?? null), roamer.knot).not.toBeNull();
      preRevealText.push(...pet.lines);
    }

    // Pre-reveal Sanctuary ranger_fern and sanctuary_picnic stay 100% §1.2 Milo-free.
    const fernPre = runKnot(fresh, "ranger_fern");
    const picnicPre = runKnot(fresh, "sanctuary_picnic");
    preRevealText.push(...fernPre.lines, ...picnicPre.lines);
    expect(preRevealText.join(" ").toLowerCase()).not.toContain("milo");

    // Post-finale Sanctuary celebrates all 5 restored expansion landmarks.
    const fest = createState(world, fixtures.festival!);
    const postState: State = {
      ...fest,
      ink: setInkVariables(fest.ink, {
        sanctuary_visited: true,
        sanctuary_reward_3: true,
        sanctuary_reward_8: true,
        sanctuary_reward_14: true,
        mill_wheel_restored: true,
        grotto_cleared: true,
        cavern_deep_cleared: true,
        springs_vents_cooled: true,
        starlight_nexus_cleared: true,
      }),
    };
    const fernPost = runKnot(postState, "ranger_fern", [1]).lines.join(" ");
    expect(fernPost).toContain("Old Mill");
    expect(fernPost).toContain("Sea-Glass Grotto");
    expect(fernPost).toContain("Deep Crystal Cavern");
    expect(fernPost).toContain("Pinecone Hot Springs");
    expect(fernPost).toContain("Enchanted Canopy");

    const dadPost = runKnot(postState, "festival_dad").lines.join(" ");
    expect(dadPost).toContain("Old Mill");
    expect(dadPost).toContain("Sea-Glass Grotto");
    expect(dadPost).toContain("Deep Crystal Cavern");
    expect(dadPost).toContain("Pinecone Hot Springs");
    expect(dadPost).toContain("Enchanted Canopy");
    expect(dadPost.toLowerCase()).not.toContain("milo");
  });

  it("displays all 5 expansion keepsake memories in club_chest without Milo leaks", () => {
    const base = createState(world, fixtures.clubhouse!);
    const withKeepsakes: State = {
      ...base,
      ink: setInkVariables(base.ink, {
        has_chest: true,
        mill_bell_keepsake: true,
        sea_glass_pearl: true,
        prism_tuning_fork: true,
        hollow_crest_awakened: true,
        dream_stag_blessing: true,
      }),
    };
    const chestText = runKnot(withKeepsakes, "club_chest").lines.join(" ");
    expect(chestText).toContain("Brass Mill Bell");
    expect(chestText).toContain("Sea-Glass Chorus Pearl");
    expect(chestText).toContain("Prism Tuning Fork");
    expect(chestText).toContain("Heartwood Crest");
    expect(chestText).toContain("Starlight Antler Blessing");
    expect(chestText.toLowerCase()).not.toContain("milo");
  });

  it(
    "evaluates all 4 expansion mastery Ribbons with core/journal parity and <=520-line purity",
    () => {
    const base = createState(world, fixtures["new-game"]!);
    expect(MERIT_RIBBON_IDS).toHaveLength(20);

    const pick = (state: State, id: MeritRibbonId) =>
      evaluateMeritRibbons(world, state).ribbons.find((r) => r.id === id)!;

    // Locked initially
    expect(pick(base, "mill-restorer")).toMatchObject({ earned: false, progressText: "0/2" });
    expect(pick(base, "grotto-harmonist")).toMatchObject({ earned: false, progressText: "0/2" });
    expect(pick(base, "cavern-trailblazer")).toMatchObject({ earned: false, progressText: "0/2" });
    expect(pick(base, "canopy-dreamweaver")).toMatchObject({ earned: false, progressText: "0/1" });

    // Partial progress (1/2 on Acts 1-3, 1/1 on Act 4 via story flag)
    const partialState: State = {
      ...base,
      stickers: ["custodian", "harbor-master", "ski-captain"],
      ink: setInkVariables(base.ink, { dream_stag_blessing: true }),
    };
    const partialCore = evaluateMeritRibbons(world, partialState);
    const partialJournal = evaluateMeritRibbonsFromJournal(buildOpenJournal(partialState));
    expect(partialCore).toEqual(partialJournal);
    expect(pick(partialState, "mill-restorer")).toMatchObject({
      earned: false,
      progressText: "1/2",
    });
    expect(pick(partialState, "grotto-harmonist")).toMatchObject({
      earned: false,
      progressText: "1/2",
    });
    expect(pick(partialState, "cavern-trailblazer")).toMatchObject({
      earned: false,
      progressText: "1/2",
    });
    expect(pick(partialState, "canopy-dreamweaver")).toMatchObject({
      earned: true,
      progressText: "★ Earned",
    });

    // Full expansion mastery
    const fullExpansion: State = {
      ...base,
      stickers: [
        "custodian",
        "mill-keeper",
        "harbor-master",
        "glass-sculptor",
        "quartz-guardian",
        "ski-captain",
        "dream-stag",
      ],
    };
    const fullCore = evaluateMeritRibbons(world, fullExpansion);
    const fullJournal = evaluateMeritRibbonsFromJournal(buildOpenJournal(fullExpansion));
    expect(fullCore).toEqual(fullJournal);
    for (const id of [
      "mill-restorer",
      "grotto-harmonist",
      "cavern-trailblazer",
      "canopy-dreamweaver",
    ] as const) {
      expect(pick(fullExpansion, id)).toMatchObject({ earned: true, progressText: "★ Earned" });
    }

    // Purity and <=520 line caps on ribbons.ts and ribbons-specs.ts
    for (const path of ["src/core/ribbons.ts", "src/core/ribbons-specs.ts"]) {
      const content = readFileSync(path, "utf8");
      expect(importErrors(path, content)).toEqual([]);
      expect(content.trimEnd().split("\n").length).toBeLessThanOrEqual(520);
    }
  });
});
