import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, STAR_GEM_VARIABLES, type State } from "../../src/core";
import { startBattle } from "../../src/core/battle-resolve";
import {
  computeOverworldHealBurst,
  HEAL_BURST_TINTS,
  OVERWORLD_HEAL_BURST_POOL_SIZE,
  OVERWORLD_HEAL_BURST_TICKS,
  type HealBurstKind,
} from "../../src/render/overworld-heal-vfx";
import { overworldCelebrationBurstForTick } from "../../src/shell/tick-effects";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function withInkFlag(inkJson: string, variable: string, value: boolean): string {
  const parsed: unknown = JSON.parse(inkJson);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("expected object ink JSON");
  }
  const vars = Object.entries(parsed).find(([key]) => key === "variablesState")?.[1];
  const nextVars =
    typeof vars === "object" && vars !== null && !Array.isArray(vars)
      ? { ...vars, [variable]: value }
      : { [variable]: value };
  return JSON.stringify({ ...parsed, variablesState: nextVars });
}

const CELEBRATION_KINDS: readonly HealBurstKind[] = [
  "ribbon-earned",
  "puzzle-solve",
  "gem-found",
];

const SAMPLE_PARTY = [
  { x: 690, y: 640 },
  { x: 642, y: 652 },
  { x: 738, y: 654 },
  { x: 604, y: 668 },
  { x: 780, y: 670 },
] as const;

describe("Milestone 363: Overworld Celebration Watercolor Burst VFX", () => {
  it("returns 0 particles outside 0..47, for NaN, or with empty anchors", () => {
    for (const kind of CELEBRATION_KINDS) {
      expect(computeOverworldHealBurst(SAMPLE_PARTY, -1, kind)).toEqual([]);
      expect(
        computeOverworldHealBurst(SAMPLE_PARTY, OVERWORLD_HEAL_BURST_TICKS, kind),
      ).toEqual([]);
      expect(
        computeOverworldHealBurst(SAMPLE_PARTY, OVERWORLD_HEAL_BURST_TICKS + 15, kind),
      ).toEqual([]);
      expect(computeOverworldHealBurst(SAMPLE_PARTY, Number.NaN, kind)).toEqual([]);
      expect(computeOverworldHealBurst([], 12, kind)).toEqual([]);
      expect(computeOverworldHealBurst(SAMPLE_PARTY, -1, kind, true)).toEqual([]);
      expect(
        computeOverworldHealBurst(SAMPLE_PARTY, OVERWORLD_HEAL_BURST_TICKS, kind, true),
      ).toEqual([]);
    }
  });

  it("emits distinct celebration palettes and bounded sprite mixes across 1..5 anchors", () => {
    expect(HEAL_BURST_TINTS["ribbon-earned"]).toEqual([
      0xffe478, 0xffa8c8, 0x9be8be, 0x9fd8ff, 0xd4b6fa,
    ]);
    expect(HEAL_BURST_TINTS["puzzle-solve"]).toEqual([
      0x9fd8ff, 0xd4b6fa, 0xffe97a, 0x9be8be,
    ]);
    expect(HEAL_BURST_TINTS["gem-found"]).toEqual([
      0xffe97a, 0xfff5c4, 0x8be2f7, 0xffb8cf,
    ]);

    // ribbon-earned: 8 on Fae + 6 per companion (up to 3 companions -> max 26 <= 32).
    const expectedRibbonCounts = [8, 14, 20, 26, 26] as const;
    for (let count = 1; count <= 5; count += 1) {
      const particles = computeOverworldHealBurst(
        SAMPLE_PARTY.slice(0, count),
        12,
        "ribbon-earned",
      );
      expect(particles).toHaveLength(expectedRibbonCounts[count - 1] ?? 26);
      expect(particles.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
      const cappedAnchors = Math.min(4, count);
      expect(particles.filter((p) => p.sprite === "softGlow")).toHaveLength(cappedAnchors);
      expect(particles.filter((p) => p.sprite === "energyRing")).toHaveLength(cappedAnchors);
      expect(particles.filter((p) => p.sprite === "sparkle")).toHaveLength(
        4 + (cappedAnchors - 1) * 3,
      );
      expect(particles.filter((p) => p.sprite === "heart")).toHaveLength(
        2 + (cappedAnchors - 1),
      );
      for (const p of particles) {
        expect(HEAL_BURST_TINTS["ribbon-earned"]).toContain(p.tint);
        expect(p.alpha).toBeGreaterThan(0);
        expect(p.scale).toBeGreaterThan(0);
      }
    }

    // puzzle-solve: Fae prism softGlow + dual lavender/aqua energyRings + 6 spiraling sparkles.
    const puzzle = computeOverworldHealBurst(SAMPLE_PARTY, 12, "puzzle-solve");
    expect(puzzle).toHaveLength(9);
    expect(puzzle.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
    expect(puzzle.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
    const puzzleRings = puzzle.filter((p) => p.sprite === "energyRing");
    expect(puzzleRings).toHaveLength(2);
    expect(puzzleRings.map((p) => p.tint)).toEqual([0x9fd8ff, 0xd4b6fa]);
    expect(puzzle.filter((p) => p.sprite === "sparkle")).toHaveLength(6);
    expect(puzzle.filter((p) => p.sprite === "heart")).toHaveLength(0);
    for (const p of puzzle) expect(HEAL_BURST_TINTS["puzzle-solve"]).toContain(p.tint);

    // gem-found: Fae starlight softGlow + gold energyRing + 6 starlight sparkles + 2 pastel hearts.
    const gem = computeOverworldHealBurst(SAMPLE_PARTY, 12, "gem-found");
    expect(gem).toHaveLength(10);
    expect(gem.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
    expect(gem.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
    expect(gem.filter((p) => p.sprite === "energyRing")).toHaveLength(1);
    expect(gem.filter((p) => p.sprite === "sparkle")).toHaveLength(6);
    expect(gem.filter((p) => p.sprite === "heart")).toHaveLength(2);
    for (const p of gem) expect(HEAL_BURST_TINTS["gem-found"]).toContain(p.tint);
  });

  it("fades smoothly over final ticks and enforces strict Reduced-Motion static parity", () => {
    for (const kind of CELEBRATION_KINDS) {
      const mid = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 20, kind);
      const fadeStart = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 36, kind);
      const fadeEnd = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 47, kind);
      expect(fadeStart.length).toBe(mid.length);
      expect(fadeEnd.length).toBe(mid.length);
      for (let i = 0; i < mid.length; i += 1) {
        const aMid = mid[i]?.alpha ?? 0;
        const aStart = fadeStart[i]?.alpha ?? 0;
        const aEnd = fadeEnd[i]?.alpha ?? 0;
        expect(aStart).toBeLessThan(aMid);
        expect(aEnd).toBeLessThan(aStart);
        expect(aEnd).toBeGreaterThan(0);
      }

      // Reduced Motion: rotation === 0, static coords/scales across 0..30, soft final 10-tick fade.
      const t0 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 0, kind, true);
      const t12 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 12, kind, true);
      const t30 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 30, kind, true);
      const t44 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 44, kind, true);
      expect(t0.length).toBeGreaterThan(0);
      expect(t12).toEqual(t0);
      expect(t30).toEqual(t0);
      expect(t44).toHaveLength(t0.length);
      for (let i = 0; i < t0.length; i += 1) {
        const steady = t0[i];
        const fading = t44[i];
        expect(steady?.rotation).toBe(0);
        expect(fading?.rotation).toBe(0);
        expect(fading?.x).toBe(steady?.x);
        expect(fading?.y).toBe(steady?.y);
        expect(fading?.scale).toBe(steady?.scale);
        expect(fading?.alpha ?? 1).toBeLessThan(steady?.alpha ?? 0);
        expect(fading?.alpha ?? 0).toBeGreaterThan(0);
      }
    }
  });

  it("detects Star Gem discoveries & puzzle solves while ignoring area/battle transitions", () => {
    const { world, fixtures } = loadContent();
    const baseFixture = fixtures["plaza"];
    expect(baseFixture).toBeDefined();
    if (baseFixture === undefined) return;
    const base = createState(world, baseFixture);

    // No change -> null.
    expect(overworldCelebrationBurstForTick(world, base, base)).toBeNull();

    // Any of Grandpa Barnaby's 7 Star Gems flipping true -> "gem-found".
    for (const gemVar of STAR_GEM_VARIABLES) {
      const nextGem: State = { ...base, ink: withInkFlag(base.ink, gemVar, true) };
      expect(overworldCelebrationBurstForTick(world, base, nextGem)).toBe("gem-found");
      // Already owned -> null.
      expect(overworldCelebrationBurstForTick(world, nextGem, nextGem)).toBeNull();
    }

    // New spatial puzzle solved -> "puzzle-solve".
    const solvedOne: State = { ...base, puzzles: { "lane-sunberry-cache": true } };
    expect(overworldCelebrationBurstForTick(world, base, solvedOne)).toBe("puzzle-solve");
    expect(overworldCelebrationBurstForTick(world, solvedOne, solvedOne)).toBeNull();
    const solvedTwo: State = {
      ...solvedOne,
      puzzles: { "lane-sunberry-cache": true, "gym-supply-puzzle": true },
    };
    expect(overworldCelebrationBurstForTick(world, solvedOne, solvedTwo)).toBe("puzzle-solve");

    // Area transition suppresses spurious celebration bursts (e.g. save load / door swap).
    const otherArea: State = { ...solvedOne, area: "lane" };
    expect(overworldCelebrationBurstForTick(world, base, otherArea)).toBeNull();

    // Entering, in, or exiting a battle suppresses overworld celebration bursts.
    const frog = world.critters["frog"];
    expect(frog).toBeDefined();
    if (frog === undefined) return;
    const inBattle: State = {
      ...solvedOne,
      battle: startBattle(world, base, frog),
      ink: withInkFlag(base.ink, STAR_GEM_VARIABLES[0], true),
    };
    const exitedBattle: State = { ...inBattle, battle: null };
    expect(overworldCelebrationBurstForTick(world, base, inBattle)).toBeNull();
    expect(overworldCelebrationBurstForTick(world, inBattle, inBattle)).toBeNull();
    expect(overworldCelebrationBurstForTick(world, inBattle, exitedBattle)).toBeNull();
  });

  it("preserves zero-Pixi/DOM purity, zero any/as, 100-col lint & global <=510-line gate", () => {
    const vfxSrc = readFileSync("src/render/overworld-heal-vfx.ts", "utf8");
    expect(vfxSrc).not.toMatch(/\bpixi\.js\b/);
    expect(vfxSrc).not.toMatch(/\bdocument\b|\bwindow\b|\bperformance\b|\bMath\.random\b/);

    expect(lineCount("src/render/overworld-heal-vfx.ts")).toBeLessThan(265);
    expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);
    expect(lineCount("src/main.ts")).toBeLessThanOrEqual(508);

    const touched = [
      "src/render/overworld-heal-vfx.ts",
      "src/shell/tick-effects.ts",
      "src/main.ts",
    ];
    for (const file of touched) {
      const raw = readFileSync(file, "utf8");
      const codeOnly = raw
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
        .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
      expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
        /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
      );
      for (const [idx, line] of raw.split("\n").entries()) {
        expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
      }
    }

    for (const file of listTsFiles("src")) {
      if (file === "src/core/types.ts") continue;
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 510 lines (got ${lines})`).toBeLessThanOrEqual(510);
    }
  });
});
