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
} from "../../src/render/overworld-tool-vfx";
import { overworldCelebrationBurstForTick } from "../../src/shell/tick-effects";
import { photoStampPreviewVisible } from "../../src/ui/photo-stamp-preview";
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
  "Milestone 452: Photo Mode Live Corner Stamp Preview & Overworld Rainbow Lasso Snap Burst VFX",
  () => {
    it("gates photoStampPreviewVisible strictly to Photo Mode with non-none stamps", () => {
      for (const stamp of ["none", "clover", "paw", "star", "music"] as const) {
        expect(photoStampPreviewVisible(false, stamp)).toBe(false);
      }
      expect(photoStampPreviewVisible(true, "none")).toBe(false);
      for (const stamp of ["clover", "paw", "star", "music"] as const) {
        expect(photoStampPreviewVisible(true, stamp)).toBe(true);
      }
    });

    it("evaluates lasso-snap rainbow burst cleanly with 7 sprites & strict RM parity", () => {
      expect(isToolBurstKind("lasso-snap")).toBe(true);
      expect(TOOL_BURST_TINTS["lasso-snap"]).toEqual([
        0xff9ec4, 0xffe478, 0x9be8be, 0x8be2f7, 0xd4b6fa,
      ]);
      expect(HEAL_BURST_TINTS["lasso-snap"]).toEqual(TOOL_BURST_TINTS["lasso-snap"]);

      expect(computeOverworldHealBurst([ORIGIN], -1, "lasso-snap", false)).toEqual([]);
      expect(computeOverworldHealBurst([ORIGIN], TOOL_BURST_TICKS, "lasso-snap", false)).toEqual(
        [],
      );
      expect(computeOverworldHealBurst([ORIGIN], Number.NaN, "lasso-snap", false)).toEqual([]);
      expect(computeOverworldHealBurst([], 4, "lasso-snap", false)).toEqual([]);

      const direct: ReturnType<typeof computeOverworldHealBurst> = [];
      emitToolBurst(direct, ORIGIN, 6, "lasso-snap", false);
      const viaHeal = computeOverworldHealBurst([ORIGIN], 6, "lasso-snap", false);
      expect(viaHeal).toEqual(direct);
      expect(viaHeal.length).toBe(7);
      expect(viaHeal.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
      expect(viaHeal[0]?.sprite).toBe("softGlow");
      expect(viaHeal[1]?.sprite).toBe("energyRing");
      expect(viaHeal[1]?.tint).toBe(0xff9ec4);
      const sparkles = viaHeal.slice(2);
      expect(sparkles.every((p) => p.sprite === "sparkle")).toBe(true);
      expect(new Set(sparkles.map((p) => p.tint)).size).toBe(5);
      for (const p of viaHeal) {
        expect(TOOL_BURST_TINTS["lasso-snap"]).toContain(p.tint);
        expect(p.alpha).toBeGreaterThan(0);
      }

      const mid = computeOverworldHealBurst([ORIGIN], 12, "lasso-snap", false);
      const tail = computeOverworldHealBurst([ORIGIN], TOOL_BURST_TICKS - 1, "lasso-snap", false);
      expect(tail[0]?.alpha ?? 1).toBeLessThan(mid[0]?.alpha ?? 0);

      // Strict Reduced-Motion parity: rotation === 0 & static coordinates across ticks.
      const rm0 = computeOverworldHealBurst([ORIGIN], 0, "lasso-snap", true);
      const rm14 = computeOverworldHealBurst([ORIGIN], 14, "lasso-snap", true);
      expect(rm0.length).toBe(7);
      expect(rm14).toEqual(rm0);
      for (const p of rm0) {
        expect(p.rotation).toBe(0);
        expect(TOOL_BURST_TINTS["lasso-snap"]).toContain(p.tint);
      }
    });

    it("detects overworld lasso-snap burst cleanly on tick === 0 start without false fires", () => {
      const { world, fixtures } = loadContent();
      const baseFixture = fixtures["woods"];
      expect(baseFixture).toBeDefined();
      if (baseFixture === undefined) return;
      const base = createState(world, baseFixture);
      const idle: State = { ...base, lantern: false, dialogue: null, puzzleArea: undefined };
      const arc0 = {
        from: { x: 200, y: 200 },
        to: { x: 260, y: 200 },
        tick: 0,
        duration: 18,
        kind: "miss" as const,
      };
      const cast0: State = { ...idle, puzzleArea: { lasso: arc0 } };
      const cast1: State = { ...idle, puzzleArea: { lasso: { ...arc0, tick: 1 } } };

      // Fresh lasso cast (undefined -> tick 0, or tick 1 -> tick 0) fires "lasso-snap".
      expect(overworldCelebrationBurstForTick(world, idle, cast0)).toBe("lasso-snap");
      expect(overworldCelebrationBurstForTick(world, cast1, cast0)).toBe("lasso-snap");

      // Steady tick 0 or advancing arc tick 0 -> 1 returns null.
      expect(overworldCelebrationBurstForTick(world, cast0, cast0)).toBeNull();
      expect(overworldCelebrationBurstForTick(world, cast0, cast1)).toBeNull();

      // Simultaneous puzzle solve still wins over lasso-snap.
      const solved: State = { ...cast0, puzzles: { ...cast0.puzzles, demo_gate: true } };
      expect(overworldCelebrationBurstForTick(world, idle, solved)).toBe("puzzle-solve");

      // Area change or battle entry suppresses lasso-snap.
      const otherArea: State = { ...cast0, area: "plaza" };
      expect(overworldCelebrationBurstForTick(world, idle, otherArea)).toBeNull();
      const frog = world.critters["frog"];
      expect(frog).toBeDefined();
      if (frog === undefined) return;
      const inBattle: State = { ...cast0, battle: startBattle(world, idle, frog) };
      expect(overworldCelebrationBurstForTick(world, idle, inBattle)).toBeNull();
    });

    it("enforces purity, chunk routing, ARIA/CSS a11y, lint & global <= 410-line src/ gate", () => {
      const toolVfxSrc = readFileSync("src/render/overworld-tool-vfx.ts", "utf8");
      expect(toolVfxSrc).not.toMatch(/\bpixi\.js\b/);
      expect(toolVfxSrc).not.toMatch(/\b(document|window|HTMLElement|performance|Math\.random)\b/);
      expect(toolVfxSrc).not.toMatch(/from\s+["']\.\/overworld-heal-vfx["']/);

      const previewSrc = readFileSync("src/ui/photo-stamp-preview.ts", "utf8");
      expect(previewSrc).toContain('import "./photo-stamp-preview.css";');
      expect(previewSrc).toContain('setAttribute(root, "role", "status")');
      expect(previewSrc).toContain('setAttribute(root, "aria-live", "polite")');
      expect(previewSrc).toContain('setAttribute(root, "aria-atomic", "true")');
      expect(previewSrc).toContain('setAttribute(canvas, "aria-hidden", "true")');
      expect(previewSrc).toContain("drawPostcardCornerStamp(");
      expect(previewSrc).toContain("subscribePostcardStamp(");

      const previewCss = readFileSync("src/ui/photo-stamp-preview.css", "utf8");
      expect(previewCss).toContain(':root[data-photo="off"] .photo-stamp-preview');
      expect(previewCss).toContain("pointer-events: none;");
      expect(previewCss).toContain(".photo-stamp-preview:focus-visible");
      expect(previewCss).toContain("outline: 3px solid #6b9e56;");
      expect(previewCss).toContain("outline-offset: 2px;");
      expect(previewCss).not.toMatch(/:hover\b/);
      expect(previewCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(previewCss).toContain(':root[data-reduced-motion="on"]');
      expect(previewCss).toContain("-webkit-touch-callout: none;");
      expect(previewCss).not.toMatch(/\bscale\s*\(/i);

      expect(routeModule("/repo/src/render/overworld-tool-vfx.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/ui/photo-stamp-preview.ts")).toBe("ui-overlays");

      expect(lineCount("src/ui/photo-stamp-preview.ts")).toBeLessThan(105);
      expect(lineCount("src/ui/photo-stamp-preview.css")).toBeLessThan(85);
      expect(lineCount("src/shell/photo-flow.ts")).toBeLessThan(130);
      expect(lineCount("src/render/overworld-tool-vfx.ts")).toBeLessThan(105);
      expect(lineCount("src/render/overworld-heal-vfx.ts")).toBeLessThan(265);
      expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);

      const touched = [
        "src/ui/photo-stamp-preview.ts",
        "src/shell/photo-flow.ts",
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

      // Historic 100% global <= 410-line src/ gate for all non-types.ts files.
      for (const file of listTsFiles("src")) {
        if (file.endsWith("/types.ts")) continue;
        expect(lineCount(file), `${file} exceeds 410 lines`).toBeLessThanOrEqual(410);
      }
    });
  },
);
