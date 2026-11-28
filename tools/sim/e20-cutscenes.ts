import {
  blankInput,
  createState,
  isCutsceneSeen,
  pointInPolygon,
  sceneryArea,
  soundCues,
  spawnParty,
  stableHash,
  startCutscene,
  step,
  type Fixture,
  type State,
  type World,
} from "../../src/core";
import { loadContent } from "../../src/content/load";

const MAX_TICKS = 1500;

type SceneReport = {
  id: string;
  tick: number;
  hash: string;
  seen: boolean;
  sfxCues: string[];
};

type E20SimReport = {
  dawnWakeup: SceneReport;
  forestSealRitual: SceneReport & { sealOpen: boolean; fairiesSpawned: boolean };
  miloHoodDrop: SceneReport & { miloRevealed: boolean; treeCalmed: boolean };
  hthMaddie: SceneReport & { doneFlag: boolean; coinsDelta: number; snacksDelta: number };
};

function assertInBounds(world: World, state: State, label: string): void {
  const rawArea = world.areas[state.area];
  if (rawArea === undefined) throw new Error(`${label}: unknown area ${state.area}`);
  const area = sceneryArea(world, state.ink, rawArea);
  const actors = [
    { name: "fae", point: state.player },
    ...state.party.map((member) => ({ name: member.id, point: member })),
  ];
  for (const actor of actors) {
    if (!pointInPolygon(actor.point, area.walkable)) {
      throw new Error(
        `${label}: ${actor.name} left walkable area at tick ${state.tick} ` +
          `(${actor.point.x}, ${actor.point.y})`,
      );
    }
    for (const blocker of area.blockers) {
      if (pointInPolygon(actor.point, blocker)) {
        throw new Error(
          `${label}: ${actor.name} entered blocker at tick ${state.tick} ` +
            `(${actor.point.x}, ${actor.point.y})`,
        );
      }
    }
  }
}

function advanceDialogue(world: World, initial: State, label: string): State {
  let state = initial;
  for (let guard = 0; guard < 300 && state.dialogue !== null; guard += 1) {
    const dlg = state.dialogue;
    if (dlg.revealed < dlg.text.length) {
      state = step(world, state, { ...blankInput(), confirm: true }, { cutscenes: true }).state;
      if (state.dialogue !== null) {
        state = step(world, state, blankInput(), { cutscenes: true }).state;
      }
      continue;
    }
    state = step(world, state, { ...blankInput(), confirm: true }, { cutscenes: true }).state;
    if (state.dialogue !== null) {
      state = step(world, state, blankInput(), { cutscenes: true }).state;
    }
  }
  if (state.dialogue !== null) throw new Error(`${label}: dialogue did not close`);
  return state;
}

function runDawnWakeup(world: World, fixture: Fixture): SceneReport {
  let prev = createState(world, fixture, 1);
  const sfx = new Set<string>();

  // Tick 0 -> 1 auto-triggers dawn-wakeup with cutscenes: true.
  const first = step(world, prev, blankInput(), { cutscenes: true }).state;
  for (const cue of soundCues(prev, first, world)) sfx.add(cue);
  if (first.cutscene?.id !== "dawn-wakeup") {
    throw new Error(`dawn-wakeup did not auto-trigger on tick 0->1 (got ${first.cutscene?.id})`);
  }
  assertInBounds(world, first, "dawn-wakeup");
  prev = first;

  for (let i = 0; i < MAX_TICKS && prev.cutscene !== undefined; i += 1) {
    const next = step(world, prev, blankInput(), { cutscenes: true }).state;
    assertInBounds(world, next, "dawn-wakeup");
    for (const cue of soundCues(prev, next, world)) sfx.add(cue);
    prev = next;
  }

  if (prev.cutscene !== undefined) throw new Error("dawn-wakeup did not finish");
  const seen = isCutsceneSeen(prev, "dawn-wakeup");
  if (!seen) throw new Error("dawn-wakeup missing from cutscenesSeen");
  return {
    id: "dawn-wakeup",
    tick: prev.tick,
    hash: stableHash(prev),
    seen,
    sfxCues: [...sfx].sort(),
  };
}

function runForestSealRitual(world: World): SceneReport & {
  sealOpen: boolean;
  fairiesSpawned: boolean;
} {
  const fixture: Fixture = {
    area: "mist",
    spawn: "forest",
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
      seal_open: false,
    },
  };
  let prev: State = { ...createState(world, fixture, 1), tick: 5 };
  const sfx = new Set<string>();

  const stepLive = (input: State["previousInput"]): State => {
    const next = step(world, prev, input, { cutscenes: true }).state;
    for (const cue of soundCues(prev, next, world)) sfx.add(cue);
    assertInBounds(world, next, "forest-seal-ritual");
    prev = next;
    return next;
  };

  // Open spatial Harmony Flute Wheel at mist-seal-shrine and play up (0), right (1), left (3).
  stepLive({ ...blankInput(), flute: true });
  if (prev.puzzleArea?.fluteWheel?.bellId !== "mist-seal-shrine") {
    throw new Error("mist-seal-shrine Flute Wheel did not open");
  }
  stepLive(blankInput());
  for (const note of [0, 1, 3]) {
    stepLive({ ...blankInput(), choose: note });
    stepLive(blankInput());
  }
  if (prev.puzzleArea?.fluteWheel?.status !== "matched") {
    throw new Error("mist-seal-shrine Flute Wheel did not match");
  }

  // Wait for Flute Wheel to close; cutscene must NOT start while wheel is open.
  for (let i = 0; i < 40 && prev.puzzleArea?.fluteWheel !== undefined; i += 1) {
    if (prev.cutscene !== undefined) {
      throw new Error("forest-seal-ritual started while fluteWheel was still open");
    }
    stepLive(blankInput());
  }
  if (prev.cutscene?.id !== "forest-seal-ritual") {
    throw new Error(
      `forest-seal-ritual did not auto-trigger after wheel close (got ${prev.cutscene?.id})`,
    );
  }

  let openedBeat = false;
  let fairiesSpawned = false;
  for (let i = 0; i < MAX_TICKS && prev.cutscene !== undefined; i += 1) {
    if (prev.dialogue !== null) {
      if (prev.dialogue.knot === "forest_seal_ritual_beat") openedBeat = true;
      prev = advanceDialogue(world, prev, "forest-seal-ritual");
      assertInBounds(world, prev, "forest-seal-ritual");
      continue;
    }
    stepLive(blankInput());
    const temps = prev.cutscene?.tempActors ?? [];
    if (
      temps.some((a) => a.id === "fairy-lavender") &&
      temps.some((a) => a.id === "fairy-mint")
    ) {
      fairiesSpawned = true;
    }
  }

  if (prev.cutscene !== undefined) throw new Error("forest-seal-ritual did not finish");
  if (!openedBeat) throw new Error("forest_seal_ritual_beat dialogue did not open");
  if (!fairiesSpawned) throw new Error("forest-seal-ritual did not spawn fairy temp actors");
  const sealOpen = world.storyVariable(prev.ink, "seal_open") === true;
  if (!sealOpen) throw new Error("seal_open was not true after forest-seal-ritual");
  const seen = isCutsceneSeen(prev, "forest-seal-ritual");
  if (!seen) throw new Error("forest-seal-ritual missing from cutscenesSeen");

  return {
    id: "forest-seal-ritual",
    tick: prev.tick,
    hash: stableHash(prev),
    seen,
    sealOpen,
    fairiesSpawned,
    sfxCues: [...sfx].sort(),
  };
}

function runMiloHoodDrop(world: World): SceneReport & {
  miloRevealed: boolean;
  treeCalmed: boolean;
} {
  const fixture: Fixture = {
    area: "enchanted",
    spawn: "mist",
    seed: 1,
    party: ["maddie", "sue", "jordan"],
    variables: {
      has_lantern: true,
      has_lasso: true,
      has_flute: true,
      sue_joined: true,
      jordan_joined: true,
      seal_open: true,
      forest_fizzy: true,
      milo_revealed: false,
    },
  };
  const base = createState(world, fixture, 1);
  const enchanted = world.areas.enchanted;
  if (enchanted === undefined) throw new Error("Missing enchanted area");
  const party = spawnParty(
    world,
    base.ink,
    enchanted,
    { x: 1060, y: 740, facing: "right" },
    ["maddie", "sue", "jordan"],
  );
  let prev = startCutscene(
    world,
    { ...base, player: { x: 1060, y: 740 }, facing: "right", party },
    "milo-hood-drop",
  );
  if (prev.cutscene?.id !== "milo-hood-drop") {
    throw new Error("milo-hood-drop failed to start");
  }

  const sfx = new Set<string>();
  let openedMiloCalm = false;
  let treeCalmed = false;

  for (let i = 0; i < MAX_TICKS && prev.cutscene !== undefined; i += 1) {
    if (prev.dialogue !== null) {
      if (prev.dialogue.knot === "milo_calm") openedMiloCalm = true;
      prev = advanceDialogue(world, prev, "milo-hood-drop");
      assertInBounds(world, prev, "milo-hood-drop");
      continue;
    }
    const next = step(world, prev, blankInput(), { cutscenes: true }).state;
    assertInBounds(world, next, "milo-hood-drop");
    for (const cue of soundCues(prev, next, world)) sfx.add(cue);
    if (next.cutscene?.propOverrides["tree-scribbles"] === "calm") {
      treeCalmed = true;
    }
    prev = next;
  }

  if (prev.cutscene !== undefined) throw new Error("milo-hood-drop did not finish");
  if (!openedMiloCalm) throw new Error("milo_calm dialogue did not open");
  if (!treeCalmed) throw new Error("tree-scribbles did not calm during bloom beat");
  const miloRevealed = world.storyVariable(prev.ink, "milo_revealed") === true;
  if (!miloRevealed) throw new Error("milo_revealed was not true after milo-hood-drop");
  const seen = isCutsceneSeen(prev, "milo-hood-drop");
  if (!seen) throw new Error("milo-hood-drop missing from cutscenesSeen");

  return {
    id: "milo-hood-drop",
    tick: prev.tick,
    hash: stableHash(prev),
    seen,
    miloRevealed,
    treeCalmed,
    sfxCues: [...sfx].sort(),
  };
}

function runHthMaddie(world: World): SceneReport & {
  doneFlag: boolean;
  coinsDelta: number;
  snacksDelta: number;
} {
  const fixture: Fixture = {
    area: "bedroom",
    spawn: "bed",
    seed: 1,
    party: ["maddie"],
    variables: {
      awake: true,
      ate_breakfast: true,
      h2h_fae_maddie_done: false,
    },
  };
  const base = createState(world, fixture, 1);
  const bedroom = world.areas.bedroom;
  if (bedroom === undefined) throw new Error("Missing bedroom area");
  const playerPos = { x: 675, y: 485 };
  const party = spawnParty(
    world,
    base.ink,
    bedroom,
    { x: playerPos.x, y: playerPos.y, facing: "left" },
    ["maddie"],
  );
  let prev: State = {
    ...base,
    tick: 12,
    player: playerPos,
    facing: "left",
    party,
    cutscenesSeen: ["dawn-wakeup"],
  };
  const startCoins = prev.coins;
  const startSnacks = prev.snacks;
  const sfx = new Set<string>();

  // Confirm Heart spot with live cutscenes: true -> auto-triggers hth-maddie via before-knot.
  const triggered = step(world, prev, { ...blankInput(), confirm: true }, { cutscenes: true })
    .state;
  for (const cue of soundCues(prev, triggered, world)) sfx.add(cue);
  if (triggered.cutscene?.id !== "hth-maddie") {
    throw new Error(`hth-maddie did not auto-trigger (got ${triggered.cutscene?.id})`);
  }
  assertInBounds(world, triggered, "hth-maddie");
  prev = triggered;

  let openedKnot = false;
  for (let i = 0; i < MAX_TICKS && prev.cutscene !== undefined; i += 1) {
    if (prev.dialogue !== null) {
      if (prev.dialogue.knot === "h2h_fae_maddie") openedKnot = true;
      prev = advanceDialogue(world, prev, "hth-maddie");
      assertInBounds(world, prev, "hth-maddie");
      continue;
    }
    const next = step(world, prev, blankInput(), { cutscenes: true }).state;
    assertInBounds(world, next, "hth-maddie");
    for (const cue of soundCues(prev, next, world)) sfx.add(cue);
    prev = next;
  }

  if (prev.cutscene !== undefined) throw new Error("hth-maddie did not finish");
  if (!openedKnot) throw new Error("h2h_fae_maddie dialogue did not open");
  const doneFlag = world.storyVariable(prev.ink, "h2h_fae_maddie_done") === true;
  if (!doneFlag) throw new Error("h2h_fae_maddie_done was not set to true");
  const coinsDelta = prev.coins - startCoins;
  const snacksDelta = prev.snacks - startSnacks;
  if (coinsDelta !== 10 || snacksDelta !== 2) {
    throw new Error(
      `hth-maddie reward mismatch: expected +10/+2, got +${coinsDelta}/+${snacksDelta}`,
    );
  }
  const seen = isCutsceneSeen(prev, "hth-maddie");
  if (!seen) throw new Error("hth-maddie missing from cutscenesSeen");

  return {
    id: "hth-maddie",
    tick: prev.tick,
    hash: stableHash(prev),
    seen,
    doneFlag,
    coinsDelta,
    snacksDelta,
    sfxCues: [...sfx].sort(),
  };
}

function runAll(): E20SimReport {
  const content = loadContent();
  const newGame = content.fixtures["new-game"];
  if (newGame === undefined) throw new Error("new-game fixture missing");
  return {
    dawnWakeup: runDawnWakeup(content.world, newGame),
    forestSealRitual: runForestSealRitual(content.world),
    miloHoodDrop: runMiloHoodDrop(content.world),
    hthMaddie: runHthMaddie(content.world),
  };
}

const first = runAll();
const second = runAll();
if (JSON.stringify(first) !== JSON.stringify(second)) {
  throw new Error("Determinism mismatch across two passes of e20-cutscenes");
}

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(first));
} else {
  const seal = first.forestSealRitual;
  console.log(
    `e20-cutscenes: ` +
      `dawn-wakeup@${first.dawnWakeup.tick}(${first.dawnWakeup.hash.slice(0, 10)}) ` +
      `forest-seal-ritual@${seal.tick}(${seal.hash.slice(0, 10)}) ` +
      `milo-hood-drop@${first.miloHoodDrop.tick}(${first.miloHoodDrop.hash.slice(0, 10)}) ` +
      `hth-maddie@${first.hthMaddie.tick}(${first.hthMaddie.hash.slice(0, 10)}) ok`,
  );
}
