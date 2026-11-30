import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  loadContent,
  parseArcade,
  parseTreatBaskets,
  parseTreats,
  storyTagErrors,
  storyTags,
} from "../../../src/content/load";
import {
  activeBlessingEffects,
  activeClubhouseSwatch,
  activeClubhouseVisitor,
  addTreat,
  applyBlessingCheckSpec,
  applyCalmSparkleBonus,
  availableFishToTrade,
  battleCommands,
  battleView,
  bedroomShelfCapacity,
  blankInput,
  blessingEffectsFromIds,
  carriedTreats,
  CLUBHOUSE_SWATCH_IDS,
  CLUBHOUSE_SWATCHES,
  CLUBHOUSE_VISITOR_POINT,
  CLUBHOUSE_VISITORS,
  clubhouseVisitorNpc,
  createState,
  critterFieldNote,
  cycleClubhouseVisitor,
  effectiveAreaNpcs,
  effectiveWalkSpeed,
  eligibleClubhouseVisitors,
  equipClubhouseSwatch,
  exchangeCoinsForTickets,
  fishBiteTicksWithBlessing,
  hasPlushPedestals,
  inkFacts,
  isSwatchUnlocked,
  journalKeepsakes,
  KEEPSAKE_BLESSING_IDS,
  normalizeDecor,
  openArcade,
  parseSave,
  plushPedestalPrice,
  purchaseTreatBasket,
  resetBedroomShelfPrizes,
  resolvedBedroomShelfPrizes,
  rollAttackGrade,
  serializeSave,
  setInkVariables,
  soundCues,
  stableHash,
  STAR_GEM_VARIABLES,
  startDialogue,
  step,
  swatchPriceFor,
  targetInteractable,
  toggleBedroomShelfPrize,
  totalCaughtFishCount,
  totalTreatCount,
  tradeFishCatch,
  unlockClubhouseSwatch,
  unlockPlushPedestals,
  withDecor,
  type ActionFrame,
  type Battle,
  type CheckSpec,
  type ClubhouseSwatchId,
  type Fixture,
  type InkFacts,
  type PartyMember,
  type State,
  type TacoTopping,
} from "../../../src/core";
import {
  dreamBlessingBonuses,
  evaluateKeepsakeBlessings,
  evaluateKeepsakeBlessingsFromIds,
  isKeepsakeId,
  KEEPSAKE_BLESSINGS,
  keepsakeBlessingFor,
} from "../../../src/core/blessings";
import { createInkState, runInk } from "../../../src/core/ink";
import type { KeepsakeId } from "../../../src/core/journal";
import {
  countDecorCustomizations,
  countEncoreTrophies,
  countSolvedPuzzles,
  evaluateMeritRibbons,
  evaluateMeritRibbonsFromJournal,
  MERIT_RIBBON_IDS,
  newlyEarnedRibbons,
  type MeritRibbonId,
} from "../../../src/core/ribbons";
import { effectRecipe } from "../../../src/platform/audio-effects";
import {
  defaultMinigameRecords,
  type MinigameRecords,
} from "../../../src/platform/minigame-records";
import { dialoguePartner } from "../../../src/render/animation";
import {
  evaluateBedroomDisplay,
  evaluateClubhouseDecor,
  evaluateClubhouseDisplay,
} from "../../../src/render/clubhouse-display";
import {
  areaEntityAtlases,
  computeGlowTransform,
  evaluateStarGemGlints,
} from "../../../src/render/overworld-render";
import { areaMediaAtlases } from "../../../src/shell/assets";
import {
  canOverworldSteer,
  canPhotoMode,
  createInputShortcuts,
  isOverworldFree,
  type OverlayGateContext,
  type ShortcutKeyEvent,
} from "../../../src/shell/input-shortcuts";
import { buildJournalView } from "../../../src/shell/view-models";
import { blessingStarMarkup } from "../../../src/ui/journal-blessings";
import {
  createMeritRibbonEmblem,
  meritRibbonEmblemMarkup,
} from "../../../src/ui/journal-ribbons";
import arcadeJson from "../../../content/arcade.json";
import prizesJson from "../../../content/prizes.json";

const content = loadContent();
const { world } = content;
const none: ActionFrame = blankInput();
const confirmFrame: ActionFrame = { ...none, confirm: true };

function fixtureOf(name: string): Fixture {
  const fixture = content.fixtures[name];
  if (fixture === undefined) throw new Error(`missing fixture ${name}`);
  return fixture;
}

function withVars(state: State, vars: Record<string, boolean | number>): State {
  return { ...state, ink: setInkVariables(state.ink, vars) };
}

function press(state: State, key: "confirm" | "cancel" = "confirm"): State {
  const down = step(world, state, { ...none, [key]: true }).state;
  return step(world, down, none).state;
}

function stateIn(
  areaId: string,
  overrides: Partial<State> = {},
  inkVars: Record<string, boolean | number> = {},
): State {
  const base = createState(world, fixtureOf("new-game"), 1);
  const area = world.areas[areaId];
  const spawn = area === undefined ? base.player : Object.values(area.spawns)[0] ?? base.player;
  const ink =
    Object.keys(inkVars).length === 0 ? base.ink : setInkVariables(base.ink, inkVars);
  return {
    ...base,
    area: areaId,
    player: { x: spawn.x, y: spawn.y },
    ink,
    ...overrides,
  };
}

function makeMember(id: string): PartyMember {
  return {
    id,
    xp: 0,
    x: 0,
    y: 0,
    facing: "down",
    motion: { distance: 0, moving: false },
    stillTicks: 0,
    trail: [],
  };
}

function makeBattleState(
  critterId: string,
  overrides: Partial<State> = {},
  battleOverrides: Partial<Battle> = {},
): State {
  const critter = world.critters[critterId];
  if (critter === undefined) throw new Error(`missing critter ${critterId}`);
  const base = createState(world, fixtureOf("plaza"));
  const battle: Battle = {
    critterId,
    den: null,
    entry: base.player,
    phase: "command",
    message: critter.lines.command,
    revealed: critter.lines.command.length,
    selected: 0,
    command: null,
    energy: 2,
    calm: 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: [],
    answered: false,
    lanternPeek: false,
    turn: 1,
    windUp: null,
    rewardSticker: null,
    phaseTicks: 0,
    ...battleOverrides,
  };
  return { ...base, ...overrides, battle };
}

function talkShop(start: State, choice: number): {
  state: State;
  lines: string[];
  choices: string[];
  cues: string[];
} {
  let state = press(start);
  const lines: string[] = [];
  let seenChoices: string[] = [];
  const cues: string[] = [];
  for (let count = 0; count < 60 && state.dialogue !== null; count += 1) {
    const dialogue = state.dialogue;
    if (dialogue.revealed < dialogue.text.length) {
      const next = press(state);
      cues.push(...soundCues(state, next, world));
      state = next;
      continue;
    }
    if (lines.at(-1) !== dialogue.text) lines.push(dialogue.text);
    if (dialogue.choices.length > 0 && seenChoices.length === 0)
      seenChoices = [...dialogue.choices];
    const next = dialogue.choices.length === 0
      ? press(state)
      : step(world, state, { ...none, choose: choice }).state;
    cues.push(...soundCues(state, next, world));
    state = next;
  }
  expect(state.dialogue).toBeNull();
  return { state, lines, choices: seenChoices, cues };
}

function runDialogue(
  start: State,
  knot: string,
  choices: readonly number[] = [],
): { state: State; lines: string[]; offered: string[][]; events: string[] } {
  let state = startDialogue(world, start, knot);
  const lines: string[] = [];
  const offered: string[][] = [];
  const events: string[] = [];
  let cursor = 0;
  for (let guard = 0; guard < 80 && state.dialogue !== null; guard += 1) {
    const dialogue = state.dialogue;
    if (dialogue.revealed < dialogue.text.length) {
      const res = step(world, state, confirmFrame);
      for (const ev of res.events) events.push(ev.type);
      state = step(world, res.state, none).state;
      continue;
    }
    if (lines.at(-1) !== dialogue.text) lines.push(dialogue.text);
    if (dialogue.choices.length > 0) {
      offered.push([...dialogue.choices]);
      const pick = choices[cursor] ?? dialogue.choices.length - 1;
      cursor += 1;
      const res = step(world, state, { ...none, choose: pick });
      for (const ev of res.events) events.push(ev.type);
      state = res.state;
      continue;
    }
    const res = step(world, state, confirmFrame);
    for (const ev of res.events) events.push(ev.type);
    state = step(world, res.state, none).state;
  }
  expect(state.dialogue).toBeNull();
  return { state, lines, offered, events };
}

const ALL_KEEPSAKE_VARS: Record<string, boolean> = {
  cavern_chime_rung: true,
  spice_returned: true,
  gem_reward_all: true,
  sanctuary_reward_14: true,
  sue_compass: true,
  jordan_clover: true,
  buster_reward: true,
  milo_loft_visited: true,
  rosie_cottage_visited: true,
  summit_aurora_read: true,
  island_shells_solved: true,
  festival_toast_done: true,
};

const ALL_HEART_VARS: Record<string, boolean> = {
  h2h_fae_maddie_done: true,
  h2h_fae_sue_done: true,
  h2h_fae_jordan_done: true,
  h2h_sue_jordan_done: true,
  h2h_clubhouse_trio_done: true,
  h2h_sanctuary_encore_done: true,
};

describe("coins and plaza shops", () => {
  const plaza = fixtureOf("plaza");

  function atBakery(coins: number): State {
    const state: State = {
      ...createState(world, plaza),
      coins,
      player: { x: 1180, y: 465 },
      facing: "up",
    };
    expect(targetInteractable(world, state)?.id).toBe("bakery");
    return state;
  }

  function soothedState(critterId: string, coins: number, stickers: string[] = []): State {
    const critter = world.critters[critterId];
    if (critter === undefined) throw new Error(`${critterId} missing`);
    return makeBattleState(
      critterId,
      { coins, stickers },
      {
        phase: "soothed",
        message: critter.lines.soothed,
        revealed: critter.lines.soothed.length,
        energy: 5,
        calm: critter.calmMax,
      },
    );
  }

  function reward(state: State): { line: string; card: string | null; after: State } {
    let next = press(state);
    const line = next.battle?.message ?? "";
    const card = next.battle?.rewardSticker ?? null;
    for (let count = 0; count < 10 && next.battle !== null; count += 1) next = press(next);
    return { line, card, after: next };
  }

  it("pays a calmed critter's coins and grants each species sticker once", () => {
    const frog = reward(soothedState("fountain-frog", 3));
    expect(frog.line).toBe("New sticker: Fountain Frog! +8 coins, +20 XP!");
    expect(frog.card).toBe("fountain-frog");
    expect(frog.after).toMatchObject({ battle: null, coins: 11, stickers: ["fountain-frog"] });
    expect(frog.after.critters["fountain-frog"]).toBe("calm");
    expect(reward(soothedState("gull", 0)).after.coins).toBe(25);

    const again = reward(soothedState("frog", 8, ["fountain-frog"]));
    expect(again.line).toBe("+8 coins, +40 XP!");
    expect(again.card).toBeNull();
    expect(again.after).toMatchObject({ coins: 16, stickers: ["fountain-frog"] });
  });

  it("sells bakery snacks for 5 coins, refuses when short, and respects Not now", () => {
    const first = talkShop(atBakery(10), 0);
    expect(first.lines).toEqual([
      "The bakery smells like warm cinnamon buns.",
      "A fresh snack, wrapped up just for you!",
    ]);
    expect(first.state).toMatchObject({ coins: 5, snacks: 3 });

    const second = talkShop({ ...first.state, player: { x: 1180, y: 465 }, facing: "up" }, 0);
    expect(second.state).toMatchObject({ coins: 0, snacks: 4 });
    expect(second.lines).not.toContain("You need 5 coins for a snack. Keep exploring!");

    const short = talkShop(atBakery(4), 0);
    expect(short.lines).toEqual([
      "The bakery smells like warm cinnamon buns.",
      "You need 5 coins for a snack. Keep exploring!",
    ]);
    expect(short.state).toMatchObject({ coins: 4, snacks: 2 });

    const browsing = talkShop(atBakery(7), 1);
    expect(browsing.lines.at(-1)).toBe("No rush! Come back when you're hungry.");
    expect(browsing.state).toMatchObject({ coins: 7, snacks: 2 });
  });

  it("uses snack supply in battle and disables Snack at zero", () => {
    const state = makeBattleState("fountain-frog", { snacks: 1 }, { selected: 2, energy: 5 });
    const used = press(press(state));
    expect(used.snacks).toBe(0);
    const snack = battleCommands(world, used).find((item) => item.id === "snack");
    expect(snack).toMatchObject({ disabled: true, detail: "×0" });
  });

  it("rejects version 3 saves and validates shop and travel story tags", () => {
    const state = createState(world, plaza);
    expect(parseSave(JSON.stringify({ version: 3, state }), state)).toBeNull();

    const tags = storyTags(world.story);
    expect(tags).toEqual(expect.arrayContaining(["buy: snack 5", "travel: pass.bus"]));
    const prices = Object.fromEntries(
      world.arcade.counter.prizes.map((item) => [item.prize, item.price]),
    );
    const treatPrices = Object.fromEntries(world.treats.map((item) => [item.id, item.price]));
    expect(storyTagErrors(tags, world.areas, prices, treatPrices)).toEqual([]);
    expect(
      storyTagErrors(
        ["buy: cake 5", "buy: snack nope", "travel: pass.nowhere", "travel: moon.bus"],
        world.areas,
      ),
    ).toHaveLength(4);
  });
});

describe("arcade ticket counter", () => {
  const arcadeFixture = fixtureOf("arcade");
  const counter = world.arcade.counter;

  const facts = (tickets: number, prizes: string[] = [], calm = true): InkFacts => ({
    calmed: calm ? { "arcade-keeper": true } : {},
    coins: 2,
    snacks: 0,
    prizes,
    plushesLeft: 0,
    tickets,
  });

  const storyCounter = (tickets: number, prizes: string[] = [], calm = true) =>
    runInk(
      world.story,
      createInkState(world.story, 1),
      { type: "start", knot: "ticket_counter" },
      facts(tickets, prizes, calm),
    );

  const counterState = (tickets: number, prizes: string[] = []): State => {
    const started = storyCounter(tickets, prizes);
    const line = started.line;
    if (line === null) throw new Error("counter knot did not start");
    const base = createState(world, arcadeFixture);
    return {
      ...base,
      tickets,
      prizes,
      critters: { ...base.critters, "arcade-keeper": "calm" },
      ink: started.ink,
      dialogue: {
        knot: "ticket_counter",
        speaker: line.speaker,
        text: line.text,
        revealed: 0,
        choices: started.choices,
        selected: 0,
        ended: started.ended,
      },
    };
  };

  const toChoices = (initial: State): State => {
    let state = initial;
    for (let count = 0; count < 100; count += 1) {
      const dialogue = state.dialogue;
      if (dialogue === null) throw new Error("counter dialogue closed");
      if (dialogue.choices.length > 0 && dialogue.revealed >= dialogue.text.length) return state;
      state = press(state);
    }
    throw new Error("counter choices did not appear");
  };

  const firstLine = (initial: State): State => {
    let state = initial;
    for (let count = 0; count < 100; count += 1) {
      const dialogue = state.dialogue;
      if (dialogue === null) throw new Error("counter dialogue closed");
      if (dialogue.revealed >= dialogue.text.length) return state;
      state = press(state);
    }
    throw new Error("counter line did not reveal");
  };

  const counterChoice = (item: { prize: string; price: number }): string => {
    const prize = world.arcade.prizes.find((entry) => entry.id === item.prize);
    if (prize === undefined) throw new Error(`catalogue prize missing: ${item.prize}`);
    return prize.name;
  };

  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

  const asObject = (value: unknown): Record<string, unknown> => {
    if (!isRecord(value)) throw new Error("value is not an object");
    return value;
  };

  const asList = (value: unknown): unknown[] => {
    if (!Array.isArray(value)) throw new Error("value is not an array");
    return value;
  };

  const expectInvalid = (change: (value: Record<string, unknown>) => void, field: string): void => {
    const value = asObject(JSON.parse(JSON.stringify(arcadeJson)));
    change(asObject(value.counter));
    expect(() => parseArcade(value, prizesJson)).toThrow(new RegExp(field));
  };

  it("gates ticket counter choices by Mr. Pip calm state, affordability, and ownership", () => {
    const uncalmed = storyCounter(100, [], false);
    expect(uncalmed.line?.text).toContain("Jars of candy");
    expect(uncalmed.choices).toEqual([]);

    const zero = storyCounter(0);
    expect(zero.line?.text).toContain("You have 0 tickets");
    expect(zero.choices).toEqual([]);

    for (const item of counter.prizes) {
      const others = counter.prizes
        .filter((other) => other.prize !== item.prize)
        .map((other) => other.prize);
      const unavailable = storyCounter(item.price - 1, others);
      expect(unavailable.choices.join(" ")).not.toContain(counterChoice(item));
      const available = storyCounter(item.price, others);
      expect(available.choices.length).toBeGreaterThan(0);
    }

    const withTickets: State = { ...createState(world, arcadeFixture), tickets: 37 };
    expect(inkFacts(world, withTickets).tickets).toBe(37);

    const allOwned = storyCounter(0, counter.prizes.map((item) => item.prize));
    expect(allOwned.line?.text).toContain("arcade champ");
    expect(allOwned.choices).toEqual([]);
  });

  it("buys every counter prize through keyboard navigation and removes each on revisit", () => {
    for (const item of counter.prizes) {
      let state = toChoices(counterState(item.price));
      const dialogue = state.dialogue;
      if (dialogue === null) throw new Error("counter choices are missing");
      const choice = dialogue.choices.findIndex((entry) => entry.includes(counterChoice(item)));
      if (choice < 0) throw new Error(`choice is missing for ${item.prize}`);
      for (let index = 0; index < choice; index += 1) {
        state = step(world, state, { ...none, move: { x: 0, y: 1 } }).state;
        state = step(world, state, none).state;
      }
      state = step(world, state, none).state;
      state = step(world, state, confirmFrame).state;
      expect(state.tickets).toBe(0);
      expect(state.prizes).toEqual([item.prize]);
      const revisit = firstLine(counterState(0, [item.prize]));
      expect(revisit.dialogue?.choices).toEqual([]);
    }
  });

  it("validates ticket counter content and rejects bad prize definitions", () => {
    expect(() => parseArcade(arcadeJson, prizesJson)).not.toThrow();
    expectInvalid((value) => {
      const prizes = asList(value.prizes);
      asObject(prizes[0]).prize = "not-a-prize";
    }, "counter.prizes");
    expectInvalid((value) => {
      const prizes = asList(value.prizes);
      asObject(prizes[0]).prize = "cat-plush";
    }, "counter.prizes");
    expectInvalid((value) => {
      const prizes = asList(value.prizes);
      prizes.push({ ...asObject(prizes[0]) });
    }, "duplicate");
    expectInvalid((value) => {
      const prizes = asList(value.prizes);
      asObject(prizes[0]).price = 0;
    }, "price");
  });
});

describe("specialty treats, shops, battle treat tray, and compendium", () => {
  it("loads all 8 treats covering every species and validates bad definitions/tags", () => {
    expect(world.treats.map((item) => item.id)).toEqual([
      "orchard-apple",
      "fish-cracker",
      "berry-cone",
      "cocoa-sundae",
      "sea-salt-taffy",
      "maple-brittle",
      "sunberry-nectar",
      "wake-up-tea",
    ]);
    const allSpecies = [...new Set(Object.values(world.critters).map((c) => c.species))].sort();
    expect(allSpecies).toHaveLength(world.stickers.catalogue.length);
    for (const species of allSpecies) {
      const liked = world.treats.filter((treat) => treat.favourites.includes(species));
      expect(liked.length, `${species} must have a favourite treat`).toBeGreaterThanOrEqual(1);
    }

    const valid = {
      id: "apple-tart",
      name: "Apple Tart",
      price: 8,
      energy: 2,
      calm: 15,
      favouriteCalm: 45,
      favourites: ["frog"],
      description: "Warm crust.",
      useLine: "Yum!",
      favouriteLine: "Super yum!",
    };
    expect(() => parseTreats({ treats: [] }, "treats.json", world.critters)).toThrow();
    expect(() =>
      parseTreats({ treats: [{ ...valid, id: "snack" }] }, "treats.json", world.critters),
    ).toThrow();
    expect(() =>
      parseTreats({ treats: [valid, valid] }, "treats.json", world.critters),
    ).toThrow(/duplicate/);
    expect(() =>
      parseTreats({ treats: [{ ...valid, favouriteCalm: 10 }] }, "treats.json", world.critters),
    ).toThrow(/favouriteCalm/);
    expect(() =>
      parseTreats(
        { treats: [{ ...valid, favourites: ["unicorn"] }] },
        "treats.json",
        world.critters,
      ),
    ).toThrow(/unknown species/);
    expect(() =>
      parseTreats(
        { treats: [{ ...valid, favourites: ["frog", "frog"] }] },
        "treats.json",
        world.critters,
      ),
    ).toThrow(/duplicate species/);

    const treatPrices = Object.fromEntries(world.treats.map((t) => [t.id, t.price]));
    const counterPrices = Object.fromEntries(
      world.arcade.counter.prizes.map((p) => [p.prize, p.price]),
    );
    expect(storyTagErrors(storyTags(world.story), world.areas, counterPrices, treatPrices))
      .toEqual([]);
    expect(
      storyTagErrors(
        ["buy-treat: orchard-apple 9", "buy-treat: mystery 8", "buy-treat: orchard-apple"],
        world.areas,
        counterPrices,
        treatPrices,
      ),
    ).toHaveLength(3);
  });

  it("sells grocery and ice-cream treats in the plaza and emits item cues", () => {
    const plaza = world.areas.plaza;
    if (plaza === undefined) throw new Error("plaza missing");
    expect(plaza.interactables.map((item) => item.id)).toEqual(
      expect.arrayContaining(["grocery", "ice-cream"]),
    );

    const groceryBase: State = {
      ...createState(world, fixtureOf("plaza")),
      player: { x: 655, y: 375 },
      facing: "up",
    };
    expect(targetInteractable(world, groceryBase)?.id).toBe("grocery");
    const shortGrocery = talkShop({ ...groceryBase, coins: 7 }, 0);
    expect(shortGrocery.lines.at(-1)).toContain("8 coins each");
    expect(shortGrocery.state.treats).toBeUndefined();

    const apple = talkShop({ ...groceryBase, coins: 16 }, 0);
    expect(apple.choices).toEqual([
      "Orchard Apple (8 coins)",
      "Fish Cracker (8 coins)",
      "Not now",
    ]);
    expect(apple.state.coins).toBe(8);
    expect(apple.state.treats).toEqual({ "orchard-apple": 1 });
    expect(apple.cues).toContain("item");

    const fish = talkShop(apple.state, 1);
    expect(fish.state.coins).toBe(0);
    expect(fish.state.treats).toEqual({ "orchard-apple": 1, "fish-cracker": 1 });

    const iceCreamBase: State = {
      ...createState(world, fixtureOf("plaza")),
      player: { x: 895, y: 375 },
      facing: "up",
    };
    expect(targetInteractable(world, iceCreamBase)?.id).toBe("ice-cream");
    expect(talkShop({ ...iceCreamBase, coins: 9 }, 0).lines.at(-1)).toContain("10 coins");

    const ten = talkShop({ ...iceCreamBase, coins: 10 }, 0);
    expect(ten.choices).toEqual(["Berry Swirl Cone (10 coins)", "Not now"]);
    expect(ten.state.treats).toEqual({ "berry-cone": 1 });
    expect(ten.cues).toContain("item");

    const twelve = talkShop({ ...iceCreamBase, coins: 12 }, 1);
    expect(twelve.choices).toEqual([
      "Berry Swirl Cone (10 coins)",
      "Cozy Cocoa Sundae (12 coins)",
      "Not now",
    ]);
    expect(twelve.state.treats).toEqual({ "cocoa-sundae": 1 });
  });

  it("round-trips optional state.treats in saves and rejects malformed payloads", () => {
    const fresh = createState(world, fixtureOf("new-game"), 1);
    expect("treats" in fresh).toBe(false);
    expect(totalTreatCount(fresh.treats)).toBe(0);
    const restoredFresh = parseSave(serializeSave(fresh), fresh);
    expect(restoredFresh).not.toBeNull();
    if (restoredFresh !== null) expect(stableHash(restoredFresh)).toBe(stableHash(fresh));

    const withTreats = addTreat(addTreat(fresh, "fish-cracker", 2), "berry-cone", 1);
    const restoredTreats = parseSave(serializeSave(withTreats), fresh);
    expect(restoredTreats?.treats).toEqual({ "fish-cracker": 2, "berry-cone": 1 });

    const malformed = [
      { "fish-cracker": 0 },
      { "fish-cracker": -2 },
      { "fish-cracker": 100 },
      { "fish-cracker": 1.5 },
      { "Bad ID": 1 },
      ["fish-cracker"],
      "fish-cracker",
    ];
    for (const bad of malformed) {
      const json = JSON.stringify({ version: 10, state: { ...fresh, treats: bad } });
      expect(parseSave(json, fresh), JSON.stringify(bad)).toBeNull();
    }
  });

  it("drives the battle Treat Tray, favourite badges, bonuses, and non-favourite treats", () => {
    const plainStart = makeBattleState("fountain-frog", { snacks: 2 }, { selected: 2 });
    const targeting = press(plainStart);
    expect(targeting.battle?.treatMenu).toBeUndefined();
    expect(battleView(world, targeting)?.treatTray).toBeNull();
    expect(targeting.battle?.allyTarget?.action).toBe("snack");
    const afterPlain = press(targeting);
    expect(afterPlain.snacks).toBe(1);
    expect(afterPlain.battle?.phase).toBe("result");

    const trayStart = makeBattleState(
      "fountain-frog",
      {
        snacks: 1,
        treats: { "fish-cracker": 1, "orchard-apple": 1 },
        stickers: ["fountain-frog"],
      },
      { selected: 2, sparkle: 3 },
    );
    expect(battleCommands(world, trayStart).find((cmd) => cmd.id === "snack")).toMatchObject({
      detail: "×3",
      disabled: false,
    });
    const opened = press(trayStart);
    expect(opened.battle?.treatMenu).toBe(true);
    const tray = battleView(world, opened)?.treatTray;
    expect(tray?.selected).toBe(0);
    expect(tray?.items.map((item) => [item.id, item.count, item.favourite])).toEqual([
      ["snack", 1, false],
      ["orchard-apple", 1, false],
      ["fish-cracker", 1, true],
      ["back", 0, false],
    ]);
    const wrappedUp = step(world, opened, { ...none, move: { x: 0, y: -1 } }).state;
    expect(battleView(world, wrappedUp)?.treatTray?.selected).toBe(3);

    const cancelled = press(wrappedUp, "cancel");
    expect(cancelled.battle?.phase).toBe("command");
    expect(cancelled.battle?.treatMenu).toBeUndefined();
    expect(cancelled.battle?.sparkle).toBe(3);
    expect(cancelled.snacks).toBe(1);

    const unknownFav = press(
      makeBattleState(
        "fountain-frog",
        { snacks: 0, treats: { "fish-cracker": 1 }, stickers: [] },
        { selected: 2 },
      ),
    );
    expect(battleView(world, unknownFav)?.treatTray?.items.map((i) => [i.id, i.favourite]))
      .toEqual([["fish-cracker", false], ["back", false]]);

    const favStart = makeBattleState(
      "gull",
      { snacks: 0, treats: { "fish-cracker": 1 }, stickers: ["lookout-gull"] },
      {
        selected: 2,
        energy: 1,
        calm: 10,
        rest: { play: 2 },
        windUp: { feelings: ["grumpy", "hungry"], popped: [false, false], left: 2 },
      },
    );
    const favOpen = press(favStart);
    const favUsed = press(step(world, favOpen, { ...none, choose: 0 }).state);
    expect(favUsed.treats).toBeUndefined();
    expect("treats" in favUsed).toBe(false);
    expect(favUsed.battle?.message).toContain("Fish Crackers! Their favourite!");
    expect(favUsed.battle?.energy).toBe(3);
    expect(favUsed.battle?.calm).toBe(70);
    expect(favUsed.battle?.answered).toBe(true);
    expect(favUsed.battle?.windUp?.popped).toEqual([false, true]);
    expect(favUsed.battle?.rest).toEqual({ play: 1 });

    const baseStart = makeBattleState(
      "fountain-frog",
      { snacks: 0, treats: { "orchard-apple": 2 } },
      { selected: 2, energy: 1, calm: 0 },
    );
    const baseUsed = press(step(world, press(baseStart), { ...none, choose: 0 }).state);
    expect(baseUsed.treats).toEqual({ "orchard-apple": 1 });
    expect(baseUsed.battle?.calm).toBe(15);
    expect(baseUsed.battle?.energy).toBe(3);
    expect(baseUsed.battle?.message).toContain("Orchard Apple slices");
  });

  it("computes Critter Compendium field notes and carried treats", () => {
    const fresh = createState(world, fixtureOf("plaza"));
    expect(critterFieldNote(world, fresh, "fountain-frog")).toBeNull();
    expect(critterFieldNote(world, fresh, "does-not-exist")).toBeNull();

    const owned: State = {
      ...fresh,
      stickers: ["fountain-frog", "arcade-keeper"],
      calms: { frog: 3, "arcade-keeper": 4 },
      treats: { "berry-cone": 1, "orchard-apple": 2 },
    };
    expect(critterFieldNote(world, owned, "fountain-frog")).toEqual({
      stickerId: "fountain-frog",
      name: "Fountain Frog",
      chaosName: "Fizzy Frog",
      level: 2,
      lands: ["Cloverhollow", "Bubblegum Bay"],
      calms: 3,
      oldFriend: true,
      feelings: [
        { id: "bored", label: "Bored" },
        { id: "curious", label: "Curious" },
        { id: "zoomy", label: "Zoomy" },
      ],
      favouriteTreats: ["Fish Cracker", "Berry Swirl Cone", "Sea-Salt Taffy"],
    });
    expect(critterFieldNote(world, owned, "arcade-keeper")).toMatchObject({
      stickerId: "arcade-keeper",
      name: "Mr. Pip",
      level: 5,
      oldFriend: false,
      favouriteTreats: ["Berry Swirl Cone"],
    });
    expect(carriedTreats(world, owned)).toEqual([
      { id: "orchard-apple", name: "Orchard Apple", count: 2, energy: 2, stamina: 2, magic: 1 },
      { id: "berry-cone", name: "Berry Swirl Cone", count: 1, energy: 3, stamina: 3, magic: 2 },
    ]);
  });
});

describe("keepsake dream blessings", () => {
  const base = createState(world, fixtureOf("new-game"), 1);

  it("maps all 13 keepsakes exhaustively with unique titles, parity, and star markup", () => {
    const journalIds = journalKeepsakes(world, base).map((item) => item.id);
    expect(KEEPSAKE_BLESSING_IDS).toEqual(journalIds);
    expect(Object.keys(KEEPSAKE_BLESSINGS)).toHaveLength(13);

    const titles = new Set<string>();
    for (const id of journalIds) {
      expect(isKeepsakeId(id)).toBe(true);
      const spec = keepsakeBlessingFor(id);
      expect(spec).toEqual(KEEPSAKE_BLESSINGS[id]);
      expect(spec.title.trim().length).toBeGreaterThan(0);
      expect(spec.summary.trim().length).toBeGreaterThan(0);
      expect(spec.effectNote.trim().length).toBeGreaterThan(0);
      expect(spec.accent).toMatch(/^#[0-9a-f]{6}$/i);
      titles.add(spec.title);

      const markup = blessingStarMarkup(spec.accent);
      expect(markup).not.toContain("<text");
      expect(markup).toContain(spec.accent);
    }
    expect(titles.size).toBe(13);
    expect(isKeepsakeId("not-a-keepsake")).toBe(false);

    const emptyCore = evaluateKeepsakeBlessings(world, base);
    expect(emptyCore).toEqual(evaluateKeepsakeBlessingsFromIds([]));
    expect(emptyCore).toMatchObject({ active: 0, total: 13, complete: false });

    const fiveIds: KeepsakeId[] = [
      "star-pin",
      "moon-feather",
      "sea-compass",
      "star-whistle",
      "shell-shard",
    ];
    const fiveState: State = withVars(
      { ...base, stickers: ["starry-owl"] },
      {
        spice_returned: true,
        sue_compass: true,
        buster_reward: true,
        island_shells_solved: true,
      },
    );
    const fiveCore = evaluateKeepsakeBlessings(world, fiveState);
    const fiveDirect = evaluateKeepsakeBlessingsFromIds(fiveIds);
    expect(fiveCore).toEqual(fiveDirect);
    expect(fiveCore).toMatchObject({ active: 5, total: 13, complete: false });
    expect(evaluateKeepsakeBlessingsFromIds([...fiveIds, "star-pin", "shell-shard"]))
      .toEqual(fiveDirect);

    const fullState: State = withVars(
      { ...base, stickers: ["starry-owl", "taco-chef"] },
      ALL_KEEPSAKE_VARS,
    );
    const fullCore = evaluateKeepsakeBlessings(world, fullState);
    expect(fullCore).toEqual(evaluateKeepsakeBlessingsFromIds(KEEPSAKE_BLESSING_IDS));
    expect(fullCore).toMatchObject({ active: 13, total: 13, complete: true });

    expect(dreamBlessingBonuses([])).toEqual({
      calmSparkleBonus: 0,
      fishBiteGrace: 0,
      peekabooStealthGrace: 0,
      tacoTipCoins: 0,
      arcadeTicketBonus: 0,
      gardenGrowthBoost: 0,
    });
    expect(
      dreamBlessingBonuses([
        "star-pin",
        "star-geode",
        "moon-feather",
        "taco-badge",
        "sea-compass",
        "festival-ribbon",
      ]),
    ).toEqual({
      calmSparkleBonus: 0.05,
      fishBiteGrace: 0.15,
      peekabooStealthGrace: 0.15,
      tacoTipCoins: 1,
      arcadeTicketBonus: 2,
      gardenGrowthBoost: 1,
    });
  });

  it("computes exact effects for 0 and all 13 keepsakes and scales battle check specs", () => {
    const empty = blessingEffectsFromIds([]);
    expect(activeBlessingEffects(world, base)).toEqual(empty);
    expect(blessingEffectsFromIds(KEEPSAKE_BLESSING_IDS)).toEqual({
      echoDemoBonusTicks: 4,
      echoInputBonusTicks: 24,
      arcadeTicketBonus: 2,
      calmSparkleBonus: 0.05,
      peekabooStealthGrace: 0.15,
      tacoTipCoins: 1,
      snackHealBonus: 1,
      fishBiteGrace: 0.15,
      leanStabilityBonus: 1,
      overworldSpeedBonus: 0.08,
      traceReachBonus: 0.15,
      glowVisibilityBonus: 0.4,
      roamNoticeGrace: 0.15,
      harmonyTimingBonus: 1,
      fluteAssistCalmBonus: 4,
      gardenGrowthBoost: 1,
      jubileeCoinBonus: 1,
    });

    const echoSpec: CheckSpec = {
      kind: "echo",
      notes: 3,
      demoTicks: 20,
      gapTicks: 8,
      inputTicks: 90,
    };
    const peekSpec: CheckSpec = {
      kind: "peekaboo",
      ticks: 240,
      goal: 80,
      warningTicks: 18,
      graceTicks: 4,
      peeks: [{ start: 60, end: 110 }],
    };
    const leanSpec: CheckSpec = {
      kind: "lean",
      puffTicks: 30,
      starts: [20, 70],
      forces: [4, 5],
      steer: 6,
      spring: 3,
    };
    const traceSpec: CheckSpec = {
      kind: "trace",
      dryTicks: 120,
      brushSpeed: 8,
      reachRadius: 40,
      paths: [{ id: "a", points: [{ x: 10, y: 10 }, { x: 90, y: 90 }] }],
    };
    const ringSpec: CheckSpec = {
      kind: "ring",
      ticks: 60,
      targetTick: 30,
      greatWindow: 4,
      goodWindow: 9,
    };
    const chargeSpec: CheckSpec = {
      kind: "charge",
      waitTicks: 40,
      maxTicks: 60,
      targetTick: 35,
      greatWindow: 4,
      goodWindow: 8,
    };
    const chainSpec: CheckSpec = {
      kind: "chain",
      travelTicks: 24,
      hitWindow: 5,
      arrivals: [30, 60, 90],
      look: "star",
    };

    for (const spec of [echoSpec, peekSpec, leanSpec, traceSpec, ringSpec, chargeSpec, chainSpec]) {
      expect(applyBlessingCheckSpec(spec, empty)).toBe(spec);
    }

    expect(applyBlessingCheckSpec(echoSpec, blessingEffectsFromIds(["star-crystal"])))
      .toMatchObject({ kind: "echo", demoTicks: 24, inputTicks: 114 });
    expect(applyBlessingCheckSpec(peekSpec, blessingEffectsFromIds(["moon-feather"])))
      .toMatchObject({ kind: "peekaboo", warningTicks: 21, graceTicks: 5 });
    expect(applyBlessingCheckSpec(leanSpec, blessingEffectsFromIds(["alpine-clover"])))
      .toMatchObject({ kind: "lean", steer: 7, spring: 4 });
    expect(applyBlessingCheckSpec(traceSpec, blessingEffectsFromIds(["loft-sketch"])))
      .toMatchObject({ kind: "trace", reachRadius: 46, dryTicks: 132 });

    const shard = blessingEffectsFromIds(["shell-shard"]);
    expect(applyBlessingCheckSpec(ringSpec, shard))
      .toMatchObject({ kind: "ring", greatWindow: 5, goodWindow: 10 });
    expect(applyBlessingCheckSpec(chargeSpec, shard))
      .toMatchObject({ kind: "charge", greatWindow: 5, goodWindow: 9 });
    expect(applyBlessingCheckSpec(chainSpec, shard))
      .toMatchObject({ kind: "chain", hitWindow: 6 });
  });

  it("applies battle heal, flute assist, calm sparkle, garden growth, and jubilee coin", () => {
    expect(applyCalmSparkleBonus(30, 0)).toBe(30);
    expect(applyCalmSparkleBonus(30, 0.05)).toBe(32);

    const plainNormal = press(
      press(makeBattleState("fountain-frog", { snacks: 2 }, { selected: 2, energy: 1 })),
    );
    const plainWreath = press(
      press(
        withVars(
          makeBattleState("fountain-frog", { snacks: 2 }, { selected: 2, energy: 1 }),
          { sanctuary_reward_14: true },
        ),
      ),
    );
    expect(plainWreath.battle?.energy).toBe((plainNormal.battle?.energy ?? 0) + 1);

    const recoverNormal = press(
      press(makeBattleState("fountain-frog", {}, { selected: 1, energy: 1 })),
    );
    const recoverWreath = press(
      press(
        withVars(
          makeBattleState("fountain-frog", {}, { selected: 1, energy: 1 }),
          { sanctuary_reward_14: true },
        ),
      ),
    );
    expect(recoverNormal.battle?.energy).toBe(4);
    expect(recoverWreath.battle?.energy).toBe(5);

    const fluteBase = withVars(
      makeBattleState("fountain-frog", {}, { calm: 0 }),
      { has_flute: true, pup_friend: true },
    );
    const fluteNormal = step(world, fluteBase, { ...none, flute: true }).state;
    const fluteBlessed = step(
      world,
      withVars(fluteBase, { island_shells_solved: true }),
      { ...none, flute: true },
    ).state;
    expect(fluteBlessed.battle?.calm).toBe((fluteNormal.battle?.calm ?? 0) + 4);

    const runSootheGreat = (geode: boolean): number => {
      const start = withVars(
        makeBattleState("fountain-frog", {}, { selected: 0, calm: 0 }),
        geode ? { gem_reward_all: true } : {},
      );
      if (start.battle === null) throw new Error("expected battle");
      let greatSeed = -1;
      for (let seed = 1; seed < 5000; seed += 1) {
        const [grade] = rollAttackGrade(world, { ...start, rng: seed }, start.battle, false);
        if (grade === "great") {
          greatSeed = seed;
          break;
        }
      }
      expect(greatSeed).toBeGreaterThan(0);
      const after = press({ ...start, rng: greatSeed });
      expect(after.battle?.lastGrade).toBe("great");
      return after.battle?.calm ?? 0;
    };
    expect(runSootheGreat(true)).toBeGreaterThan(runSootheGreat(false));

    const calmReward = (ribbon: boolean): { state: State; rewardLine: string } => {
      let s = withVars(
        makeBattleState(
          "fountain-frog",
          { coins: 10, stickers: ["fountain-frog"] },
          { phase: "soothed", message: "Calm!", revealed: 5 },
        ),
        { garden_planted: true, ...(ribbon ? { festival_toast_done: true } : {}) },
      );
      s = press(s);
      const rewardLine = s.battle?.message ?? "";
      s = press(press(s));
      expect(s.battle).toBeNull();
      return { state: s, rewardLine };
    };
    const normalAfter = calmReward(false);
    const ribbonAfter = calmReward(true);
    const frogCoins = world.critters["fountain-frog"]?.coins ?? 0;
    expect(normalAfter.state.coins).toBe(10 + frogCoins);
    expect(ribbonAfter.state.coins).toBe(10 + frogCoins + 1);
    expect(Number(world.storyVariable(normalAfter.state.ink, "garden_calms"))).toBe(1);
    expect(Number(world.storyVariable(ribbonAfter.state.ink, "garden_calms"))).toBe(2);
  });

  it(
    "applies walk speed, wild notice grace, fish bite grace, arcade tickets, and taco tips",
    () => {
    expect(effectiveWalkSpeed(240, 0)).toBe(240);
    expect(effectiveWalkSpeed(240, 0.08)).toBeCloseTo(259.2, 5);
    const plazaNormal = createState(world, fixtureOf("plaza"), 1);
    const plazaFast = withVars(plazaNormal, { buster_reward: true });
    const movedNormal = step(world, plazaNormal, { ...none, move: { x: 1, y: 0 } }).state;
    const movedFast = step(world, plazaFast, { ...none, move: { x: 1, y: 0 } }).state;
    expect(movedFast.player.x - plazaFast.player.x)
      .toBeGreaterThan(movedNormal.player.x - plazaNormal.player.x);

    const parkState = createState(world, fixtureOf("park"), 1);
    const wildCritter: State["wild"][number] = {
      kind: "pup",
      den: 0,
      mood: "chaos",
      x: parkState.player.x + 120,
      y: parkState.player.y,
      home: { x: parkState.player.x + 120, y: parkState.player.y },
      target: { x: parkState.player.x + 120, y: parkState.player.y },
      pauseTicks: 20,
      cooldownTicks: 0,
      facing: "left",
      moving: false,
      notice: world.tunables.roam.noticeTicks - 1,
    };
    const baseWithWild: State = { ...parkState, wild: [wildCritter] };
    const auroraWithWild = withVars(baseWithWild, { summit_aurora_read: true });
    expect(step(world, baseWithWild, none).state.wild[0]?.x).toBeLessThan(wildCritter.x);
    expect(step(world, auroraWithWild, none).state.wild[0]?.x).toBe(wildCritter.x);

    expect(fishBiteTicksWithBlessing(48, 20, false, 0)).toBe(48);
    expect(fishBiteTicksWithBlessing(48, 20, false, 0.15)).toBe(55);
    const bayBase = createState(world, fixtureOf("bay"), 1);
    const makeBiteState = (compass: boolean): State => {
      const opened = openArcade(
        world,
        withVars(bayBase, compass ? { sue_compass: true } : {}),
        "fish",
        0,
      );
      if (opened.arcade?.game !== "fish") throw new Error("expected fish");
      return { ...opened, arcade: { ...opened.arcade, phase: "bite", phaseTicks: 47 } };
    };
    const normalTimeout = step(world, makeBiteState(false), none).state;
    const compassWaiting = step(world, makeBiteState(true), none).state;
    expect(normalTimeout.arcade?.game === "fish" ? normalTimeout.arcade.phase : "").toBe("result");
    expect(compassWaiting.arcade?.game === "fish" ? compassWaiting.arcade.phase : "").toBe("bite");

    const arcadeBase = createState(world, fixtureOf("arcade"), 1);
    const finishSkee = (pin: boolean): number => {
      const opened = openArcade(
        world,
        withVars({ ...arcadeBase, coins: 20 }, pin ? { spice_returned: true } : {}),
        "skee",
        2,
      );
      if (opened.arcade?.game !== "skee") throw new Error("expected skee");
      const nearEnd: State = {
        ...opened,
        arcade: {
          ...opened.arcade,
          phase: "scored",
          phaseTicks: world.arcade.skee.scoreTicks - 1,
          throws: Array.from({ length: world.arcade.skee.balls }, () => ({
            x: 0,
            y: 230,
            points: 50,
          })),
        },
      };
      return step(world, nearEnd, none).state.tickets;
    };
    expect(finishSkee(true)).toBe(finishSkee(false) + 2);

    const finishMole = (pin: boolean): number => {
      const opened = openArcade(
        world,
        withVars({ ...arcadeBase, coins: 20 }, pin ? { spice_returned: true } : {}),
        "mole",
        2,
      );
      if (opened.arcade?.game !== "mole") throw new Error("expected mole");
      const nearEnd: State = {
        ...opened,
        arcade: {
          ...opened.arcade,
          phase: "playing",
          mole: opened.arcade.order.length - 1,
          stage: "ducking",
          stageTicks: world.arcade.mole.duckTicks - 1,
          booped: 5,
        },
      };
      return step(world, nearEnd, none).state.tickets;
    };
    expect(finishMole(true)).toBe(finishMole(false) + 2);

    const finishComet = (pin: boolean): number => {
      const opened = openArcade(
        world,
        withVars({ ...arcadeBase, coins: 20 }, pin ? { spice_returned: true } : {}),
        "comet",
        2,
      );
      if (opened.arcade?.game !== "comet") throw new Error("expected comet");
      const nearEnd: State = {
        ...opened,
        arcade: { ...opened.arcade, phase: "playing", elapsed: 99999, caught: 6, tickets: 12 },
      };
      return step(world, nearEnd, none).state.tickets;
    };
    expect(finishComet(true)).toBe(finishComet(false) + 2);

    const toppingMove: Record<TacoTopping, { x: number; y: number }> = {
      beans: { x: 0, y: -1 },
      cheese: { x: 1, y: 0 },
      salsa: { x: 0, y: 1 },
      avocado: { x: -1, y: 0 },
    };
    const runSpotlessTaco = (badge: boolean): number => {
      const hills = createState(world, fixtureOf("hills"), 31);
      let s = openArcade(
        world,
        { ...hills, stickers: badge ? ["taco-chef"] : [] },
        "taco",
        0,
      );
      const startCoins = s.coins;
      s = press(s);
      for (let guard = 0; guard < 400 && s.arcade?.game === "taco"; guard += 1) {
        if (s.arcade.phase === "serving") {
          const top = s.arcade.orders[s.arcade.orderIndex]?.recipe[s.arcade.stepIndex];
          if (top === undefined) break;
          s = step(world, s, { ...none, move: toppingMove[top] }).state;
          s = step(world, s, none).state;
        } else if (s.arcade.phase === "order-clear") {
          s = step(world, s, none).state;
        } else {
          break;
        }
      }
      return s.coins - startCoins;
    };
    expect(runSpotlessTaco(false)).toBe(16);
    expect(runSpotlessTaco(true)).toBe(20);
  });

  it("scales glow visibility and star gem glints with aurora and compass blessings", () => {
    const glow = { id: "test-glow", frame: "glow_01", point: { x: 400, y: 100 } };
    const player = { x: 40, y: 100 };
    const baseline = computeGlowTransform(glow, player, 10, 0, 1, true);
    expect(baseline).toEqual(computeGlowTransform(glow, player, 10, 0, 1, true, 0));
    const boosted = computeGlowTransform(glow, player, 10, 0, 1, true, 0.4);
    expect(boosted.alpha).toBeGreaterThan(baseline.alpha);

    const plainGlint = evaluateStarGemGlints(world, stateIn("hills", { tick: 15 }), false)[0];
    const auroraGlint = evaluateStarGemGlints(
      world,
      stateIn("hills", { tick: 15 }, { summit_aurora_read: true }),
      false,
    )[0];
    const bothGlint = evaluateStarGemGlints(
      world,
      stateIn("hills", { tick: 15 }, { summit_aurora_read: true, sue_compass: true }),
      false,
    )[0];
    if (plainGlint === undefined || auroraGlint === undefined || bothGlint === undefined) {
      throw new Error("expected star gem glints");
    }
    expect(auroraGlint.haloSize).toBeGreaterThan(plainGlint.haloSize);
    expect(bothGlint.haloSize).toBeGreaterThan(auroraGlint.haloSize);
    expect(auroraGlint.haloAlpha).toBeGreaterThan(plainGlint.haloAlpha);
    expect(bothGlint.haloAlpha).toBeLessThanOrEqual(0.92);
  });
});

describe("decor economy, visitors, and gift baskets", () => {
  it("handles swatches, pedestals, bedroom shelf slots, and decor display rendering", () => {
    const baseClub = createState(world, fixtureOf("clubhouse"), 1);
    expect(activeClubhouseSwatch(baseClub)).toBe("classic");
    expect(isSwatchUnlocked(baseClub, "classic")).toBe(true);
    expect(isSwatchUnlocked(baseClub, "sunlit-meadow")).toBe(false);
    expect(CLUBHOUSE_SWATCH_IDS).toHaveLength(5);
    for (const id of CLUBHOUSE_SWATCH_IDS) {
      expect(CLUBHOUSE_SWATCHES[id].previewColors).toHaveLength(3);
    }

    expect(equipClubhouseSwatch(baseClub, "sunlit-meadow")).toBe(baseClub);
    const shortCoins = unlockClubhouseSwatch(
      world,
      { ...baseClub, coins: 10 },
      "sunlit-meadow",
      "coins",
    );
    expect(isSwatchUnlocked(shortCoins, "sunlit-meadow")).toBe(false);

    let s: State = { ...baseClub, coins: 300, tickets: 200 };
    const purchases: readonly [ClubhouseSwatchId, "coins" | "tickets"][] = [
      ["sunlit-meadow", "coins"],
      ["starlight-cozy", "tickets"],
      ["bubblegum-beach", "coins"],
      ["pinecone-cabin", "tickets"],
    ];
    for (const [id, currency] of purchases) {
      const price = swatchPriceFor(world, id);
      const prevCoins = s.coins;
      const prevTickets = s.tickets;
      s = unlockClubhouseSwatch(world, s, id, currency);
      expect(isSwatchUnlocked(s, id)).toBe(true);
      if (currency === "coins") expect(s.coins).toBe(prevCoins - price.coins);
      else expect(s.tickets).toBe(prevTickets - price.tickets);
      s = equipClubhouseSwatch(s, id);
      expect(activeClubhouseSwatch(s)).toBe(id);

      const early = evaluateClubhouseDecor({ ...s, tick: 0 }, false);
      const later = evaluateClubhouseDecor({ ...s, tick: 20 }, false);
      const calmA = evaluateClubhouseDecor({ ...s, tick: 0 }, true);
      const calmB = evaluateClubhouseDecor({ ...s, tick: 120 }, true);
      expect(early).not.toBeNull();
      expect(calmA).toEqual(calmB);
      if (early !== null && later !== null) {
        expect(early.pennants).toHaveLength(11);
        expect(early.fairyBulbs).toHaveLength(12);
        expect(early.fairyBulbs[0]?.alpha).not.toBe(later.fairyBulbs[0]?.alpha);
        for (const [x] of early.rug.outerPoly) expect(x).toBeLessThan(571);
      }
    }

    const backToClassic = equipClubhouseSwatch(s, "classic");
    expect(activeClubhouseSwatch(backToClassic)).toBe("classic");
    expect(evaluateClubhouseDecor(backToClassic)).toBeNull();
    expect(evaluateClubhouseDisplay(world, baseClub)).toEqual({
      prizes: [],
      keepsakes: [],
      encoreTrophy: null,
    });

    expect(hasPlushPedestals(baseClub)).toBe(false);
    expect(bedroomShelfCapacity(baseClub)).toBe(4);
    const pedPrice = plushPedestalPrice(world);
    const pedCoins = unlockPlushPedestals(world, { ...baseClub, coins: pedPrice.coins }, "coins");
    expect(hasPlushPedestals(pedCoins)).toBe(true);
    expect(bedroomShelfCapacity(pedCoins)).toBe(5);
    const pedTickets = unlockPlushPedestals(
      world,
      { ...baseClub, tickets: pedPrice.tickets },
      "tickets",
    );
    expect(hasPlushPedestals(pedTickets)).toBe(true);

    const owned = world.arcade.prizes.map((item) => item.id).slice(0, 6);
    const [p0, p1, p2, p3, p4] = owned;
    if (p0 === undefined || p1 === undefined || p2 === undefined || p3 === undefined ||
      p4 === undefined) throw new Error("expected at least 5 prizes");
    const withPrizes: State = { ...baseClub, prizes: owned };
    expect(resolvedBedroomShelfPrizes(world, withPrizes)).toEqual([p0, p1, p2, p3]);
    expect(toggleBedroomShelfPrize(world, withPrizes, "nonexistent")).toBe(withPrizes);
    const swapped = toggleBedroomShelfPrize(world, withPrizes, p4);
    expect(resolvedBedroomShelfPrizes(world, swapped)).toEqual([p1, p2, p3, p4]);
    const removed = toggleBedroomShelfPrize(world, swapped, p1);
    expect(resolvedBedroomShelfPrizes(world, removed)).toEqual([p2, p3, p4]);
    expect(resetBedroomShelfPrizes(removed).decor).toBeUndefined();

    const bedroomBase = stateIn("bedroom", { prizes: owned, coins: 200 });
    expect(evaluateBedroomDisplay(world, stateIn("clubhouse", { prizes: owned }))).toEqual([]);
    const baseDisplay = evaluateBedroomDisplay(world, bedroomBase);
    expect(baseDisplay).toHaveLength(4);
    expect(baseDisplay.every((entry) => !entry.pedestal)).toBe(true);
    const expanded = evaluateBedroomDisplay(
      world,
      unlockPlushPedestals(world, bedroomBase, "coins"),
    );
    expect(expanded).toHaveLength(5);
    expect(expanded.every((entry) => entry.pedestal)).toBe(true);
  });

  it("emits open-decor events and gates shortcuts while Decor Picker is open", () => {
    const bedroomState: State = {
      ...createState(world, fixtureOf("new-game"), 1),
      player: { x: 750, y: 455 },
      facing: "right",
    };
    expect(targetInteractable(world, bedroomState)?.id).toBe("shelf");
    expect(runDialogue(bedroomState, "bedroom_shelf", [0]).events).toContain("open-decor");

    const clubState: State = {
      ...createState(world, fixtureOf("clubhouse"), 1),
      player: { x: 300, y: 482 },
      facing: "up",
    };
    expect(targetInteractable(world, clubState)?.id).toBe("club-decor");
    expect(runDialogue(clubState, "club_decor", [0]).events).toContain("open-decor");

    const baseCtx: OverlayGateContext = {
      state: {
        area: "clubhouse",
        dialogue: null,
        battle: null,
        arcade: null,
        journalOpen: false,
        transition: null,
        finale: null,
      },
      titleMode: null,
      qaMenuOpen: false,
      qaConsoleOpen: false,
      qaBlocked: false,
      photoMode: false,
    };
    expect(canOverworldSteer(baseCtx)).toBe(true);
    expect(canPhotoMode(baseCtx)).toBe(true);
    expect(isOverworldFree(baseCtx, false)).toBe(true);
    const openCtx: OverlayGateContext = { ...baseCtx, decorPickerOpen: true };
    expect(canOverworldSteer(openCtx)).toBe(false);
    expect(canPhotoMode(openCtx)).toBe(false);
    expect(isOverworldFree(openCtx, false)).toBe(false);

    const makeKey = (code: string): ShortcutKeyEvent & { prevented: boolean } => {
      const ev = {
        code,
        repeat: false,
        target: null,
        prevented: false,
        preventDefault() {
          ev.prevented = true;
        },
        stopPropagation() {},
      };
      return ev;
    };

    let decorOpen = false;
    let photoCalls = 0;
    let currentArea = "plaza";
    const shortcuts = createInputShortcuts({
      getContext: () => ({
        ...baseCtx,
        state: { ...baseCtx.state, area: currentArea },
        decorPickerOpen: decorOpen,
      }),
      getBattlePeekOpen: () => false,
      setBattlePeek: () => {},
      setPhotoMode: () => {
        photoCalls += 1;
      },
      snapPostcard: () => {},
      journal: {
        hasOpenOverlay: () => false,
        dismissOverlay: () => false,
        stepOverlay: () => false,
        stepPage: () => {},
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
        clearTaps: () => {},
      },
      clearKeyboardTaps: () => {},
      swallow: () => {},
      playChoiceMove: () => {},
      invalidate: () => {},
      decorPicker: {
        isOpen: () => decorOpen,
        openForArea: (area) => {
          if (area !== "clubhouse" && area !== "bedroom") return false;
          decorOpen = true;
          return true;
        },
        close: () => {
          decorOpen = false;
        },
        handleKeydown: (event) => {
          if (event.code === "Escape" || event.code === "KeyB" || event.code === "KeyX") {
            decorOpen = false;
            return true;
          }
          return false;
        },
      },
    });

    shortcuts.handleKeydown(makeKey("KeyB"));
    expect(decorOpen).toBe(false);
    currentArea = "bedroom";
    const openEv = makeKey("KeyB");
    shortcuts.handleKeydown(openEv);
    expect(openEv.prevented).toBe(true);
    expect(decorOpen).toBe(true);
    shortcuts.handleKeydown(makeKey("KeyP"));
    expect(photoCalls).toBe(0);
    shortcuts.handleKeydown(makeKey("Escape"));
    expect(decorOpen).toBe(false);
  });

  it("handles clubhouse visiting friends eligibility, rotation, atlases, and knots", () => {
    const clubArea = world.areas.clubhouse;
    if (clubArea === undefined) throw new Error("clubhouse missing");
    const baseClub = createState(world, fixtureOf("clubhouse"), 1);

    const unclaimed = withVars(baseClub, { clubhouse_claimed: false, milo_revealed: true });
    expect(eligibleClubhouseVisitors(world, unclaimed)).toEqual([]);
    expect(activeClubhouseVisitor(world, unclaimed)).toBeNull();

    for (const pack of ["clubhouse", "kitchen"]) {
      const raw = readFileSync(`content/qa/saves/${pack}.json`, "utf8");
      const parsed = parseSave(raw, createState(world, fixtureOf("new-game"), 1));
      expect(parsed).not.toBeNull();
      if (parsed !== null) expect(clubhouseVisitorNpc(world, parsed), pack).toBeNull();
    }

    const withBothInParty = withVars(
      { ...baseClub, party: [...baseClub.party, makeMember("sue"), makeMember("jordan")] },
      { clubhouse_claimed: true, sue_joined: true, jordan_joined: true },
    );
    expect(eligibleClubhouseVisitors(world, withBothInParty)).toEqual([]);

    const allEligibleState = withVars(
      { ...baseClub, party: baseClub.party.filter((m) => m.id === "maddie") },
      {
        clubhouse_claimed: true,
        sue_joined: true,
        jordan_joined: true,
        milo_revealed: true,
        rosie_cottage_visited: true,
        barnaby_gift: true,
        sanctuary_visited: true,
      },
    );
    expect(eligibleClubhouseVisitors(world, allEligibleState).map((v) => v.id))
      .toEqual(CLUBHOUSE_VISITORS.map((v) => v.id));

    const seen = new Set<string>();
    let cursor = allEligibleState;
    for (let i = 0; i < 6; i += 1) {
      const current = activeClubhouseVisitor(world, cursor);
      if (current !== null) seen.add(current.id);
      expect(clubhouseVisitorNpc(world, cursor)?.id).toBe(current?.id);
      expect(effectiveAreaNpcs(world, cursor, clubArea)).toHaveLength(1);
      cursor = cycleClubhouseVisitor(world, cursor);
    }
    expect(seen.size).toBe(6);

    for (const visitor of CLUBHOUSE_VISITORS) {
      expect(runDialogue(allEligibleState, visitor.knot).lines.length).toBeGreaterThanOrEqual(2);
    }

    const entityAliases = areaEntityAtlases(world, clubArea).map((entry) => entry.alias);
    for (const id of ["milo", "rosie", "barnaby", "fern"]) {
      expect(entityAliases).toContain(`${id}-sheet`);
    }
    const mediaAtlases = areaMediaAtlases(world, clubArea);
    for (const visitor of CLUBHOUSE_VISITORS) {
      const char = world.characters[visitor.id];
      if (char !== undefined) expect(mediaAtlases).toContain(char.atlas);
    }

    const withMilo = stateIn(
      "clubhouse",
      {
        dialogue: {
          knot: "club_visit_milo",
          speaker: "Milo",
          text: "Hi Fae!",
          revealed: 7,
          choices: [],
          selected: 0,
          ended: false,
        },
      },
      { clubhouse_claimed: true, milo_revealed: true },
    );
    expect(dialoguePartner(world, withMilo)).toEqual({
      x: CLUBHOUSE_VISITOR_POINT.x,
      y: CLUBHOUSE_VISITOR_POINT.y,
    });
  });

  it(
    "supports fish trade-ins, 4 treat gift baskets, coin-to-ticket exchange, and decor saves",
    () => {
    const bayBase: State = {
      ...createState(world, fixtureOf("bay"), 1),
      coins: 3,
      tickets: 5,
      caughtFish: { minnow: 2, starfish: 1 },
    };
    expect(totalCaughtFishCount(bayBase)).toBe(3);
    expect(availableFishToTrade(bayBase)).toBe(3);

    const tradedTickets = runDialogue(bayBase, "bay_souvenirs", [0]);
    expect(tradedTickets.state.tickets).toBe(17);
    expect(tradedTickets.state.caughtFish).toEqual({ minnow: 2, starfish: 1 });
    expect(availableFishToTrade(tradedTickets.state)).toBe(2);

    const tradedCoins = runDialogue(tradedTickets.state, "bay_souvenirs", [1]);
    expect(tradedCoins.state.coins).toBe(17);
    expect(availableFishToTrade(tradedCoins.state)).toBe(1);

    const last = tradeFishCatch(tradedCoins.state, "coins", 14);
    expect(availableFishToTrade(last)).toBe(0);
    expect(tradeFishCatch(last, "coins", 14)).toBe(last);

    expect(world.treatBaskets.map((item) => item.id)).toEqual([
      "market-basket",
      "cafe-basket",
      "parlor-basket",
      "valley-feast",
    ]);
    const boughtMarket = runDialogue(
      withVars(
        { ...createState(world, fixtureOf("market"), 1), coins: 60, snacks: 1 },
        { market_visited: true },
      ),
      "grocer_pippin",
      [3],
    );
    expect(boughtMarket.state).toMatchObject({
      coins: 15,
      snacks: 3,
      treats: { "orchard-apple": 2, "fish-cracker": 2 },
    });

    const boughtParlor = runDialogue(
      withVars(
        { ...createState(world, fixtureOf("parlor"), 1), coins: 60, snacks: 0 },
        { parlor_visited: true },
      ),
      "scooper_penny",
      [2],
    );
    expect(boughtParlor.state).toMatchObject({
      coins: 5,
      snacks: 2,
      treats: { "berry-cone": 2, "cocoa-sundae": 2 },
    });

    const cafeStart = withVars(
      { ...createState(world, fixtureOf("cafe"), 1), coins: 130, snacks: 0 },
      { spice_quest: true, spice_found: true, spice_returned: true },
    );
    const boughtTrail = runDialogue(cafeStart, "chef_bea", [1]);
    expect(boughtTrail.state).toMatchObject({
      coins: 80,
      snacks: 3,
      treats: { "maple-brittle": 2, "sea-salt-taffy": 2 },
    });
    const boughtFeast = runDialogue(boughtTrail.state, "chef_bea", [2]);
    expect(boughtFeast.state.coins).toBe(5);
    expect(boughtFeast.state.snacks).toBe(5);

    expect(purchaseTreatBasket(world, cafeStart, "market-basket", 10)).toBe(cafeStart);
    expect(purchaseTreatBasket(world, { ...cafeStart, coins: 10 }, "market-basket", 45).coins)
      .toBe(10);

    const arcadeBase = createState(world, fixtureOf("arcade"), 1);
    const arcadeStart: State = {
      ...arcadeBase,
      coins: 50,
      tickets: 0,
      prizes: ["pinwheel", "bouncy-ball", "toy-rocket", "star-racer-keychain"],
      critters: { ...arcadeBase.critters, "arcade-keeper": "calm" },
    };
    const traded = runDialogue(arcadeStart, "ticket_counter", [0]);
    expect(traded.state).toMatchObject({ coins: 25, tickets: 15 });
    expect(exchangeCoinsForTickets({ ...arcadeStart, coins: 10 }, 25, 15).coins).toBe(10);

    expect(() =>
      parseTreatBaskets(
        { baskets: [{ id: "bad", name: "Bad", price: 10, snacks: 0, treats: { ghost: 1 } }] },
        "treats.json",
        world.treats,
      ),
    ).toThrow(/unknown treat/);
    expect(
      storyTagErrors(
        [
          "buy-basket: market-basket 99",
          "trade-fish: gems 10",
          "buy-tickets: 0 15",
          "open-decor: kitchen",
        ],
        world.areas,
        {},
        {},
        { "market-basket": 45 },
      ),
    ).toHaveLength(4);

    const fresh = createState(world, fixtureOf("new-game"), 1);
    expect(normalizeDecor({ swatch: "classic", unlockedSwatches: ["classic"], visitorOffset: 0 }))
      .toBeUndefined();
    expect("decor" in withDecor(fresh, { swatch: "classic" })).toBe(false);
    const decorated = withDecor(fresh, {
      swatch: "starlight-cozy",
      unlockedSwatches: ["sunlit-meadow", "starlight-cozy"],
      pedestals: true,
      bedroomSlots: ["frog-plush", "cat-plush"],
      visitorOffset: 2,
      fishTraded: 4,
    });
    expect(parseSave(serializeSave(decorated), fresh)?.decor).toEqual(decorated.decor);
    for (const bad of [
      { swatch: "neon-disco" },
      { unlockedSwatches: ["unknown"] },
      { pedestals: "yes" },
      { bedroomSlots: ["Bad Plush"] },
      { visitorOffset: -1 },
      { fishTraded: 1.5 },
      { unexpectedKey: true },
      "classic",
      [],
    ]) {
      const json = JSON.stringify({ version: 10, state: { ...fresh, decor: bad } });
      expect(parseSave(json, fresh), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe("valley merit ribbons", () => {
  const baseState = createState(world, fixtureOf("new-game"), 1);
  const allFish = Object.fromEntries(world.arcade.fish.catches.map((item) => [item.id, 1]));
  const allGems = Object.fromEntries(STAR_GEM_VARIABLES.map((id) => [id, true]));

  const buildOpenView = (state: State, arcadeRecords?: MinigameRecords) =>
    buildJournalView({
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
      arcadeRecords,
      gentleTiming: false,
      keyHints: true,
      textSpeed: "cozy",
      reducedMotion: false,
      hasLantern: true,
      hasFlute: true,
      hasLasso: true,
    });

  it("keeps core and journal evaluators identical at empty, mid-journey, and 20/20", () => {
    expect(MERIT_RIBBON_IDS).toHaveLength(20);
    expect(MERIT_RIBBON_IDS.slice(11)).toEqual([
      "heart-collector",
      "encore-star",
      "cozy-decorator",
      "puzzle-solver",
      "mill-restorer",
      "grotto-harmonist",
      "cavern-trailblazer",
      "canopy-dreamweaver",
      "valley-legend",
    ]);

    const emptyCore = evaluateMeritRibbons(world, baseState);
    expect(emptyCore).toEqual(evaluateMeritRibbonsFromJournal(buildOpenView(baseState)));
    expect(emptyCore).toMatchObject({ earned: 0, total: 20, complete: false });

    const midState: State = withVars(
      {
        ...baseState,
        stickers: ["fountain-frog", "pond-pup", "ribbon-bunny"],
        prizes: world.arcade.prizes.slice(0, 4).map((p) => p.id),
        caughtFish: { minnow: 2, perch: 1 },
        party: [makeMember("maddie"), makeMember("sue"), makeMember("jordan")],
        decor: { swatch: "sunlit-meadow", unlockedSwatches: ["sunlit-meadow"] },
        puzzles: { "cavern-prism": true },
      },
      {
        buster_reward: true,
        summit_aurora_read: true,
        sanctuary_reward_14: true,
        gem_park: true,
        gem_bay: true,
        gem_pass: true,
        h2h_fae_maddie_done: true,
        h2h_fae_sue_done: true,
        h2h_fae_jordan_done: true,
      },
    );
    const midRecords: MinigameRecords = { ...defaultMinigameRecords(), taco: 450 };
    const midCore = evaluateMeritRibbons(world, midState, midRecords);
    expect(midCore).toEqual(evaluateMeritRibbonsFromJournal(buildOpenView(midState, midRecords)));
    expect(midCore).toMatchObject({ earned: 8, total: 20, complete: false });
    const byId = new Map(midCore.ribbons.map((r) => [r.id, r]));
    expect(byId.get("gem-scholar")?.progressText).toBe("3/7");
    expect(byId.get("master-angler")?.progressText).toBe("2/6");
    expect(byId.get("arcade-champion")?.progressText).toBe("4/13");
    expect(byId.get("heart-collector")).toMatchObject({ earned: false, progressText: "3/6" });
    expect(byId.get("cozy-decorator")).toMatchObject({ earned: true, progressText: "★ Earned" });
    expect(byId.get("puzzle-solver")).toMatchObject({ earned: true, progressText: "★ Earned" });

    const fullState: State = withVars(
      {
        ...baseState,
        stickers: world.stickers.catalogue.map((s) => s.id),
        prizes: world.arcade.prizes.map((p) => p.id),
        caughtFish: allFish,
        party: [makeMember("maddie"), makeMember("sue"), makeMember("jordan")],
        encore: { bosses: {}, trophies: ["trophy-gull"] },
        decor: { swatch: "starlight-cozy", unlockedSwatches: ["starlight-cozy"] },
        puzzles: { "gym-supply-puzzle": true },
      },
      { ...ALL_KEEPSAKE_VARS, ...allGems, ...ALL_HEART_VARS },
    );
    const fullRecords: MinigameRecords = { ...defaultMinigameRecords(), taco: 620 };
    const fullCore = evaluateMeritRibbons(world, fullState, fullRecords);
    expect(fullCore).toEqual(
      evaluateMeritRibbonsFromJournal(buildOpenView(fullState, fullRecords)),
    );
    expect(fullCore).toMatchObject({ earned: 20, total: 20, complete: true });
    expect(fullCore.ribbons.every((r) => r.earned && r.progressText === "★ Earned")).toBe(true);
  });

  it("evaluates individual unlock rules, diffing, emblems, and toast recipe", () => {
    const pick = (state: State, id: MeritRibbonId, records?: { taco?: number }) => {
      const found = evaluateMeritRibbons(world, state, records).ribbons.find((r) => r.id === id);
      if (found === undefined) throw new Error(`missing ribbon ${id}`);
      return found;
    };

    expect(pick(baseState, "first-friend")).toMatchObject({ earned: false, progressText: "0/1" });
    expect(pick({ ...baseState, stickers: ["fountain-frog"] }, "first-friend"))
      .toMatchObject({ earned: true, progressText: "★ Earned" });

    const withSue = { ...baseState, party: [makeMember("maddie"), makeMember("sue")] };
    expect(pick(withSue, "party-reunited")).toMatchObject({ earned: false, progressText: "1/2" });
    expect(pick(baseState, "taco-fiesta", { taco: 280 })).toMatchObject({ earned: true });
    expect(pick(withVars(baseState, { milo_loft_visited: true }), "neighborhood-hearts"))
      .toMatchObject({ earned: false, progressText: "0/1" });
    expect(
      pick(
        withVars(baseState, { milo_loft_visited: true, rosie_cottage_visited: true }),
        "neighborhood-hearts",
      ),
    ).toMatchObject({ earned: true });

    const almostFull: State = withVars(
      {
        ...baseState,
        stickers: world.stickers.catalogue.map((s) => s.id),
        prizes: world.arcade.prizes.map((p) => p.id),
        caughtFish: allFish,
      },
      { ...ALL_KEEPSAKE_VARS, ...allGems, gem_hills: false },
    );
    expect(pick(almostFull, "valley-legend")).toMatchObject({
      earned: false,
      progressText: "74/75",
    });
    expect(pick(withVars(almostFull, { gem_hills: true }), "valley-legend"))
      .toMatchObject({ earned: true });

    expect(countEncoreTrophies(undefined)).toBe(0);
    expect(countEncoreTrophies({ bosses: {}, trophies: ["trophy-gull", "trophy-gull"] })).toBe(1);
    expect(countDecorCustomizations({ visitorOffset: 2, fishTraded: 3 })).toBe(0);
    expect(pick({ ...baseState, decor: { pedestals: true } }, "cozy-decorator"))
      .toMatchObject({ earned: true });
    expect(countSolvedPuzzles({ "gym-supply-puzzle": false })).toBe(0);
    expect(pick({ ...baseState, puzzles: { "woods-vine-harmony": true } }, "puzzle-solver"))
      .toMatchObject({ earned: true });

    const empty = evaluateMeritRibbons(world, baseState);
    expect(newlyEarnedRibbons(null, empty)).toEqual([]);
    expect(newlyEarnedRibbons(empty, empty)).toEqual([]);
    const multi = evaluateMeritRibbons(world, {
      ...baseState,
      stickers: ["fountain-frog"],
      decor: { swatch: "sunlit-meadow", unlockedSwatches: ["sunlit-meadow"] },
      puzzles: { "cavern-prism": true },
    });
    expect(newlyEarnedRibbons(empty, multi).map((r) => r.id)).toEqual([
      "first-friend",
      "cozy-decorator",
      "puzzle-solver",
    ]);

    expect(typeof createMeritRibbonEmblem).toBe("function");
    expect(new Set(empty.ribbons.map((r) => r.title)).size).toBe(MERIT_RIBBON_IDS.length);
    expect(new Set(empty.ribbons.map((r) => r.color)).size).toBe(MERIT_RIBBON_IDS.length);
    for (const ribbon of empty.ribbons) {
      const earnedSvg = meritRibbonEmblemMarkup({ ...ribbon, earned: true });
      expect(earnedSvg.toLowerCase()).not.toContain("<text");
      expect(earnedSvg).toContain(ribbon.color);
    }

    const recipe = effectRecipe("ribbon-earned");
    expect(recipe).toHaveLength(5);
    expect(Math.max(...recipe.map((s) => s.offset + s.duration))).toBeCloseTo(0.42, 2);
    for (const seg of recipe) {
      expect(seg.wave).not.toBe("square");
      expect(seg.gain).toBeGreaterThan(0);
      expect(seg.gain).toBeLessThanOrEqual(0.09);
    }
  });
});
