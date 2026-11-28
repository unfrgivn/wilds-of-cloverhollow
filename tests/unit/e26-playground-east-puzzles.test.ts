import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  areaConnectionErrors,
  hiddenPositions,
  propBlockerErrors,
  propDrawingErrors,
} from "../../src/content/area-checks";
import { loadContent } from "../../src/content/load";
import {
  SANDBOX_DIG_DURATION,
  SANDBOX_MAX_PAID_DIGS,
  SEESAW_HOP_TICKS,
  SEESAW_SEAT_OFFSET_X,
  SLIDE_DURATION,
  SWING_MIN_AMPLITUDE,
  auditAreaNavigation,
  binocularsVistaCamera,
  blankInput,
  createState,
  isPressurePlateActive,
  isPuzzleSolved,
  isSteppingStoneGroupLit,
  parseSave,
  pickSeesawPartner,
  pointInPolygon,
  pushablePosition,
  sandboxTreasureRoll,
  seesawPose,
  serializeSave,
  slideRiderPose,
  smoothWave,
  soundCues,
  stableHash,
  step,
  swingSeatPose,
  targetPlaygroundProp,
  type ActionFrame,
  type Area,
  type Direction,
  type Point,
  type State,
} from "../../src/core";
import {
  computePlaygroundEntityOverrides,
  resolvePlaygroundVista,
} from "../../src/render/playground-render";

const { world } = loadContent();
const none = blankInput();
const press = (partial: Partial<ActionFrame>): ActionFrame => ({ ...none, ...partial });

function areaFor(id: string): Area {
  const area = world.areas[id];
  if (area === undefined) throw new Error(`Missing area ${id}`);
  return area;
}

function makeState(
  area: string,
  spawn: string,
  overrides?: {
    player?: Point;
    facing?: Direction;
    party?: string[];
    variables?: Record<string, boolean>;
    lantern?: boolean;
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
  };
}

function walkTicks(state: State, move: Point, ticks: number): State {
  let current = state;
  for (let i = 0; i < ticks; i += 1) {
    current = step(world, current, press({ move })).state;
  }
  return current;
}

describe("Track E26 — Cloverhollow Playground & World-Life Mechanics", () => {
  it("mounts the rideable swing set, pumps higher with chimes, cheers party, and dismounts", () => {
    const playground = areaFor("playground");
    const swing = playground.playground?.find((item) => item.id === "park-swing");
    expect(swing?.kind).toBe("swing");
    if (swing === undefined) return;

    const start = makeState("playground", "plaza-path", {
      player: { x: swing.x, y: swing.y + 34 },
      facing: "up",
      party: ["maddie", "sue"],
    });
    expect(targetPlaygroundProp(world, start)?.prompt).toBe("Swing");

    const mounted = step(world, start, press({ confirm: true })).state;
    expect(mounted.playground?.active?.kind).toBe("swing");
    expect(soundCues(start, mounted, world)).toContain("choice-select");
    const initialAmp = mounted.playground?.active?.kind === "swing"
      ? mounted.playground.active.amplitude : 0;

    // Release confirm, then pump twice rhythmically.
    let s = step(world, mounted, none).state;
    const beforePump = s;
    s = step(world, s, press({ confirm: true })).state;
    expect(soundCues(beforePump, s, world)).toContain("chime-red");
    s = step(world, s, none).state;
    const beforePump2 = s;
    s = step(world, s, press({ move: { x: 0, y: -1 } })).state;
    expect(soundCues(beforePump2, s, world)).toContain("chime-yellow");

    const active = s.playground?.active;
    expect(active?.kind).toBe("swing");
    if (active?.kind === "swing") {
      expect(active.pumps).toBe(2);
      expect(active.amplitude).toBeGreaterThan(initialAmp);
      const seat = swingSeatPose(swing, active.tick, active.amplitude);
      expect(seat.lift).toBeGreaterThanOrEqual(10);
    }

    // Verify Fae & cheering party render overrides.
    const overrides = computePlaygroundEntityOverrides(playground, s, false);
    expect(overrides?.fae?.pose).toBe("sit");
    expect(overrides?.party.get("maddie")?.pose).toBe("cheer");
    expect(overrides?.party.get("sue")?.pose).toBe("cheer");

    // Coast gently decays toward SWING_MIN_AMPLITUDE, Cancel dismounts cleanly.
    const coasted = walkTicks(s, { x: 0, y: 0 }, 300);
    if (coasted.playground?.active?.kind === "swing") {
      expect(coasted.playground.active.amplitude).toBeCloseTo(SWING_MIN_AMPLITUDE, 3);
    }
    const dismounted = step(world, coasted, press({ cancel: true })).state;
    expect(dismounted.playground).toBeUndefined();
    expect(pointInPolygon(dismounted.player, playground.walkable)).toBe(true);
  });

  it("rides the coral park slide through climb, crest, swoosh, and landing burst", () => {
    const playground = areaFor("playground");
    const slide = playground.playground?.find((item) => item.id === "park-slide");
    expect(slide?.kind).toBe("slide");
    if (slide === undefined) return;

    let state = makeState("playground", "plaza-path", {
      player: { x: slide.x - 24, y: slide.y + 12 },
      facing: "right",
    });
    expect(targetPlaygroundProp(world, state)?.prompt).toBe("Slide");
    state = step(world, state, press({ confirm: true })).state;
    expect(state.playground?.active?.kind).toBe("slide");

    const phases = new Set<string>();
    const allCues: string[] = [];
    for (let i = 0; i < SLIDE_DURATION + 4 && state.playground?.active !== undefined; i += 1) {
      const prev = state;
      state = step(world, state, none).state;
      allCues.push(...soundCues(prev, state, world));
      if (state.playground?.active?.kind === "slide") {
        const pose = slideRiderPose(slide, state.playground.active.tick, SLIDE_DURATION);
        phases.add(pose.phase);
      }
    }
    expect(state.playground?.active).toBeUndefined();
    expect([...phases]).toEqual(expect.arrayContaining(["climb", "crest", "swoosh", "land"]));
    expect(allCues).toContain("lasso-twirl");
    expect(allCues).toContain("chime-yellow");
    expect(pointInPolygon(state.player, playground.walkable)).toBe(true);
  });

  it("auto-boards companion seesaw on step-on with Maddie/Sue/Jordan and teeter-totters", () => {
    const playground = areaFor("playground");
    const seesaw = playground.playground?.find((item) => item.id === "park-seesaw");
    expect(seesaw?.kind).toBe("seesaw");
    if (seesaw === undefined) return;

    // Step right onto the left seat end -> auto-boards with Maddie!
    let state = makeState("playground", "plaza-path", {
      player: { x: seesaw.x - SEESAW_SEAT_OFFSET_X - 24, y: seesaw.y },
      facing: "right",
      party: ["maddie", "sue", "jordan"],
    });
    for (let i = 0; i < 15 && state.playground?.active === undefined; i += 1) {
      state = step(world, state, press({ move: { x: 1, y: 0 } })).state;
    }
    expect(state.playground?.active?.kind).toBe("seesaw");
    if (state.playground?.active?.kind !== "seesaw") return;
    expect(state.playground.active.autoBoarded).toBe(true);
    expect(state.playground.active.faeSide).toBe("left");
    expect(["maddie", "sue", "jordan"]).toContain(state.playground.active.partnerId);

    // During hop-on ticks partner arcs toward opposite seat.
    const hopPose = seesawPose(seesaw, state.playground.active);
    expect(hopPose.partnerHopping).toBe(true);

    // Advance past hop-on, then pump a shared bounce!
    state = walkTicks(state, { x: 0, y: 0 }, SEESAW_HOP_TICKS + 4);
    const beforeBounce = state;
    state = step(world, state, press({ confirm: true })).state;
    expect(soundCues(beforeBounce, state, world)).toContain("chime-green");
    if (state.playground?.active?.kind === "seesaw") {
      expect(state.playground.active.bounces).toBe(1);
      const settledPose = seesawPose(seesaw, state.playground.active);
      expect(settledPose.partnerHopping).toBe(false);
    }

    // Verify partner selector supports all 3 companions deterministically.
    const picked = new Set([0, 1, 2].map((t) => pickSeesawPartner(state.party, t)?.id));
    expect(picked).toEqual(new Set(["maddie", "sue", "jordan"]));

    // Dismount safely outside auto-board radius.
    const after = step(world, state, press({ cancel: true })).state;
    expect(after.playground?.active).toBeUndefined();
    expect(after.player.y).toBeGreaterThan(seesaw.y + 24);
  });

  it("keeps Meadow Park uncluttered and connects Town Square bidirectionally to Playground", () => {
    const park = areaFor("park");
    const plaza = areaFor("plaza");
    const playground = areaFor("playground");

    expect(park.playground ?? []).toEqual([]);
    expect((playground.playground ?? []).map((item) => item.id).sort()).toEqual([
      "park-sandbox",
      "park-seesaw",
      "park-slide",
      "park-swing",
    ]);
    expect(playground.critters).toEqual([]);
    expect(playground.recurring).toBeUndefined();

    const toPlayground = plaza.triggers.find((trigger) => trigger.id === "playground-path");
    const toPlaza = playground.triggers.find((trigger) => trigger.id === "plaza-path");
    expect(toPlayground?.target).toEqual({ area: "playground", spawn: "plaza-path" });
    expect(toPlaza?.target).toEqual({ area: "plaza", spawn: "playground-path" });
    expect(plaza.spawns["playground-path"]).toBeDefined();
    expect(playground.spawns["plaza-path"]).toBeDefined();
  });

  it("digs deterministic seeded sandbox treasures and peeks through Bay & Pass binoculars", () => {
    const bay = areaFor("bay");
    const sandbox = bay.playground?.find((item) => item.id === "bay-sandbox");
    const bayBino = bay.playground?.find((item) => item.id === "bay-binoculars");
    const passBino = areaFor("pass").playground?.find((item) => item.id === "pass-binoculars");
    expect(sandbox?.kind).toBe("sandbox");
    expect(bayBino?.kind).toBe("binoculars");
    expect(passBino?.kind).toBe("binoculars");
    if (sandbox === undefined || bayBino === undefined || passBino === undefined) return;

    // Seeded deterministic sandbox treasure table & coin cap.
    const firstThree = [0, 1, 2].map((i) => sandboxTreasureRoll(0.5, sandbox.id, i));
    expect(new Set(firstThree.map((item) => item.kind)).size).toBe(3);
    expect(sandboxTreasureRoll(0.8, sandbox.id, SANDBOX_MAX_PAID_DIGS).coins).toBe(0);

    // Perform full live sandbox dig twice from identical seed -> bit-identical hash!
    const runDig = (): State => {
      let s = makeState("bay", "plaza-road", { player: { x: sandbox.x, y: sandbox.y + 30 } });
      expect(targetPlaygroundProp(world, s)?.prompt).toBe("Dig");
      s = step(world, s, press({ confirm: true })).state;
      return walkTicks(s, { x: 0, y: 0 }, SANDBOX_DIG_DURATION + 2);
    };
    const digA = runDig();
    const digB = runDig();
    expect(stableHash(digA)).toBe(stableHash(digB));
    expect(digA.coins).toBeGreaterThanOrEqual(3);
    expect(digA.playground?.sandboxDigs?.[sandbox.id]).toBe(1);

    // Peek through Pinecone Pass vista binoculars -> camera sweeps to vistaTarget & snaps in RM.
    let passState = makeState("pass", "bus", {
      player: { x: passBino.x, y: passBino.y + 30 },
    });
    expect(targetPlaygroundProp(world, passState)?.prompt).toBe("Peek");
    passState = step(world, passState, press({ confirm: true })).state;
    passState = walkTicks(passState, { x: 0, y: 0 }, 50);
    const liveVista = resolvePlaygroundVista(passState, passState.player, false);
    const rmVista = resolvePlaygroundVista(passState, passState.player, true);
    expect(liveVista?.zoom).toBeLessThan(0.95);
    expect(liveVista?.label).toBe(passBino.vistaLabel);
    expect(rmVista?.zoom).toBe(1);
    expect(rmVista?.point).toEqual(passBino.vistaTarget);
    if (passState.playground?.active?.kind === "binoculars") {
      const checkCam = binocularsVistaCamera(
        passState.playground.active, passState.player, false,
      );
      expect(checkCam.progress).toBeGreaterThan(0.2);
    }

    // Transient playground state strips cleanly on save & load!
    const saved = serializeSave(passState);
    expect(saved.includes("\"playground\"")).toBe(false);
    const restored = parseSave(saved, createState(world, { area: "bedroom", spawn: "bed" }));
    expect(restored?.playground).toBeUndefined();
    expect(smoothWave(18, 72)).toBeCloseTo(1, 5);
    expect(smoothWave(54, 72)).toBeCloseTo(-1, 5);
  });
});

describe("Track E26 — Three East Road Spatial Micro-Puzzles", () => {
  it("solves Sunberry Lane weathered crate & pressure plate cache (+12 coins)", () => {
    const lane = areaFor("lane");
    const crate = lane.puzzles?.pushables?.find((item) => item.id === "lane-crate");
    const plate = lane.puzzles?.plates?.find((item) => item.id === "lane-plate");
    expect(crate?.kind).toBe("crate");
    expect(plate).toBeDefined();
    if (crate === undefined || plate === undefined) return;

    let state = makeState("lane", "plaza", {
      player: { x: crate.x - 36, y: crate.y },
      facing: "right",
    });
    const coinsBefore = state.coins;
    expect(isPressurePlateActive(lane, state, plate)).toBe(false);
    expect(isPuzzleSolved(world, state, "lane-sunberry-cache")).toBe(false);

    // Push weathered garden crate east onto lane-plate!
    state = walkTicks(state, { x: 1, y: 0 }, 60);
    expect(pushablePosition(lane, state, crate).x).toBeGreaterThan(plate.x - 28);
    expect(isPressurePlateActive(lane, state, plate)).toBe(true);
    expect(isPuzzleSolved(world, state, "lane-sunberry-cache")).toBe(true);
    expect(state.coins).toBe(coinsBefore + 12);
  });

  it("solves Willowbrook Crossing Rainbow Lasso grapple pull & stepping-log shortcut", () => {
    const crossing = areaFor("crossing");
    const post = crossing.puzzles?.grapples?.find((item) => item.id === "crossing-brook-post");
    const bridge = crossing.puzzles?.bridges?.find((item) => item.id === "crossing-log-bridge");
    expect(post?.kind).toBe("post");
    expect(bridge?.opensOn).toBe("crossing-brook-shortcut");
    if (post === undefined || bridge === undefined) return;

    // Before lasso pull, walking south into the closed log-bridge barrier is blocked.
    let state = makeState("crossing", "lane", {
      player: { x: 1595, y: 725 },
      facing: "down",
      variables: { has_lasso: true },
    });
    const blocked = walkTicks(state, { x: 0, y: 1 }, 20);
    expect(blocked.player.y).toBeLessThan(760);
    expect(isPuzzleSolved(world, blocked, "crossing-brook-shortcut")).toBe(false);

    // Fire Rainbow Lasso south at crossing-brook-post -> solves shortcut & awards +14 coins!
    const coinsBefore = state.coins;
    const pulled = step(world, state, press({ lasso: true })).state;
    expect(pulled.puzzleArea?.lasso?.kind).toBe("pull");
    expect(isPuzzleSolved(world, pulled, "crossing-brook-shortcut")).toBe(true);
    expect(pulled.coins).toBe(coinsBefore + 14);

    // Now the stepping-log shortcut is lowered and walkable south into the brook alcove!
    const crossed = walkTicks(pulled, { x: 0, y: 1 }, 35);
    expect(crossed.player.y).toBeGreaterThan(825);
  });

  it("solves Salt-Marsh Boardwalk Blacklight Lantern hidden lantern-stones (+15 coins)", () => {
    const boardwalk = areaFor("boardwalk");
    const stones = boardwalk.puzzles?.steppingStones?.find(
      (item) => item.id === "boardwalk-lantern-stones",
    );
    expect(stones).toBeDefined();
    if (stones === undefined) return;

    // Without Blacklight Lantern, hidden stones are dark and walking north is blocked at y=235.
    let state = makeState("boardwalk", "bay", {
      player: { x: 2375, y: 268 },
      facing: "up",
      variables: { has_lantern: true },
    });
    expect(isSteppingStoneGroupLit(world, state, stones)).toBe(false);
    const blocked = walkTicks(state, { x: 0, y: -1 }, 20);
    expect(blocked.player.y).toBeGreaterThan(235);

    // Toggle Blacklight Lantern ON -> stones glow; step onto them -> permanently solved!
    const coinsBefore = state.coins;
    state = step(world, state, press({ lantern: true })).state;
    expect(state.lantern).toBe(true);
    expect(isSteppingStoneGroupLit(world, state, stones)).toBe(true);

    state = walkTicks(state, { x: 0, y: -1 }, 22);
    expect(isPuzzleSolved(world, state, "boardwalk-seaglass-nook")).toBe(true);
    expect(state.coins).toBe(coinsBefore + 15);

    // Even after turning lantern OFF, the solved sea-glass nook stones stay permanently lit!
    const lanternOff = step(world, state, press({ lantern: true })).state;
    expect(lanternOff.lantern).toBe(false);
    expect(isSteppingStoneGroupLit(world, lanternOff, stones)).toBe(true);
  });
});

describe("Track E26 — World Integrity & Art Wave D3 Artifacts", () => {
  it("passes areaConnectionErrors, propBlockerErrors, propDrawingErrors & nav audit", () => {
    expect(
      areaConnectionErrors(world.areas, world.tunables, world.critters, world.party),
    ).toEqual([]);
    const touched = [
      "plaza", "park", "playground", "bay", "pass", "lane", "crossing", "boardwalk",
    ] as const;
    for (const id of touched) {
      const area = areaFor(id);
      expect(propBlockerErrors(area), `${id} propBlockerErrors`).toEqual([]);
      expect(propDrawingErrors(area), `${id} propDrawingErrors`).toEqual([]);
      expect(hiddenPositions(area, world.tunables.playerRadius), `${id} hiddenPositions`)
        .toEqual([]);
      const nav = auditAreaNavigation(area, world.tunables.playerRadius);
      expect(nav.unreachableCells, `${id} unreachableCells`).toBe(0);
    }
  }, 60_000);

  it("ships Art Wave D3 alpha-WebP atlas, recipe, and cream/dark review sheets", () => {
    const required = [
      "art/recipes/playground-props.json",
      "public/assets/props/playground/playground.json",
      "public/assets/props/playground/playground.webp",
      "art/review/e26-playground-props-cream.jpg",
      "art/review/e26-playground-props-dark.jpg",
    ];
    for (const file of required) {
      expect(existsSync(file), `missing ${file}`).toBe(true);
    }
    expect(statSync("public/assets/props/playground/playground.webp").size).toBeLessThan(150_000);
    const atlas: unknown = JSON.parse(
      readFileSync("public/assets/props/playground/playground.json", "utf8"),
    );
    expect(atlas).toMatchObject({
      meta: { image: "playground.webp" },
      frames: {
        "swing-frame": expect.any(Object),
        "swing-seat": expect.any(Object),
        "park-slide": expect.any(Object),
        sandbox: expect.any(Object),
        "seesaw-base": expect.any(Object),
        "seesaw-plank": expect.any(Object),
        "vista-binoculars": expect.any(Object),
        "bay-pennant": expect.any(Object),
        "pass-signpost": expect.any(Object),
      },
    });
  });
});
