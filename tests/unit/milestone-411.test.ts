import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, STAR_GEM_VARIABLES, type Event, type State } from "../../src/core";
import { startBattle } from "../../src/core/battle-resolve";
import { COZY_WEATHER_MODES } from "../../src/core/weather";
import {
  computeOverworldHealBurst,
  HEAL_BURST_TINTS,
  OVERWORLD_HEAL_BURST_POOL_SIZE,
  OVERWORLD_HEAL_BURST_TICKS,
} from "../../src/render/overworld-heal-vfx";
import { overworldCelebrationBurstForTick } from "../../src/shell/tick-effects";
import * as JournalWeather from "../../src/ui/journal-weather";
import * as JournalWeatherArt from "../../src/ui/journal-weather-art";
import { chunkGroups } from "../../vite.config";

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

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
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

const SAMPLE_PARTY = [
  { x: 690, y: 640 },
  { x: 642, y: 652 },
  { x: 738, y: 654 },
  { x: 604, y: 668 },
  { x: 780, y: 670 },
] as const;

describe(
  "Milestone 409: Overworld Level-Up Burst VFX & Valley Sky Almanac Party Play + 1-6 Keycaps",
  () => {
    it("evaluates level-up golden burst across 1..5 anchors with strict Reduced-Motion parity",
      () => {
        expect(HEAL_BURST_TINTS["level-up"]).toEqual([
          0xffe878, 0xffc668, 0xffa8c8, 0x9be8be, 0x9fd8ff,
        ]);

        // Returns 0 particles outside [0, 48), for NaN, or with empty anchors.
        expect(computeOverworldHealBurst(SAMPLE_PARTY, -1, "level-up")).toEqual([]);
        expect(
          computeOverworldHealBurst(SAMPLE_PARTY, OVERWORLD_HEAL_BURST_TICKS, "level-up"),
        ).toEqual([]);
        expect(computeOverworldHealBurst(SAMPLE_PARTY, Number.NaN, "level-up")).toEqual([]);
        expect(computeOverworldHealBurst([], 12, "level-up")).toEqual([]);
        expect(computeOverworldHealBurst(SAMPLE_PARTY, -1, "level-up", true)).toEqual([]);
        expect(
          computeOverworldHealBurst(SAMPLE_PARTY, OVERWORLD_HEAL_BURST_TICKS, "level-up", true),
        ).toEqual([]);

        // Fae: 9 sprites (1 softGlow + 2 energyRings + 4 sparkles + 2 hearts);
        // each companion (up to 3): 6 sprites -> [9, 15, 21, 27, 27] <= 32.
        const expectedCounts = [9, 15, 21, 27, 27] as const;
        for (let count = 1; count <= 5; count += 1) {
          const particles = computeOverworldHealBurst(
            SAMPLE_PARTY.slice(0, count),
            12,
            "level-up",
          );
          expect(particles).toHaveLength(expectedCounts[count - 1] ?? 27);
          expect(particles.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
          const capped = Math.min(4, count);
          expect(particles.filter((p) => p.sprite === "softGlow")).toHaveLength(capped);
          expect(particles.filter((p) => p.sprite === "energyRing")).toHaveLength(capped + 1);
          expect(particles.filter((p) => p.sprite === "sparkle")).toHaveLength(
            4 + (capped - 1) * 3,
          );
          expect(particles.filter((p) => p.sprite === "heart")).toHaveLength(2 + (capped - 1));
          for (const p of particles) {
            expect(HEAL_BURST_TINTS["level-up"]).toContain(p.tint);
            expect(p.alpha).toBeGreaterThan(0);
            expect(p.scale).toBeGreaterThan(0);
          }
        }

        // Fae's dual energyRings carry distinct sunlit-gold tints.
        const soloRings = computeOverworldHealBurst([SAMPLE_PARTY[0]], 12, "level-up").filter(
          (p) => p.sprite === "energyRing",
        );
        expect(soloRings.map((r) => r.tint)).toEqual([0xffe878, 0xffc668]);

        // Smooth fade-out over final ticks & strict Reduced-Motion static parity.
        const mid = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 20, "level-up");
        const fadeStart = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 36, "level-up");
        const fadeEnd = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 47, "level-up");
        expect(fadeStart).toHaveLength(mid.length);
        expect(fadeEnd).toHaveLength(mid.length);
        for (let i = 0; i < mid.length; i += 1) {
          expect(fadeStart[i]?.alpha ?? 1).toBeLessThan(mid[i]?.alpha ?? 0);
          expect(fadeEnd[i]?.alpha ?? 1).toBeLessThan(fadeStart[i]?.alpha ?? 0);
          expect(fadeEnd[i]?.alpha ?? 0).toBeGreaterThan(0);
        }

        const t0 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 0, "level-up", true);
        const t12 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 12, "level-up", true);
        const t30 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 30, "level-up", true);
        const t44 = computeOverworldHealBurst(SAMPLE_PARTY.slice(0, 4), 44, "level-up", true);
        expect(t0).toHaveLength(27);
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
      },
    );

    it("detects overworld level-up bursts on battle exit or quest XP while guarding in-battle",
      () => {
        const { world, fixtures } = loadContent();
        const baseFixture = fixtures["plaza"];
        expect(baseFixture).toBeDefined();
        if (baseFixture === undefined) return;
        const base = createState(world, baseFixture);
        const frog = world.critters["frog"];
        expect(frog).toBeDefined();
        if (frog === undefined) return;
        const inBattle: State = { ...base, battle: startBattle(world, base, frog) };

        const levelUpEvent: readonly Event[] = [
          {
            type: "level-up",
            member: "fae",
            from: 1,
            to: 2,
            deltas: { power: 2, magic: 1, life: 1, guard: 0 },
          },
        ];

        // Battle win returning to overworld with level-up event -> "level-up".
        expect(overworldCelebrationBurstForTick(world, inBattle, base, levelUpEvent)).toBe(
          "level-up",
        );
        // Quest XP level-up directly in overworld -> "level-up".
        expect(overworldCelebrationBurstForTick(world, base, base, levelUpEvent)).toBe("level-up");
        // Still inside battle -> null.
        expect(
          overworldCelebrationBurstForTick(world, inBattle, inBattle, levelUpEvent),
        ).toBeNull();
        expect(
          overworldCelebrationBurstForTick(world, base, inBattle, levelUpEvent),
        ).toBeNull();

        // Preserves gem-found and puzzle-solve with and without events arg.
        const gemState: State = {
          ...base,
          ink: withInkFlag(base.ink, STAR_GEM_VARIABLES[0], true),
        };
        expect(overworldCelebrationBurstForTick(world, base, gemState, [])).toBe("gem-found");
        const puzzleState: State = { ...base, puzzles: { "lane-sunberry-cache": true } };
        expect(overworldCelebrationBurstForTick(world, base, puzzleState, [])).toBe("puzzle-solve");
      },
    );

    it("provides distinct Party Play forecasts, === re-exports, zero cycles, a11y & line gates",
      () => {
        // Distinct, truthful, non-empty companion play copy across all 6 COZY_WEATHER_MODES.
        const notes = COZY_WEATHER_MODES.map((mode) =>
          JournalWeather.weatherCompanionPlayNote(mode),
        );
        expect(notes).toHaveLength(6);
        expect(new Set(notes).size).toBe(6);
        for (const note of notes) expect(note.length).toBeGreaterThan(20);
        expect(JournalWeather.weatherCompanionPlayNote("clear")).toBe(
          "Fae & friends stroll calmly (try an active sky for playful reactions!).",
        );
        expect(JournalWeather.weatherCompanionPlayNote("auto")).toBe(
          "Maddie, Sue & Jordan play with petals, rain, snow & fireflies outdoors!",
        );
        expect(JournalWeather.weatherCompanionPlayNote("sunshower")).toBe(
          "Sue & friends splash and puddle-tap with aqua raindrop sparkles!",
        );
        expect(JournalWeather.weatherCompanionPlayNote("breeze-petals")).toBe(
          "Maddie & friends swat floating cherry petals with pink sparkles!",
        );
        expect(JournalWeather.weatherCompanionPlayNote("snow-flurry")).toBe(
          "Jordan & friends hop to catch alpine snowflakes with ice-blue glints!",
        );
        expect(JournalWeather.weatherCompanionPlayNote("twilight-fireflies")).toBe(
          "Maddie & friends pounce after golden fireflies with starlight glints!",
        );

        // Reference-identical === re-exports between journal-weather.ts & journal-weather-art.ts.
        expect(JournalWeather.weatherEmblemMarkup).toBe(JournalWeatherArt.weatherEmblemMarkup);
        expect(JournalWeather.createWeatherEmblem).toBe(JournalWeatherArt.createWeatherEmblem);
        expect(JournalWeather.weatherBattleForecastNote).toBe(
          JournalWeatherArt.weatherBattleForecastNote,
        );
        expect(JournalWeather.weatherCompanionPlayNote).toBe(
          JournalWeatherArt.weatherCompanionPlayNote,
        );

        // Zero <text> SVG nodes & zero-cycle chunk routing into ui-journal-modals.
        for (const mode of COZY_WEATHER_MODES) {
          expect(JournalWeatherArt.weatherEmblemMarkup(mode).toLowerCase()).not.toContain("<text");
        }
        const artSrc = readFileSync("src/ui/journal-weather-art.ts", "utf8");
        expect(artSrc).not.toMatch(/from\s+["']\.\/journal-weather["']/);
        expect(artSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "").toLowerCase()).not.toContain(
          "<text",
        );
        expect(routeModule("/repo/src/ui/journal-weather-art.ts")).toBe("ui-journal-modals");
        expect(routeModule("/repo/src/ui/journal-weather.ts")).toBe("ui-journal-modals");

        // ARIA 1.2, desktop keycaps hidden on touch, zero-sticky-hover, #6b9e56, Reduced Motion.
        const weatherSrc = readFileSync("src/ui/journal-weather.ts", "utf8");
        expect(weatherSrc).toContain('makeEffectRow(effectsCard, "Party Play")');
        expect(weatherSrc).toContain("weatherCompanionPlayNote(active)");
        expect(weatherSrc).toContain('"journal-weather-key"');
        expect(weatherSrc).toContain('setAttribute(keycap, "aria-hidden", "true")');
        expect(weatherSrc).toContain('setAttribute(card, "role", "dialog")');
        expect(weatherSrc).toContain('setAttribute(grid, "role", "group")');

        const weatherCss = readFileSync("src/ui/journal-weather.css", "utf8");
        expect(weatherCss).toContain(".journal-weather-key");
        expect(weatherCss).toContain(':root[data-touch="on"] .journal-weather-key');
        expect(weatherCss).toContain("@media (hover: hover) and (pointer: fine)");
        expect(weatherCss).toContain("#6b9e56");
        expect(weatherCss).toContain("@media (prefers-reduced-motion: reduce)");
        expect(weatherCss).toContain(':root[data-reduced-motion="on"]');
        expect(weatherCss).toContain("-webkit-touch-callout: none");

        // Strict line budgets, <= 100 cols, zero any/non-const as, and global <= 450 gate.
        expect(readFileSync("src/ui/journal-weather.ts", "utf8").split("\n").length).toBeLessThan(
          260,
        );
        expect(lineCount("src/ui/journal-weather-art.ts")).toBeLessThan(125);
        expect(lineCount("src/render/overworld-heal-vfx.ts")).toBeLessThan(265);
        expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);

        for (const file of [
          "src/render/overworld-heal-vfx.ts",
          "src/shell/tick-effects.ts",
          "src/ui/journal-weather-art.ts",
          "src/ui/journal-weather.ts",
        ]) {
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

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 450 lines (got ${lines})`).toBeLessThanOrEqual(450);
        }
      },
    );
  },
);
