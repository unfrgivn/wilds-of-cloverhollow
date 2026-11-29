import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, startBattle, type State } from "../../src/core";
import {
  computeOverworldHealBurst,
  HEAL_BURST_TINTS,
  OVERWORLD_HEAL_BURST_POOL_SIZE,
  TOOL_BURST_TINTS,
} from "../../src/render/overworld-heal-vfx";
import {
  emitToolBurst,
  isToolBurstKind,
  TOOL_BURST_TICKS,
  type OverworldToolBurstKind,
} from "../../src/render/overworld-tool-vfx";
import { projectBattleWeather } from "../../src/shell/battle-loadout";
import { overworldCelebrationBurstForTick } from "../../src/shell/tick-effects";
import { stripComments } from "../../tools/purity";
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

const ORIGIN = { x: 520, y: 420 };

describe(
  "Milestone 449: Live Battle Sky Resonance Tactical Pill & Overworld Tool Activation Bursts",
  () => {
    it("projects BattleWeatherPillView cleanly across all 4 active skies, clear & indoors", () => {
      // Strictly null on clear skies & all indoor rooms.
      expect(projectBattleWeather("plaza", 0, "clear")).toBeNull();
      expect(projectBattleWeather("woods", 120, "clear")).toBeNull();
      for (const indoor of ["bedroom", "gym", "cafe"] as const) {
        expect(projectBattleWeather(indoor, 0, "sunshower")).toBeNull();
        expect(projectBattleWeather(indoor, 0, "breeze-petals")).toBeNull();
        expect(projectBattleWeather(indoor, 0, "snow-flurry")).toBeNull();
        expect(projectBattleWeather(indoor, 0, "twilight-fireflies")).toBeNull();
      }

      // All 4 active outdoor skies project positive bonus + exact capitalized feelings.
      expect(projectBattleWeather("plaza", 0, "sunshower")).toEqual({
        kind: "sunshower",
        label: "Rainbow Sunshower",
        bonus: 2,
        feelingsLabel: "Curious/Hungry",
        summary: "+2 Curious/Hungry",
      });
      expect(projectBattleWeather("plaza", 0, "breeze-petals")).toEqual({
        kind: "breeze-petals",
        label: "Blossom Breeze",
        bonus: 2,
        feelingsLabel: "Zoomy/Bored",
        summary: "+2 Zoomy/Bored",
      });
      expect(projectBattleWeather("plaza", 0, "snow-flurry")).toEqual({
        kind: "snow-flurry",
        label: "Snow Flurry",
        bonus: 2,
        feelingsLabel: "Grumpy/Hungry",
        summary: "+2 Grumpy/Hungry",
      });
      expect(projectBattleWeather("pass", 0, "snow-flurry")?.bonus).toBe(2);
      expect(projectBattleWeather("woods", 0, "twilight-fireflies")).toEqual({
        kind: "twilight-fireflies",
        label: "Twilight Fireflies",
        bonus: 2,
        feelingsLabel: "Curious/Grumpy",
        summary: "+2 Curious/Grumpy",
      });
    });

    it("evaluates lantern-on & flute-play watercolor bursts cleanly with strict RM parity", () => {
      const kinds: readonly OverworldToolBurstKind[] = ["lantern-on", "flute-play"];
      expect(isToolBurstKind("lantern-on")).toBe(true);
      expect(isToolBurstKind("flute-play")).toBe(true);
      expect(isToolBurstKind("rest-heal")).toBe(false);

      for (const kind of kinds) {
        expect(HEAL_BURST_TINTS[kind]).toEqual(TOOL_BURST_TINTS[kind]);
        expect(TOOL_BURST_TINTS[kind].length).toBeGreaterThanOrEqual(4);

        // Zero sprites outside [0, TOOL_BURST_TICKS).
        expect(computeOverworldHealBurst([ORIGIN], -1, kind, false)).toEqual([]);
        expect(computeOverworldHealBurst([ORIGIN], TOOL_BURST_TICKS, kind, false)).toEqual([]);
        expect(computeOverworldHealBurst([ORIGIN], Number.NaN, kind, false)).toEqual([]);
        expect(computeOverworldHealBurst([], 4, kind, false)).toEqual([]);

        // Active frame emits 7 sprites <= 32 pool, all tinted from palette.
        const direct: ReturnType<typeof computeOverworldHealBurst> = [];
        emitToolBurst(direct, ORIGIN, 6, kind, false);
        const viaHeal = computeOverworldHealBurst([ORIGIN], 6, kind, false);
        expect(viaHeal).toEqual(direct);
        expect(viaHeal.length).toBe(7);
        expect(viaHeal.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
        for (const p of viaHeal) {
          expect(TOOL_BURST_TINTS[kind]).toContain(p.tint);
          expect(p.alpha).toBeGreaterThan(0);
        }

        // Tail fades cleanly over final 8 ticks.
        const mid = computeOverworldHealBurst([ORIGIN], 12, kind, false);
        const tail = computeOverworldHealBurst([ORIGIN], TOOL_BURST_TICKS - 1, kind, false);
        expect(tail[0]?.alpha ?? 1).toBeLessThan(mid[0]?.alpha ?? 0);

        // Strict Reduced-Motion parity: rotation === 0 & static coordinates across ticks.
        const rm0 = computeOverworldHealBurst([ORIGIN], 0, kind, true);
        const rm14 = computeOverworldHealBurst([ORIGIN], 14, kind, true);
        expect(rm0.length).toBe(7);
        expect(rm14).toEqual(rm0);
        for (const p of rm0) {
          expect(p.rotation).toBe(0);
          expect(TOOL_BURST_TINTS[kind]).toContain(p.tint);
        }
      }
    });

    it("detects overworld lantern-on & flute-play bursts without false triggers", () => {
      const { world, fixtures } = loadContent();
      const baseFixture = fixtures["woods"];
      expect(baseFixture).toBeDefined();
      if (baseFixture === undefined) return;
      const base = createState(world, baseFixture);
      const off: State = { ...base, lantern: false, dialogue: null, puzzleArea: undefined };
      const on: State = { ...off, lantern: true };

      // Lantern toggle OFF -> ON fires "lantern-on"; steady ON or ON -> OFF returns null.
      expect(overworldCelebrationBurstForTick(world, off, on)).toBe("lantern-on");
      expect(overworldCelebrationBurstForTick(world, on, on)).toBeNull();
      expect(overworldCelebrationBurstForTick(world, on, off)).toBeNull();

      // Free-play overworld Harmony Flute dialogue fires "flute-play" once on fresh line.
      const fluteLine: State = {
        ...off,
        dialogue: {
          knot: "flute",
          speaker: "Fae",
          text: "Fae plays a little tune on her painted flute.",
          revealed: 1,
          choices: [],
          selected: 0,
          ended: false,
          sound: "flute",
        },
      };
      const fluteTick2: State = {
        ...fluteLine,
        dialogue: fluteLine.dialogue === null
          ? null
          : { ...fluteLine.dialogue, revealed: 10 },
      };
      expect(overworldCelebrationBurstForTick(world, off, fluteLine)).toBe("flute-play");
      expect(overworldCelebrationBurstForTick(world, fluteLine, fluteTick2)).toBeNull();

      // Shrine flute wheel open suppresses free-play burst.
      const wheelOpen: State = {
        ...fluteLine,
        puzzleArea: {
          fluteWheel: {
            bellId: "bell-1",
            entered: [],
            status: "listening",
            statusTicks: 0,
            noteSeq: 0,
          },
        },
      };
      expect(overworldCelebrationBurstForTick(world, off, wheelOpen)).toBeNull();

      // Normal dialogue & battle transitions suppress tool bursts.
      const normalTalk: State = {
        ...off,
        dialogue: {
          knot: "intro", speaker: "Fae", text: "Hi!", revealed: 3,
          choices: [], selected: 0, ended: false,
        },
      };
      expect(overworldCelebrationBurstForTick(world, off, normalTalk)).toBeNull();
      const frog = world.critters["frog"];
      expect(frog).toBeDefined();
      if (frog === undefined) return;
      const inBattle: State = { ...on, battle: startBattle(world, off, frog) };
      expect(overworldCelebrationBurstForTick(world, off, inBattle)).toBeNull();
    });

    it("enforces purity, chunk routing, ARIA/CSS a11y, lint & all line gates", () => {
      const toolVfxSrc = readFileSync("src/render/overworld-tool-vfx.ts", "utf8");
      expect(toolVfxSrc).not.toMatch(/\bpixi\.js\b/);
      expect(toolVfxSrc).not.toMatch(/\b(document|window|HTMLElement|performance|Math\.random)\b/);
      expect(toolVfxSrc).not.toMatch(/from\s+["']\.\/overworld-heal-vfx["']/);

      const pillSrc = readFileSync("src/ui/battle-weather-pill.ts", "utf8");
      expect(pillSrc).toContain('import "./battle-weather-pill.css";');
      expect(pillSrc).toContain('setAttribute(root, "role", "status")');
      expect(pillSrc).toContain('setAttribute(root, "aria-live", "polite")');
      expect(pillSrc).toContain('setAttribute(root, "aria-atomic", "true")');
      expect(pillSrc).toContain('setAttribute(iconSlot, "aria-hidden", "true")');

      const pillCss = readFileSync("src/ui/battle-weather-pill.css", "utf8");
      expect(pillCss).toContain(".battle-weather-pill[hidden]");
      expect(pillCss).toContain(".battle-weather-pill:focus-visible");
      expect(pillCss).toContain("outline: 3px solid #6b9e56;");
      expect(pillCss).toContain("outline-offset: 2px;");
      expect(pillCss).not.toMatch(/:hover\b/);
      expect(pillCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(pillCss).toContain(':root[data-reduced-motion="on"]');
      expect(pillCss).toContain("-webkit-touch-callout: none;");
      expect(pillCss).not.toMatch(/scale\(\s*0\.\d+/);

      expect(routeModule("/repo/src/render/overworld-tool-vfx.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/ui/battle-weather-pill.ts")).toBe("ui-overlays");

      expect(lineCount("src/shell/battle-loadout.ts")).toBeLessThan(75);
      expect(lineCount("src/shell/battle-view-model.ts")).toBeLessThan(270);
      expect(lineCount("src/ui/battle-weather-pill.ts")).toBeLessThan(80);
      expect(lineCount("src/ui/battle-weather-pill.css")).toBeLessThan(80);
      expect(lineCount("src/ui/battle.ts")).toBeLessThan(365);
      expect(lineCount("src/render/overworld-tool-vfx.ts")).toBeLessThan(105);
      expect(lineCount("src/render/overworld-heal-vfx.ts")).toBeLessThan(265);
      expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);

      const touched = [
        "src/shell/battle-loadout.ts",
        "src/shell/battle-view-model.ts",
        "src/ui/battle-weather-pill.ts",
        "src/ui/battle.ts",
        "src/render/overworld-tool-vfx.ts",
        "src/render/overworld-heal-vfx.ts",
        "src/shell/tick-effects.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = stripComments(raw)
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
          .replace(/\b(?:import|export)\b[^;]*/g, "");
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      // Global <= 415-line src/ gate for all non-types.ts files.
      for (const file of listTsFiles("src")) {
        if (file.endsWith("/types.ts")) continue;
        expect(lineCount(file), `${file} exceeds 415 lines`).toBeLessThanOrEqual(415);
      }
    });
  },
);
