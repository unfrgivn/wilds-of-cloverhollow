import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  blankInput,
  createState,
  CUTSCENE_SKIP_HOLD_TICKS,
  findTriggeredCutscene,
  inkFacts,
  isCutsceneSeen,
  pointInPolygon,
  runInk,
  sceneryArea,
  setInkVariables,
  spawnParty,
  stableHash,
  startBattle,
  startCutscene,
  startDialogue,
  step,
  type Fixture,
  type State,
  type World,
} from "../../src/core";
import { HEART_TO_HEARTS } from "../../src/core/heart-to-hearts";
import {
  evaluateStoryChronicle,
  STORY_SCENE_CUTSCENE_IDS,
} from "../../src/core/story-chronicle";
import {
  loadContent,
  parseCutscene,
  type CutsceneValidationContext,
} from "../../src/content/load";
import {
  miloArcIntegrityErrors,
  miloSecrecyErrors,
  storyTagErrors,
  storyTags,
} from "../../src/content/story-checks";
import { parseRichText } from "../../src/ui/rich-text";

const content = loadContent();
const world = content.world;

function requireFixture(name: string): Fixture {
  const fixture = content.fixtures[name];
  if (fixture === undefined) throw new Error(`Missing fixture: ${name}`);
  return fixture;
}

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function advanceDialogueToClose(
  w: World,
  initial: State,
  options?: { choices?: readonly number[]; cutscenes?: boolean },
): { state: State; lines: string[]; speakers: string[] } {
  let state = initial;
  const lines: string[] = [];
  const speakers: string[] = [];
  let choiceCursor = 0;
  const stepOpts = options?.cutscenes === true ? { cutscenes: true } : undefined;

  for (let guard = 0; guard < 300 && state.dialogue !== null; guard += 1) {
    const dlg = state.dialogue;
    if (dlg.revealed < dlg.text.length) {
      state = step(w, state, { ...blankInput(), confirm: true }, stepOpts).state;
      if (state.dialogue !== null) {
        state = step(w, state, blankInput(), stepOpts).state;
      }
      continue;
    }
    if (lines[lines.length - 1] !== dlg.text) {
      lines.push(dlg.text);
      if (dlg.speaker !== null) speakers.push(dlg.speaker);
    }
    if (dlg.choices.length > 0) {
      const target = options?.choices?.[choiceCursor] ?? 0;
      if (dlg.selected !== target) {
        const dir = target > dlg.selected ? 1 : -1;
        state = step(w, state, { ...blankInput(), move: { x: 0, y: dir } }, stepOpts).state;
        state = step(w, state, blankInput(), stepOpts).state;
        continue;
      }
      choiceCursor += 1;
    }
    state = step(w, state, { ...blankInput(), confirm: true }, stepOpts).state;
    if (state.dialogue !== null) {
      state = step(w, state, blankInput(), stepOpts).state;
    }
  }
  return { state, lines, speakers };
}

function assertActorsWithinBounds(w: World, state: State, context: string): void {
  const rawArea = w.areas[state.area];
  if (rawArea === undefined) throw new Error(`Unknown area: ${state.area}`);
  const area = sceneryArea(w, state.ink, rawArea);
  expect(
    pointInPolygon(state.player, area.walkable),
    `${context}: fae outside walkable at (${state.player.x}, ${state.player.y})`,
  ).toBe(true);
  for (const blocker of area.blockers) {
    expect(
      pointInPolygon(state.player, blocker),
      `${context}: fae inside blocker at (${state.player.x}, ${state.player.y})`,
    ).toBe(false);
  }
  for (const member of state.party) {
    expect(
      pointInPolygon(member, area.walkable),
      `${context}: ${member.id} outside walkable at (${member.x}, ${member.y})`,
    ).toBe(true);
    for (const blocker of area.blockers) {
      expect(
        pointInPolygon(member, blocker),
        `${context}: ${member.id} inside blocker at (${member.x}, ${member.y})`,
      ).toBe(false);
    }
  }
}

function makeEnchantedState(overrides?: {
  miloRevealed?: boolean;
  forestFizzy?: boolean;
  party?: string[];
  player?: { x: number; y: number };
}): State {
  const fixture: Fixture = {
    area: "enchanted",
    spawn: "mist",
    seed: 1,
    party: overrides?.party ?? ["maddie", "sue", "jordan"],
    variables: {
      has_lantern: true,
      has_lasso: true,
      has_flute: true,
      sue_joined: true,
      jordan_joined: true,
      seal_open: true,
      forest_fizzy: overrides?.forestFizzy ?? true,
      milo_revealed: overrides?.miloRevealed ?? false,
    },
  };
  const base = createState(world, fixture, 1);
  if (overrides?.player === undefined) return base;
  const area = world.areas.enchanted;
  if (area === undefined) throw new Error("Missing enchanted area");
  const partyIds = base.party.map((member) => member.id);
  const party = spawnParty(
    world,
    base.ink,
    area,
    { x: overrides.player.x, y: overrides.player.y, facing: "right" },
    partyIds,
  );
  return { ...base, player: overrides.player, facing: "right", party };
}

function makeMistState(spawn: "field" | "forest", sealOpen = false): State {
  const fixture: Fixture = {
    area: "mist",
    spawn,
    seed: 1,
    party: ["maddie", "sue", "jordan"],
    variables: {
      has_lantern: true,
      has_lasso: true,
      has_flute: true,
      sue_joined: true,
      jordan_joined: true,
      stash_found: true,
      found_mist_way: true,
      rope_bridge: true,
      seal_open: sealOpen,
    },
  };
  return createState(world, fixture, 1);
}

function makeHoodedKidRewardState(options?: {
  miloRevealed?: boolean;
  encore?: boolean;
}): State {
  const base = makeEnchantedState({
    miloRevealed: options?.miloRevealed ?? false,
    forestFizzy: true,
    player: { x: 1060, y: 740 },
  });
  const critter = world.critters["hooded-kid"];
  if (critter === undefined) throw new Error("Missing hooded-kid critter");
  const battle = startBattle(world, base, critter, undefined, base.player, "instant");
  const rewardMessage = "The hooded kid slowed down! +10 XP!";
  const rewardBattle = {
    ...battle,
    phase: "reward" as const,
    message: rewardMessage,
    revealed: rewardMessage.length,
    rewardSticker: critter.sticker.id,
    ...(options?.encore === true
      ? {
          encore: {
            bossId: "hooded-kid",
            modifiers: [],
            trophyId: "encore-hooded-kid",
            trophyName: "Ancient Tree Encore Trophy",
            bonusCoins: 20,
          },
        }
      : {}),
  };
  return {
    ...base,
    tick: 10,
    battle: rewardBattle,
  };
}

function makeHeartToHeartState(cutsceneId: string, done = false): {
  state: State;
  knot: string;
  doneFlag: string;
  spotPoint: { x: number; y: number };
} {
  const configs: Record<
    string,
    {
      h2hId: (typeof HEART_TO_HEARTS)[number]["id"];
      area: string;
      spawn: string;
      party: string[];
      variables: Record<string, boolean>;
      stickers?: string[];
    }
  > = {
    "hth-maddie": {
      h2hId: "fae-maddie",
      area: "bedroom",
      spawn: "bed",
      party: ["maddie"],
      variables: { ate_breakfast: true, awake: true },
    },
    "hth-sue": {
      h2hId: "fae-sue",
      area: "bay",
      spawn: "plaza-road",
      party: ["maddie", "sue"],
      variables: { sue_joined: true, bluebird_calmed: true },
      stickers: ["bay-bluebird"],
    },
    "hth-jordan": {
      h2hId: "fae-jordan",
      area: "pass",
      spawn: "bus",
      party: ["maddie", "sue", "jordan"],
      variables: { sue_joined: true, jordan_joined: true, has_lantern: true },
    },
    "hth-sue-jordan": {
      h2hId: "sue-jordan",
      area: "cafe",
      spawn: "door",
      party: ["maddie", "sue", "jordan"],
      variables: { sue_joined: true, jordan_joined: true },
    },
    "hth-trio": {
      h2hId: "clubhouse-trio",
      area: "clubhouse",
      spawn: "ladder",
      party: ["maddie", "sue", "jordan"],
      variables: { clubhouse_claimed: true, sue_joined: true, jordan_joined: true },
    },
    "hth-sanctuary": {
      h2hId: "sanctuary-encore",
      area: "sanctuary",
      spawn: "entrance",
      party: ["maddie", "sue", "jordan"],
      variables: { sue_joined: true, jordan_joined: true, milo_revealed: true },
    },
  };
  const cfg = configs[cutsceneId];
  if (cfg === undefined) throw new Error(`Unknown H2H cutscene: ${cutsceneId}`);
  const spec = HEART_TO_HEARTS.find((item) => item.id === cfg.h2hId);
  if (spec === undefined) throw new Error(`Missing H2H spec: ${cfg.h2hId}`);
  const fixture: Fixture = {
    area: cfg.area,
    spawn: cfg.spawn,
    seed: 1,
    party: cfg.party,
    variables: {
      ...cfg.variables,
      [spec.doneVariable]: done,
    },
  };
  const base = createState(world, fixture, 1);
  const area = world.areas[cfg.area];
  if (area === undefined) throw new Error(`Missing area: ${cfg.area}`);
  const placedPlayer = { x: spec.point.x + 28, y: spec.point.y };
  const party = spawnParty(
    world,
    base.ink,
    area,
    { x: placedPlayer.x, y: placedPlayer.y, facing: "left" },
    cfg.party,
  );
  const state: State = {
    ...base,
    tick: 12,
    player: placedPlayer,
    facing: "left",
    party,
    ...(cfg.stickers === undefined ? {} : { stickers: cfg.stickers }),
    cutscenesSeen: ["dawn-wakeup", "sue-bay-intro", "jordan-pass-intro"],
  };
  return {
    state,
    knot: spec.knot,
    doneFlag: spec.doneVariable,
    spotPoint: spec.point,
  };
}

describe("E20 Stage 2: Live cutscene activation & harness determinism", () => {
  it("src/main.ts passes cutscenes: !paused && !harnessStepping into step(...)", () => {
    const mainSource = readFileSync("src/main.ts", "utf8");
    expect(mainSource).toContain("cutscenes: !paused && !harnessStepping");
  });

  it("triggers dawn-wakeup on bedroom tick 0 -> 1 only when cutscenes: true", () => {
    const start = createState(world, requireFixture("new-game"), 1);
    expect(start.area).toBe("bedroom");
    expect(start.tick).toBe(0);

    const omitted = step(world, start, blankInput()).state;
    expect(omitted.tick).toBe(1);
    expect(omitted.cutscene).toBeUndefined();

    const disabled = step(world, start, blankInput(), { cutscenes: false }).state;
    expect(disabled.tick).toBe(1);
    expect(disabled.cutscene).toBeUndefined();

    const enabled = step(world, start, blankInput(), { cutscenes: true }).state;
    expect(enabled.tick).toBe(1);
    expect(enabled.cutscene?.id).toBe("dawn-wakeup");
  });

  it("auto-triggers milo-hood-drop via after-calm on non-encore hooded-kid reward close", () => {
    const rewardState = makeHoodedKidRewardState();
    expect(rewardState.battle?.phase).toBe("reward");
    expect(rewardState.battle?.critterId).toBe("hooded-kid");
    expect(rewardState.battle?.encore).toBeUndefined();

    // Does NOT trigger when cutscenes: false.
    const noCutscenes = step(
      world,
      rewardState,
      { ...blankInput(), confirm: true },
      { cutscenes: false },
    ).state;
    expect(noCutscenes.battle).toBeNull();
    expect(noCutscenes.cutscene).toBeUndefined();

    // Auto-triggers milo-hood-drop when cutscenes: true and milo_revealed: false.
    const triggered = step(
      world,
      rewardState,
      { ...blankInput(), confirm: true },
      { cutscenes: true },
    ).state;
    expect(triggered.battle).toBeNull();
    expect(triggered.cutscene?.id).toBe("milo-hood-drop");

    // Does NOT trigger when milo_revealed is already true.
    const revealedReward = makeHoodedKidRewardState({ miloRevealed: true });
    const afterRevealed = step(
      world,
      revealedReward,
      { ...blankInput(), confirm: true },
      { cutscenes: true },
    ).state;
    expect(afterRevealed.battle).toBeNull();
    expect(afterRevealed.cutscene).toBeUndefined();

    // Does NOT trigger on Encore (battle.encore !== undefined).
    const encoreReward = makeHoodedKidRewardState({ encore: true });
    const afterEncore = step(
      world,
      encoreReward,
      { ...blankInput(), confirm: true },
      { cutscenes: true },
    ).state;
    expect(afterEncore.battle).toBeNull();
    expect(afterEncore.cutscene).toBeUndefined();
  });

  it("auto-triggers forest-seal-ritual after spatial Flute Wheel closes (never while open)", () => {
    let state = makeMistState("forest", false);
    state = { ...state, tick: 5 };
    expect(world.storyVariable(state.ink, "seal_open")).toBe(false);

    // Press Flute near mist-seal-shrine (1275, 525) from forest spawn (1180, 570).
    state = step(world, state, { ...blankInput(), flute: true }, { cutscenes: true }).state;
    expect(state.puzzleArea?.fluteWheel?.bellId).toBe("mist-seal-shrine");
    expect(state.cutscene).toBeUndefined();

    // Release flute and enter the shrine's 3-note melody: up (0), right (1), left (3).
    state = step(world, state, blankInput(), { cutscenes: true }).state;
    for (const choice of [0, 1, 3]) {
      state = step(world, state, { ...blankInput(), choose: choice }, { cutscenes: true }).state;
      state = step(world, state, blankInput(), { cutscenes: true }).state;
    }

    // Seal is now open, but fluteWheel is still open in its "matched" celebration window.
    expect(world.storyVariable(state.ink, "seal_open")).toBe(true);
    expect(state.puzzleArea?.fluteWheel?.status).toBe("matched");
    expect(state.cutscene).toBeUndefined();

    // Keep stepping until fluteWheel closes; cutscene MUST stay undefined while wheel is open,
    // and auto-trigger on the exact tick fluteWheel closes!
    let ticksWhileOpen = 0;
    for (let i = 0; i < 40 && state.puzzleArea?.fluteWheel !== undefined; i += 1) {
      expect(state.cutscene).toBeUndefined();
      ticksWhileOpen += 1;
      state = step(world, state, blankInput(), { cutscenes: true }).state;
    }
    expect(ticksWhileOpen).toBeGreaterThan(0);
    expect(state.puzzleArea?.fluteWheel).toBeUndefined();
    expect(state.cutscene?.id).toBe("forest-seal-ritual");

    // Verify cutscenes: false does NOT trigger on Flute Wheel close.
    let disabled = { ...makeMistState("forest", false), tick: 5 };
    disabled = step(world, disabled, { ...blankInput(), flute: true }, { cutscenes: false }).state;
    disabled = step(world, disabled, blankInput(), { cutscenes: false }).state;
    for (const choice of [0, 1, 3]) {
      disabled = step(world, disabled, { ...blankInput(), choose: choice }, { cutscenes: false })
        .state;
      disabled = step(world, disabled, blankInput(), { cutscenes: false }).state;
    }
    for (let i = 0; i < 40 && disabled.puzzleArea?.fluteWheel !== undefined; i += 1) {
      disabled = step(world, disabled, blankInput(), { cutscenes: false }).state;
    }
    expect(disabled.puzzleArea?.fluteWheel).toBeUndefined();
    expect(world.storyVariable(disabled.ink, "seal_open")).toBe(true);
    expect(disabled.cutscene).toBeUndefined();
  });

  it(
    "triggers forest-seal-ritual after mist_seal Ink solve [0, 1, 3, 0] and not on re-entry",
    () => {
    const base = { ...makeMistState("forest", false), tick: 5 };
    const opened = startDialogue(world, base, "mist_seal");
    expect(opened.dialogue?.knot).toBe("mist_seal");

    const solved = advanceDialogueToClose(world, opened, {
      choices: [0, 1, 3, 0],
      cutscenes: true,
    });
    expect(solved.state.dialogue).toBeNull();
    expect(world.storyVariable(solved.state.ink, "seal_open")).toBe(true);
    expect(solved.state.cutscene?.id).toBe("forest-seal-ritual");

    // Does NOT trigger when cutscenes: false.
    const solvedDisabled = advanceDialogueToClose(world, startDialogue(world, base, "mist_seal"), {
      choices: [0, 1, 3, 0],
      cutscenes: false,
    });
    expect(world.storyVariable(solvedDisabled.state.ink, "seal_open")).toBe(true);
    expect(solvedDisabled.state.cutscene).toBeUndefined();

    // Does NOT trigger on walking back into mist when seal_open was already true.
    const alreadyOpenPrev = { ...makeMistState("field", true), area: "field", tick: 20 };
    const alreadyOpenNext = { ...makeMistState("field", true), tick: 21 };
    expect(findTriggeredCutscene(world, alreadyOpenPrev, alreadyOpenNext)).toBeUndefined();
  });

  it(
    "triggers all 6 Heart-to-Heart cutscenes via before-knot and preserves Ink gifts/flags",
    () => {
    const hthSpecs = [
      {
        id: "hth-maddie",
        knot: "h2h_fae_maddie",
        doneFlag: "h2h_fae_maddie_done",
        firstLineFragment: "cross-legged on the warm rug",
        coinDelta: 10,
        snackDelta: 2,
      },
      {
        id: "hth-sue",
        knot: "h2h_fae_sue",
        doneFlag: "h2h_fae_sue_done",
        firstLineFragment: "sun-warmed pier planks",
        coinDelta: 12,
        snackDelta: 0,
      },
      {
        id: "hth-jordan",
        knot: "h2h_fae_jordan",
        doneFlag: "h2h_fae_jordan_done",
        firstLineFragment: "Snowflakes drift lazily",
        coinDelta: 12,
        snackDelta: 0,
      },
      {
        id: "hth-sue-jordan",
        knot: "h2h_sue_jordan",
        doneFlag: "h2h_sue_jordan_done",
        firstLineFragment: "sunlit Bon Appetit Cafe table",
        coinDelta: 12,
        snackDelta: 0,
      },
      {
        id: "hth-trio",
        knot: "h2h_clubhouse_trio",
        doneFlag: "h2h_clubhouse_trio_done",
        firstLineFragment: "Warm lantern light spills",
        coinDelta: 15,
        snackDelta: 2,
      },
      {
        id: "hth-sanctuary",
        knot: "h2h_sanctuary_encore",
        doneFlag: "h2h_sanctuary_encore_done",
        firstLineFragment: "sunlit alpine sky of the Wildlife Sanctuary",
        coinDelta: 25,
        snackDelta: 0,
      },
    ];

    for (const entry of hthSpecs) {
      const setup = makeHeartToHeartState(entry.id, false);
      const startCoins = setup.state.coins;
      const startSnacks = setup.state.snacks;

      // With cutscenes: false, opens dialogue directly and does NOT start cutscene.
      const withoutCutscenes = step(
        world,
        setup.state,
        { ...blankInput(), confirm: true },
        { cutscenes: false },
      ).state;
      expect(withoutCutscenes.cutscene).toBeUndefined();
      expect(withoutCutscenes.dialogue?.knot).toBe(entry.knot);

      // With cutscenes: true, intercepts before-knot, rewinds Ink, and starts the cutscene.
      const triggered = step(
        world,
        setup.state,
        { ...blankInput(), confirm: true },
        { cutscenes: true },
      ).state;
      expect(triggered.cutscene?.id).toBe(entry.id);
      expect(triggered.dialogue).toBeNull();
      expect(triggered.ink).toBe(setup.state.ink);

      // Step through choreography until sayKnot opens line 1 from the very start.
      let state = triggered;
      for (let i = 0; i < 300 && state.dialogue === null && state.cutscene !== undefined; i += 1) {
        state = step(world, state, blankInput(), { cutscenes: true }).state;
      }
      expect(state.dialogue?.knot).toBe(entry.knot);
      expect(state.dialogue?.text).toContain(entry.firstLineFragment);

      // Complete dialogue and finish cutscene; verify gifts and done flag are preserved.
      const talked = advanceDialogueToClose(world, state, { choices: [0], cutscenes: true });
      state = talked.state;
      for (let i = 0; i < 200 && state.cutscene !== undefined; i += 1) {
        state = step(world, state, blankInput(), { cutscenes: true }).state;
      }
      expect(state.cutscene).toBeUndefined();
      expect(isCutsceneSeen(state, entry.id)).toBe(true);
      expect(world.storyVariable(state.ink, entry.doneFlag)).toBe(true);
      expect(state.coins).toBe(startCoins + entry.coinDelta);
      expect(state.snacks).toBe(startSnacks + entry.snackDelta);

      // Does NOT trigger when already completed (*_done: true).
      const alreadyDoneSetup = makeHeartToHeartState(entry.id, true);
      const afterDoneConfirm = step(
        world,
        alreadyDoneSetup.state,
        { ...blankInput(), confirm: true },
        { cutscenes: true },
      ).state;
      expect(afterDoneConfirm.cutscene).toBeUndefined();
      expect(afterDoneConfirm.dialogue?.knot).toBe(entry.knot);
    }
  });
});

describe("E20 Stage 2: All 8 new cutscenes bounds, determinism & skip safety", () => {
  type Scenario = {
    label: string;
    id: string;
    expectedKnot: string;
    makeStart: () => State;
    verifyCompletion: (done: State) => void;
  };

  const scenarios: readonly Scenario[] = [
    {
      label: "milo-hood-drop (enchanted, full party)",
      id: "milo-hood-drop",
      expectedKnot: "milo_calm",
      makeStart: () => makeEnchantedState({ miloRevealed: false, player: { x: 1060, y: 740 } }),
      verifyCompletion: (done) => {
        expect(world.storyVariable(done.ink, "milo_revealed")).toBe(true);
      },
    },
    {
      label: "forest-seal-ritual (mist, field spawn)",
      id: "forest-seal-ritual",
      expectedKnot: "forest_seal_ritual_beat",
      makeStart: () => makeMistState("field", true),
      verifyCompletion: (done) => {
        expect(world.storyVariable(done.ink, "seal_open")).toBe(true);
      },
    },
    {
      label: "forest-seal-ritual (mist, forest spawn)",
      id: "forest-seal-ritual",
      expectedKnot: "forest_seal_ritual_beat",
      makeStart: () => makeMistState("forest", true),
      verifyCompletion: (done) => {
        expect(world.storyVariable(done.ink, "seal_open")).toBe(true);
      },
    },
    {
      label: "hth-maddie (bedroom)",
      id: "hth-maddie",
      expectedKnot: "h2h_fae_maddie",
      makeStart: () => makeHeartToHeartState("hth-maddie").state,
      verifyCompletion: (done) => {
        expect(world.storyVariable(done.ink, "h2h_fae_maddie_done")).toBe(true);
      },
    },
    {
      label: "hth-sue (bay)",
      id: "hth-sue",
      expectedKnot: "h2h_fae_sue",
      makeStart: () => makeHeartToHeartState("hth-sue").state,
      verifyCompletion: (done) => {
        expect(world.storyVariable(done.ink, "h2h_fae_sue_done")).toBe(true);
      },
    },
    {
      label: "hth-jordan (pass)",
      id: "hth-jordan",
      expectedKnot: "h2h_fae_jordan",
      makeStart: () => makeHeartToHeartState("hth-jordan").state,
      verifyCompletion: (done) => {
        expect(world.storyVariable(done.ink, "h2h_fae_jordan_done")).toBe(true);
      },
    },
    {
      label: "hth-sue-jordan (cafe)",
      id: "hth-sue-jordan",
      expectedKnot: "h2h_sue_jordan",
      makeStart: () => makeHeartToHeartState("hth-sue-jordan").state,
      verifyCompletion: (done) => {
        expect(world.storyVariable(done.ink, "h2h_sue_jordan_done")).toBe(true);
      },
    },
    {
      label: "hth-trio (clubhouse)",
      id: "hth-trio",
      expectedKnot: "h2h_clubhouse_trio",
      makeStart: () => makeHeartToHeartState("hth-trio").state,
      verifyCompletion: (done) => {
        expect(world.storyVariable(done.ink, "h2h_clubhouse_trio_done")).toBe(true);
      },
    },
    {
      label: "hth-sanctuary (sanctuary)",
      id: "hth-sanctuary",
      expectedKnot: "h2h_sanctuary_encore",
      makeStart: () => makeHeartToHeartState("hth-sanctuary").state,
      verifyCompletion: (done) => {
        expect(world.storyVariable(done.ink, "h2h_sanctuary_encore_done")).toBe(true);
      },
    },
  ];

  function runFullCutscene(scenario: Scenario): { hash: string; state: State; ticks: number } {
    let state = startCutscene(world, scenario.makeStart(), scenario.id);
    expect(state.cutscene?.id).toBe(scenario.id);
    let openedExpectedKnot = false;
    let ticks = 0;

    while (state.cutscene !== undefined && ticks < 1500) {
      if (state.dialogue !== null) {
        if (state.dialogue.knot === scenario.expectedKnot) openedExpectedKnot = true;
        state = advanceDialogueToClose(world, state, { choices: [0] }).state;
        assertActorsWithinBounds(world, state, `${scenario.label} after dialogue tick ${ticks}`);
        continue;
      }
      state = step(world, state, blankInput()).state;
      ticks += 1;
      assertActorsWithinBounds(world, state, `${scenario.label} tick ${ticks}`);
    }

    expect(openedExpectedKnot).toBe(true);
    expect(state.cutscene).toBeUndefined();
    expect(isCutsceneSeen(state, scenario.id)).toBe(true);
    scenario.verifyCompletion(state);
    return { hash: stableHash(state), state, ticks };
  }

  for (const scenario of scenarios) {
    it(
      `${scenario.label}: bounds every tick, deterministic hash, and skip pauses at sayKnot`,
      () => {
      const pass1 = runFullCutscene(scenario);
      const pass2 = runFullCutscene(scenario);
      expect(pass2.hash).toBe(pass1.hash);
      expect(pass2.ticks).toBe(pass1.ticks);

      // Hold-Cancel for CUTSCENE_SKIP_HOLD_TICKS fast-forwards choreography and pauses at sayKnot.
      let skipped = startCutscene(world, scenario.makeStart(), scenario.id);
      const holdCancel = { ...blankInput(), cancel: true };
      for (let i = 0; i < CUTSCENE_SKIP_HOLD_TICKS; i += 1) {
        skipped = step(world, skipped, holdCancel).state;
      }
      expect(skipped.cutscene?.id).toBe(scenario.id);
      expect(skipped.cutscene?.dialogueWaiting).toBe(true);
      expect(skipped.dialogue?.knot).toBe(scenario.expectedKnot);
      expect(skipped.cutscene?.cancelHoldTicks).toBe(0);
      assertActorsWithinBounds(world, skipped, `${scenario.label} after fast-forward`);

      // Completing sayKnot and remaining ticks still commits full rewards/reconciliation flags.
      skipped = advanceDialogueToClose(world, skipped, { choices: [0] }).state;
      for (let i = 0; i < 400 && skipped.cutscene !== undefined; i += 1) {
        skipped = step(world, skipped, blankInput()).state;
        assertActorsWithinBounds(world, skipped, `${scenario.label} post-skip tick ${i}`);
      }
      expect(skipped.cutscene).toBeUndefined();
      expect(isCutsceneSeen(skipped, scenario.id)).toBe(true);
      scenario.verifyCompletion(skipped);
    });
  }
});

describe("E20 Stage 2: parseCutscene validation for new trigger kinds", () => {
  const fresh = createState(world, requireFixture("new-game"), 1);
  const ctx: CutsceneValidationContext = {
    areas: world.areas,
    characters: world.characters,
    party: world.party,
    story: world.story,
    storyVariable: (name) => world.storyVariable(fresh.ink, name),
  };

  function validRaw(trigger: Record<string, unknown>): Record<string, unknown> {
    return {
      id: "sample-trigger",
      area: "enchanted",
      trigger,
      steps: [{ type: "wait", ticks: 4 }],
    };
  }

  it("accepts valid after-calm, on-variable, and before-knot triggers", () => {
    const afterCalm = parseCutscene(
      validRaw({ kind: "after-calm", area: "enchanted", critter: "hooded-kid" }),
      "content/cutscenes/sample-trigger.json",
      ctx,
    );
    expect(afterCalm.trigger).toEqual({
      kind: "after-calm",
      area: "enchanted",
      critter: "hooded-kid",
    });

    const onVariable = parseCutscene(
      validRaw({ kind: "on-variable", area: "mist", variable: "seal_open" }),
      "content/cutscenes/sample-trigger.json",
      ctx,
    );
    expect(onVariable.trigger).toEqual({
      kind: "on-variable",
      area: "mist",
      variable: "seal_open",
    });

    const beforeKnot = parseCutscene(
      validRaw({ kind: "before-knot", area: "bedroom", knot: "h2h_fae_maddie" }),
      "content/cutscenes/sample-trigger.json",
      ctx,
    );
    expect(beforeKnot.trigger).toEqual({
      kind: "before-knot",
      area: "bedroom",
      knot: "h2h_fae_maddie",
    });
  });

  it("rejects invalid after-calm, on-variable, and before-knot triggers", () => {
    // after-calm: missing critter or non-kebab critter.
    expect(() =>
      parseCutscene(
        validRaw({ kind: "after-calm", area: "enchanted" }),
        "content/cutscenes/sample-trigger.json",
        ctx,
      ),
    ).toThrow();
    expect(() =>
      parseCutscene(
        validRaw({ kind: "after-calm", area: "enchanted", critter: "Hooded_Kid" }),
        "content/cutscenes/sample-trigger.json",
        ctx,
      ),
    ).toThrow();

    // on-variable: undeclared variable.
    expect(() =>
      parseCutscene(
        validRaw({ kind: "on-variable", area: "mist", variable: "undeclared_var_xyz" }),
        "content/cutscenes/sample-trigger.json",
        ctx,
      ),
    ).toThrow();

    // before-knot: unknown knot.
    expect(() =>
      parseCutscene(
        validRaw({ kind: "before-knot", area: "bedroom", knot: "unknown_knot_xyz" }),
        "content/cutscenes/sample-trigger.json",
        ctx,
      ),
    ).toThrow();
  });
});

describe("E20 Stage 2: Rich Ink direction, secrecy audit & file line budgets", () => {
  const directedInkFiles = [
    "content/story/chapters/act1_morning.ink",
    "content/story/chapters/act1_school.ink",
    "content/story/chapters/act2_bay.ink",
    "content/story/chapters/act3_pass.ink",
    "content/story/chapters/act4_forest.ink",
    "content/story/party/heart_to_hearts.ink",
  ] as const;

  it(
    "verifies >= 60 valid numeric # cam: tags across 6 Ink files and >= 20 # pose: in act4_forest",
    () => {
    const camTagRe = /#\s*cam:\s*([^#\n]+)/g;
    const validCoordRe = /^\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*$/;
    let totalCamTags = 0;

    for (const file of directedInkFiles) {
      const source = readFileSync(file, "utf8");
      const matches = [...source.matchAll(camTagRe)];
      expect(matches.length, `${file} must have at least one # cam: tag`).toBeGreaterThan(0);
      for (const match of matches) {
        const coords = match[1] ?? "";
        expect(
          validCoordRe.test(coords),
          `${file} has malformed # cam: tag "${coords}"`,
        ).toBe(true);
      }
      totalCamTags += matches.length;
    }
    expect(totalCamTags).toBeGreaterThanOrEqual(60);

    const act4Source = readFileSync("content/story/chapters/act4_forest.ink", "utf8");
    const act4Poses = [...act4Source.matchAll(/#\s*pose:\s*[^#\n]+/g)];
    expect(act4Poses.length).toBeGreaterThanOrEqual(20);
  });

  it(
    "verifies heart_to_hearts.ink has # cam: and valid kinetic rich text across all 6 H2H knots",
    () => {
    const h2hSource = readFileSync("content/story/party/heart_to_hearts.ink", "utf8");
    const knotNames = [
      "h2h_fae_maddie",
      "h2h_fae_sue",
      "h2h_fae_jordan",
      "h2h_sue_jordan",
      "h2h_clubhouse_trio",
      "h2h_sanctuary_encore",
    ];

    for (let i = 0; i < knotNames.length; i += 1) {
      const knot = knotNames[i];
      if (knot === undefined) continue;
      const startIdx = h2hSource.indexOf(`=== ${knot} ===`);
      expect(startIdx, `missing knot ${knot}`).toBeGreaterThanOrEqual(0);
      const nextKnot = knotNames[i + 1];
      const endIdx =
        nextKnot === undefined ? h2hSource.length : h2hSource.indexOf(`=== ${nextKnot} ===`);
      const section = h2hSource.slice(startIdx, endIdx);

      expect(section, `${knot} missing # cam: tag`).toMatch(/#\s*cam:\s*\d+\s*,\s*\d+/);

      // Run the knot in real Ink and confirm valid kinetic rich text with zero unparsed braces.
      const base = createState(world, requireFixture("new-game"), 1);
      const ink = setInkVariables(base.ink, {
        sue_joined: true,
        jordan_joined: true,
        clubhouse_claimed: true,
        milo_revealed: knot === "h2h_sanctuary_encore",
      });
      let res = runInk(world.story, ink, { type: "start", knot }, inkFacts(world, base));
      let sawMarkup = false;
      for (let stepIdx = 0; stepIdx < 60; stepIdx += 1) {
        if (res.line !== null) {
          const parsed = parseRichText(res.line.text);
          expect(parsed.plain, `${knot} had unparsed braces in "${res.line.text}"`).not.toMatch(
            /[{}]/,
          );
          if (parsed.hasMarkup) sawMarkup = true;
        }
        if (res.ended) break;
        res =
          res.choices.length > 0
            ? runInk(world.story, res.ink, { type: "choose", index: 0 }, inkFacts(world, base))
            : runInk(world.story, res.ink, { type: "next" }, inkFacts(world, base));
      }
      expect(res.ended, `${knot} did not reach DONE`).toBe(true);
      expect(sawMarkup, `${knot} must contain kinetic rich text markup`).toBe(true);
    }
  });

  it("verifies storyTagErrors returns [] across the full compiled story", () => {
    const shopBadgePrices = Object.fromEntries(
      world.badges.badges.flatMap((item) =>
        item.unlock.kind === "shop" ? [[item.id, item.unlock.price]] : [],
      ),
    );
    const errors = storyTagErrors(
      storyTags(world.story),
      world.areas,
      Object.fromEntries(world.arcade.counter.prizes.map((item) => [item.prize, item.price])),
      Object.fromEntries(world.treats.map((item) => [item.id, item.price])),
      Object.fromEntries(world.treatBaskets.map((item) => [item.id, item.price])),
      Object.fromEntries(world.garden.seeds.map((item) => [item.id, item.price])),
      shopBadgePrices,
      new Set(world.badges.badges.map((item) => item.id)),
    );
    expect(errors).toEqual([]);
  });

  it(
    "verifies forest_seal_ritual_beat for full/solo party (<= 112 chars) with zero Milo leaks",
    () => {
    const base = createState(world, requireFixture("mist"), 1);
    for (const mode of ["full-party", "solo-party"] as const) {
      const ink = setInkVariables(base.ink, {
        sue_joined: mode === "full-party",
        jordan_joined: mode === "full-party",
        seal_open: true,
        milo_revealed: false,
      });
      let res = runInk(
        world.story,
        ink,
        { type: "start", knot: "forest_seal_ritual_beat" },
        inkFacts(world, base),
      );
      const lines: string[] = [];
      for (let guard = 0; guard < 40; guard += 1) {
        if (res.line !== null) {
          const parsed = parseRichText(res.line.text);
          expect(parsed.plain, `${mode} unparsed braces: ${res.line.text}`).not.toMatch(/[{}]/);
          expect(
            parsed.plain.length,
            `${mode} line exceeds 112 chars (${parsed.plain.length}): "${parsed.plain}"`,
          ).toBeLessThanOrEqual(112);
          expect(parsed.plain).not.toMatch(/milo/i);
          lines.push(parsed.plain);
        }
        if (res.ended) break;
        res = runInk(world.story, res.ink, { type: "next" }, inkFacts(world, base));
      }
      expect(res.ended).toBe(true);
      expect(lines.length).toBe(mode === "full-party" ? 4 : 2);
    }

    // Secrecy audit for forest_seal_ritual_beat + mist_seal + all pre-reveal H2H knots.
    const preRevealInk = setInkVariables(base.ink, {
      has_flute: true,
      sue_joined: true,
      jordan_joined: true,
      clubhouse_claimed: true,
      seal_open: false,
      milo_revealed: false,
    });
    const secrecyIssues = miloSecrecyErrors(
      world.story,
      preRevealInk,
      [
        "forest_seal_ritual_beat",
        "mist_seal",
        "h2h_fae_maddie",
        "h2h_fae_sue",
        "h2h_fae_jordan",
        "h2h_sue_jordan",
        "h2h_clubhouse_trio",
      ],
      inkFacts(world, base),
    );
    expect(secrecyIssues).toEqual([]);
  });

  it(
    "verifies miloArcIntegrityErrors is [] and Chronicle pre-reveal hides Milo across 24 scenes",
    () => {
    const fresh = createState(world, requireFixture("new-game"), 1);
    expect(miloArcIntegrityErrors(world.story, fresh.ink, inkFacts(world, fresh))).toEqual([]);

    const preRevealInk = setInkVariables(fresh.ink, {
      milo_beat_school: true,
      milo_beat_plaza: true,
      milo_beat_bay: true,
      milo_beat_pass: true,
      milo_beat_loft: true,
      playground_swing_memory_seen: true,
      echo_sprout_song_seen: true,
      echo_park_ribbon_seen: true,
      milo_revealed: false,
    });
    const chronicle = evaluateStoryChronicle(world, {
      ink: preRevealInk,
      cutscenesSeen: [...STORY_SCENE_CUTSCENE_IDS],
    });
    expect(chronicle.scenesTotal).toBe(26);
    expect(chronicle.mysterySolved).toBe(false);
    expect(JSON.stringify(chronicle)).not.toMatch(/milo/i);
  });

  it("enforces file line budgets across modified core/shell/ui files", () => {
    expect(lineCount("src/main.ts")).toBeLessThan(880);
    expect(lineCount("src/core/sim.ts")).toBeLessThan(800);
    expect(lineCount("src/core/music.ts")).toBeLessThan(520);
    expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(340);
  });
});
