import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import maddieAtlas from "../../../public/assets/characters/maddie/maddie.json";
import squirrelJson from "../../../content/party/acorn-squirrel.json";
import {
  endingContentErrors,
  loadContent,
  parsePartyMember,
  storyTagErrors,
} from "../../../src/content/load";
import { parseScript } from "../../../src/content/script";
import {
  MILO_FORESHADOW_BEATS,
  MINIBOSS_VIGNETTES,
  miloArcIntegrityErrors,
  miloSecrecyErrors,
} from "../../../src/content/story-checks";
import {
  STAR_GEM_VARIABLES,
  autosaveNeeded,
  blankInput,
  createInkState,
  createState,
  creditEntries,
  formatWhereNext,
  inkFacts,
  inkVariable,
  journalNotes,
  npcVisible,
  parseSave,
  resolveStoryHint,
  runInk,
  serializeSave,
  setInkVariables,
  stableHash,
  startDialogue,
  step,
  storySoFar,
  type ActionFrame,
  type InkFacts,
  type State,
} from "../../../src/core";
import * as blessings from "../../../src/core/blessings";
import * as blessingsCatalog from "../../../src/core/blessings-catalog";
import * as heartToHearts from "../../../src/core/heart-to-hearts";
import * as heartToHeartsCatalog from "../../../src/core/heart-to-hearts-catalog";
import { chunkGroups } from "../../../vite.config";
import {
  CAST_MEMBER_IDS,
  evaluateCastDirectory,
  type CastDirectoryState,
} from "../../../src/core/cast-directory";
import {
  STORY_SCENE_CUTSCENE_IDS,
  evaluateStoryChronicle,
} from "../../../src/core/story-chronicle";
import { SCENE_SPECS } from "../../../src/core/story-chronicle-specs";
import { SCENE_SPECS as SCENE_SPECS_DIRECT } from "../../../src/core/story-chronicle-scenes";
import { findAreaRoute, type WayfinderEdge } from "../../../src/core/wayfinder";
import { evaluateAtmosphere } from "../../../src/render/atmosphere";
import { parseCameraTags } from "../../../src/render/camera";
import { storyTimeOfDay } from "../../../src/render/time-of-day";
import { creditsConfirmAllowed } from "../../../src/shell/credits-flow";
import { titleFlow } from "../../../src/shell/title-flow";
import { buildCreditsView, type AtlasFrameResolver } from "../../../src/shell/view-models";
import { atlasImage } from "../../../src/ui/atlas";
import { DEFAULT_ENDING_POSTCARD } from "../../../src/ui/credits";
import {
  CAST_EXPRESSION_ORDER,
  CAST_FILTERS,
  HEADER_CAST_MARKUP,
  stepCastFilter,
} from "../../../src/ui/journal-cast";
import { MADDIE_HINT_DURATION_MS } from "../../../src/ui/maddie-hint";
import { parseExpressionTag } from "../../../src/ui/portraits";
import { stripRichText } from "../../../src/ui/rich-text";
import { compileStorySource } from "../../../tools/ink/compile";

const content = loadContent();
const world = content.world;
const story = world.story;
const newGame = content.fixtures["new-game"];
if (newGame === undefined) throw new Error("new-game fixture missing");
const fresh = createState(world, newGame);
const freshInk = createInkState(story, 1);
const none = blankInput();
const confirm = (): ActionFrame => ({ ...none, confirm: true });

const defaultFacts: InkFacts = {
  calmed: {},
  coins: 0,
  snacks: 2,
  prizes: [],
  plushesLeft: 0,
  tickets: 0,
};

function playKnot(
  knot: string,
  options: {
    ink?: string;
    vars?: Record<string, boolean | number>;
    facts?: Partial<InkFacts>;
    choices?: readonly number[];
  } = {},
): {
  lines: { text: string; speaker: string | null; tags: string[]; sound: string | null }[];
  choices: string[];
  ink: string;
  ended: boolean;
} {
  const baseInk = options.ink ?? freshInk;
  const startInk = options.vars ? setInkVariables(baseInk, options.vars) : baseInk;
  const facts: InkFacts = { ...defaultFacts, ...options.facts };
  let res = runInk(story, startInk, { type: "start", knot }, facts);
  const lines: {
    text: string;
    speaker: string | null;
    tags: string[];
    sound: string | null;
  }[] = [];
  const planned = options.choices ?? [];
  let cursor = 0;
  for (let i = 0; i < 80; i += 1) {
    if (res.line !== null) {
      lines.push({
        text: res.line.text,
        speaker: res.line.speaker,
        tags: res.line.tags,
        sound: res.line.sound ?? null,
      });
    }
    if (res.ended) return { lines, choices: res.choices, ink: res.ink, ended: true };
    if (res.choices.length > 0) {
      const pick = planned[cursor];
      if (pick === undefined) return { lines, choices: res.choices, ink: res.ink, ended: false };
      cursor += 1;
      res = runInk(story, res.ink, { type: "choose", index: pick }, facts);
    } else {
      res = runInk(story, res.ink, { type: "next" }, facts);
    }
  }
  throw new Error(`Knot ${knot} did not finish`);
}

function textOf(run: ReturnType<typeof playKnot>): string {
  return run.lines.map((l) => l.text).join(" ");
}

function advanceDialogue(start: State): { state: State; ending: State | null } {
  let current = start;
  let ending: State | null = null;
  for (let i = 0; i < 50 && current.dialogue !== null; i += 1) {
    const shown = step(world, current, confirm());
    current = shown.state;
    for (const ev of shown.events) {
      if (ev.type === "ending-save") {
        ending = ev.state;
        return { state: current, ending };
      }
    }
    current = step(world, current, none).state;
  }
  return { state: current, ending };
}

function makeState(options?: {
  area?: string;
  variables?: Record<string, boolean | number>;
  critters?: Partial<State["critters"]>;
  finale?: State["finale"];
}): State {
  const area = options?.area ?? fresh.area;
  const areaDef = world.areas[area];
  const spawn = areaDef ? Object.values(areaDef.spawns)[0] : undefined;
  const critters: State["critters"] = { ...fresh.critters };
  if (options?.critters) {
    for (const [k, v] of Object.entries(options.critters)) {
      if (v !== undefined) critters[k] = v;
    }
  }
  return {
    ...fresh,
    area,
    player: spawn ? { x: spawn.x, y: spawn.y } : fresh.player,
    ink: options?.variables ? setInkVariables(fresh.ink, options.variables) : fresh.ink,
    critters,
    finale: options?.finale ?? null,
  };
}

describe("chapter one replay and story pacing gates", () => {
  it("replays chapter-one script from bedroom to the tree house purple hood", () => {
    const path = "tests/sim/scripts/new-game/chapter-one.json";
    let state = createState(world, newGame);
    const visited = new Set<string>([state.area]);
    for (const seg of parseScript(JSON.parse(readFileSync(path, "utf8")), path)) {
      for (let i = 0; i < seg.ticks; i += 1) {
        state = step(world, state, seg.frame).state;
        visited.add(state.area);
      }
    }
    expect([...visited].sort()).toEqual(["bedroom", "kitchen", "park", "plaza", "school"]);
    expect(state.area).toBe("park");
    expect(state.critters["fountain-frog"]).toBe("calm");
    expect(state.critters["school-raccoon"]).toBe("calm");
    expect(state.stickers).toEqual(["fountain-frog", "pond-pup", "ringtail-raccoon"]);
    expect(state.coins).toBe(24);
    expect(world.storyVariable(state.ink, "club_open")).toBe(true);
    expect(journalNotes(world, state).some((n) => n.includes("School name tag"))).toBe(true);
  });

  it("enforces Act 1-4 progression gates and keeps pre-reveal hints Milo-free", () => {
    // Act 1 -> Act 2: bay_road_open requires all 4 Act 1 bosses
    const clubOpen = playKnot("tree_house", { ink: playKnot("school_raccoon").ink }).ink;
    expect(inkVariable(story, clubOpen, "club_open")).toBe(true);
    expect(inkVariable(story, clubOpen, "bay_road_open")).toBe(false);
    const threeOfFour = playKnot("on_calm", {
      ink: clubOpen,
      facts: { calmed: { "art-teacher": true, "taco-chef": true, custodian: true } },
    }).ink;
    expect(inkVariable(story, threeOfFour, "bay_road_open")).toBe(false);
    const allFour = playKnot("on_calm", {
      ink: clubOpen,
      facts: {
        calmed: { "art-teacher": true, "taco-chef": true, custodian: true, "mill-keeper": true },
      },
    }).ink;
    expect(inkVariable(story, allFour, "bay_road_open")).toBe(true);

    // Ms. Maple Story Time requires both Mr. Pip and Principal Mr. Bell
    const pipOnly = playKnot("teacher", { facts: { calmed: { "arcade-keeper": true } } });
    expect(inkVariable(story, pipOnly.ink, "story_time")).toBe(false);
    expect(
      inkVariable(
        story,
        playKnot("teacher", { facts: { calmed: { "arcade-keeper": true, principal: true } } }).ink,
        "story_time",
      ),
    ).toBe(true);

    // Act 2 -> Trail: bay_trail_open requires full Bay arc, not bluebird alone
    const birdOnly = playKnot("on_calm", { facts: { calmed: { bluebird: true } } });
    expect(inkVariable(story, birdOnly.ink, "bay_trail_open")).toBe(false);
    const bayReady = playKnot("on_calm", {
      vars: { sue_joined: true, treasure_found: true, island_shells_solved: true },
      facts: {
        calmed: { bluebird: true, lifeguard: true, "harbor-master": true, "glass-sculptor": true },
      },
    }).ink;
    expect(inkVariable(story, bayReady, "bay_trail_open")).toBe(true);

    // Backdoor park -> hills -> woods -> pass closed until found_old_trail
    expect(findAreaRoute(world, makeState({ area: "plaza" }), "plaza", "woods")).toBeNull();
    const oldTrailOpened = playKnot("old_trail_marker", {
      vars: { cavern_bridge_lit: true, jordan_joined: true },
      facts: { calmed: { "lodge-keeper": true, "quartz-guardian": true } },
    });
    expect(inkVariable(story, oldTrailOpened.ink, "found_old_trail")).toBe(true);

    // Story hints across acts & whereNext formatting
    const stages: readonly { state: State; chapter: string; area: string; preReveal: boolean }[] = [
      { state: makeState({ area: "bedroom" }), chapter: "Act 1", area: "kitchen", preReveal: true },
      {
        state: makeState({ area: "plaza", variables: { bay_road_open: true } }),
        chapter: "Act 2",
        area: "bay",
        preReveal: true,
      },
      {
        state: makeState({ area: "pass", variables: { visited_pass: true, jordan_joined: true } }),
        chapter: "Act 3",
        area: "pass",
        preReveal: true,
      },
      {
        state: makeState({ area: "mist", variables: { found_mist_way: true, seal_open: true } }),
        chapter: "Finale",
        area: "root-entry",
        preReveal: true,
      },
      {
        state: makeState({
          area: "enchanted",
          variables: { heard_wish: true, milo_revealed: true },
        }),
        chapter: "Celebration",
        area: "sanctuary",
        preReveal: false,
      },
      {
        state: makeState({ area: "kitchen", finale: "morning" }),
        chapter: "Epilogue",
        area: "kitchen",
        preReveal: false,
      },
    ];
    for (const s of stages) {
      const before = stableHash(s.state);
      const hint = resolveStoryHint(world, s.state);
      expect(stableHash(s.state)).toBe(before);
      expect(hint.chapter).toBe(s.chapter);
      expect(hint.targetArea).toBe(s.area);
      if (s.preReveal) {
        const goal = storySoFar(world, s.state).goal;
        const combined = [
          hint.chapter,
          hint.objective,
          hint.whereNext,
          hint.whatToDo,
          goal,
        ].join(" ");
        expect(combined.toLowerCase()).not.toContain("milo");
      }
    }

    const sixHops = resolveStoryHint(
      world,
      makeState({ area: "bedroom", variables: { bay_road_open: true } }),
    );
    expect(sixHops.whereNext).toBe("Head to Kitchen → Town plaza → … → Bubblegum Bay");
    const bus = resolveStoryHint(
      world,
      makeState({ area: "plaza", variables: { bay_road_open: true, visited_bay: true } }),
    );
    expect(bus.whereNext).toBe("Take the Star-Line Bus to Bubblegum Bay");
    const liftEdge: WayfinderEdge = {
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
        liftEdge,
      ),
    ).toBe("Ride the Ski Lift to Alpine Summit Overlook");
    expect(MADDIE_HINT_DURATION_MS).toBe(5500);
  });
});

describe("Milo foreshadowing arc and secrecy invariants", () => {
  it("passes miloArcIntegrityErrors and catches synthetic leaks and missing variable flips", () => {
    expect(miloArcIntegrityErrors(story, freshInk, defaultFacts)).toEqual([]);

    const makeSynthetic = (overrides: {
      schoolLine?: string;
      bayLine?: string;
      passBody?: string;
    }) => {
      const src = [
        "VAR milo_revealed = false",
        "VAR milo_beat_school = false",
        "VAR milo_beat_plaza = false",
        "VAR milo_beat_bay = false",
        "VAR milo_beat_pass = false",
        "VAR milo_beat_loft = false",
        "VAR vignette_flurry_seen = false",
        "VAR vignette_rowan_seen = false",
        "VAR vignette_bell_seen = false",
        "VAR vignette_coral_seen = false",
        "VAR vignette_pip_seen = false",
        "VAR vignette_mateo_seen = false",
        "=== milo_foreshadow_school ===",
        "~ milo_beat_school = true",
        overrides.schoolLine ?? "Milo sketches a tiny crayon rocket.",
        "-> DONE",
        "=== milo_foreshadow_plaza ===",
        "~ milo_beat_plaza = true",
        "Milo rolls an apple slice to a shy raccoon.",
        "-> DONE",
        "=== milo_foreshadow_bay ===",
        "~ milo_beat_bay = true",
        overrides.bayLine ?? "A tiny hand-drawn rocket shimmers inside.",
        "-> DONE",
        "=== milo_foreshadow_pass ===",
        overrides.passBody ?? "~ milo_beat_pass = true\nA four-note hum drifts past the pines.",
        "-> DONE",
        "=== milo_foreshadow_loft ===",
        "~ milo_beat_loft = true",
        "A torn sketchbook corner shows a caped hero.",
        "-> DONE",
        "=== journal ===",
        "{milo_beat_school: Quiet Clue: A classmate sketched rockets.}",
        "{milo_beat_plaza: Quiet Clue: A classmate shielded a raccoon.}",
        "{milo_beat_bay: Quiet Clue: A wrapper held a rocket doodle.}",
        "{milo_beat_pass: Quiet Clue: A shy hum drifted past the pines.}",
        "{milo_beat_loft: Quiet Clue: Found a torn comic hero sketch.}",
        "-> DONE",
        "=== vignette_mrs_flurry ===",
        "~ vignette_flurry_seen = true\nKettles whistling!\n-> DONE",
        "=== vignette_ms_rowan ===",
        "~ vignette_rowan_seen = true\nArt show tomorrow!\n-> DONE",
        "=== vignette_mr_bell ===",
        "~ vignette_bell_seen = true\nIntercom stuck!\n-> DONE",
        "=== vignette_ms_coral ===",
        "~ vignette_coral_seen = true\nRunaway beach balls!\n-> DONE",
        "=== vignette_mr_pip ===",
        "~ vignette_pip_seen = true\nToken jam!\n-> DONE",
        "=== vignette_chef_mateo ===",
        "~ vignette_mateo_seen = true\nRunaway flyers!\n-> DONE",
      ].join("\n");
      const compiled = compileStorySource(src).story;
      return { compiled, ink: createInkState(compiled, 1) };
    };

    const clean = makeSynthetic({});
    expect(miloArcIntegrityErrors(clean.compiled, clean.ink)).toEqual([]);

    const hoodLeak = makeSynthetic({ schoolLine: "Milo hid a purple hood in his bag." });
    expect(
      miloArcIntegrityErrors(hoodLeak.compiled, hoodLeak.ink).some((e) =>
        e.includes("classmate beat leaked culprit spoiler"),
      ),
    ).toBe(true);

    const bayLeak = makeSynthetic({ bayLine: "A rocket signed by Milo!" });
    expect(
      miloArcIntegrityErrors(bayLeak.compiled, bayLeak.ink).some((e) =>
        e.includes("milo_foreshadow_bay"),
      ),
    ).toBe(true);

    const noFlip = makeSynthetic({ passBody: "A four-note hum drifts past." });
    expect(
      miloArcIntegrityErrors(noFlip.compiled, noFlip.ink).some((e) =>
        e.includes("did not set milo_beat_pass = true"),
      ),
    ).toBe(true);
  });

  it("logs 5 Milo-free Quiet Clues and runs all 6 mini-boss empathy vignettes cleanly", () => {
    const allBeatsInk = setInkVariables(freshInk, {
      milo_beat_school: true,
      milo_beat_plaza: true,
      milo_beat_bay: true,
      milo_beat_pass: true,
      milo_beat_loft: true,
      milo_revealed: false,
    });
    const clues = journalNotes(world, { ...fresh, ink: allBeatsInk }).filter((n) =>
      n.startsWith("Quiet Clue:"),
    );
    expect(clues).toHaveLength(MILO_FORESHADOW_BEATS.length);
    for (const c of clues) expect(c).not.toMatch(/\bMilo\b/i);

    for (const v of MINIBOSS_VIGNETTES) {
      const run = playKnot(v.knot, { vars: { sue_joined: true, jordan_joined: true } });
      expect(run.ended, v.knot).toBe(true);
      expect(world.storyVariable(run.ink, v.variable), v.knot).toBe(true);
      expect(textOf(run)).not.toMatch(/\bMilo\b/i);
    }
    expect(
      miloSecrecyErrors(
        story,
        freshInk,
        MINIBOSS_VIGNETTES.map((v) => v.knot),
        defaultFacts,
      ),
    ).toEqual([]);
  });
});

describe("finale 3-tool seal, wake-up morning, credits, and Sunny Epilogue", () => {
  it("completes the 3-tool seal, clue-powered kid_talk_1..3, and hood-drop reconciliation", () => {
    const act3Vars = {
      clubhouse_claimed: true,
      fridge_fixed: true,
      garden_planted: true,
      hollow_crest_awakened: true,
      jordan_joined: true,
    };
    const flowers = playKnot("mist_flowers", {
      vars: act3Vars,
      facts: { calmed: { "moon-owl": true } },
    });
    expect(world.storyVariable(flowers.ink, "found_mist_way")).toBe(true);
    expect(parseCameraTags(flowers.lines[0]?.tags ?? []).zoom).toBe(1.09);

    const bridge = playKnot("gully_bridge", { vars: { has_lasso: true, sue_joined: true } });
    expect(world.storyVariable(bridge.ink, "rope_bridge")).toBe(true);

    const seal = playKnot("mist_seal", {
      vars: { has_flute: true, sue_joined: true, jordan_joined: true },
      choices: [0, 1, 3, 0],
    });
    expect(world.storyVariable(seal.ink, "seal_open")).toBe(true);
    expect(textOf(seal)).not.toMatch(/\b(kid|milo)\b/i);

    // Clue-powered kid_talk_1..2 stay strictly Milo-free; kid_talk_3 names Milo
    const talk1 = playKnot("kid_talk_1", {
      facts: { calmed: { "art-teacher": true } },
      choices: [0],
    });
    expect(textOf(talk1)).toContain("Ms. Rowan's missing purple markers");
    expect(textOf(talk1)).not.toMatch(/milo/i);
    const talk2 = playKnot("kid_talk_2", { vars: { milo_loft_glow_read: true }, choices: [0] });
    expect(textOf(talk2)).toContain("rocket sketches");
    expect(textOf(talk2)).not.toMatch(/milo/i);
    const talk3 = playKnot("kid_talk_3", { choices: [0] });
    expect(textOf(talk3)).toContain("{whisper}");

    // Hood-drop reconciliation sets milo_revealed and shifts forest from fizzy to golden
    const calm = playKnot("milo_calm", {
      vars: { milo_loft_glow_read: true, sue_joined: true, jordan_joined: true },
    });
    expect(world.storyVariable(calm.ink, "milo_revealed")).toBe(true);
    expect(textOf(calm)).toContain("I always notice you, Milo");
    expect(calm.lines.some((l) => parseExpressionTag(l.tags) === "happy")).toBe(true);
    expect(textOf(playKnot("ancient_tree", { vars: { milo_revealed: true } }))).toContain(
      "Golden-pastel light",
    );
    for (const line of calm.lines) {
      expect(stripRichText(line.text).length).toBeLessThanOrEqual(112);
    }
  });

  it("saves live forest on wake-up, blocks morning autosave, and enters credits", () => {
    // Save validation refuses finale saves while round-tripping dream saves
    expect(
      parseSave(JSON.stringify({ version: 9, state: { ...fresh, finale: "morning" } }), fresh),
    ).toBeNull();
    expect(stableHash(parseSave(serializeSave(fresh), fresh))).toBe(stableHash(fresh));

    const forest = createState(world, {
      area: "enchanted",
      spawn: "mist",
      party: ["maddie", "sue", "jordan"],
    });
    const woke = advanceDialogue(startDialogue(world, forest, "tree_ending"));
    expect(woke.ending?.area).toBe("enchanted");
    expect(woke.ending?.finale).toBeNull();
    expect(woke.state.area).toBe("bedroom");
    expect(woke.state.finale).toBe("morning");
    expect(woke.state.party.map((m) => m.id)).toEqual(["maddie"]);
    expect(world.storyVariable(woke.state.ink, "awake")).toBe(true);
    expect(world.storyVariable(woke.state.ink, "dreaming")).toBe(false);
    expect(woke.state.dialogue?.knot).toBe("mom");

    // Morning suppresses autosave, lantern, and flute; Milo visible in kitchen only in morning
    const morningState: State = { ...woke.state, area: "kitchen" };
    expect(autosaveNeeded(morningState, { ...morningState, area: "bedroom" })).toBe(false);
    expect(step(world, morningState, { ...none, lantern: true }).state.lantern).toBe(false);
    const miloNpc = world.areas.kitchen?.npcs.find((n) => n.id === "milo-hoodie");
    if (!miloNpc) throw new Error("milo-hoodie NPC missing");
    expect(npcVisible(world, forest, miloNpc)).toBe(false);
    expect(npcVisible(world, morningState, miloNpc)).toBe(true);

    // Front door talk opens credits & freezes world
    const toCredits = advanceDialogue(
      startDialogue(world, { ...morningState, dialogue: null }, "front_door_morning"),
    ).state;
    expect(toCredits.finale).toBe("credits");
    expect(step(world, toCredits, { ...none, move: { x: 1, y: 0 } }).state.player).toEqual(
      toCredits.player,
    );
    expect(creditsConfirmAllowed(1, true)).toBe(false);
    expect(creditsConfirmAllowed(12, true)).toBe(true);
    expect(
      titleFlow("continue", "continue", {
        up: false,
        down: false,
        left: false,
        right: false,
        confirm: true,
        cancel: false,
      }).action,
    ).toBe("continue");

    // Credits entries include befriended flute friends + owned stickers, plus WebP ending postcard
    const befriended: State = {
      ...fresh,
      ink: setInkVariables(fresh.ink, { pup_friend: true, squirrel_friend: true }),
      stickers: ["fountain-frog"],
    };
    expect(creditEntries(world, befriended).map((e) => e.name)).toEqual([
      "Maddie",
      "Pond Pup",
      "Acorn Squirrel",
      "Fountain Frog",
    ]);
    expect(parsePartyMember(squirrelJson, "acorn-squirrel.json").befriended).toBe(
      "squirrel_friend",
    );
    expect(storyTagErrors(["ending now", "credits: later"], world.areas)).toHaveLength(2);
    const emptyBedroom = { bedroom: { ...world.areas.bedroom!, spawns: {} } };
    expect(endingContentErrors(story, emptyBedroom)).toContain(
      "ending requires bedroom spawn bed",
    );

    const resolver: AtlasFrameResolver = {
      atlasFrame: (file, frameName) =>
        file === "characters/maddie/maddie.json"
          ? atlasImage(maddieAtlas, "assets/characters/maddie/maddie.png", frameName)
          : null,
    };
    const creditsView = buildCreditsView(world, { ...fresh, finale: "credits" }, resolver);
    expect(creditsView.visible).toBe(true);
    expect(creditsView.postcard).toEqual(DEFAULT_ENDING_POSTCARD);
    expect(existsSync("public/assets/ending/morning-postcard.webp")).toBe(true);
  });

  it("opens the Sunny Epilogue Sanctuary Festival only after milo_revealed", () => {
    const sanctuary = world.areas.sanctuary;
    const festFixture = content.fixtures.festival;
    if (!sanctuary || !festFixture) throw new Error("sanctuary/festival missing");

    const pre = createState(world, { area: "sanctuary", spawn: "entrance", seed: 1 });
    for (const id of ["milo", "rosie", "dad", "chef"]) {
      const npc = sanctuary.npcs.find((n) => n.id === id);
      expect(npc?.visibleWhile).toBe("milo_revealed");
      if (npc) expect(npcVisible(world, pre, npc)).toBe(false);
    }

    const fest = createState(world, festFixture);
    expect(sanctuary.npcs.filter((n) => npcVisible(world, fest, n))).toHaveLength(22);
    expect(storyTimeOfDay(world, fest).phase).toBe("golden-meadow");
    const baseAtm = evaluateAtmosphere("sanctuary", sanctuary.width, sanctuary.height, 120);
    expect(
      evaluateAtmosphere("sanctuary", sanctuary.width, sanctuary.height, 120, {
        sanctuaryFestival: true,
      }),
    ).toHaveLength(baseAtm.length + 14);

    // Grand Festival Toast pays once, never duplicates on replay
    const toastReady: State = {
      ...fest,
      ink: setInkVariables(fest.ink, {
        sanctuary_visited: true,
        sanctuary_reward_3: true,
        sanctuary_reward_8: true,
        sanctuary_reward_14: true,
      }),
    };
    const toast = playKnot("ranger_fern", {
      ink: toastReady.ink,
      facts: inkFacts(world, toastReady),
      choices: [0],
    });
    expect(world.storyVariable(toast.ink, "festival_toast_done")).toBe(true);
    expect(toast.lines.flatMap((l) => l.tags)).toContain("gift: coins 30");
    const replay = playKnot("ranger_fern", {
      ink: toast.ink,
      facts: inkFacts(world, { ...toastReady, ink: toast.ink }),
      choices: [0],
    });
    expect(replay.lines.flatMap((l) => l.tags).filter((t) => t.startsWith("gift:"))).toEqual([]);
  });
});

describe("Story Chronicle and Cast Directory with Milo secrecy", () => {
  it("evaluates Story Chronicle quests, clues, and scenes with zero /milo/i pre-reveal", () => {
    const empty = evaluateStoryChronicle(
      { storyVariable: () => undefined },
      { ink: "", cutscenesSeen: [] },
    );
    expect(empty).toMatchObject({
      questsTotal: 8,
      cluesTotal: 5,
      scenesTotal: 26,
      mysterySolved: false,
    });

    const preVars: Record<string, unknown> = {
      star_chart_done: true,
      kite_chain_done: true,
      lullaby_done: true,
      valley_spice_done: true,
      playground_locket_returned: true,
      milo_beat_school: true,
      milo_beat_plaza: true,
      milo_beat_bay: true,
      milo_beat_pass: true,
      milo_beat_loft: true,
      milo_revealed: false,
    };
    const pre = evaluateStoryChronicle(
      { storyVariable: (_ink, name) => preVars[name] },
      { ink: "", cutscenesSeen: [...STORY_SCENE_CUTSCENE_IDS] },
    );
    expect(pre.cluesFound).toBe(5);
    expect(pre.mysterySolved).toBe(false);
    expect(JSON.stringify(pre)).not.toMatch(/milo/i);

    const diskCutscenes = readdirSync("content/cutscenes")
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.replace(/\.json$/, ""))
      .sort();
    expect([...STORY_SCENE_CUTSCENE_IDS].sort()).toEqual(diskCutscenes);

    expect(SCENE_SPECS).toBe(SCENE_SPECS_DIRECT);
    const specsSrc = readFileSync("src/core/story-chronicle-specs.ts", "utf8");
    const scenesSrc = readFileSync("src/core/story-chronicle-scenes.ts", "utf8");
    expect(scenesSrc).not.toContain("./story-chronicle-specs");
    expect(specsSrc.split("\n").length).toBeLessThan(210);
    expect(scenesSrc.split("\n").length).toBeLessThan(190);
  });

  it("evaluates Cast Directory 22 members and masks Milo pre-reveal at 21/22", () => {
    expect(CAST_MEMBER_IDS).toHaveLength(22);
    expect(CAST_FILTERS).toEqual(["all", "party", "town", "leaders"]);
    expect(stepCastFilter("all", -1)).toBe("leaders");
    expect(CAST_EXPRESSION_ORDER).toHaveLength(5);
    expect(HEADER_CAST_MARKUP).not.toMatch(/<text\b/i);

    const freshDir = evaluateCastDirectory(world, fresh);
    expect(freshDir.totalCount).toBe(22);
    expect(freshDir.entries.filter((e) => e.met).map((e) => e.id)).toEqual([
      "fae",
      "maddie",
      "mom",
    ]);

    const preVars: Record<string, unknown> = {
      sue_joined: true,
      jordan_joined: true,
      met_dad: true,
      barnaby_gift: true,
      story_time: true,
      has_lasso: true,
      rosie_cottage_visited: true,
      buster_reward: true,
      sanctuary_visited: true,
      market_visited: true,
      parlor_visited: true,
      milo_loft_visited: true,
      milo_revealed: false,
    };
    const preState: CastDirectoryState = {
      ...fresh,
      area: "milo-house",
      party: [...fresh.party, { id: "sue" }, { id: "jordan" }],
      stickers: world.stickers.catalogue.map((s) => s.id),
      critters: Object.fromEntries(Object.keys(world.critters).map((id) => [id, "calm" as const])),
    };
    const preDir = evaluateCastDirectory({ storyVariable: (_ink, n) => preVars[n] }, preState);
    expect(preDir.metCount).toBe(21);
    expect(JSON.stringify(preDir)).not.toMatch(/milo/i);
    expect(preDir.entries.find((e) => e.id === "mystery-friend")?.displayName).toBe("???");

    const postDir = evaluateCastDirectory(
      { storyVariable: (_ink, n) => (n === "milo_revealed" ? true : preVars[n]) },
      preState,
    );
    expect(postDir.metCount).toBe(22);
    expect(postDir.complete).toBe(true);
    expect(postDir.entries.find((e) => e.id === "milo")?.displayName).toBe("Milo");
  });

  it("re-exports blessings-catalog exports reference-identically with zero cycles", () => {
    expect(blessings.KEEPSAKE_BLESSING_IDS).toBe(blessingsCatalog.KEEPSAKE_BLESSING_IDS);
    expect(blessings.KEEPSAKE_BLESSINGS).toBe(blessingsCatalog.KEEPSAKE_BLESSINGS);
    expect(blessings.isKeepsakeId).toBe(blessingsCatalog.isKeepsakeId);
    expect(blessings.keepsakeBlessingFor).toBe(blessingsCatalog.keepsakeBlessingFor);

    const blessingsSrc = readFileSync("src/core/blessings.ts", "utf8");
    const catalogSrc = readFileSync("src/core/blessings-catalog.ts", "utf8");
    expect(blessingsSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(catalogSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(catalogSrc).not.toMatch(/from\s+["']\.\/blessings["']/);
  });

  it("re-exports heart-to-hearts-catalog exports reference-identically with zero cycles", () => {
    expect(heartToHearts.HEART_TO_HEARTS).toBe(heartToHeartsCatalog.HEART_TO_HEARTS);
    expect(heartToHearts.LULLABY_FLUTE_SPOTS).toBe(heartToHeartsCatalog.LULLABY_FLUTE_SPOTS);

    const matchedGroup = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/core/heart-to-hearts-catalog.ts"));
    expect(matchedGroup?.name).toBe("core-engine");

    const h2hSrc = readFileSync("src/core/heart-to-hearts.ts", "utf8");
    const h2hCatalogSrc = readFileSync("src/core/heart-to-hearts-catalog.ts", "utf8");
    expect(h2hSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(h2hCatalogSrc.trimEnd().split("\n").length).toBeLessThan(200);
    expect(h2hCatalogSrc).not.toMatch(/from\s+["']\.\/heart-to-hearts["']/);

    const maddieHintSrc = readFileSync("src/ui/maddie-hint.ts", "utf8");
    const maddieCtrlSrc = readFileSync("src/ui/maddie-hint-controller.ts", "utf8");
    expect(maddieHintSrc.trimEnd().split("\n").length).toBeLessThan(250);
    expect(maddieCtrlSrc.trimEnd().split("\n").length).toBeLessThan(105);
    expect(maddieHintSrc).not.toMatch(/from\s+["']\.\/maddie-hint-controller["']/);
    expect(maddieCtrlSrc).toContain('from "./maddie-hint"');
    const matchedMaddieCtrl = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/ui/maddie-hint-controller.ts"));
    expect(matchedMaddieCtrl?.name).toBe("ui-overlays");
  });
});
