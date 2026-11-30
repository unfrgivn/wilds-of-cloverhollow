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
  BOSS_PHASE2_PROFILES,
  REST_SPOTS,
  allFormations,
  applyPuzzleConfirm,
  blankInput,
  buildBestiaryEntry,
  createState,
  evaluatePuzzleGoals,
  isPressurePlateActive,
  isPuzzleSolved,
  pointInPolygon,
  pushablePosition,
  runInk,
  setInkVariables,
  soundtrackFor,
  startBattle,
  step,
  targetPuzzleAction,
  tracePrismBeams,
  type State,
} from "../../src/core";

const { world, fixtures } = loadContent();

const ACT2_NEW_AREAS = [
  "tidal-market",
  "kelp-cove",
  "grotto-entry",
  "grotto-vault",
  "grotto-heart",
] as const;

const ACT2_NEW_CRITTERS = [
  "harbor-master",
  "glass-sculptor",
  "otter",
  "pelican",
] as const;

const ACT2_NEW_KNOTS = [
  "tackle_charm_stand",
  "tidal_market_bench",
  "tidal_market_chimes",
  "kelp_cove_locked",
  "kelp_cove_sign",
  "kelp_cove_wreck",
  "harbor_master_vignette",
  "harbor_master_calm",
  "otter_calm",
  "pelican_calm",
  "grotto_entry_locked",
  "grotto_entry_tablet",
  "grotto_entry_gate_locked",
  "grotto_vault_mural",
  "grotto_vault_locked",
  "glass_sculptor_vignette",
  "glass_sculptor_calm",
  "grotto_heart_grab_keepsake",
  "sea_glass_chorus_pearl",
] as const;

function makeAreaState(
  areaId: string,
  spawnId: string,
  options?: {
    party?: string[];
    variables?: Record<string, boolean | number | string>;
  },
): State {
  return createState(
    world,
    {
      area: areaId,
      spawn: spawnId,
      party: options?.party ?? ["maddie", "sue"],
      variables: {
        sue_joined: true,
        has_lasso: true,
        has_flute: true,
        island_shells_solved: true,
        ...(options?.variables ?? {}),
      },
    },
    1,
  );
}

function runKnotAll(
  state: State,
  knot: string,
  choices: readonly number[] = [],
  calmed: Record<string, boolean> = {},
): { ink: string; lines: string[]; tags: string[] } {
  const facts = {
    calmed,
    coins: state.coins,
    snacks: state.snacks,
    prizes: state.prizes,
    plushesLeft: 0,
    tickets: state.tickets,
  };
  let result = runInk(world.story, state.ink, { type: "start", knot }, facts);
  const lines: string[] = [];
  const tags: string[] = [];
  const collect = (): void => {
    if (result.line !== null) {
      lines.push(result.line.text);
      tags.push(...result.line.tags);
    }
  };
  collect();
  let choiceCursor = 0;
  for (let guard = 0; guard < 40 && !result.ended; guard += 1) {
    if (result.choices.length > 0) {
      const pick = choices[choiceCursor] ?? 0;
      choiceCursor += 1;
      result = runInk(world.story, result.ink, { type: "choose", index: pick }, facts);
    } else {
      result = runInk(world.story, result.ink, { type: "next" }, facts);
    }
    collect();
  }
  return { ink: result.ink, lines, tags };
}

describe(
  "Act 2 Expansion: Coral Pier Market, Whispering Kelp Cove, & Sunken Sea-Glass Grotto",
  () => {
  it(
    "loads all 5 new areas with matching ground dimensions, bay land, soundtracks, and clean nav",
    () => {
    const connectionProblems = areaConnectionErrors(
      world.areas,
      world.tunables,
      world.critters,
      world.party,
    );
    expect(connectionProblems).toEqual([]);

    const navProblems = navigationQualityErrors(world.areas, world.tunables);
    expect(navProblems).toEqual([]);

    for (const id of ACT2_NEW_AREAS) {
      const area = world.areas[id];
      expect(area, `missing area ${id}`).toBeDefined();
      if (area === undefined) continue;
      expect(area.land).toBe("bay");

      const groundRaw: unknown = JSON.parse(
        readFileSync(`public/assets/areas/${id}/ground.json`, "utf8"),
      );
      if (
        typeof groundRaw !== "object" ||
        groundRaw === null ||
        !("width" in groundRaw) ||
        !("height" in groundRaw) ||
        !("pxPerUnit" in groundRaw) ||
        typeof groundRaw.width !== "number" ||
        typeof groundRaw.height !== "number" ||
        typeof groundRaw.pxPerUnit !== "number"
      ) {
        throw new Error(`Invalid ground.json for ${id}`);
      }
      expect(area.width).toBe(groundRaw.width / groundRaw.pxPerUnit);
      expect(area.height).toBe(groundRaw.height / groundRaw.pxPerUnit);

      expect(propDrawingErrors(area)).toEqual([]);
      expect(propBlockerErrors(area)).toEqual([]);
      expect(hiddenPositions(area, world.tunables.playerRadius)).toEqual([]);

      const spot = REST_SPOTS.find((entry) => entry.area === id);
      expect(spot, `missing REST_SPOTS entry for ${id}`).toBeDefined();
      if (spot !== undefined) {
        expect(pointInPolygon({ x: spot.x, y: spot.y }, area.walkable)).toBe(true);
      }

      const firstSpawn = Object.keys(area.spawns)[0];
      expect(firstSpawn).toBeDefined();
      if (firstSpawn !== undefined) {
        const s = makeAreaState(id, firstSpawn);
        const ost = soundtrackFor(world, s, { titleOpen: false });
        expect(ost.track).not.toBe("silent");
        expect(ost.ambience).not.toBe("none");
      }
    }

    // Verify bay and island connections without altering existing bay_trail_open gate.
    const bay = world.areas.bay;
    const island = world.areas.island;
    expect(bay?.triggers.find((t) => t.id === "tidal-market")?.target.area).toBe("tidal-market");
    expect(bay?.triggers.find((t) => t.id === "kelp-cove")?.requires?.variable).toBe("sue_joined");
    expect(bay?.triggers.find((t) => t.id === "trail")?.requires?.variable).toBe("bay_trail_open");
    expect(island?.triggers.find((t) => t.id === "grotto-entry")?.requires?.variable).toBe(
      "island_shells_solved",
    );
  });

  it("solves Whispering Kelp Cove 3-mirror sunlight prism puzzle with lantern OFF", () => {
    const kelp = world.areas["kelp-cove"];
    if (kelp === undefined) throw new Error("Missing kelp-cove area");
    let state = makeAreaState("kelp-cove", "bay");
    expect(state.lantern).toBe(false);

    const before = tracePrismBeams(kelp, state);
    expect(before.activeEmitters).toContain("kelp-solar-emitter");
    expect(before.energizedReceivers).toEqual([]);
    expect(isPuzzleSolved(world, state, "kelp-tide-lock")).toBe(false);

    // Rotate each of the 3 coral mirrors once to align the daylight beam into kelp-tide-receiver.
    for (const mirror of kelp.puzzles?.mirrors ?? []) {
      state = { ...state, player: { x: mirror.x, y: mirror.y + 30 }, facing: "up" };
      const target = targetPuzzleAction(world, state);
      expect(target?.kind).toBe("rotate-mirror");
      expect(target?.id).toBe(mirror.id);
      if (target !== undefined) {
        state = applyPuzzleConfirm(world, kelp, state, blankInput(), target);
      }
    }

    const after = tracePrismBeams(kelp, state);
    expect(after.energizedReceivers).toContain("kelp-tide-receiver");
    expect(isPuzzleSolved(world, state, "kelp-tide-lock")).toBe(true);
    expect(world.storyVariable(state.ink, "kelp_tide_solved")).toBe(true);
  });

  it(
    "enforces requiredCompanion sue/maddie twin-plate gate, sunlight beam, and swing",
    () => {
    const entry = world.areas["grotto-entry"];
    if (entry === undefined) throw new Error("Missing grotto-entry area");
    const suePlate = entry.puzzles?.plates?.find((p) => p.id === "grotto-entry-sue-plate");
    const maddiePlate = entry.puzzles?.plates?.find((p) => p.id === "grotto-entry-maddie-plate");
    expect(suePlate?.requiredCompanion).toBe("sue");
    expect(maddiePlate?.requiredCompanion).toBe("maddie");

    // Maddie alone cannot hold Sue's strict companion plate.
    const maddieOnly = makeAreaState("grotto-entry", "island", { party: ["maddie"] });
    const standingOnSue = { ...maddieOnly, player: { x: suePlate!.x, y: suePlate!.y } };
    expect(isPressurePlateActive(entry, standingOnSue, suePlate!)).toBe(false);
    expect(targetPuzzleAction(world, standingOnSue)).toBeUndefined();

    // With Maddie + Sue: test lasso swing across tide channel, 2 sunlight mirrors, and both plates.
    let state = makeAreaState("grotto-entry", "island", { party: ["maddie", "sue"] });

    // 1. Rainbow Lasso swing from west bank (865, 725) across post (960, 725) to east (1055, 725).
    state = { ...state, player: { x: 865, y: 725 }, facing: "right" };
    state = step(world, state, { ...blankInput(), lasso: true }).state;
    expect(state.puzzleArea?.lasso?.kind).toBe("swing");
    for (let t = 0; t < 40 && state.puzzleArea?.lasso !== undefined; t += 1) {
      state = step(world, state, blankInput()).state;
    }
    expect(state.player.x).toBeGreaterThan(1000);

    // 2. Rotate both sunlight mirrors (lantern stays OFF).
    for (const mirror of entry.puzzles?.mirrors ?? []) {
      state = { ...state, player: { x: mirror.x, y: mirror.y + 30 }, facing: "up" };
      const action = targetPuzzleAction(world, state);
      expect(action?.kind).toBe("rotate-mirror");
      if (action !== undefined) {
        state = applyPuzzleConfirm(world, entry, state, blankInput(), action);
      }
    }
    expect(tracePrismBeams(entry, state).energizedReceivers).toContain("grotto-entry-receiver");
    expect(world.storyVariable(state.ink, "grotto_entry_solved")).toBe(false);

    // 3. Command Sue onto sue-plate and Maddie onto maddie-plate.
    state = { ...state, player: { x: suePlate!.x, y: suePlate!.y + 24 }, facing: "up" };
    const holdSue = targetPuzzleAction(world, state);
    expect(holdSue?.kind).toBe("hold-plate");
    if (holdSue !== undefined) {
      state = applyPuzzleConfirm(world, entry, state, blankInput(), holdSue);
    }
    expect(state.puzzleArea?.heldPlates?.["grotto-entry-sue-plate"]).toBe("sue");
    expect(isPressurePlateActive(entry, state, suePlate!)).toBe(true);

    state = { ...state, player: { x: maddiePlate!.x, y: maddiePlate!.y + 24 }, facing: "up" };
    const holdMaddie = targetPuzzleAction(world, state);
    expect(holdMaddie?.kind).toBe("hold-plate");
    if (holdMaddie !== undefined) {
      state = applyPuzzleConfirm(world, entry, state, blankInput(), holdMaddie);
    }
    expect(state.puzzleArea?.heldPlates?.["grotto-entry-maddie-plate"]).toBe("maddie");
    expect(isPuzzleSolved(world, state, "grotto-entry-gate")).toBe(true);
    expect(world.storyVariable(state.ink, "grotto_entry_solved")).toBe(true);
  });

  it(
    "slides pearl boulders, yanks driftwood crate, and plays 4-note seashell bell in grotto-vault",
    () => {
    const vault = world.areas["grotto-vault"];
    if (vault === undefined) throw new Error("Missing grotto-vault area");
    let state = makeAreaState("grotto-vault", "grotto-entry");

    const westPearl = vault.puzzles?.pushables?.find((p) => p.id === "vault-pearl-west");
    const eastPearl = vault.puzzles?.pushables?.find((p) => p.id === "vault-pearl-east");
    const crate = vault.puzzles?.pushables?.find((p) => p.id === "vault-driftwood-crate");
    const bell = vault.puzzles?.bells?.find((b) => b.id === "grotto-chime-bell");
    expect(westPearl?.slides).toBe(true);
    expect(eastPearl?.slides).toBe(true);
    expect(crate?.lassoable).toBe(true);
    expect(bell?.style).toBe("seashell");
    expect(bell?.sequence).toEqual(["up", "right", "down", "left"]);

    // 1. Push west sliding pearl east onto vault-plate-west (560, 690).
    state = { ...state, player: { x: 315, y: 690 }, facing: "right" };
    state = step(world, state, { ...blankInput(), move: { x: 1, y: 0 } }).state;
    for (let t = 0; t < 80; t += 1) {
      state = step(world, state, blankInput()).state;
    }
    expect(pushablePosition(vault, state, westPearl!)).toEqual({ x: 560, y: 690 });

    // 2. Yank driftwood crate north out of the east slide lane with Rainbow Lasso.
    state = { ...state, player: { x: 1065, y: 705 }, facing: "down" };
    state = step(world, state, { ...blankInput(), lasso: true }).state;
    expect(state.puzzleArea?.lasso?.kind).toBe("yank");
    expect(state.puzzleArea?.lasso?.targetId).toBe("vault-driftwood-crate");
    for (let t = 0; t < 30 && state.puzzleArea?.lasso !== undefined; t += 1) {
      state = step(world, state, blankInput()).state;
    }
    expect(pushablePosition(vault, state, crate!).y).toBeLessThan(780);

    // 3. Push east sliding pearl west onto vault-plate-east (940, 815).
    state = { ...state, player: { x: 1260, y: 815 }, facing: "left" };
    state = step(world, state, { ...blankInput(), move: { x: -1, y: 0 } }).state;
    for (let t = 0; t < 80; t += 1) {
      state = step(world, state, blankInput()).state;
    }
    expect(pushablePosition(vault, state, eastPearl!)).toEqual({ x: 940, y: 815 });

    // 4. Play 4-note Harmony Flute chord (up, right, down, left) at seashell bell.
    state = { ...state, player: { x: 750, y: 690 }, facing: "up" };
    state = step(world, state, { ...blankInput(), flute: true }).state;
    expect(state.puzzleArea?.fluteWheel?.bellId).toBe("grotto-chime-bell");
    for (const choose of [0, 1, 2, 3]) {
      state = step(world, state, { ...blankInput(), choose }).state;
      state = step(world, state, blankInput()).state;
    }
    expect(isPuzzleSolved(world, state, "grotto-vault-whirlpool")).toBe(true);
    expect(world.storyVariable(state.ink, "grotto_vault_solved")).toBe(true);
  });

  it(
    "solves 3-plate Tide Lock (Sue + Maddie + Fae) and claims Chorus Pearl in grotto-heart",
    () => {
    const heart = world.areas["grotto-heart"];
    if (heart === undefined) throw new Error("Missing grotto-heart area");
    let state = makeAreaState("grotto-heart", "grotto-vault", { party: ["maddie", "sue"] });

    const suePlate = heart.puzzles?.plates?.find((p) => p.id === "grotto-heart-sue-plate");
    const maddiePlate = heart.puzzles?.plates?.find((p) => p.id === "grotto-heart-maddie-plate");
    const faePlate = heart.puzzles?.plates?.find((p) => p.id === "grotto-heart-fae-plate");
    expect(suePlate?.requiredCompanion).toBe("sue");
    expect(maddiePlate?.requiredCompanion).toBe("maddie");
    expect(faePlate).toBeDefined();

    // Command Sue and Maddie onto their strict plates, then Fae steps on the third plate.
    for (const plate of [suePlate!, maddiePlate!]) {
      state = { ...state, player: { x: plate.x, y: plate.y - 24 }, facing: "down" };
      const action = targetPuzzleAction(world, state);
      expect(action?.kind).toBe("hold-plate");
      if (action !== undefined) {
        state = applyPuzzleConfirm(world, heart, state, blankInput(), action);
      }
    }
    expect(isPuzzleSolved(world, state, "grotto-heart-tide-lock")).toBe(false);

    state = { ...state, player: { x: faePlate!.x, y: faePlate!.y } };
    state = evaluatePuzzleGoals(world, heart, state);
    expect(isPuzzleSolved(world, state, "grotto-heart-tide-lock")).toBe(true);

    // Sea-Glass Chorus Pearl unlocks only after calming Sculptor Marina.
    const lockedPearl = runKnotAll(state, "sea_glass_chorus_pearl");
    expect(world.storyVariable(lockedPearl.ink, "sea_glass_pearl")).toBe(false);

    const unlockedPearl = runKnotAll(state, "sea_glass_chorus_pearl", [], {
      "glass-sculptor": true,
    });
    expect(world.storyVariable(unlockedPearl.ink, "sea_glass_pearl")).toBe(true);
    expect(world.storyVariable(unlockedPearl.ink, "grotto_cleared")).toBe(true);
  });

  it(
    "registers all 4 new critters, Phase-2 profiles, Bestiary, formations, and §1.2 secrecy",
    () => {
    const anchor = world.critters["harbor-master"];
    const marina = world.critters["glass-sculptor"];
    const otter = world.critters.otter;
    const pelican = world.critters.pelican;

    expect(anchor?.level).toBe(6);
    expect(anchor?.calmMax).toBe(185);
    expect(anchor?.atlas).toBe("assets/critters/harbor-master/harbor-master.json");
    expect(anchor?.calmKnot).toBe("harbor_master_calm");

    expect(marina?.level).toBe(7);
    expect(marina?.calmMax).toBe(200);
    expect(marina?.atlas).toBe("assets/critters/glass-sculptor/glass-sculptor.json");
    expect(marina?.calmKnot).toBe("glass_sculptor_calm");

    expect(otter?.level).toBe(6);
    expect(otter?.atlas).toBe("assets/critters/otter/otter.json");
    expect(otter?.calmKnot).toBe("otter_calm");

    expect(pelican?.level).toBe(6);
    expect(pelican?.atlas).toBe("assets/critters/pelican/pelican.json");
    expect(pelican?.calmKnot).toBe("pelican_calm");

    expect(BOSS_PHASE2_PROFILES["harbor-master"]?.signatureCheck?.kind).toBe("catch");
    expect(BOSS_PHASE2_PROFILES["glass-sculptor"]?.signatureCheck?.kind).toBe("which-one");

    const formationIds = allFormations().map((f) => f.id);
    expect(formationIds).toContain("kelp-cove-pair");
    expect(formationIds).toContain("kelp-cove-trio");

    const fresh = makeAreaState("kelp-cove", "bay");
    for (const id of ACT2_NEW_CRITTERS) {
      const critter = world.critters[id];
      expect(critter).toBeDefined();
      if (critter === undefined) continue;
      expect(JSON.stringify(critter).toLowerCase(), id).not.toContain("milo");

      const battle = startBattle(world, fresh, critter, undefined, fresh.player, "instant");
      expect(battle.critterId).toBe(id);

      const calmedState: State = {
        ...fresh,
        stickers: [critter.sticker.id],
        critters: { ...fresh.critters, [id]: "calm" },
        calms: { [critter.species]: 1 },
      };
      const bestiary = buildBestiaryEntry(world, calmedState, critter.sticker.id);
      expect(bestiary?.calmed).toBe(true);
      expect(bestiary?.displayName).toBe(critter.sticker.name);
      expect(bestiary?.favouriteTreats.length).toBeGreaterThan(0);
    }

    // Verify all 8 new Ink variables exist and default to false, and knots set them cleanly.
    const newGame = createState(world, fixtures["new-game"]!, 1);
    for (const variable of [
      "kelp_tide_solved",
      "grotto_entry_solved",
      "grotto_vault_solved",
      "grotto_cleared",
      "sea_glass_pearl",
      "tackle_charm_earned",
      "vignette_harbor_master_seen",
      "vignette_glass_sculptor_seen",
    ]) {
      expect(world.storyVariable(newGame.ink, variable), variable).toBe(false);
    }

    const charm = runKnotAll(fresh, "tackle_charm_stand", [0]);
    expect(world.storyVariable(charm.ink, "tackle_charm_earned")).toBe(true);

    const anchorVig = runKnotAll(fresh, "harbor_master_vignette");
    expect(world.storyVariable(anchorVig.ink, "vignette_harbor_master_seen")).toBe(true);

    const marinaVig = runKnotAll(fresh, "glass_sculptor_vignette");
    expect(world.storyVariable(marinaVig.ink, "vignette_glass_sculptor_seen")).toBe(true);

    // Strict §1.2 Milo secrecy across every branch of every Act 2 expansion knot.
    const preRevealInk = setInkVariables(newGame.ink, {
      milo_revealed: false,
      sue_joined: true,
      island_shells_solved: true,
    });
    expect(miloSecrecyErrors(world.story, preRevealInk, ACT2_NEW_KNOTS)).toEqual([]);
    const postClearPreReveal = setInkVariables(preRevealInk, {
      kelp_tide_solved: true,
      grotto_entry_solved: true,
      grotto_vault_solved: true,
      tackle_charm_earned: true,
    });
    expect(
      miloSecrecyErrors(world.story, postClearPreReveal, ACT2_NEW_KNOTS, {
        calmed: { "harbor-master": true, "glass-sculptor": true },
        coins: 50,
        snacks: 3,
        prizes: [],
        plushesLeft: 0,
        tickets: 0,
      }),
    ).toEqual([]);
  });
});
