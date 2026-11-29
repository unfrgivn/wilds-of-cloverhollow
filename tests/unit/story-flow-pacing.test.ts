import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  blankInput,
  createInkState,
  createState,
  inkVariable,
  resolveStoryHint,
  runInk,
  step,
  storySoFar,
  type ActionFrame,
  type Area,
  type InkFacts,
  type Point,
  type State,
} from "../../src/core";
import { findAreaRoute, resolveWayfinder } from "../../src/core/wayfinder";

const content = loadContent();
const world = content.world;
const story = world.story;
const press = (frame: Partial<ActionFrame>): ActionFrame => ({ ...blankInput(), ...frame });

function areaFor(id: string): Area {
  const area = world.areas[id];
  if (area === undefined) throw new Error(`area ${id} missing`);
  return area;
}

function factsFor(calmed: Record<string, boolean> = {}): InkFacts {
  return {
    calmed,
    coins: 0,
    snacks: 0,
    prizes: [],
    plushesLeft: world.arcade.claw.heap.length,
    tickets: 0,
  };
}

function playKnot(
  ink: string,
  knot: string,
  calmed: Record<string, boolean> = {},
  choices: number[] = [],
): { lines: string[]; ink: string } {
  const lines: string[] = [];
  const queue = [...choices];
  const facts = factsFor(calmed);
  let result = runInk(story, ink, { type: "start", knot }, facts);
  for (let count = 0; count < 40; count += 1) {
    if (result.line !== null) lines.push(result.line.text);
    if (result.ended) break;
    result =
      result.choices.length > 0
        ? runInk(story, result.ink, { type: "choose", index: queue.shift() ?? 0 }, facts)
        : runInk(story, result.ink, { type: "next" }, facts);
  }
  return { lines, ink: result.ink };
}

function walkUntilEvent(state: State, move: Point, maxTicks = 240): State {
  let next = state;
  for (
    let tick = 0;
    tick < maxTicks && next.dialogue === null && next.transition === null;
    tick += 1
  ) {
    next = step(world, next, press({ move })).state;
  }
  for (let tick = 0; tick < 120 && next.transition !== null; tick += 1) {
    next = step(world, next, blankInput()).state;
  }
  return next;
}

describe("Phase 1 story-flow pacing gates", () => {
  const fresh = createInkState(story, 1);

  it(
    "keeps plaza -> lane locked until Rowan, Bramble, Millkeeper Bram & Chef Mateo are calmed",
    () => {
    const clubOpen = playKnot(playKnot(fresh, "school_raccoon").ink, "tree_house").ink;
    expect(inkVariable(story, clubOpen, "club_open")).toBe(true);
    expect(inkVariable(story, clubOpen, "bay_road_open")).toBe(false);

    const locked = walkUntilEvent(
      { ...createState(world, { area: "plaza", spawn: "bay-road", seed: 1 }), ink: clubOpen },
      { x: 1, y: 0 },
    );
    expect(locked.area).toBe("plaza");
    expect(locked.dialogue?.knot).toBe("bay_road_closed");

    // Ms. Rowan calmed alone sets art_open, NOT bay_road_open, and guides Fae to School Basement!
    const rowanAlone = playKnot(clubOpen, "on_calm", { "art-teacher": true }).ink;
    expect(inkVariable(story, rowanAlone, "bay_road_open")).toBe(false);
    const rowanTalkAlone = playKnot(clubOpen, "art_teacher", { "art-teacher": true });
    expect(inkVariable(story, rowanTalkAlone.ink, "art_open")).toBe(true);
    expect(inkVariable(story, rowanTalkAlone.ink, "bay_road_open")).toBe(false);
    expect(rowanTalkAlone.lines.join(" ")).toContain("School Basement");
    expect(rowanTalkAlone.lines.join(" ")).toContain("Caretaker Bramble");

    // bay_road_closed hints School Basement -> Old Mill -> Chef Mateo in Clover Hills cleanly.
    const hintBasement = playKnot(rowanTalkAlone.ink, "bay_road_closed");
    expect(hintBasement.lines.join(" ")).toContain("School Basement");
    const hintMill = playKnot(rowanTalkAlone.ink, "bay_road_closed", {
      "art-teacher": true,
      custodian: true,
    });
    expect(hintMill.lines.join(" ")).toContain("Old Cloverhollow Mill");
    const hintMateo = playKnot(rowanTalkAlone.ink, "bay_road_closed", {
      "art-teacher": true,
      custodian: true,
      "mill-keeper": true,
    });
    expect(hintMateo.lines.join(" ")).toContain("Chef Mateo");
    expect(hintMateo.lines.join(" ")).toContain("Clover Hills");

    // Only 2 or 3 of the 4 bosses keeps bay_road_open = false.
    const twoOfFour = playKnot(clubOpen, "on_calm", {
      "art-teacher": true,
      "taco-chef": true,
    }).ink;
    expect(inkVariable(story, twoOfFour, "bay_road_open")).toBe(false);
    const threeOfFour = playKnot(clubOpen, "on_calm", {
      "art-teacher": true,
      "taco-chef": true,
      custodian: true,
    }).ink;
    expect(inkVariable(story, threeOfFour, "bay_road_open")).toBe(false);

    // Order A: All 4 calmed via on_calm flips bay_road_open = true.
    const allFour = {
      "art-teacher": true,
      "taco-chef": true,
      custodian: true,
      "mill-keeper": true,
    };
    const calmedAllOnCalm = playKnot(clubOpen, "on_calm", allFour).ink;
    expect(inkVariable(story, calmedAllOnCalm, "bay_road_open")).toBe(true);

    // Order B: Ms. Rowan art_teacher last flips bay_road_open.
    const rowanLast = playKnot(clubOpen, "art_teacher", allFour);
    expect(inkVariable(story, rowanLast.ink, "art_open")).toBe(true);
    expect(inkVariable(story, rowanLast.ink, "bay_road_open")).toBe(true);
    expect(rowanLast.lines.join(" ")).toContain("Bubblegum Bay");

    // Order C: Caretaker Bramble custodian_calm last flips bay_road_open.
    const brambleLast = playKnot(rowanTalkAlone.ink, "custodian_calm", allFour);
    expect(inkVariable(story, brambleLast.ink, "bay_road_open")).toBe(true);

    // Order D: Millkeeper Bram mill_keeper_calm last flips bay_road_open.
    const bramLast = playKnot(rowanTalkAlone.ink, "mill_keeper_calm", allFour);
    expect(inkVariable(story, bramLast.ink, "bay_road_open")).toBe(true);

    // Order E: Chef Mateo taco_chef_calm last flips bay_road_open.
    const mateoLast = playKnot(rowanTalkAlone.ink, "taco_chef_calm", allFour, [1]);
    expect(inkVariable(story, mateoLast.ink, "bay_road_open")).toBe(true);
    expect(mateoLast.lines.join(" ")).toContain("Bubblegum Bay");

    const opened = walkUntilEvent(
      {
        ...createState(world, { area: "plaza", spawn: "bay-road", seed: 1 }),
        ink: mateoLast.ink,
      },
      { x: 1, y: 0 },
    );
    expect(opened.area).toBe("lane");
  });

  it("unlocks plaza -> arcade on club_open (and keeps it locked before club_open)", () => {
    const plaza = areaFor("plaza");
    const spawn = plaza.spawns["arcade-door"];
    if (spawn === undefined) throw new Error("missing arcade-door spawn");

    const locked = walkUntilEvent(
      {
        ...createState(world, { area: "plaza", spawn: "arcade-door", seed: 1 }),
        player: spawn,
        facing: "up",
        ink: fresh,
      },
      { x: 0, y: -1 },
    );
    expect(locked.area).toBe("plaza");
    expect(locked.dialogue?.knot).toBe("arcade_closed");

    const clubOpen = playKnot(playKnot(fresh, "school_raccoon").ink, "tree_house").ink;
    const opened = walkUntilEvent(
      {
        ...createState(world, { area: "plaza", spawn: "arcade-door", seed: 1 }),
        player: spawn,
        facing: "up",
        ink: clubOpen,
      },
      { x: 0, y: -1 },
    );
    expect(opened.area).toBe("arcade");
  });

  it(
    "requires both Mr. Pip and Principal Mr. Bell calmed before Ms. Maple starts Story Time",
    () => {
    const pipOnly = playKnot(fresh, "teacher", { "arcade-keeper": true });
    expect(inkVariable(story, pipOnly.ink, "story_time")).toBe(false);
    expect(inkVariable(story, pipOnly.ink, "maple_in_hall")).toBe(true);
    expect(pipOnly.lines.join(" ")).toContain("Principal Mr. Bell");

    const bothCalmed = playKnot(fresh, "teacher", { "arcade-keeper": true, principal: true });
    expect(inkVariable(story, bothCalmed.ink, "story_time")).toBe(true);
    expect(inkVariable(story, bothCalmed.ink, "maple_in_hall")).toBe(false);
  });

  it(
    "keeps bay -> trail locked on bluebird_calmed alone and unlocks on bay_trail_open in any order",
    () => {
    const bay = areaFor("bay");
    const trailTrigger = bay.triggers.find((trigger) => trigger.id === "trail");
    expect(trailTrigger?.requires).toEqual({ variable: "bay_trail_open", knot: "bay_cliff_path" });

    // Bluebird calmed alone does not open bay_trail_open.
    const bluebirdOnly = playKnot(fresh, "on_calm", { bluebird: true }).ink;
    expect(inkVariable(story, bluebirdOnly, "bluebird_calmed")).toBe(true);
    expect(inkVariable(story, bluebirdOnly, "bay_trail_open")).toBe(false);

    const blocked = walkUntilEvent(
      {
        ...createState(world, { area: "bay", spawn: "trail", seed: 1 }),
        ink: bluebirdOnly,
      },
      { x: 0, y: 1 },
    );
    expect(blocked.area).toBe("bay");
    expect(blocked.dialogue?.knot).toBe("bay_cliff_path");

    // Missing treasure_found keeps bay_trail_open false and hints about dock bottle/treasure.
    const missingTreasureBase = createState(world, {
      area: "bay",
      spawn: "plaza-road",
      variables: { sue_joined: true, island_shells_solved: true },
      seed: 1,
    }).ink;
    const missingTreasure = playKnot(missingTreasureBase, "on_calm", {
      bluebird: true,
      lifeguard: true,
    }).ink;
    expect(inkVariable(story, missingTreasure, "bay_trail_open")).toBe(false);
    const treasureHint = playKnot(missingTreasure, "bay_cliff_path", {
      bluebird: true,
      lifeguard: true,
    });
    expect(treasureHint.lines.join(" ")).toContain("bottle");

    // Missing harbor-master or glass-sculptor keeps bay_trail_open false and gives hints!
    const missingBossesBase = createState(world, {
      area: "bay",
      spawn: "plaza-road",
      variables: { sue_joined: true, treasure_found: true, island_shells_solved: true },
      seed: 1,
    }).ink;
    const missingKelp = playKnot(missingBossesBase, "on_calm", {
      bluebird: true,
      lifeguard: true,
    }).ink;
    expect(inkVariable(story, missingKelp, "bay_trail_open")).toBe(false);
    expect(
      playKnot(missingKelp, "bay_cliff_path", { bluebird: true, lifeguard: true }).lines.join(" "),
    ).toContain("Captain Anchor");
    expect(
      playKnot(missingKelp, "bay_cliff_path", {
        bluebird: true,
        lifeguard: true,
        "harbor-master": true,
      }).lines.join(" "),
    ).toContain("Sculptor Marina");

    const allBayBosses = {
      bluebird: true,
      lifeguard: true,
      "harbor-master": true,
      "glass-sculptor": true,
    };

    // Order A: Sue last (all other 6 beats already done).
    const orderABase = createState(world, {
      area: "bay",
      spawn: "plaza-road",
      variables: { treasure_found: true, island_shells_solved: true },
      seed: 1,
    }).ink;
    const orderA = playKnot(orderABase, "sue", allBayBosses).ink;
    expect(inkVariable(story, orderA, "bay_trail_open")).toBe(true);

    // Order B: Lifeguard dialogue last.
    const orderBBase = createState(world, {
      area: "bay",
      spawn: "plaza-road",
      variables: { sue_joined: true, treasure_found: true, island_shells_solved: true },
      seed: 1,
    }).ink;
    const orderB = playKnot(orderBBase, "lifeguard", allBayBosses).ink;
    expect(inkVariable(story, orderB, "bay_trail_open")).toBe(true);

    // Order C: Starlight Island shells puzzle last.
    const orderCBase = createState(world, {
      area: "island",
      spawn: "pier",
      variables: { sue_joined: true, treasure_found: true },
      seed: 1,
    }).ink;
    const orderC = playKnot(orderCBase, "island_shells", allBayBosses, [0]).ink;
    expect(inkVariable(story, orderC, "island_shells_solved")).toBe(true);
    expect(inkVariable(story, orderC, "bay_trail_open")).toBe(true);

    // Order D: Calming final boss via on_calm last.
    const orderDBase = createState(world, {
      area: "bay",
      spawn: "plaza-road",
      variables: { sue_joined: true, treasure_found: true, island_shells_solved: true },
      seed: 1,
    }).ink;
    const orderD = playKnot(orderDBase, "on_calm", allBayBosses).ink;
    expect(inkVariable(story, orderD, "bay_trail_open")).toBe(true);

    // Order E: Digging treasure last.
    const orderEBase = createState(world, {
      area: "bay",
      spawn: "plaza-road",
      variables: { sue_joined: true, has_map: true, island_shells_solved: true },
      seed: 1,
    }).ink;
    const orderE = playKnot(orderEBase, "palms", allBayBosses, [0]).ink;
    expect(inkVariable(story, orderE, "treasure_found")).toBe(true);
    expect(inkVariable(story, orderE, "bay_trail_open")).toBe(true);

    // Order F & G: Captain Anchor or Sculptor Marina dialogue last.
    const orderF = playKnot(orderDBase, "harbor_master_calm", allBayBosses).ink;
    expect(inkVariable(story, orderF, "bay_trail_open")).toBe(true);
    const orderG = playKnot(orderDBase, "glass_sculptor_calm", allBayBosses).ink;
    expect(inkVariable(story, orderG, "bay_trail_open")).toBe(true);

    // Once bay_trail_open is true, walking south enters Cliffside Trail.
    const opened = walkUntilEvent(
      { ...createState(world, { area: "bay", spawn: "trail", seed: 1 }), ink: orderC },
      { x: 0, y: 1 },
    );
    expect(opened.area).toBe("trail");
  });

  it("gates trail -> pass on gull_calmed", () => {
    const trail = areaFor("trail");
    expect(trail.triggers.find((trigger) => trigger.id === "pass")?.requires).toEqual({
      variable: "gull_calmed",
      knot: "trail_pass_blocked",
    });

    const locked = walkUntilEvent(
      createState(world, { area: "trail", spawn: "pass", seed: 1 }),
      { x: -1, y: 0 },
    );
    expect(locked.area).toBe("trail");
    expect(locked.dialogue?.knot).toBe("trail_pass_blocked");

    const gullCalmed = playKnot(fresh, "on_calm", { gull: true }).ink;
    expect(inkVariable(story, gullCalmed, "gull_calmed")).toBe(true);

    const opened = walkUntilEvent(
      { ...createState(world, { area: "trail", spawn: "pass", seed: 1 }), ink: gullCalmed },
      { x: -1, y: 0 },
    );
    expect(opened.area).toBe("pass");
  });

  it("closes the park -> hills -> woods -> pass backdoor until found_old_trail is true", () => {
    const hills = areaFor("hills");
    const woods = areaFor("woods");
    expect(hills.triggers.find((trigger) => trigger.id === "woods")?.requires).toEqual({
      variable: "found_old_trail",
      knot: "hills_woods_closed",
    });
    expect(woods.triggers.find((trigger) => trigger.id === "pass")?.requires).toEqual({
      variable: "found_old_trail",
      knot: "old_trail_closed",
    });

    // Graph-level check: fresh plaza cannot route to woods or pass via park -> hills.
    const freshPlaza = createState(world, { area: "plaza", spawn: "fountain", seed: 1 });
    expect(findAreaRoute(world, freshPlaza, "plaza", "woods")).toBeNull();
    expect(findAreaRoute(world, freshPlaza, "plaza", "pass")).toBeNull();

    // Walking north in Clover Hills before found_old_trail triggers hills_woods_closed.
    const blockedHills = walkUntilEvent(
      createState(world, { area: "hills", spawn: "woods", seed: 1 }),
      { x: 0, y: -1 },
    );
    expect(blockedHills.area).toBe("hills");
    expect(blockedHills.dialogue?.knot).toBe("hills_woods_closed");

    // Walking west in Whispering Woods before found_old_trail triggers old_trail_closed.
    const blockedWoods = walkUntilEvent(
      createState(world, { area: "woods", spawn: "pass", seed: 1 }),
      { x: -1, y: 0 },
    );
    expect(blockedWoods.area).toBe("woods");
    expect(blockedWoods.dialogue?.knot).toBe("old_trail_closed");

    // Once found_old_trail is true, both transitions open.
    const unlockedHills = walkUntilEvent(
      createState(world, {
        area: "hills",
        spawn: "woods",
        variables: { found_old_trail: true },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(unlockedHills.area).toBe("woods");

    const unlockedWoods = walkUntilEvent(
      createState(world, {
        area: "woods",
        spawn: "pass",
        variables: { found_old_trail: true },
        seed: 1,
      }),
      { x: -1, y: 0 },
    );
    expect(unlockedWoods.area).toBe("pass");
  });

  it(
    "gates old_trail_marker on Mrs. Flurry, Crystal Cavern mural, and Quartz Guardian Stag",
    () => {
    const noLodge = playKnot(fresh, "old_trail_marker");
    expect(inkVariable(story, noLodge.ink, "found_old_trail")).toBe(false);
    expect(noLodge.lines.join(" ")).toContain("Mrs. Flurry");

    const noCavern = playKnot(fresh, "old_trail_marker", { "lodge-keeper": true });
    expect(inkVariable(story, noCavern.ink, "found_old_trail")).toBe(false);
    expect(noCavern.lines.join(" ")).toContain("Crystal Cavern");

    const readyBase = createState(world, {
      area: "pass",
      spawn: "trail",
      variables: { cavern_bridge_lit: true, jordan_joined: true },
      seed: 1,
    }).ink;
    const noQuartz = playKnot(readyBase, "old_trail_marker", { "lodge-keeper": true });
    expect(inkVariable(story, noQuartz.ink, "found_old_trail")).toBe(false);
    expect(noQuartz.lines.join(" ")).toContain("Quartz Guardian Stag");

    const opened = playKnot(readyBase, "old_trail_marker", {
      "lodge-keeper": true,
      "quartz-guardian": true,
    });
    expect(inkVariable(story, opened.ink, "found_old_trail")).toBe(true);
  });

  it(
    "gates mist_flowers and mist-lantern-stones on clubhouse, Starey Owl, fridge, garden & Hollow",
    () => {
    const noClub = playKnot(fresh, "mist_flowers");
    expect(inkVariable(story, noClub.ink, "found_mist_way")).toBe(false);
    expect(noClub.lines.join(" ")).toContain("clubhouse");

    const clubOnlyBase = createState(world, {
      area: "mist",
      spawn: "field",
      variables: { clubhouse_claimed: true },
      seed: 1,
    }).ink;
    const noOwl = playKnot(clubOnlyBase, "mist_flowers");
    expect(inkVariable(story, noOwl.ink, "found_mist_way")).toBe(false);
    expect(noOwl.lines.join(" ")).toContain("Starey Owl");

    const noFixup = playKnot(clubOnlyBase, "mist_flowers", { "moon-owl": true });
    expect(inkVariable(story, noFixup.ink, "found_mist_way")).toBe(false);
    expect(noFixup.lines.join(" ")).toContain("fridge");

    const noHollowBase = createState(world, {
      area: "mist",
      spawn: "field",
      variables: { clubhouse_claimed: true, fridge_fixed: true, garden_planted: true },
      seed: 1,
    }).ink;
    const noHollow = playKnot(noHollowBase, "mist_flowers", { "moon-owl": true });
    expect(inkVariable(story, noHollow.ink, "found_mist_way")).toBe(false);
    expect(noHollow.lines.join(" ")).toContain("Heartwood Crest");

    const fullAct3Base = createState(world, {
      area: "mist",
      spawn: "field",
      variables: {
        clubhouse_claimed: true,
        fridge_fixed: true,
        garden_planted: true,
        hollow_crest_awakened: true,
      },
      seed: 1,
    }).ink;
    const opened = playKnot(fullAct3Base, "mist_flowers", { "moon-owl": true });
    expect(inkVariable(story, opened.ink, "found_mist_way")).toBe(true);

    // Overworld mist-lantern-stones stepping-stone puzzle respects the same Act 3 + Hollow gate.
    const mistArea = areaFor("mist");
    const stones = mistArea.puzzles?.steppingStones?.find((g) => g.id === "mist-lantern-stones");
    if (stones === undefined) throw new Error("mist-lantern-stones missing");
    const earlyMist: State = {
      ...createState(world, {
        area: "mist",
        spawn: "field",
        variables: {
          has_lantern: true,
          clubhouse_claimed: true,
          fridge_fixed: true,
          garden_planted: true,
        },
        calms: { "moon-owl": 1 },
        seed: 1,
      }),
      player: { x: 340, y: 575 },
      facing: "right",
      lantern: true,
    };
    let walkedEarly = earlyMist;
    for (let tick = 0; tick < 40; tick += 1) {
      walkedEarly = step(world, walkedEarly, press({ move: { x: 1, y: 0 } })).state;
    }
    expect(walkedEarly.player.x).toBeLessThan(390);
    expect(inkVariable(story, walkedEarly.ink, "found_mist_way")).toBe(false);

    const readyMist: State = {
      ...createState(world, {
        area: "mist",
        spawn: "field",
        variables: {
          has_lantern: true,
          clubhouse_claimed: true,
          fridge_fixed: true,
          garden_planted: true,
          hollow_crest_awakened: true,
        },
        calms: { "moon-owl": 1 },
        seed: 1,
      }),
      player: { x: 340, y: 575 },
      facing: "right",
      lantern: true,
    };
    let walkedReady = readyMist;
    for (let tick = 0; tick < 40; tick += 1) {
      walkedReady = step(world, walkedReady, press({ move: { x: 1, y: 0 } })).state;
    }
    expect(walkedReady.player.x).toBeGreaterThan(420);
    expect(inkVariable(story, walkedReady.ink, "found_mist_way")).toBe(true);
  });

  it("gates mist.forest on starlight_nexus_cleared via mist_forest_canopy_gate", () => {
    const mist = areaFor("mist");
    expect(mist.triggers.find((t) => t.id === "forest")?.requires).toEqual({
      variable: "starlight_nexus_cleared",
      knot: "mist_forest_canopy_gate",
    });
    const beforeSeal = playKnot(fresh, "mist_forest_canopy_gate");
    expect(beforeSeal.lines.join(" ")).toContain("bell flowers");
    const afterSealBase = createState(world, {
      area: "mist",
      spawn: "forest",
      variables: { seal_open: true },
      seed: 1,
    }).ink;
    const canopyHint = playKnot(afterSealBase, "mist_forest_canopy_gate");
    expect(canopyHint.lines.join(" ")).toContain("Dreamweaver Stag");
    expect(canopyHint.lines.join(" ").toLowerCase()).not.toContain("milo");
  });

  it("preserves §1.2 Milo secrecy across all new gate knots and progression hints", () => {
    const newKnots = [
      "bay_road_closed",
      "bay_cliff_path",
      "trail_pass_blocked",
      "hills_woods_closed",
      "art_teacher",
      "taco_chef_calm",
      "old_trail_marker",
      "mist_flowers",
      "clubhouse",
    ];
    for (const knot of newKnots) {
      const text = playKnot(fresh, knot, { owl: true, "art-teacher": true }).lines.join(" ");
      expect(text.toLowerCase(), `${knot} must not leak Milo`).not.toContain("milo");
    }

    const preRevealStates: State[] = [
      createState(world, { area: "plaza", spawn: "fountain", variables: { club_open: true } }),
      createState(world, { area: "plaza", spawn: "fountain", variables: { bay_road_open: true } }),
      createState(world, { area: "bay", spawn: "plaza-road", variables: { sue_joined: true } }),
      createState(world, { area: "bay", spawn: "plaza-road", variables: { bay_trail_open: true } }),
      createState(world, {
        area: "pass",
        spawn: "trail",
        variables: { visited_pass: true, jordan_joined: true },
      }),
      createState(world, {
        area: "woods",
        spawn: "east",
        variables: { found_old_trail: true, clubhouse_claimed: true },
      }),
    ];

    for (const state of preRevealStates) {
      const wf = resolveWayfinder(world, state);
      const hint = resolveStoryHint(world, state);
      const summary = storySoFar(world, state);
      const combined = [
        wf.label,
        wf.maddieHint,
        hint.chapter,
        hint.objective,
        hint.whereNext,
        hint.whatToDo,
        summary.chapter,
        summary.goal,
      ]
        .join(" ")
        .toLowerCase();
      expect(combined).not.toContain("milo");
    }
  });
});
