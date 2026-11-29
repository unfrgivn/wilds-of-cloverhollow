import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CampaignActsSummary } from "../../src/core/campaign-acts";
import {
  AFFECTION_BURST_TICKS,
  AFFECTION_BURST_TINTS,
  emitAffectionBurst,
  isAffectionBurstKind,
  type OverworldAffectionKind,
  type OverworldHealParticle,
} from "../../src/render/overworld-affection-vfx";
import {
  computeOverworldHealBurst,
  HEAL_BURST_TINTS,
  OVERWORLD_HEAL_BURST_POOL_SIZE,
} from "../../src/render/overworld-heal-vfx";
import * as JournalChronicleActs from "../../src/ui/journal-chronicle-acts";
import * as JournalChronicleRibbon from "../../src/ui/journal-chronicle-ribbon";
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

function makeSummary(beatsDone: number, beatsTotal = 16): CampaignActsSummary {
  return {
    currentAct: beatsDone < 4 ? 1 : beatsDone < 8 ? 2 : beatsDone < 12 ? 3 : 4,
    beatsDone,
    beatsTotal,
    complete: beatsDone >= beatsTotal && beatsTotal > 0,
    acts: [],
  };
}

const AFFECTION_KINDS: readonly OverworldAffectionKind[] = [
  "maddie-pet",
  "sanctuary-pet",
  "pebble-skip",
];

describe(
  "Milestone 412: Living-World Affection VFX & Valley Chronicle Grand Campaign Progress Ribbon",
  () => {
    it("evaluates maddie-pet, sanctuary-pet & pebble-skip bursts with Reduced-Motion parity",
      () => {
        expect(AFFECTION_BURST_TINTS["maddie-pet"]).toEqual([
          0xff9ec4, 0xffd084, 0xffb8cf, 0xffe97a,
        ]);
        expect(AFFECTION_BURST_TINTS["sanctuary-pet"]).toEqual([
          0xffa8c8, 0x9be8be, 0xffe478, 0x9fd8ff, 0xd4b6fa,
        ]);
        expect(AFFECTION_BURST_TINTS["pebble-skip"]).toEqual([
          0x8be2f7, 0x9be8be, 0xd4f7ff, 0xffe97a,
        ]);

        const anchorA = { x: 420, y: 540 };
        const anchorB = { x: 560, y: 615 };
        const expectedSpriteMix: Record<
          OverworldAffectionKind,
          { total: number; softGlow: number; energyRing: number; heart: number; sparkle: number }
        > = {
          "maddie-pet": { total: 7, softGlow: 1, energyRing: 0, heart: 3, sparkle: 3 },
          "sanctuary-pet": { total: 9, softGlow: 1, energyRing: 1, heart: 3, sparkle: 4 },
          "pebble-skip": { total: 6, softGlow: 0, energyRing: 1, heart: 0, sparkle: 5 },
        };

        for (const kind of AFFECTION_KINDS) {
          expect(isAffectionBurstKind(kind)).toBe(true);
          expect(HEAL_BURST_TINTS[kind]).toEqual(AFFECTION_BURST_TINTS[kind]);

          // Zero particles outside [0, 38), for NaN, or with empty anchors.
          for (const badTick of [-1, AFFECTION_BURST_TICKS, 47, Number.NaN]) {
            const direct: OverworldHealParticle[] = [];
            emitAffectionBurst(direct, anchorA, badTick, kind, false);
            expect(direct).toEqual([]);
            expect(computeOverworldHealBurst([anchorA], badTick, kind)).toEqual([]);
            expect(computeOverworldHealBurst([anchorA], badTick, kind, true)).toEqual([]);
          }
          expect(computeOverworldHealBurst([], 10, kind)).toEqual([]);

          // Exact sprite mix, bounded <= 32, palette fidelity, and custom anchor centering.
          const mix = expectedSpriteMix[kind];
          const burstA = computeOverworldHealBurst([anchorA], 10, kind);
          const burstB = computeOverworldHealBurst([anchorB], 10, kind);
          expect(burstA).toHaveLength(mix.total);
          expect(burstA.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
          expect(burstA.filter((p) => p.sprite === "softGlow")).toHaveLength(mix.softGlow);
          expect(burstA.filter((p) => p.sprite === "energyRing")).toHaveLength(mix.energyRing);
          expect(burstA.filter((p) => p.sprite === "heart")).toHaveLength(mix.heart);
          expect(burstA.filter((p) => p.sprite === "sparkle")).toHaveLength(mix.sparkle);

          for (let i = 0; i < burstA.length; i += 1) {
            const pa = burstA[i];
            const pb = burstB[i];
            expect(AFFECTION_BURST_TINTS[kind]).toContain(pa?.tint);
            expect(pa?.alpha ?? 0).toBeGreaterThan(0);
            expect(pa?.scale ?? 0).toBeGreaterThan(0);
            expect((pb?.x ?? 0) - (pa?.x ?? 0)).toBeCloseTo(anchorB.x - anchorA.x, 6);
            expect((pb?.y ?? 0) - (pa?.y ?? 0)).toBeCloseTo(anchorB.y - anchorA.y, 6);
          }

          // Smooth fade-out over final 10 ticks.
          const mid = computeOverworldHealBurst([anchorA], 18, kind);
          const fadeStart = computeOverworldHealBurst([anchorA], 30, kind);
          const fadeEnd = computeOverworldHealBurst([anchorA], 37, kind);
          expect(fadeStart).toHaveLength(mid.length);
          expect(fadeEnd).toHaveLength(mid.length);
          for (let i = 0; i < mid.length; i += 1) {
            expect(fadeStart[i]?.alpha ?? 1).toBeLessThan(mid[i]?.alpha ?? 0);
            expect(fadeEnd[i]?.alpha ?? 1).toBeLessThan(fadeStart[i]?.alpha ?? 0);
            expect(fadeEnd[i]?.alpha ?? 0).toBeGreaterThan(0);
          }

          // Strict Reduced-Motion parity: rotation === 0, static coords/scales across 0..24.
          const t0 = computeOverworldHealBurst([anchorA], 0, kind, true);
          const t12 = computeOverworldHealBurst([anchorA], 12, kind, true);
          const t24 = computeOverworldHealBurst([anchorA], 24, kind, true);
          const t34 = computeOverworldHealBurst([anchorA], 34, kind, true);
          expect(t0).toHaveLength(mix.total);
          expect(t12).toEqual(t0);
          expect(t24).toEqual(t0);
          expect(t34).toHaveLength(t0.length);
          for (let i = 0; i < t0.length; i += 1) {
            expect(t0[i]?.rotation).toBe(0);
            expect(t34[i]?.rotation).toBe(0);
            expect(t34[i]?.x).toBe(t0[i]?.x);
            expect(t34[i]?.y).toBe(t0[i]?.y);
            expect(t34[i]?.scale).toBe(t0[i]?.scale);
            expect(t34[i]?.alpha ?? 1).toBeLessThan(t0[i]?.alpha ?? 0);
            expect(t34[i]?.alpha ?? 0).toBeGreaterThan(0);
          }
        }
        expect(isAffectionBurstKind("rest-heal")).toBe(false);
      },
    );

    it("formats Grand Campaign progress ribbon labels and preserves === re-exports", () => {
      expect(JournalChronicleActs.formatCampaignProgressLabel).toBe(
        JournalChronicleRibbon.formatCampaignProgressLabel,
      );
      expect(JournalChronicleActs.buildCampaignProgressRibbon).toBe(
        JournalChronicleRibbon.buildCampaignProgressRibbon,
      );
      expect(JournalChronicleActs.formatCampaignProgressLabel(makeSummary(0, 16))).toBe(
        "0/16 Beats · 0%",
      );
      expect(JournalChronicleActs.formatCampaignProgressLabel(makeSummary(7, 16))).toBe(
        "7/16 Beats · 44%",
      );
      expect(JournalChronicleActs.formatCampaignProgressLabel(makeSummary(16, 16))).toBe(
        "★ ALL 4 ACTS COMPLETE!",
      );
    });

    it("enforces zero-Pixi purity, chunk routing, ARIA/CSS a11y, lint & line gates", () => {
      const affectionSrc = readFileSync("src/render/overworld-affection-vfx.ts", "utf8");
      expect(affectionSrc).not.toMatch(/\bpixi\.js\b/);
      expect(affectionSrc).not.toMatch(/\bdocument\b|\bwindow\b|\bperformance\b|\bMath\.random\b/);
      expect(affectionSrc).not.toMatch(/from\s+["']\.\/overworld-heal-vfx["']/);

      expect(routeModule("/repo/src/render/overworld-affection-vfx.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/render/overworld-heal-vfx.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/ui/journal-chronicle-ribbon.ts")).toBe("ui-journal-modals");
      expect(routeModule("/repo/src/ui/journal-chronicle-acts.ts")).toBe("ui-journal-modals");

      const ribbonTs = readFileSync("src/ui/journal-chronicle-ribbon.ts", "utf8");
      expect(ribbonTs).not.toMatch(/from\s+["']\.\/journal-chronicle-acts["']/);
      expect(ribbonTs).not.toMatch(/<text\b/i);
      expect(ribbonTs).toContain('setAttribute(track, "role", "progressbar")');
      expect(ribbonTs).toContain('setAttribute(pill, "aria-live", "polite")');
      expect(ribbonTs).toContain('setAttribute(pill, "aria-atomic", "true")');

      const ribbonCss = readFileSync("src/ui/journal-chronicle-ribbon.css", "utf8");
      expect(ribbonCss).toContain("grid-column: 1 / -1;");
      expect(ribbonCss).toContain("@media (hover: hover) and (pointer: fine)");
      expect(ribbonCss).toContain("#6b9e56");
      expect(ribbonCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(ribbonCss).toContain(':root[data-reduced-motion="on"]');
      expect(ribbonCss).toContain("-webkit-touch-callout: none;");

      expect(lineCount("src/render/overworld-affection-vfx.ts")).toBeLessThan(140);
      expect(lineCount("src/render/overworld-heal-vfx.ts")).toBeLessThan(265);
      expect(lineCount("src/render/overworld-effects.ts")).toBeLessThan(420);
      expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);
      expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(340);
      expect(lineCount("src/ui/journal-chronicle-acts.ts")).toBeLessThan(140);
      expect(lineCount("src/ui/journal-chronicle-acts.css")).toBeLessThan(190);

      const touched = [
        "src/render/overworld-affection-vfx.ts",
        "src/render/overworld-heal-vfx.ts",
        "src/render/overworld-effects.ts",
        "src/render/view.ts",
        "src/shell/tick-effects.ts",
        "src/ui/journal-chronicle-ribbon.ts",
        "src/ui/journal-chronicle-acts.ts",
        "src/ui/journal-chronicle.ts",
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

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 450 lines (got ${lines})`).toBeLessThanOrEqual(450);
      }
    });
  },
);
