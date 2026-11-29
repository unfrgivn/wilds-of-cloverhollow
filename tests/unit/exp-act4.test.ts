import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  areaConnectionErrors,
  hiddenPositions,
  navigationQualityErrors,
  propBlockerErrors,
  propDrawingErrors,
} from "../../src/content/area-checks";
import { loadContent } from "../../src/content/load";
import { miloSecrecyErrors } from "../../src/content/story-checks";
import {
  BIOME_FORMATIONS,
  BOSS_PHASE2_PROFILES,
  BOSS_PHASE2_TIPS,
  CRITTER_REGION_HINTS,
  REST_SPOTS,
  availableHoldCompanion,
  blankInput,
  bossPhase2Profile,
  createState,
  evaluatePuzzleGoals,
  formationById,
  isPressurePlateActive,
  isPuzzleSolved,
  isSteppingStoneGroupLit,
  maxLife,
  maxMagic,
  puzzleSolidPolygons,
  resolveBossPhase2Check,
  runInk,
  setInkVariables,
  soundtrackFor,
  step,
  targetPuzzleAction,
  tracePrismBeams,
  type ActionFrame,
  type State,
} from "../../src/core";
import { afterCalm } from "../../src/core/battle-resolve";
import { weatherBiomeForArea } from "../../src/core/weather";

const { world } = loadContent();
const blank: ActionFrame = blankInput();

function pressConfirm(state: State): State {
  const down = step(world, state, { ...blank, confirm: true }).state;
  return step(world, down, blank).state;
}

function runDialogueToEnd(start: State, choices: readonly number[] = []): {
  state: State;
  lines: string[];
} {
  let state = start;
  const lines: string[] = [];
  let choiceCursor = 0;
  for (let i = 0; i < 80 && state.dialogue !== null; i += 1) {
    const dlg = state.dialogue;
    if (dlg.revealed < dlg.text.length) {
      state = pressConfirm(state);
      continue;
    }
    if (lines.at(-1) !== dlg.text) lines.push(dlg.text);
    if (dlg.choices.length > 0) {
      const idx = choices[choiceCursor] ?? 0;
      choiceCursor += 1;
      state = step(world, state, { ...blank, choose: idx }).state;
    } else {
      state = pressConfirm(state);
    }
  }
  return { state, lines };
}

function act4State(
  area: string,
  spawn: string,
  overrides: {
    party?: string[];
    variables?: Record<string, boolean>;
    critters?: Record<string, "chaos" | "calm">;
  } = {},
): State {
  const base = createState(world, {
    area,
    spawn,
    seed: 1,
    party: overrides.party ?? ["maddie", "sue", "jordan"],
    variables: {
      has_lantern: true,
      has_lasso: true,
      has_flute: true,
      sue_joined: true,
      jordan_joined: true,
      seal_open: true,
      ...(overrides.variables ?? {}),
    },
  });
  return overrides.critters === undefined
    ? base
    : { ...base, critters: { ...base.critters, ...overrides.critters } };
}

describe("Act 4 Expansion: Root Labyrinth & Enchanted Canopy Pre-Finale Dungeon", () => {
  it("loads all 3 new areas cleanly with valid geometry, ground dimensions, audio & rest", () => {
    const expectedDims: ReadonlyArray<readonly [string, string, number, number]> = [
      ["root-entry", "Woven Root Labyrinth", 1650, 1100],
      ["canopy-bridges", "Starlight Canopy Walk", 1650, 1100],
      ["starlight-nexus", "Heartwood Sanctuary Gate", 1500, 1000],
    ];

    expect(
      areaConnectionErrors(world.areas, world.tunables, world.critters, world.party),
    ).toEqual([]);
    expect(navigationQualityErrors(world.areas, world.tunables)).toEqual([]);

    const restAreas = new Set(REST_SPOTS.map((spot) => spot.area));
    for (const [id, name, width, height] of expectedDims) {
      const area = world.areas[id];
      expect(area, `missing area ${id}`).toBeDefined();
      if (area === undefined) continue;
      expect(area.name).toBe(name);
      expect(area.land).toBe("enchanted");
      expect(area.width).toBe(width);
      expect(area.height).toBe(height);

      const groundPath = `public/assets/areas/${id}/ground.json`;
      const ground: unknown = JSON.parse(readFileSync(groundPath, "utf8"));
      expect(ground).toMatchObject({
        area: id,
        pxPerUnit: 2,
        width: width * 2,
        height: height * 2,
      });

      expect(propDrawingErrors(area)).toEqual([]);
      expect(propBlockerErrors(area)).toEqual([]);
      expect(hiddenPositions(area, world.tunables.playerRadius)).toEqual([]);
      expect(restAreas.has(id)).toBe(true);
      expect(world.surfaces[id]).toBeDefined();
      expect(weatherBiomeForArea(id)).toBe("enchanted");

      const st = act4State(id, Object.keys(area.spawns)[0] ?? "");
      const audio = soundtrackFor(world, st, { titleOpen: false });
      expect(audio.track).toBe("enchanted");
      expect(audio.ambience).toBe("enchanted-shimmer");
    }
  });

  it("wires mist.root-arch gated on seal_open while keeping mist.forest intact", () => {
    const mist = world.areas.mist;
    expect(mist).toBeDefined();
    const forestTrigger = mist?.triggers.find((t) => t.id === "forest");
    const rootArch = mist?.triggers.find((t) => t.id === "root-arch");
    expect(forestTrigger?.target).toEqual({ area: "enchanted", spawn: "mist" });
    expect(rootArch?.target).toEqual({ area: "root-entry", spawn: "mist-gate" });
    expect(rootArch?.requires).toEqual({ variable: "seal_open", knot: "root_arch_sealed" });

    // Before seal_open, stepping into root-arch opens root_arch_sealed instead of transitioning.
    const sealed = act4State("mist", "root-return", { variables: { seal_open: false } });
    let bumped: State = { ...sealed, player: { x: 1352, y: 775 }, facing: "right" };
    for (let t = 0; t < 12 && bumped.dialogue === null; t += 1) {
      bumped = step(world, bumped, { ...blank, move: { x: 1, y: 0 } }).state;
    }
    expect(bumped.area).toBe("mist");
    expect(bumped.dialogue?.knot).toBe("root_arch_sealed");

    // Once seal_open holds, stepping into root-arch transitions into root-entry.mist-gate.
    const open = act4State("mist", "root-return", { variables: { seal_open: true } });
    let walked: State = { ...open, player: { x: 1352, y: 775 }, facing: "right" };
    for (let t = 0; t < 20 && walked.transition === null; t += 1) {
      walked = step(world, walked, { ...blank, move: { x: 1, y: 0 } }).state;
    }
    expect(walked.transition?.target).toEqual({ area: "root-entry", spawn: "mist-gate" });
  });

  it("solves Room 1 (root-entry) 3-tool labyrinth: Lantern, Lasso, and 4-note Flute", () => {
    const area = world.areas["root-entry"];
    if (area === undefined) throw new Error("missing root-entry");

    let state = act4State("root-entry", "mist-gate");
    const stonesA = area.puzzles?.steppingStones?.find((g) => g.id === "root-stones-a");
    const stonesB = area.puzzles?.steppingStones?.find((g) => g.id === "root-stones-b");
    if (stonesA === undefined || stonesB === undefined) throw new Error("missing stepping stones");

    // 1. Stepping stones & dual requiresLantern emitters stay dark while Lantern is OFF.
    expect(isSteppingStoneGroupLit(world, state, stonesA)).toBe(false);
    expect(tracePrismBeams(area, state).activeEmitters).toEqual([]);

    // Turn Lantern ON and step onto both stone branches.
    state = step(world, state, { ...blank, lantern: true }).state;
    expect(state.lantern).toBe(true);
    expect(isSteppingStoneGroupLit(world, state, stonesA)).toBe(true);
    state = step(world, { ...state, player: { x: 595, y: 665 } }, blank).state;
    state = step(world, { ...state, player: { x: 845, y: 785 } }, blank).state;
    expect(state.puzzleArea?.steppedGroups).toEqual(
      expect.arrayContaining(["root-stones-a", "root-stones-b"]),
    );

    // 2. Both emitters activate near center, but root-boulder blocks the west prism beam.
    const nearCenter: State = { ...state, player: { x: 785, y: 715 }, facing: "up" };
    const blockedTrace = tracePrismBeams(area, nearCenter);
    expect(blockedTrace.activeEmitters).toEqual(["root-emitter-west", "root-emitter-east"]);
    expect(blockedTrace.energizedReceivers).toEqual([]);

    // Yank root-boulder clear with Rainbow Lasso.
    state = step(world, nearCenter, { ...blank, lasso: true }).state;
    expect(state.puzzleArea?.lasso?.kind).toBe("yank");
    expect(state.puzzleArea?.lasso?.targetId).toBe("root-boulder");
    for (let t = 0; t < 24; t += 1) state = step(world, state, blank).state;

    // Remotely rotate root-mirror-west (se -> sw) and root-mirror-east (sw -> nw) with Lasso.
    state = step(
      world,
      { ...state, player: { x: 760, y: 620 }, facing: "right" },
      { ...blank, lasso: true },
    ).state;
    expect(state.puzzleArea?.lasso?.kind).toBe("rotate");
    expect(state.puzzleArea?.mirrors?.["root-mirror-west"]).toBe("sw");
    for (let t = 0; t < 24; t += 1) state = step(world, state, blank).state;

    state = step(
      world,
      { ...state, player: { x: 840, y: 855 }, facing: "right" },
      { ...blank, lasso: true },
    ).state;
    expect(state.puzzleArea?.lasso?.kind).toBe("rotate");
    expect(state.puzzleArea?.mirrors?.["root-mirror-east"]).toBe("nw");
    for (let t = 0; t < 24; t += 1) state = step(world, state, blank).state;

    // Stand by root-bell (970, 695) with Lantern ON: both receivers energize!
    state = step(world, { ...state, player: { x: 965, y: 700 }, facing: "up" }, blank).state;
    const litTrace = tracePrismBeams(area, state);
    expect(litTrace.energizedReceivers).toEqual(["root-receiver-west", "root-receiver-east"]);
    expect(isPuzzleSolved(world, state, "root-prisms-lit")).toBe(true);

    // Barrier is still solid before playing the 4-note resonance bell.
    const barrierBefore = puzzleSolidPolygons(world, state, area);
    expect(barrierBefore.length).toBeGreaterThanOrEqual(2);

    // 3. Play the 4-note Harmony Flute chord (up, right, down, left) at root-bell.
    const bellTarget = targetPuzzleAction(world, state);
    expect(bellTarget?.kind).toBe("play-bell");
    expect(bellTarget?.id).toBe("root-bell");
    state = pressConfirm(state);
    expect(state.puzzleArea?.fluteWheel?.bellId).toBe("root-bell");
    for (const noteIndex of [0, 1, 2, 3]) {
      state = step(world, state, { ...blank, choose: noteIndex }).state;
      state = step(world, state, blank).state;
    }

    expect(isPuzzleSolved(world, state, "root-labyrinth-seal")).toBe(true);
    expect(world.storyVariable(state.ink, "root_labyrinth_solved")).toBe(true);
    // Thorny barrier removed (only the boulder solid remains).
    expect(puzzleSolidPolygons(world, state, area)).toHaveLength(1);
  });

  it("solves Room 2 (canopy-bridges): Lasso swings, lever, 4-party lock & star-moth", () => {
    const area = world.areas["canopy-bridges"];
    if (area === undefined) throw new Error("missing canopy-bridges");

    // 1. Chained Rainbow Lasso swings (west -> central -> SE glade) + bridge lever.
    let state = act4State("canopy-bridges", "root-gate");
    state = step(
      world,
      { ...state, player: { x: 430, y: 565 }, facing: "right" },
      { ...blank, lasso: true },
    ).state;
    expect(state.puzzleArea?.lasso?.kind).toBe("swing");
    expect(state.puzzleArea?.lasso?.targetId).toBe("canopy-swing-west");
    for (let t = 0; t < 36; t += 1) state = step(world, state, blank).state;
    expect(Math.round(state.player.x)).toBe(690);

    state = step(
      world,
      { ...state, player: { x: 1055, y: 710 }, facing: "right" },
      { ...blank, lasso: true },
    ).state;
    expect(state.puzzleArea?.lasso?.kind).toBe("swing");
    expect(state.puzzleArea?.lasso?.targetId).toBe("canopy-swing-east");
    for (let t = 0; t < 36; t += 1) state = step(world, state, blank).state;
    expect(Math.round(state.player.x)).toBe(1335);

    state = step(
      world,
      { ...state, player: { x: 1350, y: 925 }, facing: "right" },
      { ...blank, lasso: true },
    ).state;
    expect(state.puzzleArea?.lasso?.kind).toBe("pull");
    expect(isPuzzleSolved(world, state, "canopy-bridge-lowered")).toBe(true);
    for (let t = 0; t < 24; t += 1) state = step(world, state, blank).state;

    // 2. Four-Seasons 4-party companion lock rejects incomplete party (only Maddie + Sue).
    const plateSprout = area.puzzles?.plates?.find((p) => p.id === "canopy-plate-sprout");
    const plateTide = area.puzzles?.plates?.find((p) => p.id === "canopy-plate-tide");
    const platePine = area.puzzles?.plates?.find((p) => p.id === "canopy-plate-pine");
    if (!plateSprout || !plateTide || !platePine) throw new Error("missing seasonal plates");

    const threeActorParty = act4State("canopy-bridges", "root-gate", {
      party: ["maddie", "sue"],
    });
    expect(availableHoldCompanion(threeActorParty, platePine)).toBeUndefined();
    const goal = area.puzzles?.goals?.find((g) => g.id === "canopy-four-seasons");
    expect(goal?.minPartySize).toBe(3);

    // 3. Full 4-member party (Fae + Maddie + Sue + Jordan) holds all 3 strict plates + center.
    state = { ...state, player: { x: plateSprout.x, y: plateSprout.y } };
    expect(availableHoldCompanion(state, plateSprout)?.id).toBe("maddie");
    state = pressConfirm(state);
    expect(state.puzzleArea?.heldPlates?.["canopy-plate-sprout"]).toBe("maddie");

    state = { ...state, player: { x: plateTide.x, y: plateTide.y } };
    expect(availableHoldCompanion(state, plateTide)?.id).toBe("sue");
    state = pressConfirm(state);
    expect(state.puzzleArea?.heldPlates?.["canopy-plate-tide"]).toBe("sue");

    state = { ...state, player: { x: platePine.x, y: platePine.y } };
    expect(availableHoldCompanion(state, platePine)?.id).toBe("jordan");
    state = pressConfirm(state);
    expect(state.puzzleArea?.heldPlates?.["canopy-plate-pine"]).toBe("jordan");

    expect(isPressurePlateActive(area, state, plateSprout)).toBe(true);
    expect(isPressurePlateActive(area, state, plateTide)).toBe(true);
    expect(isPressurePlateActive(area, state, platePine)).toBe(true);
    expect(isPuzzleSolved(world, state, "canopy-four-seasons")).toBe(false);

    // Fae steps onto Center Starlight Plate (860, 610) -> all 4 plates active!
    state = evaluatePuzzleGoals(world, area, { ...state, player: { x: 860, y: 610 } });
    expect(isPuzzleSolved(world, state, "canopy-four-seasons")).toBe(true);
    expect(world.storyVariable(state.ink, "canopy_lock_solved")).toBe(true);
    expect(puzzleSolidPolygons(world, state, area)).toEqual([]);

    // 4. Starlight Moth critter, dens, and enchanted-canopy formation.
    const moth = world.critters["star-moth"];
    expect(moth).toBeDefined();
    expect(moth?.level).toBe(10);
    expect(moth?.atlas).toBe("assets/critters/star-moth/star-moth.json");
    expect(moth?.calmKnot).toBe("star_moth_calm");
    expect(area.recurring?.dens.every((den) => den.kinds.includes("star-moth"))).toBe(true);
    const formation = formationById("enchanted-canopy");
    expect(formation?.area).toBe("canopy-bridges");
    expect(formation?.critterIds).toEqual(["star-moth", "moon-owl", "raccoon"]);
    expect(BIOME_FORMATIONS.some((f) => f.id === "enchanted-canopy")).toBe(true);
  });

  it("verifies Room 3 (starlight-nexus): Dreamweaver Stag, fairy blessing heal & shortcuts", () => {
    const area = world.areas["starlight-nexus"];
    if (area === undefined) throw new Error("missing starlight-nexus");

    const stag = world.critters["dream-stag"];
    expect(stag).toBeDefined();
    expect(stag?.level).toBe(10);
    expect(stag?.calmMax).toBe(240);
    expect(stag?.atlas).toBe("assets/critters/dream-stag/dream-stag.json");
    expect(stag?.calmKnot).toBe("dream_stag_calm");
    expect(stag?.canRun).toBe(false);

    const phase2 = bossPhase2Profile("dream-stag");
    expect(phase2?.phaseTitle).toBe("Starlight Antler Symphony!");
    expect(phase2?.signatureCheck?.kind).toBe("echo");
    if (stag !== undefined) {
      expect(resolveBossPhase2Check(stag.burst.check, "dream-stag", true).kind).toBe("echo");
    }

    expect(area.interactables.map((i) => i.id)).toEqual(
      expect.arrayContaining([
        "totem-lavender",
        "totem-mint",
        "totem-sky",
        "totem-peach",
        "fairy-blessing-well",
        "fairy-ring",
      ]),
    );

    // Before calming dream-stag, enchanted-arch is locked and opens starlight_arch_locked.
    const locked = act4State("starlight-nexus", "enchanted-gate");
    let bumped: State = { ...locked, player: { x: 1185, y: 312 }, facing: "up" };
    for (let t = 0; t < 12 && bumped.dialogue === null; t += 1) {
      bumped = step(world, bumped, { ...blank, move: { x: 0, y: -1 } }).state;
    }
    expect(bumped.area).toBe("starlight-nexus");
    expect(bumped.dialogue?.knot).toBe("starlight_arch_locked");

    // Calming dream-stag sets starlight_nexus_cleared via on_calm.
    const calmed = afterCalm(world, {
      ...locked,
      critters: { ...locked.critters, "dream-stag": "calm" },
    });
    expect(world.storyVariable(calmed.ink, "starlight_nexus_cleared")).toBe(true);

    // Talking to calmed Dreamweaver Stag triggers dream_stag_calm & full party heal (# heal: full).
    const depleted: State = {
      ...calmed,
      player: { x: 750, y: 545 },
      facing: "up",
      life: 1,
      energy: 1,
      magic: 0,
      party: calmed.party.map((member) => ({ ...member, life: 1, energy: 1, magic: 0 })),
    };
    const openedTalk = pressConfirm(depleted);
    expect(openedTalk.dialogue?.knot).toBe("dream_stag_calm");
    const afterTalk = runDialogueToEnd(openedTalk);
    expect(world.storyVariable(afterTalk.state.ink, "dream_stag_blessing")).toBe(true);
    expect(afterTalk.state.life).toBeUndefined();
    expect(afterTalk.state.energy).toBeUndefined();
    expect(afterTalk.state.magic).toBeUndefined();
    expect(afterTalk.state.party.every((m) => m.life === undefined && m.magic === undefined))
      .toBe(true);
    expect(maxLife(world, afterTalk.state)).toBeGreaterThan(1);
    expect(maxMagic(world, afterTalk.state)).toBeGreaterThan(0);

    // Glowing bough arch now transitions cleanly into enchanted.mist.
    let walkedArch: State = { ...afterTalk.state, player: { x: 1185, y: 312 }, facing: "up" };
    for (let t = 0; t < 20 && walkedArch.transition === null; t += 1) {
      walkedArch = step(world, walkedArch, { ...blank, move: { x: 0, y: -1 } }).state;
    }
    expect(walkedArch.transition?.target).toEqual({ area: "enchanted", spawn: "mist" });

    // Fairy ring shortcut sends Fae back to mist.root-return.
    const atRing: State = { ...afterTalk.state, player: { x: 1255, y: 810 }, facing: "down" };
    const ringTalk = pressConfirm(atRing);
    expect(ringTalk.dialogue?.knot).toBe("starlight_fairy_ring");
    const afterRing = runDialogueToEnd(ringTalk, [0]);
    expect(afterRing.state.transition?.target).toEqual({ area: "mist", spawn: "root-return" });
  });

  it("enforces strict §1.2 Milo secrecy across all Act 4 expansion knots, critters & data", () => {
    const knots = [
      "root_arch_sealed",
      "root_entry_lore",
      "root_entry_prisms",
      "canopy_four_seasons_plaque",
      "star_moth_calm",
      "starlight_totem_lavender",
      "starlight_totem_mint",
      "starlight_totem_sky",
      "starlight_totem_peach",
      "starlight_blessing_well",
      "dream_stag_calm",
      "starlight_arch_locked",
      "starlight_fairy_ring",
    ];

    const preState = act4State("starlight-nexus", "canopy-gate", {
      variables: { milo_revealed: false },
    });
    expect(miloSecrecyErrors(world.story, preState.ink, knots)).toEqual([]);

    const postClearInk = setInkVariables(preState.ink, {
      root_labyrinth_solved: true,
      canopy_lock_solved: true,
      starlight_nexus_cleared: true,
      dream_stag_blessing: true,
      milo_revealed: false,
    });
    expect(miloSecrecyErrors(world.story, postClearInk, knots)).toEqual([]);

    // Sanity-check every knot emits at least one line.
    for (const knot of knots) {
      const start = runInk(world.story, preState.ink, { type: "start", knot });
      expect(start.line?.text.length ?? 0, `empty knot ${knot}`).toBeGreaterThan(0);
    }

    for (const id of ["dream-stag", "star-moth"] as const) {
      expect(JSON.stringify(world.critters[id]).toLowerCase()).not.toContain("milo");
      expect((CRITTER_REGION_HINTS[id] ?? "").toLowerCase()).not.toContain("milo");
    }
    expect(JSON.stringify(BOSS_PHASE2_PROFILES["dream-stag"]).toLowerCase()).not.toContain("milo");
    expect((BOSS_PHASE2_TIPS["dream-stag"] ?? "").toLowerCase()).not.toContain("milo");
  });
});
