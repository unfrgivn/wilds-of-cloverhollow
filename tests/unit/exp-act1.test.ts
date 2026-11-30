import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { areaConnectionErrors, navigationQualityErrors } from "../../src/content/area-checks";
import { loadContent } from "../../src/content/load";
import { miloSecrecyErrors } from "../../src/content/story-checks";
import {
  BOSS_PHASE2_PROFILES,
  BOSS_PHASE2_TIPS,
  CRITTER_REGION_HINTS,
  availableHoldCompanion,
  blankInput,
  bossPhase2Profile,
  buildBestiaryEntry,
  createInkState,
  createState,
  evaluatePuzzleGoals,
  isPressurePlateActive,
  isPuzzleSolved,
  runInk,
  setInkVariables,
  soundtrackFor,
  step,
  tracePrismBeams,
  type Area,
  type Direction,
  type PartyMember,
  type State,
} from "../../src/core";
import { weatherBiomeForArea } from "../../src/core/weather";
import { evaluateAtmosphere } from "../../src/render/atmosphere";
import { speakerPortraitSource } from "../../src/ui/portraits";
import { FALLBACK_VOICE } from "../../src/platform/voice-catalog";
import { voiceForSpeaker } from "../../src/platform/voices";

const { world, fixtures } = loadContent();
const blank = blankInput();

const NEW_AREAS = [
  "school-basement",
  "greenhouse",
  "mill-yard",
  "mill-gearhouse",
  "mill-loft",
] as const;

const EXP_ACT1_KNOTS = [
  "basement_closed",
  "greenhouse_closed",
  "mill_path_closed",
  "mill_loft_locked",
  "mill_ladder_locked",
  "basement_mural",
  "basement_boiler",
  "basement_lost_found",
  "basement_supply_note",
  "vignette_custodian",
  "custodian_calm",
  "greenhouse_terrarium",
  "greenhouse_seed_rack",
  "greenhouse_trough",
  "greenhouse_bee_hive",
  "mill_waterwheel",
  "mill_dock_sign",
  "mill_yard_sign",
  "mill_gear_markings",
  "gearhouse_flour_notes",
  "mill_oak_gears",
  "gearhouse_gears",
  "vignette_mill_keeper",
  "mill_keeper_calm",
  "mill_brass_bell",
  "mill_loft_grab_keepsake",
  "mill_loft_window",
] as const;

function areaOf(id: string): Area {
  const area = world.areas[id];
  if (area === undefined) throw new Error(`Missing area ${id}`);
  return area;
}

function makeMember(id: string, x: number, y: number): PartyMember {
  return {
    id,
    x,
    y,
    facing: "down",
    motion: { distance: 0, moving: false },
    stillTicks: 0,
    trail: [{ x, y }],
    xp: 0,
  };
}

function stateIn(
  areaId: string,
  spawnId: string,
  variables: Record<string, boolean> = {},
  partyIds: string[] = ["maddie"],
): State {
  const base = createState(world, { area: areaId, spawn: spawnId, seed: 1, party: partyIds });
  return { ...base, ink: setInkVariables(base.ink, variables) };
}

function stepConfirm(state: State): State {
  const down = step(world, state, { ...blank, confirm: true }).state;
  return step(world, down, blank).state;
}

function stepLasso(state: State): State {
  const down = step(world, state, { ...blank, lasso: true }).state;
  return step(world, down, blank).state;
}

function stepFluteBell(state: State, sequence: readonly Direction[]): State {
  let cur = stepConfirm(state);
  expect(cur.puzzleArea?.fluteWheel).toBeDefined();
  for (const note of sequence) {
    const move =
      note === "up"
        ? { x: 0, y: -1 }
        : note === "down"
          ? { x: 0, y: 1 }
          : note === "left"
            ? { x: -1, y: 0 }
            : { x: 1, y: 0 };
    cur = step(world, cur, { ...blank, move }).state;
    cur = step(world, cur, blank).state;
  }
  for (let i = 0; i < 40 && cur.puzzleArea?.fluteWheel !== undefined; i += 1) {
    cur = step(world, cur, blank).state;
  }
  return cur;
}

function makeFacts(calmedIds: readonly string[]): {
  calmed: Record<string, boolean>;
  coins: number;
  snacks: number;
  prizes: string[];
  plushesLeft: number;
  tickets: number;
} {
  return {
    calmed: Object.fromEntries(calmedIds.map((id) => [id, true])),
    coins: 0,
    snacks: 2,
    prizes: [],
    plushesLeft: 0,
    tickets: 0,
  };
}

function runAllInkLines(
  ink: string,
  knot: string,
  calmed: readonly string[] = [],
): { lines: string[]; ink: string } {
  const facts = makeFacts(calmed);
  let cur = runInk(world.story, ink, { type: "start", knot }, facts);
  const lines: string[] = [];
  for (let i = 0; i < 60; i += 1) {
    if (cur.line !== null) lines.push(cur.line.text);
    if (cur.ended) break;
    if (cur.choices.length > 0) {
      cur = runInk(world.story, cur.ink, { type: "choose", index: 0 }, facts);
    } else {
      cur = runInk(world.story, cur.ink, { type: "next" }, facts);
    }
  }
  return { lines, ink: cur.ink };
}

describe("Act 1 Expansion: Areas, Connections & Ground Dimensions", () => {
  it("loads all 5 new Cloverhollow areas matching ground.json dimensions and metadata", () => {
    const expectedDims: Record<(typeof NEW_AREAS)[number], [number, number]> = {
      "school-basement": [1350, 900],
      greenhouse: [1450, 950],
      "mill-yard": [1650, 1050],
      "mill-gearhouse": [1450, 950],
      "mill-loft": [1250, 850],
    };

    for (const id of NEW_AREAS) {
      const area = areaOf(id);
      const manifestRaw: unknown = JSON.parse(
        readFileSync(`public/assets/areas/${id}/ground.json`, "utf8"),
      );
      if (typeof manifestRaw !== "object" || manifestRaw === null) {
        throw new Error(`Invalid ground.json for ${id}`);
      }
      const w = "width" in manifestRaw && typeof manifestRaw.width === "number"
        ? manifestRaw.width : 0;
      const h = "height" in manifestRaw && typeof manifestRaw.height === "number"
        ? manifestRaw.height : 0;
      const ppu = "pxPerUnit" in manifestRaw && typeof manifestRaw.pxPerUnit === "number"
        ? manifestRaw.pxPerUnit : 1;

      expect([area.width, area.height], `${id} dims`).toEqual(expectedDims[id]);
      expect([w / ppu, h / ppu], `${id} ground.json match`).toEqual(expectedDims[id]);
      expect(area.land).toBe("cloverhollow");
      expect(world.surfaces[id]).toBeDefined();
      expect(evaluateAtmosphere(id, area.width, area.height, 60).length).toBeGreaterThan(0);

      const st = stateIn(id, Object.keys(area.spawns)[0] ?? "door");
      const audio = soundtrackFor(world, st, { titleOpen: false });
      expect(audio.track).not.toBe("silent");
    }

    expect(weatherBiomeForArea("mill-yard")).toBe("town");
    for (const indoor of ["school-basement", "greenhouse", "mill-gearhouse", "mill-loft"]) {
      expect(weatherBiomeForArea(indoor)).toBe("indoor");
    }

    expect(
      areaConnectionErrors(world.areas, world.tunables, world.critters, world.party),
    ).toEqual([]);
    expect(navigationQualityErrors(world.areas, world.tunables)).toEqual([]);
  });

  it("wires bidirectional doors from east-hall, park, and field through the Mill dungeon", () => {
    const eastHall = areaOf("east-hall");
    const park = areaOf("park");
    const field = areaOf("field");
    const basement = areaOf("school-basement");
    const greenhouse = areaOf("greenhouse");
    const millYard = areaOf("mill-yard");
    const gearhouse = areaOf("mill-gearhouse");
    const loft = areaOf("mill-loft");

    expect(eastHall.triggers.find((t) => t.target.area === "school-basement")?.requires?.variable)
      .toBe("pe_time");
    expect(basement.triggers.some((t) => t.target.area === "east-hall")).toBe(true);

    expect(park.triggers.find((t) => t.target.area === "greenhouse")?.requires?.variable)
      .toBe("club_open");
    expect(greenhouse.triggers.some((t) => t.target.area === "park")).toBe(true);

    expect(field.triggers.find((t) => t.target.area === "mill-yard")?.requires?.variable)
      .toBe("art_open");
    expect(millYard.triggers.some((t) => t.target.area === "field")).toBe(true);
    expect(millYard.triggers.some((t) => t.target.area === "mill-gearhouse")).toBe(true);
    expect(gearhouse.triggers.some((t) => t.target.area === "mill-yard")).toBe(true);
    expect(gearhouse.triggers.find((t) => t.target.area === "mill-loft")?.requires?.variable)
      .toBe("mill_gears_solved");
    expect(loft.triggers.some((t) => t.target.area === "mill-gearhouse")).toBe(true);
  });
});

describe("Act 1 Expansion: Dungeon Puzzles & Mechanics", () => {
  it("school-basement: enforces Maddie strict plate lock + crates + Lasso lever", () => {
    const area = areaOf("school-basement");
    const maddiePlate = area.puzzles?.plates?.find((p) => p.id === "basement-plate-maddie");
    expect(maddiePlate?.requiredCompanion).toBe("maddie");
    if (maddiePlate === undefined) throw new Error("Missing basement-plate-maddie");

    // Sue alone cannot satisfy or hold Maddie's strict plate.
    const sueOnly: State = {
      ...stateIn("school-basement", "door", { has_lasso: true }, ["sue"]),
      player: { x: maddiePlate.x, y: maddiePlate.y },
      party: [makeMember("sue", maddiePlate.x, maddiePlate.y)],
    };
    expect(availableHoldCompanion(sueOnly, maddiePlate)).toBeUndefined();
    expect(isPressurePlateActive(area, sueOnly, maddiePlate)).toBe(false);

    // Maddie holds the plate, crates rest on the two supply plates, Lasso pulls the valve lever.
    let state: State = {
      ...stateIn("school-basement", "door", { has_lasso: true }, ["maddie"]),
      player: { x: maddiePlate.x, y: maddiePlate.y + 18 },
      party: [makeMember("maddie", maddiePlate.x, maddiePlate.y + 30)],
    };
    state = stepConfirm(state);
    expect(state.puzzleArea?.heldPlates?.["basement-plate-maddie"]).toBe("maddie");

    state = {
      ...state,
      party: [makeMember("maddie", maddiePlate.x, maddiePlate.y)],
      puzzleArea: {
        ...(state.puzzleArea ?? {}),
        pushables: {
          "basement-crate-west": { x: 615, y: 515 },
          "basement-crate-east": { x: 815, y: 600 },
        },
      },
      player: { x: 660, y: 594 },
      facing: "left",
    };
    state = stepLasso(state);
    expect(isPuzzleSolved(world, state, "basement-valve")).toBe(true);
    expect(world.storyVariable(state.ink, "basement_valve_closed")).toBe(true);
  });

  it(
    "greenhouse: solves sunlight prism (no lantern) after clearing crate & 3-note flute bell",
    () => {
    const area = areaOf("greenhouse");
    const emitter = area.puzzles?.emitters?.find((e) => e.id === "greenhouse-sun-emitter");
    expect(emitter?.requiresLantern).toBe(false);

    // Initially crate blocks the sunlight beam and receiver is unenergized (lantern is OFF).
    let state = stateIn("greenhouse", "door", { has_flute: true });
    expect(state.lantern).toBe(false);
    expect(tracePrismBeams(area, state).energizedReceivers).toEqual([]);

    // Move crate out of beam and rotate mirror-1 -> "sw", mirror-2 -> "ne".
    state = {
      ...state,
      puzzleArea: {
        pushables: { "greenhouse-beam-crate": { x: 455, y: 700 } },
        mirrors: { "greenhouse-mirror-1": "sw", "greenhouse-mirror-2": "ne" },
      },
    };
    const beams = tracePrismBeams(area, state);
    expect(beams.energizedReceivers).toContain("greenhouse-sun-receiver");
    expect(beams.segments.every((seg) => seg.requiresLantern === false)).toBe(true);

    state = evaluatePuzzleGoals(world, area, state);
    expect(world.storyVariable(state.ink, "greenhouse_sun_solved")).toBe(true);

    // Harmony Flute 3-note bell opens the vine barrier.
    state = { ...state, player: { x: 380, y: 785 } };
    state = stepFluteBell(state, ["up", "right", "down"]);
    expect(isPuzzleSolved(world, state, "greenhouse-pollinate")).toBe(true);
  });

  it("mill-yard: supports Lasso swing across millrace, crate onto plate, and roaming dens", () => {
    const area = areaOf("mill-yard");
    expect(area.recurring?.dens.length).toBeGreaterThanOrEqual(2);

    // Rainbow Lasso swing crosses millrace from south bank (landA) to north terrace (landB).
    let state: State = {
      ...stateIn("mill-yard", "field", { has_lasso: true }),
      player: { x: 1102, y: 710 },
      facing: "up",
    };
    state = stepLasso(state);
    expect(state.puzzleArea?.lasso?.kind).toBe("swing");
    for (let i = 0; i < 40 && state.puzzleArea?.lasso !== undefined; i += 1) {
      state = step(world, state, blank).state;
    }
    expect(state.player.y).toBeLessThan(340);

    // Pulling dock crate onto sunken pressure plate opens the bridge barrier.
    let plateState: State = {
      ...stateIn("mill-yard", "field", { has_lasso: true }),
      player: { x: 400, y: 775 },
      facing: "up",
    };
    for (let yank = 0; yank < 4; yank += 1) {
      plateState = stepLasso(plateState);
      for (let i = 0; i < 20; i += 1) plateState = step(world, plateState, blank).state;
    }
    expect(isPuzzleSolved(world, plateState, "mill-yard-bridge")).toBe(true);
  });

  it(
    "mill-gearhouse: combines 4-note bell + Maddie brake plate + Lasso lever to unlock loft",
    () => {
    const area = areaOf("mill-gearhouse");
    const brakePlate = area.puzzles?.plates?.find((p) => p.id === "mill-brake-plate");
    expect(brakePlate?.requiredCompanion).toBe("maddie");
    if (brakePlate === undefined) throw new Error("Missing mill-brake-plate");

    let state: State = {
      ...stateIn("mill-gearhouse", "door", { has_lasso: true, has_flute: true }, ["maddie"]),
      player: { x: 475, y: 775 },
    };
    state = stepFluteBell(state, ["left", "up", "right", "down"]);
    state = {
      ...state,
      player: { x: brakePlate.x, y: brakePlate.y + 16 },
      party: [makeMember("maddie", brakePlate.x, brakePlate.y + 24)],
    };
    state = stepConfirm(state);
    expect(state.puzzleArea?.heldPlates?.["mill-brake-plate"]).toBe("maddie");

    state = {
      ...state,
      party: [makeMember("maddie", brakePlate.x, brakePlate.y)],
      player: { x: 920, y: 785 },
      facing: "right",
    };
    state = stepLasso(state);
    expect(isPuzzleSolved(world, state, "mill-gearhouse-unlock")).toBe(true);
    expect(world.storyVariable(state.ink, "mill_gears_solved")).toBe(true);
  });
});

describe("Act 1 Expansion: Mini-Bosses, Keepsake & Strict §1.2 Secrecy", () => {
  it("registers Caretaker Bramble (custodian) and Millkeeper Bram (mill-keeper) cleanly", () => {
    const custodian = world.critters.custodian;
    const millKeeper = world.critters["mill-keeper"];
    expect(custodian).toBeDefined();
    expect(millKeeper).toBeDefined();
    expect(custodian?.level).toBe(4);
    expect(custodian?.calmMax).toBe(150);
    expect(custodian?.atlas).toBe("assets/critters/custodian/custodian.json");
    expect(custodian?.calmKnot).toBe("custodian_calm");

    expect(millKeeper?.level).toBe(5);
    expect(millKeeper?.calmMax).toBe(170);
    expect(millKeeper?.atlas).toBe("assets/critters/mill-keeper/mill-keeper.json");
    expect(millKeeper?.calmKnot).toBe("mill_keeper_calm");

    expect(bossPhase2Profile("custodian")?.signatureCheck?.kind).toBe("whack");
    expect(bossPhase2Profile("mill-keeper")?.signatureCheck?.kind).toBe("spin-snag");
    expect(CRITTER_REGION_HINTS.custodian).toBeDefined();
    expect(CRITTER_REGION_HINTS["mill-keeper"]).toBeDefined();
    expect(BOSS_PHASE2_TIPS.custodian).toBeDefined();
    expect(BOSS_PHASE2_TIPS["mill-keeper"]).toBeDefined();

    for (const speaker of ["Caretaker Bramble", "Millkeeper Bram"]) {
      expect(voiceForSpeaker(speaker)).not.toEqual(FALLBACK_VOICE);
      expect(speakerPortraitSource(world, speaker, "neutral")).not.toBeNull();
    }

    const calmed = {
      ...createState(world, fixtures.plaza!),
      stickers: ["custodian", "mill-keeper"],
      critters: { custodian: "calm" as const, "mill-keeper": "calm" as const },
    };
    expect(buildBestiaryEntry(world, calmed, "custodian")?.category).toBe("boss");
    expect(buildBestiaryEntry(world, calmed, "mill-keeper")?.category).toBe("boss");
  });

  it(
    "restores mill wheel and awards Brass Mill Bell keepsake without altering bay_road_open",
    () => {
    const fresh = createInkState(world.story, 1);
    const calmedRun = runAllInkLines(fresh, "mill_keeper_calm", ["mill-keeper"]);
    expect(world.storyVariable(calmedRun.ink, "mill_wheel_restored")).toBe(true);
    expect(world.storyVariable(calmedRun.ink, "vignette_mill_keeper_seen")).toBe(true);
    expect(world.storyVariable(calmedRun.ink, "bay_road_open")).toBe(false);

    const bellRun = runAllInkLines(calmedRun.ink, "mill_brass_bell", ["mill-keeper"]);
    expect(world.storyVariable(bellRun.ink, "mill_bell_keepsake")).toBe(true);
    expect(bellRun.lines.join(" ")).toContain("Brass Mill Bell");
  });

  it("enforces strict spec §1.2 Milo secrecy across all Act 1 expansion knots and metadata", () => {
    const fresh = createInkState(world.story, 1);
    expect(miloSecrecyErrors(world.story, fresh, EXP_ACT1_KNOTS)).toEqual([]);
    expect(
      miloSecrecyErrors(
        world.story,
        fresh,
        EXP_ACT1_KNOTS,
        makeFacts(["custodian", "mill-keeper"]),
      ),
    ).toEqual([]);

    const spoilerStrings = [
      JSON.stringify(world.critters.custodian),
      JSON.stringify(world.critters["mill-keeper"]),
      JSON.stringify(BOSS_PHASE2_PROFILES.custodian),
      JSON.stringify(BOSS_PHASE2_PROFILES["mill-keeper"]),
      CRITTER_REGION_HINTS.custodian ?? "",
      CRITTER_REGION_HINTS["mill-keeper"] ?? "",
      BOSS_PHASE2_TIPS.custodian ?? "",
      BOSS_PHASE2_TIPS["mill-keeper"] ?? "",
    ];
    for (const text of spoilerStrings) {
      expect(text.toLowerCase()).not.toContain("milo");
    }
  });
});
