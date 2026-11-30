import { describe, expect, it } from "vitest";
import { critterErrors, loadContent, parseCritter } from "../../src/content/load";
import type { CritterBodyFrame } from "../../src/core";
import { critterFrameFacesRight } from "../../src/render/animation";
import frogRaw from "../../content/critters/frog.json";

const ALL_FRAMES: readonly CritterBodyFrame[] = [
  "chaos_idle_01",
  "chaos_burst_01",
  "soothed_01",
  "calm_idle_01",
];

describe("battle enemy facing", () => {
  it("resolves critterFrameFacesRight for all, frame arrays, and undefined", () => {
    for (const frame of ALL_FRAMES) {
      expect(critterFrameFacesRight({ facesRight: "all" }, frame)).toBe(true);
      expect(critterFrameFacesRight({}, frame)).toBe(false);
    }

    const mixed = { facesRight: ["chaos_idle_01", "soothed_01"] as const };
    expect(critterFrameFacesRight(mixed, "chaos_idle_01")).toBe(true);
    expect(critterFrameFacesRight(mixed, "chaos_burst_01")).toBe(false);
    expect(critterFrameFacesRight(mixed, "soothed_01")).toBe(true);
    expect(critterFrameFacesRight(mixed, "calm_idle_01")).toBe(false);
    expect(critterFrameFacesRight(mixed, "unknown_frame")).toBe(false);
  });

  it("validates optional facesRight in parseCritter", () => {
    const omitted = parseCritter({ ...frogRaw }, "frog.json");
    expect(omitted.facesRight).toBeUndefined();
    expect("facesRight" in omitted).toBe(false);

    const all = parseCritter({ ...frogRaw, facesRight: "all" }, "frog.json");
    expect(all.facesRight).toBe("all");

    const subset = parseCritter(
      { ...frogRaw, facesRight: ["chaos_idle_01", "soothed_01"] },
      "frog.json",
    );
    expect(subset.facesRight).toEqual(["chaos_idle_01", "soothed_01"]);

    for (const invalid of [
      "left",
      "right",
      "",
      [],
      ["unknown_01"],
      ["chaos_idle_01", "chaos_idle_01"],
      ["chaos_idle_01", "chaos_aura_01"],
      true,
      42,
      null,
    ]) {
      expect(
        () => parseCritter({ ...frogRaw, facesRight: invalid }, "frog.json"),
        `facesRight=${JSON.stringify(invalid)} should fail`,
      ).toThrow(/facesRight/);
    }
  });

  it("flags mismatched facesRight metadata on critters sharing an atlas", () => {
    const { world } = loadContent();
    expect(critterErrors(world.areas, world.critters, world.stickers)).toEqual([]);

    const raccoon = world.critters.raccoon;
    const schoolRaccoon = world.critters["school-raccoon"];
    if (raccoon === undefined || schoolRaccoon === undefined) {
      throw new Error("Expected raccoon and school-raccoon critters");
    }

    const mismatched = {
      ...world.critters,
      "school-raccoon": { ...schoolRaccoon, facesRight: undefined },
    };
    const errs = critterErrors(world.areas, mismatched, world.stickers);
    expect(errs.some((msg) => msg.includes("facesRight") && msg.includes(raccoon.atlas))).toBe(
      true,
    );

    const sameSetDifferentOrder = {
      ...world.critters,
      raccoon: { ...raccoon, facesRight: ["soothed_01", "chaos_idle_01"] as const },
      "school-raccoon": { ...schoolRaccoon, facesRight: ["chaos_idle_01", "soothed_01"] as const },
    };
    expect(critterErrors(world.areas, sameSetDifferentOrder, world.stickers)).toEqual([]);
  });

  it("loads expected battle facing across real world critters", () => {
    const { world } = loadContent();
    const expected: Record<string, readonly CritterBodyFrame[]> = {
      "dream-stag": ALL_FRAMES,
      raccoon: ALL_FRAMES,
      "school-raccoon": ALL_FRAMES,
      "quartz-guardian": ALL_FRAMES,
      gull: ALL_FRAMES,
      pelican: ALL_FRAMES,
      otter: ALL_FRAMES,
      principal: ["chaos_idle_01"],
      "taco-chef": ["chaos_idle_01", "soothed_01"],
      hedgehog: ["chaos_burst_01"],
      "crystal-mole": ["soothed_01"],
      penguin: ["chaos_idle_01", "soothed_01", "calm_idle_01"],
      frog: [],
      pup: [],
    };

    for (const [id, flippedFrames] of Object.entries(expected)) {
      const critter = world.critters[id];
      expect(critter, `Missing critter ${id}`).toBeDefined();
      if (critter === undefined) continue;
      for (const frame of ALL_FRAMES) {
        expect(
          critterFrameFacesRight(critter, frame),
          `${id} frame ${frame}`,
        ).toBe(flippedFrames.includes(frame));
      }
    }
  });
});
