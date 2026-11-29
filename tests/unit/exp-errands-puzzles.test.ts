import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  areaConnectionErrors,
  navigationQualityErrors,
} from "../../src/content/area-checks";
import {
  miloArcIntegrityErrors,
  miloSecrecyErrors,
} from "../../src/content/story-checks";
import {
  availableFishToTrade,
  availableStarScraps,
  blankInput,
  createState,
  distanceToPolygon,
  isPuzzleSolved,
  pointInPolygon,
  sceneryArea,
  setInkVariables,
  startDialogue,
  step,
  targetInteractable,
  tracePrismBeams,
  type ActionFrame,
  type Area,
  type Direction,
  type Point,
  type State,
} from "../../src/core";
import {
  evaluateStoryChronicle,
  STORY_SCENE_CUTSCENE_IDS,
} from "../../src/core/story-chronicle";

const { world, fixtures } = loadContent();
const none = blankInput();
const press = (partial: Partial<ActionFrame>): ActionFrame => ({ ...none, ...partial });

function fixtureOf(name: string) {
  const fixture = fixtures[name];
  if (fixture === undefined) throw new Error(`Missing fixture ${name}`);
  return fixture;
}

function areaFor(id: string): Area {
  const area = world.areas[id];
  if (area === undefined) throw new Error(`Missing area ${id}`);
  return area;
}

function makeAreaState(
  area: string,
  spawn: string,
  overrides?: {
    player?: Point;
    facing?: Direction;
    party?: string[];
    variables?: Record<string, boolean>;
    lantern?: boolean;
    coins?: number;
    snacks?: number;
  },
): State {
  const base = createState(world, {
    area,
    spawn,
    seed: 11,
    ...(overrides?.party === undefined ? {} : { party: overrides.party }),
    ...(overrides?.variables === undefined ? {} : { variables: overrides.variables }),
  });
  return {
    ...base,
    ...(overrides?.player === undefined ? {} : { player: overrides.player }),
    ...(overrides?.facing === undefined ? {} : { facing: overrides.facing }),
    ...(overrides?.lantern === undefined ? {} : { lantern: overrides.lantern }),
    ...(overrides?.coins === undefined ? {} : { coins: overrides.coins }),
    ...(overrides?.snacks === undefined ? {} : { snacks: overrides.snacks }),
  };
}

function runDialogueByMatcher(
  initial: State,
  knot: string,
  matchers: readonly RegExp[] = [],
): { state: State; lines: string[]; choicesSeen: string[][] } {
  let state = startDialogue(world, initial, knot);
  const lines: string[] = [];
  const choicesSeen: string[][] = [];
  let choiceIdx = 0;
  let lastLine = "";
  for (let guard = 0; guard < 120 && state.dialogue !== null; guard += 1) {
    const dlg = state.dialogue;
    if (dlg.text !== lastLine && dlg.text.length > 0) {
      lines.push(dlg.text);
      lastLine = dlg.text;
    }
    if (dlg.revealed < dlg.text.length) {
      state = step(world, state, press({ confirm: true })).state;
      state = step(world, state, none).state;
      continue;
    }
    if (dlg.choices.length > 0) {
      choicesSeen.push([...dlg.choices]);
      const matcher = matchers[choiceIdx];
      let target = 0;
      if (matcher !== undefined) {
        const found = dlg.choices.findIndex((text) => matcher.test(text));
        if (found < 0) {
          throw new Error(
            `Choice matching ${matcher} not found in ${knot}: [${dlg.choices.join(" | ")}]`,
          );
        }
        target = found;
        choiceIdx += 1;
      }
      while (state.dialogue !== null && state.dialogue.selected !== target) {
        const dir = target > state.dialogue.selected ? 1 : -1;
        state = step(world, state, press({ move: { x: 0, y: dir } })).state;
        state = step(world, state, none).state;
      }
      state = step(world, state, press({ confirm: true })).state;
      state = step(world, state, none).state;
      continue;
    }
    state = step(world, state, press({ confirm: true })).state;
    state = step(world, state, none).state;
  }
  expect(state.dialogue, `${knot} should close cleanly`).toBeNull();
  return { state, lines, choicesSeen };
}

function tapNote(state: State, note: Direction): State {
  const move: Point =
    note === "up"
      ? { x: 0, y: -1 }
      : note === "down"
        ? { x: 0, y: 1 }
        : note === "left"
          ? { x: -1, y: 0 }
          : { x: 1, y: 0 };
  const pressed = step(world, state, press({ move })).state;
  return step(world, pressed, none).state;
}

function rotateMirrorAt(state: State, mirror: Point, turns: number): State {
  let next: State = {
    ...state,
    player: { x: mirror.x, y: mirror.y + 38 },
    facing: "up",
  };
  for (let i = 0; i < turns; i += 1) {
    next = step(world, next, press({ confirm: true })).state;
    next = step(world, next, none).state;
  }
  return next;
}

function holdPlateAt(state: State, plate: Point): State {
  let next: State = {
    ...state,
    player: { x: plate.x, y: plate.y + 30 },
    facing: "up",
  };
  next = step(world, next, press({ confirm: true })).state;
  for (let i = 0; i < 60; i += 1) {
    next = step(world, next, none).state;
  }
  return next;
}

function playBellAt(state: State, bell: Point, notes: readonly Direction[]): State {
  let next: State = {
    ...state,
    player: { x: bell.x, y: bell.y + 40 },
    facing: "up",
  };
  // Open flute wheel.
  next = step(world, next, press({ confirm: true })).state;
  next = step(world, next, none).state;
  for (const note of notes) {
    next = tapNote(next, note);
  }
  for (let i = 0; i < 40; i += 1) {
    next = step(world, next, none).state;
  }
  return next;
}

function pullLeverAt(state: State, lever: Point): State {
  let next: State = {
    ...state,
    player: { x: lever.x, y: lever.y + 52 },
    facing: "up",
  };
  next = step(world, next, press({ lasso: true })).state;
  for (let i = 0; i < 20; i += 1) {
    next = step(world, next, none).state;
  }
  return next;
}

describe("Phase A: Town-Life Errand Loops & Coral Pier Fish Orders", () => {
  it("runs the full 5-stop Town Sprout Relay twice with repeat bonus rewards", () => {
    const start: State = {
      ...createState(world, fixtureOf("plaza"), 3),
      coins: 0,
      snacks: 1,
    };

    // 1. Accept relay from the Town Plaza errand board.
    const plazaBoard: State = {
      ...start,
      player: { x: 740, y: 770 },
      facing: "up",
    };
    expect(targetInteractable(world, plazaBoard)?.id).toBe("plaza-errand-board");
    const started = runDialogueByMatcher(plazaBoard, "town_errand_board", [
      /Town Sprout relay/i,
      /Take the Town Sprout relay/i,
    ]);
    expect(world.storyVariable(started.state.ink, "errand_sprout_active")).toBe(true);

    // 2. Market stop works even at 0 coins via Grocer Pippin!
    const marketIn = {
      ...started.state,
      ink: setInkVariables(started.state.ink, { market_visited: true }),
    };
    const atMarket = runDialogueByMatcher(marketIn, "grocer_pippin", [
      /Pick up Town Sprout parcel/i,
      /Pick up the sprout parcel/i,
    ]);
    expect(world.storyVariable(atMarket.state.ink, "errand_sprout_market")).toBe(true);

    // 3. Cafe stop via Chef Bea.
    const cafeIn = {
      ...atMarket.state,
      ink: setInkVariables(atMarket.state.ink, {
        spice_quest: true,
        spice_found: true,
        spice_returned: true,
      }),
    };
    const atCafe = runDialogueByMatcher(cafeIn, "chef_bea", [
      /Deliver Town Sprout to cafe/i,
      /Hand over a sprout/i,
    ]);
    expect(world.storyVariable(atCafe.state.ink, "errand_sprout_cafe")).toBe(true);

    // 4. Meadow Park stop via park-errand-post.
    const parkPost: State = {
      ...atCafe.state,
      area: "park",
      player: { x: 660, y: 670 },
      facing: "up",
    };
    expect(targetInteractable(world, parkPost)?.id).toBe("park-errand-post");
    const atPark = runDialogueByMatcher(parkPost, "park_errand_post", [
      /Share a Town Sprout/i,
      /Share the sprout/i,
    ]);
    expect(world.storyVariable(atPark.state.ink, "errand_sprout_park")).toBe(true);

    // 5. Cloverhollow Playground sandbox stop via interactable.
    const pgState: State = {
      ...atPark.state,
      area: "playground",
      player: { x: 750, y: 530 },
      facing: "up",
    };
    expect(targetInteractable(world, pgState)?.id).toBe("town-sprout-playground");
    const atPlayground = runDialogueByMatcher(pgState, "town_sprout_playground", [
      /Plant a sprout/i,
    ]);
    expect(world.storyVariable(atPlayground.state.ink, "errand_sprout_playground")).toBe(true);

    // 6. Return to plaza errand board for completion #1 (+12 coins, +1 snack, +1 sunberry seed).
    const finished1 = runDialogueByMatcher(atPlayground.state, "town_errand_board", [
      /Finish the Town Sprout relay/i,
      /Finish Town Sprout relay/i,
    ]);
    expect(finished1.state.coins).toBe(12);
    expect(finished1.state.snacks).toBe(2);
    expect(finished1.state.seedPouch?.sunberry).toBe(1);
    expect(world.storyVariable(finished1.state.ink, "errand_sprout_active")).toBe(false);
    expect(world.storyVariable(finished1.state.ink, "errand_sprout_done_once")).toBe(true);
    expect(world.storyVariable(finished1.state.ink, "errand_sprout_completions")).toBe("1");

    // 7. Run a 2nd relay to confirm repeatability + repeat bonus (+6 extra coins & Orchard Apple).
    const r2Base: State = { ...finished1.state, area: "plaza" };
    const r2Start = runDialogueByMatcher(r2Base, "town_errand_board", [
      /Town Sprout relay/i,
      /Take the Town Sprout relay/i,
    ]).state;
    const r2Market = runDialogueByMatcher(r2Start, "grocer_pippin", [
      /Pick up Town Sprout parcel/i,
      /Pick up the sprout parcel/i,
    ]).state;
    const r2Cafe = runDialogueByMatcher(r2Market, "chef_bea", [
      /Deliver Town Sprout to cafe/i,
      /Hand over a sprout/i,
    ]).state;
    const r2Park = runDialogueByMatcher(r2Cafe, "park_errand_post", [
      /Share a Town Sprout/i,
      /Share the sprout/i,
    ]).state;
    const r2Play = runDialogueByMatcher(
      { ...r2Park, area: "playground" },
      "town_sprout_playground",
      [/Plant a sprout/i],
    ).state;
    const finished2 = runDialogueByMatcher(
      { ...r2Play, area: "plaza" },
      "town_errand_board",
      [/Finish the Town Sprout relay/i, /Finish Town Sprout relay/i],
    ).state;
    expect(finished2.coins).toBe(12 + 12 + 6);
    expect(finished2.snacks).toBe(3);
    expect(finished2.seedPouch?.sunberry).toBe(2);
    expect(finished2.treats?.["orchard-apple"]).toBe(1);
    expect(world.storyVariable(finished2.ink, "errand_sprout_completions")).toBe("2");
  });

  it("runs the repeatable Plaza Bulletin Errand across Town Plaza and Meadow Park posts", () => {
    const start: State = {
      ...createState(world, fixtureOf("plaza"), 5),
      coins: 4,
      snacks: 0,
    };
    const s1 = runDialogueByMatcher(start, "town_errand_board", [
      /Take a Plaza Bulletin errand/i,
      /Take the Plaza Bulletin errand/i,
    ]).state;
    expect(world.storyVariable(s1.ink, "errand_bulletin_active")).toBe(true);

    const s2 = runDialogueByMatcher(s1, "park_errand_post", [
      /Deliver the Plaza Bulletin slip/i,
      /Collect Grandma Hazel's RSVP/i,
    ]).state;
    expect(world.storyVariable(s2.ink, "errand_bulletin_park")).toBe(true);

    const s3 = runDialogueByMatcher(s2, "town_errand_board", [
      /Return the Plaza Bulletin slip/i,
      /Return the bulletin slip/i,
    ]).state;
    expect(s3.coins).toBe(12);
    expect(s3.snacks).toBe(1);
    expect(s3.treats?.["berry-cone"]).toBe(1);
    expect(world.storyVariable(s3.ink, "errand_bulletin_active")).toBe(false);
    expect(world.storyVariable(s3.ink, "errand_bulletin_done_once")).toBe(true);
    expect(world.storyVariable(s3.ink, "errand_bulletin_completions")).toBe("1");

    // Repeatable 2nd cycle increments completions to 2.
    const r2a = runDialogueByMatcher(s3, "town_errand_board", [
      /Take a Plaza Bulletin errand/i,
      /Take the Plaza Bulletin errand/i,
    ]).state;
    const r2b = runDialogueByMatcher(r2a, "park_errand_post", [
      /Deliver the Plaza Bulletin slip/i,
      /Collect Grandma Hazel's RSVP/i,
    ]).state;
    const r2c = runDialogueByMatcher(r2b, "town_errand_board", [
      /Return the Plaza Bulletin slip/i,
      /Return the bulletin slip/i,
    ]).state;
    expect(world.storyVariable(r2c.ink, "errand_bulletin_completions")).toBe("2");
    expect(r2c.coins).toBe(20);
  });

  it("handles Coral Pier Catch-of-the-Tide fish orders via board and bay_souvenirs", () => {
    const emptyBay: State = {
      ...createState(world, fixtureOf("bay"), 9),
      player: { x: 1055, y: 855 },
      facing: "up",
      coins: 5,
      snacks: 1,
    };
    expect(targetInteractable(world, emptyBay)?.id).toBe("coral-pier-board");

    // 0 fish -> starts order board and instructs player to catch a fish.
    const emptyRun = runDialogueByMatcher(emptyBay, "catch_of_the_tide");
    expect(world.storyVariable(emptyRun.state.ink, "errand_fish_orders_started")).toBe(true);
    expect(emptyRun.lines.join(" ")).toMatch(/catch a fish/i);

    // Give 3 caught fish and fulfill 3 orders (2 via board, 1 via bay_souvenirs).
    const withFish: State = {
      ...emptyRun.state,
      caughtFish: { minnow: 2, starfish: 1 },
    };
    const o1 = runDialogueByMatcher(withFish, "catch_of_the_tide", [
      /Deliver a caught fish/i,
    ]).state;
    expect(o1.coins).toBe(15);
    expect(o1.treats?.["sea-salt-taffy"]).toBe(1);
    expect(availableFishToTrade(o1)).toBe(2);
    expect(o1.caughtFish).toEqual({ minnow: 2, starfish: 1 });
    expect(world.storyVariable(o1.ink, "errand_fish_done_once")).toBe(true);
    expect(world.storyVariable(o1.ink, "errand_fish_orders")).toBe("1");

    // Order #2 via bay_souvenirs menu.
    const o2 = runDialogueByMatcher(o1, "bay_souvenirs", [
      /Coral Pier Catch-of-the-Tide orders/i,
      /Deliver a caught fish/i,
    ]).state;
    expect(o2.coins).toBe(25);
    expect(o2.treats?.["sea-salt-taffy"]).toBe(2);
    expect(availableFishToTrade(o2)).toBe(1);
    expect(world.storyVariable(o2.ink, "errand_fish_orders")).toBe("2");

    // Order #3 triggers milestone bonus (+5 extra coins & +1 snack).
    const o3 = runDialogueByMatcher(o2, "catch_of_the_tide", [
      /Deliver a caught fish/i,
    ]).state;
    expect(o3.coins).toBe(40);
    expect(o3.snacks).toBe(2);
    expect(o3.treats?.["sea-salt-taffy"]).toBe(3);
    expect(availableFishToTrade(o3)).toBe(0);
    expect(world.storyVariable(o3.ink, "errand_fish_orders")).toBe("3");
  });

  it("plays both new echoes with strict §1.2 Milo secrecy and Chronicle tracking", () => {
    const start = createState(world, fixtureOf("plaza"), 2);

    const echo1 = runDialogueByMatcher(start, "town_errand_board", [
      /four-note morning hum/i,
    ]);
    expect(world.storyVariable(echo1.state.ink, "echo_sprout_song_seen")).toBe(true);

    const echo2 = runDialogueByMatcher(echo1.state, "park_errand_post", [
      /sunny ribbon by the meadow/i,
    ]);
    expect(world.storyVariable(echo2.state.ink, "echo_park_ribbon_seen")).toBe(true);

    const echo1Direct = runDialogueByMatcher(start, "echo_sprout_song");
    const echo2Direct = runDialogueByMatcher(start, "echo_park_ribbon");
    const echoText = [...echo1Direct.lines, ...echo2Direct.lines].join(" ");
    expect(echoText).not.toMatch(/milo|hood|fizz|pond/i);

    const newKnots = [
      "town_errand_board",
      "park_errand_post",
      "town_sprout",
      "town_sprout_market",
      "town_sprout_cafe",
      "town_sprout_park",
      "town_sprout_playground",
      "plaza_bulletin",
      "plaza_bulletin_park",
      "catch_of_the_tide",
      "echo_sprout_song",
      "echo_park_ribbon",
    ] as const;

    const preReveal = setInkVariables(start.ink, {
      milo_revealed: false,
      errand_sprout_active: true,
      errand_sprout_market: true,
      errand_sprout_cafe: true,
      errand_sprout_park: true,
      errand_sprout_playground: true,
      errand_bulletin_active: true,
      errand_bulletin_park: true,
    });

    expect(
      miloSecrecyErrors(world.story, preReveal, newKnots, {
        calmed: {},
        coins: 50,
        snacks: 2,
        prizes: [],
        plushesLeft: 0,
        tickets: 0,
        party: ["maddie", "sue", "jordan"],
        fishCount: 2,
      }),
    ).toEqual([]);

    expect(miloArcIntegrityErrors(world.story, start.ink)).toEqual([]);

    // Story Chronicle tracks all 8 quests (including 3 repeatable errands) and 26 scenes.
    const activeInk = setInkVariables(start.ink, {
      errand_sprout_active: true,
      errand_sprout_market: true,
      errand_sprout_cafe: true,
      errand_bulletin_done_once: true,
      errand_bulletin_completions: 2,
      errand_fish_orders_started: true,
      echo_sprout_song_seen: true,
      echo_park_ribbon_seen: true,
      milo_revealed: false,
    });
    const chronicle = evaluateStoryChronicle(world, { ink: activeInk, cutscenesSeen: [] });
    expect(chronicle.questsTotal).toBe(8);
    expect(chronicle.scenesTotal).toBe(26);
    expect(STORY_SCENE_CUTSCENE_IDS).toHaveLength(23);

    const sprout = chronicle.quests.find((q) => q.id === "town-sprout");
    expect(sprout?.status).toBe("active");
    expect(sprout?.steps.filter((s) => s.done).map((s) => s.label)).toEqual([
      "Grocery Market",
      "Bon Appetit Cafe",
    ]);

    const bulletin = chronicle.quests.find((q) => q.id === "plaza-bulletin");
    expect(bulletin?.status).toBe("done");
    expect(bulletin?.completions).toBe(2);

    const fish = chronicle.quests.find((q) => q.id === "catch-of-the-tide");
    expect(fish?.status).toBe("active");

    expect(chronicle.scenes.find((s) => s.id === "echo-sprout-song")?.seen).toBe(true);
    expect(chronicle.scenes.find((s) => s.id === "echo-park-ribbon")?.seen).toBe(true);
    expect(JSON.stringify(chronicle)).not.toMatch(/milo/i);

    // Keep story-chronicle.ts strictly <= 600 lines.
    const chronicleLines = readFileSync("src/core/story-chronicle.ts", "utf8")
      .trimEnd()
      .split("\n").length;
    expect(chronicleLines).toBeLessThanOrEqual(600);
  });
});

describe("Phase A: Six Bonus Biome Multi-Step Puzzles", () => {
  it("passes area connectivity & navigation checks and keeps all bonus puzzles walkable", () => {
    expect(
      areaConnectionErrors(world.areas, world.tunables, world.critters, world.party),
    ).toEqual([]);
    expect(navigationQualityErrors(world.areas, world.tunables)).toEqual([]);

    const baseInk = createState(world, fixtureOf("new-game")).ink;
    const bonusAreas = ["cavern", "woods", "bay", "pass", "hills", "island"] as const;
    for (const id of bonusAreas) {
      const raw = areaFor(id);
      const area = sceneryArea(world, baseInk, raw);
      const puzzles = raw.puzzles;
      expect(puzzles, `${id} should define puzzles`).toBeDefined();
      const points: Point[] = [
        ...(puzzles?.emitters ?? []),
        ...(puzzles?.mirrors ?? []),
        ...(puzzles?.receivers ?? []),
        ...(puzzles?.plates ?? []),
        ...(puzzles?.bells ?? []),
        ...(puzzles?.grapples ?? []),
      ];
      for (const point of points) {
        expect(pointInPolygon(point, area.walkable), `${id} (${point.x},${point.y})`).toBe(true);
        expect(
          area.blockers.some((b) => pointInPolygon(point, b)),
          `${id} (${point.x},${point.y}) outside blockers`,
        ).toBe(false);
        expect(distanceToPolygon(point, area.walkable)).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it("solves Crystal Cavern bonus UV prism + shrine bell cache (cavern-geode-vault)", () => {
    let state = makeAreaState("cavern", "grotto", {
      party: ["maddie", "sue", "jordan"],
      variables: { has_lantern: true, has_flute: true, cavern_bridge_lit: true },
      lantern: false,
      coins: 10,
      snacks: 1,
    });
    const scrapsBefore = availableStarScraps(state);

    // Rotate mirror-1 (ne -> se -> sw, 2 turns) and mirror-2 (nw -> ne, 1 turn).
    state = rotateMirrorAt(state, { x: 1255, y: 570 }, 2);
    state = rotateMirrorAt(state, { x: 1255, y: 665 }, 1);
    // Ring 4-note shrine bell.
    state = playBellAt(state, { x: 1140, y: 650 }, ["up", "left", "right", "down"]);
    expect(isPuzzleSolved(world, state, "cavern-geode-vault")).toBe(false);

    // Shine Blacklight Lantern near cavern-bonus-emitter to energize cavern-bonus-receiver!
    state = { ...state, player: { x: 1140, y: 590 }, lantern: true };
    state = step(world, state, none).state;
    expect(tracePrismBeams(areaFor("cavern"), state).energizedReceivers).toContain(
      "cavern-bonus-receiver",
    );
    expect(isPuzzleSolved(world, state, "cavern-geode-vault")).toBe(true);
    expect(state.coins).toBe(28);
    expect(state.snacks).toBe(2);
    expect(availableStarScraps(state)).toBe(scrapsBefore + 2);

    // No double-award on extra ticks.
    const again = step(world, state, none).state;
    expect(again.coins).toBe(28);
    expect(availableStarScraps(again)).toBe(scrapsBefore + 2);
  });

  it("solves Whispering Woods companion-hold + Lasso lever cache (woods-sunbeam-cache)", () => {
    let state = makeAreaState("woods", "hills", {
      party: ["maddie", "sue", "jordan"],
      variables: { has_lasso: true },
      coins: 5,
      snacks: 0,
    });
    const scrapsBefore = availableStarScraps(state);

    state = holdPlateAt(state, { x: 800, y: 860 });
    state = holdPlateAt(state, { x: 890, y: 860 });
    expect(isPuzzleSolved(world, state, "woods-sunbeam-cache")).toBe(false);

    state = pullLeverAt(state, { x: 845, y: 795 });
    expect(isPuzzleSolved(world, state, "woods-sunbeam-cache")).toBe(true);
    expect(state.coins).toBe(21);
    expect(state.snacks).toBe(1);
    expect(availableStarScraps(state)).toBe(scrapsBefore + 2);
  });

  it("solves Bubblegum Bay sunlight prism + Sue plate cache (bay-solar-cache)", () => {
    let state = makeAreaState("bay", "plaza-road", {
      party: ["maddie", "sue"],
      lantern: false,
      coins: 0,
      snacks: 0,
    });
    const scrapsBefore = availableStarScraps(state);

    // Sunlight mirror-1 (nw -> ne -> se -> sw: 3 turns), mirror-2 (se -> sw -> nw -> ne: 3 turns).
    state = rotateMirrorAt(state, { x: 330, y: 700 }, 3);
    state = rotateMirrorAt(state, { x: 330, y: 810 }, 3);
    expect(tracePrismBeams(areaFor("bay"), state).energizedReceivers).toContain(
      "bay-solar-receiver",
    );
    expect(isPuzzleSolved(world, state, "bay-solar-cache")).toBe(false);

    state = holdPlateAt(state, { x: 225, y: 810 });
    expect(isPuzzleSolved(world, state, "bay-solar-cache")).toBe(true);
    expect(state.coins).toBe(15);
    expect(state.snacks).toBe(1);
    expect(availableStarScraps(state)).toBe(scrapsBefore + 2);
  });

  it("solves Pinecone Pass UV prism + alpine bell cache (pass-frost-prism-cache)", () => {
    let state = makeAreaState("pass", "trail", {
      party: ["maddie", "sue", "jordan"],
      variables: { has_lantern: true, has_flute: true },
      lantern: false,
      coins: 4,
      snacks: 2,
    });
    const scrapsBefore = availableStarScraps(state);

    state = rotateMirrorAt(state, { x: 670, y: 640 }, 2);
    state = rotateMirrorAt(state, { x: 670, y: 740 }, 1);
    state = playBellAt(state, { x: 545, y: 745 }, ["left", "up", "right"]);
    expect(isPuzzleSolved(world, state, "pass-frost-prism-cache")).toBe(false);

    state = { ...state, player: { x: 540, y: 660 }, lantern: true };
    state = step(world, state, none).state;
    expect(tracePrismBeams(areaFor("pass"), state).energizedReceivers).toContain(
      "pass-frost-receiver",
    );
    expect(isPuzzleSolved(world, state, "pass-frost-prism-cache")).toBe(true);
    expect(state.coins).toBe(20);
    expect(state.snacks).toBe(3);
    expect(availableStarScraps(state)).toBe(scrapsBefore + 2);
  });

  it("solves Clover Hills sunlight prism + Maddie clover-plate cache (hills-meadow-prism)", () => {
    let state = makeAreaState("hills", "park", {
      party: ["maddie"],
      lantern: false,
      coins: 3,
      snacks: 0,
    });
    const scrapsBefore = availableStarScraps(state);

    state = rotateMirrorAt(state, { x: 470, y: 600 }, 2);
    state = rotateMirrorAt(state, { x: 470, y: 710 }, 1);
    expect(tracePrismBeams(areaFor("hills"), state).energizedReceivers).toContain(
      "hills-sun-receiver",
    );
    expect(isPuzzleSolved(world, state, "hills-meadow-prism")).toBe(false);

    state = holdPlateAt(state, { x: 360, y: 710 });
    expect(isPuzzleSolved(world, state, "hills-meadow-prism")).toBe(true);
    expect(state.coins).toBe(17);
    expect(state.snacks).toBe(1);
    expect(availableStarScraps(state)).toBe(scrapsBefore + 1);
  });

  it("solves Starlight Island 3-step beacon + plate + lever (island-starlight-beacon)", () => {
    let state = makeAreaState("island", "pier", {
      party: ["maddie", "sue"],
      variables: { has_lasso: true },
      lantern: false,
      coins: 10,
      snacks: 1,
    });
    const scrapsBefore = availableStarScraps(state);

    state = rotateMirrorAt(state, { x: 950, y: 600 }, 3);
    state = rotateMirrorAt(state, { x: 950, y: 720 }, 3);
    expect(tracePrismBeams(areaFor("island"), state).energizedReceivers).toContain(
      "island-beacon-receiver",
    );
    state = holdPlateAt(state, { x: 830, y: 720 });
    expect(isPuzzleSolved(world, state, "island-starlight-beacon")).toBe(false);

    state = pullLeverAt(state, { x: 1090, y: 600 });
    expect(isPuzzleSolved(world, state, "island-starlight-beacon")).toBe(true);
    expect(state.coins).toBe(30);
    expect(state.snacks).toBe(3);
    expect(availableStarScraps(state)).toBe(scrapsBefore + 3);
  });
});
