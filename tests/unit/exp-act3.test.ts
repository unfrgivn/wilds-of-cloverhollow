import { describe, expect, it } from "vitest";
import { loadContent, miloSecrecyErrors } from "../../src/content/load";
import { areaConnectionErrors, navigationQualityErrors } from "../../src/content/area-checks";
import {
  BOSS_PHASE2_PROFILES,
  CRITTER_REGION_HINTS,
  BOSS_PHASE2_TIPS,
  availableHoldCompanion,
  blankInput,
  buildBestiaryEntry,
  createState,
  evaluatePuzzleGoals,
  findRestSpot,
  formationById,
  inkFacts,
  isPressurePlateActive,
  isSteppingStoneGroupLit,
  runInk,
  step,
  tracePrismBeams,
  triggerLasso,
  type Area,
  type State,
} from "../../src/core";

const { world } = loadContent();

const ACT3_EXP_AREAS = [
  "cavern-mirrors",
  "cavern-resonance",
  "cavern-heart",
  "hot-springs",
  "ancient-hollow",
] as const;

const ACT3_EXP_KNOTS = [
  "cavern_deep_locked",
  "cavern_mirrors_gate",
  "cavern_mirrors_tablet",
  "cavern_mirrors_glow",
  "echo_fox_calm",
  "quartz_badger_calm",
  "cavern_resonance_gate",
  "cavern_resonance_runes",
  "quartz_guardian_calm",
  "cavern_warp_locked",
  "cavern_tuning_fork",
  "cavern_heart_lore",
  "hot_springs_locked",
  "ski_captain_calm",
  "hot_springs_bath",
  "hot_springs_notes",
  "ancient_hollow_locked",
  "hollow_heartwood_arch",
  "hollow_origami_rocket",
] as const;

function makeAreaState(
  area: string,
  spawn: string,
  variables: Record<string, boolean> = {},
  party: string[] = ["maddie", "sue", "jordan"],
): State {
  return createState(world, { area, spawn, seed: 1, variables, party }, 1);
}

function runKnot(
  state: State,
  knot: string,
  choices: number[] = [],
): { lines: string[]; tags: string[]; ink: string } {
  const queue = [...choices];
  const lines: string[] = [];
  const tags: string[] = [];
  let currentInk = state.ink;
  let res = runInk(world.story, currentInk, { type: "start", knot }, inkFacts(world, state));
  for (let i = 0; i < 40; i += 1) {
    currentInk = res.ink;
    if (res.line !== null) {
      lines.push(res.line.text);
      tags.push(...res.line.tags);
    }
    if (res.choices.length > 0) {
      const pick = queue.shift();
      if (pick === undefined) break;
      res = runInk(
        world.story,
        currentInk,
        { type: "choose", index: pick },
        inkFacts(world, { ...state, ink: currentInk }),
      );
      continue;
    }
    if (res.ended) break;
    res = runInk(
      world.story,
      currentInk,
      { type: "next" },
      inkFacts(world, { ...state, ink: currentInk }),
    );
  }
  return { lines, tags, ink: currentInk };
}

function areaOrThrow(id: string): Area {
  const area = world.areas[id];
  if (area === undefined) throw new Error(`Missing area ${id}`);
  return area;
}

describe("Act 3 Expansion: 4-Room Crystal Cavern, Pinecone Hot Springs & Ancient Hollow", () => {
  it("validates all 5 new areas, portals, connection checks, and navigation quality", () => {
    for (const id of ACT3_EXP_AREAS) {
      expect(world.areas[id], `missing area ${id}`).toBeDefined();
      expect(world.surfaces[id], `missing surface ${id}`).toBeDefined();
    }

    const cavern = areaOrThrow("cavern");
    const pass = areaOrThrow("pass");
    const woods = areaOrThrow("woods");
    const subset: Record<string, Area> = {
      cavern,
      pass,
      woods,
      "cavern-mirrors": areaOrThrow("cavern-mirrors"),
      "cavern-resonance": areaOrThrow("cavern-resonance"),
      "cavern-heart": areaOrThrow("cavern-heart"),
      "hot-springs": areaOrThrow("hot-springs"),
      "ancient-hollow": areaOrThrow("ancient-hollow"),
    };
    expect(areaConnectionErrors(world.areas, world.tunables, world.critters, world.party))
      .toEqual([]);
    expect(navigationQualityErrors(subset, world.tunables)).toEqual([]);

    const cavernPortal = cavern.triggers.find((t) => t.id === "deep-cavern");
    expect(cavernPortal?.target).toEqual({ area: "cavern-mirrors", spawn: "cavern" });
    expect(cavernPortal?.requires).toEqual({
      variable: "cavern_bridge_lit",
      knot: "cavern_deep_locked",
    });

    const passPortal = pass.triggers.find((t) => t.id === "hot-springs");
    expect(passPortal?.target).toEqual({ area: "hot-springs", spawn: "pass" });
    expect(passPortal?.requires).toEqual({
      variable: "lodge_open",
      knot: "hot_springs_locked",
    });

    const woodsPortal = woods.triggers.find((t) => t.id === "ancient-hollow");
    expect(woodsPortal?.target).toEqual({ area: "ancient-hollow", spawn: "woods" });
    expect(woodsPortal?.requires).toEqual({
      variable: "clubhouse_claimed",
      knot: "ancient_hollow_locked",
    });
  });

  it("solves cavern-mirrors via dual UV prisms, remote Lasso rotation, blocks & UV steps", () => {
    const area = areaOrThrow("cavern-mirrors");
    const base = makeAreaState("cavern-mirrors", "cavern", {
      has_lantern: true,
      has_lasso: true,
    });
    const stepsGroup = area.puzzles?.steppingStones?.find((g) => g.id === "mirrors-uv-steps");
    if (stepsGroup === undefined) throw new Error("mirrors-uv-steps missing");

    // Lantern OFF: stepping stones dark and both UV emitters dark.
    const centerOff: State = { ...base, player: { x: 825, y: 560 }, lantern: false };
    expect(isSteppingStoneGroupLit(world, centerOff, stepsGroup)).toBe(false);
    expect(tracePrismBeams(area, centerOff).activeEmitters).toEqual([]);

    // Lantern ON between both emitters: both UV emitters activate and steps illuminate.
    const centerOn: State = { ...centerOff, lantern: true };
    expect(isSteppingStoneGroupLit(world, centerOn, stepsGroup)).toBe(true);
    const initialBeams = tracePrismBeams(area, centerOn);
    expect(initialBeams.activeEmitters.sort()).toEqual([
      "mirrors-emitter-east",
      "mirrors-emitter-west",
    ]);
    expect(initialBeams.energizedReceivers).toEqual([]);

    // Remote Lasso rotates mirrors-west-1 across the floor & yanks lassoable crystal blocks.
    const solid = () => area;
    const faceWestMirror: State = {
      ...centerOn,
      player: { x: 750, y: 560 },
      facing: "left",
    };
    const afterRotate = triggerLasso(world, area, solid, faceWestMirror, {
      ...blankInput(),
      lasso: true,
    });
    // mirrors-west-1 is 190u away (within 260u lasso range) and rotates ne -> se!
    // Wait: mirrors-block-west is at (660, 560); mirrors take priority over pushables in Lasso!
    expect(afterRotate.puzzleArea?.mirrors?.["mirrors-west-1"]).toBe("se");

    // Yank mirrors-block-west north out of the beam path from south/north of it.
    const yankWestFromNorth: State = {
      ...centerOn,
      player: { x: 660, y: 470 },
      facing: "down",
    };
    const afterYankWest = triggerLasso(world, area, solid, yankWestFromNorth, {
      ...blankInput(),
      lasso: true,
    });
    expect(afterYankWest.puzzleArea?.pushables?.["mirrors-block-west"]?.y).toBeLessThan(560);

    // With both blocks cleared and mirrors aligned (west: se/ne, east: sw/nw),
    // standing at (825, 560) with lantern ON energizes both receivers and solves the puzzle!
    const aligned: State = {
      ...centerOn,
      puzzleArea: {
        pushables: {
          "mirrors-block-west": { x: 660, y: 495 },
          "mirrors-block-east": { x: 990, y: 495 },
        },
        mirrors: {
          "mirrors-west-1": "se",
          "mirrors-west-2": "ne",
          "mirrors-east-1": "sw",
          "mirrors-east-2": "nw",
        },
      },
    };
    const solvedBeams = tracePrismBeams(area, aligned);
    expect(solvedBeams.energizedReceivers.sort()).toEqual([
      "mirrors-recv-east",
      "mirrors-recv-west",
    ]);
    const solved = evaluatePuzzleGoals(world, area, aligned);
    expect(solved.puzzles?.["cavern-mirrors-prisms"]).toBe(true);
    expect(world.storyVariable(solved.ink, "cavern_mirrors_solved")).toBe(true);
    expect(solved.coins).toBe(aligned.coins + 20);
    expect(solved.garden?.scrapsBonus).toBe(2);
    // Stepping stones become permanently lit after puzzle solve even with lantern OFF.
    expect(isSteppingStoneGroupLit(world, { ...solved, lantern: false }, stepsGroup)).toBe(true);
  });

  it("enforces requiredCompanion jordan and minPartySize 4 in cavern-resonance", () => {
    const area = areaOrThrow("cavern-resonance");
    const jordanPlate = area.puzzles?.plates?.find((p) => p.id === "resonance-plate-jordan");
    const suePlate = area.puzzles?.plates?.find((p) => p.id === "resonance-plate-sue");
    const maddiePlate = area.puzzles?.plates?.find((p) => p.id === "resonance-plate-maddie");
    const faePlate = area.puzzles?.plates?.find((p) => p.id === "resonance-plate-fae");
    if (
      jordanPlate === undefined ||
      suePlate === undefined ||
      maddiePlate === undefined ||
      faePlate === undefined
    ) {
      throw new Error("Missing resonance plates");
    }

    // Strict requiredCompanion: "jordan" rejects Maddie/Sue/Fae and accepts Jordan only.
    const noJordan = makeAreaState("cavern-resonance", "mirrors", {}, ["maddie", "sue"]);
    expect(availableHoldCompanion(noJordan, jordanPlate)).toBeUndefined();
    const faeOnJordanPlate: State = {
      ...noJordan,
      player: { x: jordanPlate.x, y: jordanPlate.y },
    };
    expect(isPressurePlateActive(area, faeOnJordanPlate, jordanPlate)).toBe(false);

    const wrongHolder: State = {
      ...noJordan,
      party: noJordan.party.map((m) =>
        m.id === "sue" ? { ...m, x: jordanPlate.x, y: jordanPlate.y } : m,
      ),
      puzzleArea: { heldPlates: { [jordanPlate.id]: "sue" } },
    };
    expect(isPressurePlateActive(area, wrongHolder, jordanPlate)).toBe(false);

    // 3 companions (maddie, sue, jordan): Jordan is accepted on his plate,
    // but minPartySize: 4 blocks goal completion at 3 companions!
    const threeCompanions = makeAreaState(
      "cavern-resonance",
      "mirrors",
      { has_flute: true },
      ["maddie", "sue", "jordan"],
    );
    expect(availableHoldCompanion(threeCompanions, jordanPlate)?.id).toBe("jordan");

    const placeAllFour = (base: State): State => ({
      ...base,
      player: { x: faePlate.x, y: faePlate.y },
      party: base.party.map((m) => {
        if (m.id === "jordan") return { ...m, x: jordanPlate.x, y: jordanPlate.y };
        if (m.id === "sue") return { ...m, x: suePlate.x, y: suePlate.y };
        if (m.id === "maddie") return { ...m, x: maddiePlate.x, y: maddiePlate.y };
        return m;
      }),
      puzzleArea: {
        heldPlates: {
          [jordanPlate.id]: "jordan",
          [suePlate.id]: "sue",
          [maddiePlate.id]: "maddie",
        },
      },
    });

    const blockedAt3 = evaluatePuzzleGoals(world, area, placeAllFour(threeCompanions));
    expect(blockedAt3.puzzles?.["cavern-resonance-party"]).toBeUndefined();

    // 4 companions (maddie, sue, jordan, pond-pup): satisfies minPartySize: 4 and solves!
    const fourCompanions = makeAreaState(
      "cavern-resonance",
      "mirrors",
      { has_flute: true },
      ["maddie", "sue", "jordan", "pond-pup"],
    );
    const solvedParty = evaluatePuzzleGoals(world, area, placeAllFour(fourCompanions));
    expect(solvedParty.puzzles?.["cavern-resonance-party"]).toBe(true);
    expect(solvedParty.coins).toBe(fourCompanions.coins + 15);

    // Completing both sliding flow plates + 5-note shrine bell unlocks cavern_resonance_solved.
    const vaultReady: State = {
      ...solvedParty,
      puzzleArea: {
        ...(solvedParty.puzzleArea ?? {}),
        pushables: {
          "resonance-boulder-1": { x: 920, y: 890 },
          "resonance-boulder-2": { x: 920, y: 965 },
        },
        solvedBells: ["resonance-shrine-bell"],
      },
    };
    const vaultSolved = evaluatePuzzleGoals(world, area, vaultReady);
    expect(vaultSolved.puzzles?.["cavern-resonance-vault"]).toBe(true);
    expect(world.storyVariable(vaultSolved.ink, "cavern_resonance_solved")).toBe(true);
  });

  it("slides snowballs onto steam-vent plates in hot-springs with Thermal Cocoa rest", () => {
    const area = areaOrThrow("hot-springs");
    let state = makeAreaState("hot-springs", "pass", { lodge_open: true });

    // Push springs-snowball-west (560, 660) right so it slides onto springs-vent-west (760, 660).
    state = { ...state, player: { x: 526, y: 660 }, facing: "right" };
    state = step(world, state, { ...blankInput(), move: { x: 1, y: 0 } }).state;
    for (let tick = 0; tick < 50; tick += 1) {
      state = step(world, state, blankInput()).state;
    }
    expect(state.puzzleArea?.pushables?.["springs-snowball-west"]).toEqual({ x: 760, y: 660 });
    expect(world.storyVariable(state.ink, "springs_vents_cooled")).toBe(false);

    // Push springs-snowball-east (560, 745) right so it slides onto springs-vent-east (760, 745).
    state = { ...state, player: { x: 526, y: 745 }, facing: "right" };
    state = step(world, state, { ...blankInput(), move: { x: 1, y: 0 } }).state;
    for (let tick = 0; tick < 50; tick += 1) {
      state = step(world, state, blankInput()).state;
    }
    expect(state.puzzleArea?.pushables?.["springs-snowball-east"]).toEqual({ x: 760, y: 745 });
    expect(state.puzzles?.["springs-cool-vents"]).toBe(true);
    expect(world.storyVariable(state.ink, "springs_vents_cooled")).toBe(true);

    // Verify Thermal Cocoa Bath rest spot (hot-springs-bench) works cleanly in hot-springs.
    const atBench: State = { ...state, player: { x: 845, y: 530 }, facing: "down", party: [] };
    expect(findRestSpot(world, atBench)?.id).toBe("hot-springs-bench");
  });

  it("awakens Heartwood Crest and reads §1.2-safe origami rocket clue in ancient-hollow", () => {
    const area = areaOrThrow("ancient-hollow");
    const jordanPlate = area.puzzles?.plates?.find((p) => p.id === "hollow-plate-jordan");
    const suePlate = area.puzzles?.plates?.find((p) => p.id === "hollow-plate-sue");
    const maddiePlate = area.puzzles?.plates?.find((p) => p.id === "hollow-plate-maddie");
    const spiral = area.puzzles?.steppingStones?.find((g) => g.id === "hollow-mire-spiral");
    if (
      jordanPlate === undefined ||
      suePlate === undefined ||
      maddiePlate === undefined ||
      spiral === undefined
    ) {
      throw new Error("Missing ancient-hollow puzzle definitions");
    }

    // Strict Jordan lock in ancient-hollow.
    const noJordan = makeAreaState("ancient-hollow", "woods", {}, ["maddie", "sue"]);
    expect(availableHoldCompanion(noJordan, jordanPlate)).toBeUndefined();

    const full = makeAreaState(
      "ancient-hollow",
      "woods",
      { clubhouse_claimed: true, has_lantern: true, has_flute: true },
      ["maddie", "sue", "jordan"],
    );
    expect(availableHoldCompanion(full, jordanPlate)?.id).toBe("jordan");

    // Step across the lantern-lit stepping stone spiral, hold all 3 plates, and ring both bells.
    const onSpiral: State = {
      ...full,
      lantern: true,
      player: { x: 825, y: 485 },
    };
    expect(isSteppingStoneGroupLit(world, onSpiral, spiral)).toBe(true);
    const stepped = step(world, onSpiral, blankInput()).state;
    expect(stepped.puzzleArea?.steppedGroups).toContain("hollow-mire-spiral");

    const ready: State = {
      ...stepped,
      party: stepped.party.map((m) => {
        if (m.id === "jordan") return { ...m, x: jordanPlate.x, y: jordanPlate.y };
        if (m.id === "sue") return { ...m, x: suePlate.x, y: suePlate.y };
        if (m.id === "maddie") return { ...m, x: maddiePlate.x, y: maddiePlate.y };
        return m;
      }),
      puzzleArea: {
        ...(stepped.puzzleArea ?? {}),
        heldPlates: {
          [jordanPlate.id]: "jordan",
          [suePlate.id]: "sue",
          [maddiePlate.id]: "maddie",
        },
        solvedBells: ["hollow-bell-west", "hollow-bell-east"],
      },
    };
    const awakened = evaluatePuzzleGoals(world, area, ready);
    expect(awakened.puzzles?.["hollow-heartwood-crest"]).toBe(true);
    expect(world.storyVariable(awakened.ink, "hollow_crest_awakened")).toBe(true);
    expect(awakened.coins).toBe(ready.coins + 30);
    expect(awakened.garden?.scrapsBonus).toBe(3);

    // Origami rocket clue sets origami_rocket_seen = true with ZERO Milo mentions.
    const rocket = runKnot(full, "hollow_origami_rocket");
    expect(world.storyVariable(rocket.ink, "origami_rocket_seen")).toBe(true);
    const joined = rocket.lines.join(" ");
    expect(joined.toLowerCase()).toContain("player two");
    expect(joined.toLowerCase()).not.toContain("milo");
  });

  it("registers all 4 critters, Phase-2 boss profiles, bestiary, formations & calm knots", () => {
    const stag = world.critters["quartz-guardian"];
    const holt = world.critters["ski-captain"];
    const fox = world.critters["echo-fox"];
    const badger = world.critters["quartz-badger"];
    expect(stag).toMatchObject({ level: 9, calmMax: 225, coins: 35 });
    expect(holt).toMatchObject({ level: 9, calmMax: 210, coins: 30 });
    expect(fox).toMatchObject({ level: 8, calmMax: 100, coins: 12 });
    expect(badger).toMatchObject({ level: 8, calmMax: 100, coins: 12 });
    expect(stag?.windUp).not.toBeNull();
    expect(holt?.windUp).not.toBeNull();

    // Boss Phase-2 profiles & signature checks.
    expect(BOSS_PHASE2_PROFILES["quartz-guardian"]).toMatchObject({
      bossName: "Quartz Guardian Stag",
      phaseTitle: "Prismatic Antler Resonance!",
    });
    expect(BOSS_PHASE2_PROFILES["quartz-guardian"]?.signatureCheck?.kind).toBe("trace");
    expect(BOSS_PHASE2_PROFILES["ski-captain"]).toMatchObject({
      bossName: "Captain Holt",
      phaseTitle: "Avalanche Beacon Volley!",
    });
    expect(BOSS_PHASE2_PROFILES["ski-captain"]?.signatureCheck?.kind).toBe("catch");

    // Bestiary hints & entries.
    const base = makeAreaState("cavern-heart", "entrance");
    for (const id of ["quartz-guardian", "ski-captain", "echo-fox", "quartz-badger"] as const) {
      expect(CRITTER_REGION_HINTS[id]).toBeDefined();
      expect(buildBestiaryEntry(world, base, id)).not.toBeNull();
    }
    expect(BOSS_PHASE2_TIPS["quartz-guardian"]).toBeDefined();
    expect(BOSS_PHASE2_TIPS["ski-captain"]).toBeDefined();

    // Cavern-mirrors formations.
    expect(formationById("cavern-mirrors-pair")?.critterIds).toEqual([
      "echo-fox",
      "quartz-badger",
    ]);
    expect(formationById("cavern-mirrors-trio")?.critterIds).toEqual([
      "echo-fox",
      "quartz-badger",
      "crystal-mole",
    ]);

    // Calm knots set cavern_deep_cleared, prism_tuning_fork, and vignette_ski_captain_seen.
    const stagCalm = runKnot(base, "quartz_guardian_calm");
    expect(world.storyVariable(stagCalm.ink, "cavern_deep_cleared")).toBe(true);
    const forkBefore = runKnot(base, "cavern_tuning_fork");
    expect(world.storyVariable(forkBefore.ink, "prism_tuning_fork")).toBe(false);
    const forkAfter = runKnot({ ...base, ink: stagCalm.ink }, "cavern_tuning_fork");
    expect(world.storyVariable(forkAfter.ink, "prism_tuning_fork")).toBe(true);

    const springsBase = makeAreaState("hot-springs", "pass", { lodge_open: true });
    const holtCalm = runKnot(springsBase, "ski_captain_calm");
    expect(world.storyVariable(holtCalm.ink, "vignette_ski_captain_seen")).toBe(true);
  });

  it("enforces strict §1.2 Milo secrecy across all new knots, critters, and bestiary hints", () => {
    const preReveal = makeAreaState(
      "cavern-mirrors",
      "cavern",
      {
        cavern_bridge_lit: true,
        lodge_open: true,
        clubhouse_claimed: true,
        jordan_joined: true,
        sue_joined: true,
      },
      ["maddie", "sue", "jordan"],
    );
    expect(
      miloSecrecyErrors(world.story, preReveal.ink, ACT3_EXP_KNOTS, inkFacts(world, preReveal)),
    ).toEqual([]);

    for (const id of ["quartz-guardian", "ski-captain", "echo-fox", "quartz-badger"] as const) {
      expect(JSON.stringify(world.critters[id]).toLowerCase(), id).not.toContain("milo");
      expect((CRITTER_REGION_HINTS[id] ?? "").toLowerCase(), id).not.toContain("milo");
    }
    expect((BOSS_PHASE2_TIPS["quartz-guardian"] ?? "").toLowerCase()).not.toContain("milo");
    expect((BOSS_PHASE2_TIPS["ski-captain"] ?? "").toLowerCase()).not.toContain("milo");
  });
});
