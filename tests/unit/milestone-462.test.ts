import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, type State } from "../../src/core";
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
import { resetPushablePointForTick } from "../../src/shell/tick-effects";
import { buildTitleContinueMeta } from "../../src/shell/title-flow";
import { buildTitleContinueMeta as buildFromState } from "../../src/shell/title-state";
import {
  formatTitleMasteryLabel,
  titlePartyCastIds,
} from "../../src/ui/title-continue-meta";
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

function extractKeyframeBlock(css: string, name: string): string | null {
  const match = new RegExp(`@keyframes\\s+${name}\\s*\\{`).exec(css);
  if (match === null) return null;
  let depth = 0;
  for (let i = match.index; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(match.index, i + 1);
    }
  }
  return null;
}

const { world: CONTENT_WORLD, fixtures: CONTENT_FIXTURES } = loadContent();

describe(
  "Milestone 462: Title Screen Continue Party Medallions & Valley Mastery Ribbon + " +
    "Overworld Pushable-Reset Rewind Sparkle Burst VFX",
  () => {
    it("canonicalizes titlePartyCastIds, formats mastery labels & projects Continue meta", () => {
      expect(buildTitleContinueMeta).toBe(buildFromState);

      // Canonical order & deduplication with Fae always first.
      expect(titlePartyCastIds([])).toEqual(["fae"]);
      expect(titlePartyCastIds(["fae"])).toEqual(["fae"]);
      expect(titlePartyCastIds(["maddie"])).toEqual(["fae", "maddie"]);
      expect(titlePartyCastIds(["jordan", "sue", "maddie", "fae", "sue", "unknown"])).toEqual([
        "fae", "maddie", "sue", "jordan",
      ]);

      // Valley Mastery label formatting.
      expect(formatTitleMasteryLabel(0, false)).toBe("0% Valley");
      expect(formatTitleMasteryLabel(42.4, false)).toBe("42% Valley");
      expect(formatTitleMasteryLabel(100, true)).toBe("★ 100% Valley");
      expect(formatTitleMasteryLabel(120, false)).toBe("100% Valley");

      // Projects real level, mastery percent, slot, and canonical party cast IDs.
      const newGameFixture = CONTENT_FIXTURES["new-game"];
      const festivalFixture = CONTENT_FIXTURES.festival;
      if (newGameFixture === undefined || festivalFixture === undefined) {
        throw new Error("Missing new-game or festival fixture");
      }
      const freshState = createState(CONTENT_WORLD, newGameFixture);
      const freshMeta = buildTitleContinueMeta(CONTENT_WORLD, freshState, 2);
      expect(freshMeta.slot).toBe(2);
      expect(freshMeta.level).toBe(1);
      expect(freshMeta.percent).toBeGreaterThanOrEqual(0);
      expect(freshMeta.percent).toBeLessThan(100);
      expect(freshMeta.complete).toBe(false);
      expect(freshMeta.partyCastIds).toEqual(["fae", "maddie"]);

      const soloMeta = buildTitleContinueMeta(CONTENT_WORLD, { ...freshState, party: [] }, 3);
      expect(soloMeta.slot).toBe(3);
      expect(soloMeta.partyCastIds).toEqual(["fae"]);

      const lateState: State = {
        ...createState(CONTENT_WORLD, festivalFixture),
        xp: 1200,
      };
      const lateMeta = buildTitleContinueMeta(CONTENT_WORLD, lateState, 1);
      expect(lateMeta.slot).toBe(1);
      expect(lateMeta.level).toBeGreaterThanOrEqual(5);
      expect(lateMeta.percent).toBeGreaterThan(0);
      expect(lateMeta.partyCastIds).toEqual(["fae", "maddie", "sue", "jordan"]);
    });

    it("emits 7-sprite aqua-gold puzzle-reset burst within pool & Reduced Motion parity", () => {
      expect(isToolBurstKind("puzzle-reset")).toBe(true);
      expect(TOOL_BURST_TINTS["puzzle-reset"]).toEqual([
        0x8be2f7, 0xffe478, 0xd4f7ff, 0x9be8be,
      ]);
      expect(HEAL_BURST_TINTS["puzzle-reset"]).toEqual(TOOL_BURST_TINTS["puzzle-reset"]);

      const anchor = { x: 740, y: 965 };
      const out: ReturnType<typeof computeOverworldHealBurst> = [];
      emitToolBurst(out, anchor, 6, "puzzle-reset", false);
      expect(out.length).toBe(7);
      expect(out.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
      expect(out.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
      expect(out.filter((p) => p.sprite === "energyRing")).toHaveLength(2);
      expect(out.filter((p) => p.sprite === "sparkle")).toHaveLength(4);
      for (const p of out) {
        expect(TOOL_BURST_TINTS["puzzle-reset"]).toContain(p.tint);
        expect(p.alpha).toBeGreaterThan(0);
      }

      // Delegates identically through computeOverworldHealBurst & clears outside [0, 32).
      expect(computeOverworldHealBurst([anchor], 6, "puzzle-reset", false)).toEqual(out);
      expect(computeOverworldHealBurst([anchor], -1, "puzzle-reset", false)).toEqual([]);
      expect(computeOverworldHealBurst([anchor], TOOL_BURST_TICKS, "puzzle-reset", false)).toEqual(
        [],
      );
      expect(computeOverworldHealBurst([anchor], Number.NaN, "puzzle-reset", false)).toEqual([]);

      // Strict Reduced Motion parity: rotation === 0 and tick-invariant x/y/scale.
      const rmA = computeOverworldHealBurst([anchor], 4, "puzzle-reset", true);
      const rmB = computeOverworldHealBurst([anchor], 18, "puzzle-reset", true);
      expect(rmA).toHaveLength(7);
      expect(rmB).toHaveLength(7);
      for (let i = 0; i < rmA.length; i += 1) {
        expect(rmA[i]?.rotation).toBe(0);
        expect(rmB[i]?.rotation).toBe(0);
        expect(rmA[i]?.x).toBe(rmB[i]?.x);
        expect(rmA[i]?.y).toBe(rmB[i]?.y);
        expect(rmA[i]?.scale).toBe(rmB[i]?.scale);
      }
    });

    it("detects reset pushable home point cleanly and ignores normal moves or area swaps", () => {
      const cavernArea = CONTENT_WORLD.areas["cavern-resonance"];
      const boulder = cavernArea?.puzzles?.pushables?.find((p) => p.id === "resonance-boulder-2");
      if (cavernArea === undefined || boulder === undefined) {
        throw new Error("Missing cavern-resonance resonance-boulder-2");
      }

      const fixture = CONTENT_FIXTURES.cavern;
      if (fixture === undefined) throw new Error("Missing cavern fixture");
      const base: State = {
        ...createState(CONTENT_WORLD, fixture),
        area: "cavern-resonance",
        player: { x: 1210, y: 997 },
      };

      const displaced: State = {
        ...base,
        puzzleArea: { pushables: { "resonance-boulder-2": { x: 1245, y: 997 } } },
      };
      const movedMore: State = {
        ...base,
        puzzleArea: { pushables: { "resonance-boulder-2": { x: 1250, y: 997 } } },
      };
      const resetState: State = { ...base, puzzleArea: undefined };

      // Normal movement without reset returns null.
      expect(resetPushablePointForTick(CONTENT_WORLD, displaced, movedMore)).toBeNull();
      expect(resetPushablePointForTick(CONTENT_WORLD, base, displaced)).toBeNull();

      // Reset returns exact home coordinates of resonance-boulder-2.
      expect(resetPushablePointForTick(CONTENT_WORLD, displaced, resetState)).toEqual({
        x: boulder.x,
        y: boulder.y,
      });

      // Fallback to next.player when an unknown pushable ID resets.
      const unknownPrev: State = {
        ...base,
        puzzleArea: { pushables: { "mystery-crate": { x: 100, y: 100 } } },
      };
      expect(resetPushablePointForTick(CONTENT_WORLD, unknownPrev, resetState)).toEqual({
        x: resetState.player.x,
        y: resetState.player.y,
      });

      // Area change suppresses puzzle-reset burst.
      const swappedArea: State = { ...resetState, area: "plaza" };
      expect(resetPushablePointForTick(CONTENT_WORLD, displaced, swappedArea)).toBeNull();
    });

    it("enforces purity, chunk routing, ARIA 1.2, CSS a11y, zero casts & <=400-line gate", () => {
      const toolSrc = readFileSync("src/render/overworld-tool-vfx.ts", "utf8");
      expect(toolSrc).not.toMatch(/\b(pixi|PIXI|document|window|HTMLElement)\b/);
      expect(routeModule("/repo/src/render/overworld-tool-vfx.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/ui/title-continue-meta.ts")).toBe("ui-overlays");

      // Zero circular imports in src/ui/title-continue-meta.ts.
      const metaSrc = readFileSync("src/ui/title-continue-meta.ts", "utf8");
      expect(metaSrc).not.toMatch(/from\s+["']\.\.\/(shell|core|render)/);
      expect(metaSrc).toContain('setAttribute(portraitsHost, "aria-hidden", "true")');
      expect(metaSrc).toContain('setAttribute(pills, "role", "list")');
      expect(metaSrc).toContain('setAttribute(slotPill, "role", "listitem")');
      expect(metaSrc).toContain('setAttribute(levelPill, "role", "listitem")');
      expect(metaSrc).toContain('setAttribute(masteryPill, "role", "listitem")');
      expect(metaSrc).toContain("createPortraitMedallionStack(meta.partyCastIds");
      expect(metaSrc).toContain("preloadPortraitMedallions()");

      // CSS a11y: hover guarded, #6b9e56 focus-visible, non-shrinking keyframes, dual RM.
      const metaCss = readFileSync("src/ui/title-continue-meta.css", "utf8");
      expect(metaCss).toContain(".title-continue-meta[hidden] { display: none; }");
      expect(metaCss).toContain("@media (hover: hover) and (pointer: fine)");
      expect(metaCss).toContain("outline: 3px solid #6b9e56;");
      expect(metaCss).toContain("-webkit-touch-callout: none;");
      expect(metaCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(metaCss).toContain(':root[data-reduced-motion="on"] .title-continue-meta');
      const kf = extractKeyframeBlock(metaCss, "title-continue-meta-in");
      expect(kf).not.toBeNull();
      expect(kf ?? "").not.toMatch(/\bscale\s*\(/i);
      expect(kf ?? "").toMatch(/\btranslateY\(/i);
      expect(kf ?? "").toMatch(/\bopacity\s*:/i);

      // Line budgets & untouched overworld-heal-vfx.ts < 265.
      expect(lineCount("src/ui/title-continue-meta.ts")).toBeLessThan(95);
      expect(lineCount("src/ui/title-continue-meta.css")).toBeLessThan(95);
      expect(lineCount("src/ui/title.ts")).toBeLessThanOrEqual(400);
      expect(lineCount("src/shell/title-state.ts")).toBeLessThan(140);
      expect(lineCount("src/shell/title-flow.ts")).toBeLessThan(335);
      expect(lineCount("src/render/overworld-tool-vfx.ts")).toBeLessThan(105);
      expect(lineCount("src/render/overworld-heal-vfx.ts")).toBeLessThan(265);
      expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);

      // Zero any / non-const as casts & <= 100 cols across touched TS files.
      const touched = [
        "src/ui/title-continue-meta.ts",
        "src/ui/title.ts",
        "src/shell/title-state.ts",
        "src/shell/title-flow.ts",
        "src/render/overworld-tool-vfx.ts",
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

      // 100% global <= 400-line src/ gate for all non-types.ts files.
      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        expect(lineCount(file), `${file} exceeds 400 lines`).toBeLessThanOrEqual(400);
      }
    });
  },
);
