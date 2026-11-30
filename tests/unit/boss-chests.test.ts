import { describe, expect, it } from "vitest";
import { loadContent, parseArea } from "../../src/content/load";
import {
  blankInput,
  createState,
  resolveStoryHint,
  step,
  type ActionFrame,
  type Point,
  type State,
} from "../../src/core";
import {
  areaWayfinderEdges,
  findAreaRoute,
  resolveWayfinder,
} from "../../src/core/wayfinder";
import { BOSS_CHEST_SPECS, evaluateBossChests } from "../../src/render/boss-chest-math";
import {
  BOSS_CHEST_TEXTURE_KEYS,
  type VfxTextureKey,
} from "../../src/render/vfx-textures";

const { world } = loadContent();
const press = (frame: Partial<ActionFrame>): ActionFrame => ({ ...blankInput(), ...frame });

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

describe("Boss-room keepsake treasure chests & requiresAfterBoss exit guards", () => {
  it("parses requiresAfterBoss and 'Open' prompt cleanly and rejects malformed guards", () => {
    const heart = world.areas["cavern-heart"];
    const loft = world.areas["mill-loft"];
    const grotto = world.areas["grotto-heart"];
    if (heart === undefined || loft === undefined || grotto === undefined) {
      throw new Error("Missing boss rooms");
    }

    expect(heart.triggers.find((t) => t.id === "cavern-warp")?.requires).toEqual({
      variable: "prism_tuning_fork",
      knot: "cavern_warp_locked",
    });
    expect(heart.triggers.find((t) => t.id === "cavern-resonance")?.requiresAfterBoss).toEqual({
      critter: "quartz-guardian",
      variable: "prism_tuning_fork",
      knot: "cavern_heart_grab_keepsake",
    });
    expect(heart.interactables.find((i) => i.id === "prism-tuning-fork")?.prompt).toBe("Open");

    expect(loft.triggers.find((t) => t.id === "mill-gearhouse")?.requiresAfterBoss).toEqual({
      critter: "mill-keeper",
      variable: "mill_bell_keepsake",
      knot: "mill_loft_grab_keepsake",
    });
    expect(loft.interactables.find((i) => i.id === "mill-brass-bell")?.prompt).toBe("Open");

    expect(grotto.triggers.find((t) => t.id === "grotto-vault")?.requiresAfterBoss).toEqual({
      critter: "glass-sculptor",
      variable: "sea_glass_pearl",
      knot: "grotto_heart_grab_keepsake",
    });
    expect(grotto.interactables.find((i) => i.id === "sea-glass-chorus-pearl")?.prompt).toBe(
      "Open",
    );

    const invalidArea = {
      id: "bad-room",
      name: "Bad Room",
      width: 400,
      height: 400,
      walkable: [[0, 0], [400, 0], [400, 400], [0, 400]],
      blockers: [],
      spawns: { start: { x: 200, y: 200, facing: "down" } },
      triggers: [
        {
          id: "exit",
          polygon: [[0, 0], [40, 0], [40, 40], [0, 40]],
          target: { area: "plaza", spawn: "fountain" },
          requiresAfterBoss: { critter: "", variable: "x", knot: "k" },
        },
      ],
    };
    expect(() => parseArea(invalidArea, "bad-room.json")).toThrow(/requiresAfterBoss\.critter/);
  });

  it(
    "enforces cavern-heart retreat before boss, blocks both exits post-boss, then unlocks",
    () => {
    // 1. Before calming quartz-guardian: south entrance allows retreat, warp stays locked.
    const beforeSouth = walkUntilEvent(
      createState(world, {
        area: "cavern-heart",
        spawn: "entrance",
        variables: { cavern_resonance_solved: true },
        seed: 1,
      }),
      { x: 0, y: 1 },
    );
    expect(beforeSouth.area).toBe("cavern-resonance");

    const beforeWarp = walkUntilEvent(
      createState(world, {
        area: "cavern-heart",
        spawn: "warp",
        variables: { cavern_resonance_solved: true },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(beforeWarp.area).toBe("cavern-heart");
    expect(beforeWarp.dialogue?.knot).toBe("cavern_warp_locked");
    expect(beforeWarp.dialogue?.text).toContain("stone archway");

    // 2. After calming quartz-guardian, BEFORE collecting prism_tuning_fork: BOTH exits blocked!
    const calmedBase = createState(world, {
      area: "cavern-heart",
      spawn: "entrance",
      variables: { cavern_resonance_solved: true, cavern_deep_cleared: true },
      calms: { "quartz-guardian": 1 },
      seed: 1,
    });
    const blockedSouth = walkUntilEvent(calmedBase, { x: 0, y: 1 });
    expect(blockedSouth.area).toBe("cavern-heart");
    expect(blockedSouth.dialogue?.knot).toBe("cavern_heart_grab_keepsake");

    const blockedWarp = walkUntilEvent(
      createState(world, {
        area: "cavern-heart",
        spawn: "warp",
        variables: { cavern_resonance_solved: true, cavern_deep_cleared: true },
        calms: { "quartz-guardian": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(blockedWarp.area).toBe("cavern-heart");
    expect(blockedWarp.dialogue?.knot).toBe("cavern_warp_locked");
    expect(blockedWarp.dialogue?.text).toContain("treasure chest");

    // 3. After collecting prism_tuning_fork: BOTH exits open cleanly!
    const unlockedSouth = walkUntilEvent(
      createState(world, {
        area: "cavern-heart",
        spawn: "entrance",
        variables: {
          cavern_resonance_solved: true,
          cavern_deep_cleared: true,
          prism_tuning_fork: true,
        },
        calms: { "quartz-guardian": 1 },
        seed: 1,
      }),
      { x: 0, y: 1 },
    );
    expect(unlockedSouth.area).toBe("cavern-resonance");

    const unlockedWarp = walkUntilEvent(
      createState(world, {
        area: "cavern-heart",
        spawn: "warp",
        variables: {
          cavern_resonance_solved: true,
          cavern_deep_cleared: true,
          prism_tuning_fork: true,
        },
        calms: { "quartz-guardian": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(unlockedWarp.area).toBe("cavern");
  });

  it("enforces requiresAfterBoss in mill-loft and grotto-heart cleanly", () => {
    // mill-loft: open before boss, blocked after boss until mill_bell_keepsake, then open.
    const millBefore = walkUntilEvent(
      createState(world, { area: "mill-loft", spawn: "door", seed: 1 }),
      { x: 0, y: -1 },
    );
    expect(millBefore.area).toBe("mill-gearhouse");

    const millBlocked = walkUntilEvent(
      createState(world, {
        area: "mill-loft",
        spawn: "door",
        calms: { "mill-keeper": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(millBlocked.area).toBe("mill-loft");
    expect(millBlocked.dialogue?.knot).toBe("mill_loft_grab_keepsake");

    const millUnlocked = walkUntilEvent(
      createState(world, {
        area: "mill-loft",
        spawn: "door",
        variables: { mill_bell_keepsake: true },
        calms: { "mill-keeper": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(millUnlocked.area).toBe("mill-gearhouse");

    // grotto-heart: open before boss, blocked after boss until sea_glass_pearl, then open.
    const grottoBefore = walkUntilEvent(
      createState(world, { area: "grotto-heart", spawn: "grotto-vault", seed: 1 }),
      { x: 0, y: -1 },
    );
    expect(grottoBefore.area).toBe("grotto-vault");

    const grottoBlocked = walkUntilEvent(
      createState(world, {
        area: "grotto-heart",
        spawn: "grotto-vault",
        calms: { "glass-sculptor": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(grottoBlocked.area).toBe("grotto-heart");
    expect(grottoBlocked.dialogue?.knot).toBe("grotto_heart_grab_keepsake");

    const grottoUnlocked = walkUntilEvent(
      createState(world, {
        area: "grotto-heart",
        spawn: "grotto-vault",
        variables: { sea_glass_pearl: true },
        calms: { "glass-sculptor": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(grottoUnlocked.area).toBe("grotto-vault");
  });

  it("blocks boss-room wayfinder edges and points Guiding Butterfly & Maddie at the chest", () => {
    const postStag = createState(world, {
      area: "cavern-heart",
      spawn: "entrance",
      variables: {
        visited_pass: true,
        has_lantern: true,
        cavern_bridge_lit: true,
        cavern_mirrors_solved: true,
        cavern_resonance_solved: true,
        cavern_deep_cleared: true,
      },
      calms: { "lodge-keeper": 1, "quartz-guardian": 1 },
      seed: 1,
    });

    // Graph mirrors requiresAfterBoss: zero passable outgoing edges while keepsake uncollected.
    expect(areaWayfinderEdges(world, postStag, "cavern-heart")).toEqual([]);
    expect(findAreaRoute(world, postStag, "cavern-heart", "pass")).toBeNull();

    // Wayfinder & Ask Maddie point straight at the glowing treasure chest inside cavern-heart.
    const wf = resolveWayfinder(world, postStag);
    expect(wf.targetArea).toBe("cavern-heart");
    expect(wf.via).toBe("here");
    expect(wf.nextPoint).toEqual({ x: 640, y: 405 });
    expect(wf.maddieHint).toContain("Prism Tuning Fork");

    const hint = resolveStoryHint(world, postStag);
    expect(hint.targetArea).toBe("cavern-heart");
    expect(hint.whatToDo).toContain("Prism Tuning Fork");

    // Once prism_tuning_fork is collected, both exits reopen and route heads back to pass.
    const collected = createState(world, {
      area: "cavern-heart",
      spawn: "entrance",
      variables: {
        visited_pass: true,
        has_lantern: true,
        cavern_bridge_lit: true,
        cavern_mirrors_solved: true,
        cavern_resonance_solved: true,
        cavern_deep_cleared: true,
        prism_tuning_fork: true,
      },
      calms: { "lodge-keeper": 1, "quartz-guardian": 1 },
      seed: 1,
    });
    expect(areaWayfinderEdges(world, collected, "cavern-heart").map((e) => e.triggerId)).toEqual([
      "cavern-resonance",
      "cavern-warp",
    ]);
    expect(resolveWayfinder(world, collected).targetArea).toBe("pass");
  });

  it("evaluates boss treasure chest visual states (sealed -> ready -> opened) cleanly", () => {
    // Compile-time check that chest textures belong to VfxTextureKey.
    const keys: readonly VfxTextureKey[] = BOSS_CHEST_TEXTURE_KEYS;
    expect(keys).toEqual(["bossChestClosed", "bossChestOpen"]);
    expect(BOSS_CHEST_SPECS).toHaveLength(3);

    // Non-boss area yields zero chests.
    const plaza = createState(world, { area: "plaza", spawn: "fountain", seed: 1 });
    expect(evaluateBossChests(world, plaza, false)).toEqual([]);

    for (const spec of BOSS_CHEST_SPECS) {
      const area = world.areas[spec.area];
      if (area === undefined) throw new Error(`Missing area ${spec.area}`);
      const spawn = Object.keys(area.spawns)[0];
      if (spawn === undefined) throw new Error(`Missing spawn in ${spec.area}`);

      // Sealed before boss calmed: closed chest + soft lavender halo, no golden beacon.
      const sealedState = createState(world, { area: spec.area, spawn, seed: 1 });
      const sealed = evaluateBossChests(world, sealedState, false);
      expect(sealed).toHaveLength(1);
      expect(sealed[0]?.state).toBe("sealed");
      expect(sealed[0]?.texture).toBe("bossChestClosed");
      expect(sealed[0]?.haloVisible).toBe(true);
      expect(sealed[0]?.haloTint).toBe(0xcab0f5);
      expect(sealed[0]?.raysVisible).toBe(false);
      expect(sealed[0]?.beaconVisible).toBe(false);

      // Ready after boss calmed & before keepsake collected: golden halo + sunburst + beacon.
      const readyState: State = {
        ...createState(world, {
          area: spec.area,
          spawn,
          calms: { [spec.critter]: 1 },
          seed: 1,
        }),
        tick: 15,
      };
      const ready = evaluateBossChests(world, readyState, false);
      expect(ready).toHaveLength(1);
      expect(ready[0]?.state).toBe("ready");
      expect(ready[0]?.texture).toBe("bossChestClosed");
      expect(ready[0]?.haloVisible).toBe(true);
      expect(ready[0]?.haloTint).toBe(0xffe06e);
      expect(ready[0]?.raysVisible).toBe(true);
      expect(ready[0]?.beaconVisible).toBe(true);

      // Reduced motion holds ready beacon steady across ticks.
      const rmA = evaluateBossChests(world, { ...readyState, tick: 10 }, true)[0];
      const rmB = evaluateBossChests(world, { ...readyState, tick: 47 }, true)[0];
      expect(rmA?.beaconY).toBe(rmB?.beaconY);
      expect(rmA?.beaconRotation).toBe(0);
      expect(rmA?.chestLift).toBe(0);

      // Opened after keepsake collected: open chest, calm settle glow, no frantic beacon.
      const openedState = createState(world, {
        area: spec.area,
        spawn,
        variables: { [spec.variable]: true },
        calms: { [spec.critter]: 1 },
        seed: 1,
      });
      const opened = evaluateBossChests(world, openedState, false);
      expect(opened).toHaveLength(1);
      expect(opened[0]?.state).toBe("opened");
      expect(opened[0]?.texture).toBe("bossChestOpen");
      expect(opened[0]?.raysVisible).toBe(false);
      expect(opened[0]?.beaconVisible).toBe(false);
    }
  });
});
