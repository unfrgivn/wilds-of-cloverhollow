import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as core from "../../src/core";
import * as fish from "../../src/core/fish";
import * as fishMath from "../../src/core/fish-math";
import type { FishCatalogSlot, FishGame, FishPhase, FishView } from "../../src/core/fish";
import * as vitals from "../../src/core/vitals";
import * as vitalsParty from "../../src/core/vitals-party";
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

describe(
  "Milestone 374: Hearts Spotlight HIG Entrance & Backspace + vitals-party & fish-math Splits",
  () => {
    it("removes scale() from hearts-album-pop and wires Backspace Back-to-Memories parity", () => {
      const css = readFileSync("src/ui/journal-hearts.css", "utf8");
      const keyframeMatch = css.match(/@keyframes\s+hearts-album-pop\s*\{[\s\S]*?\n\}/);
      expect(keyframeMatch).not.toBeNull();
      const keyframeBlock = keyframeMatch?.[0] ?? "";
      expect(keyframeBlock).not.toMatch(/\bscale\s*\(/i);
      expect(keyframeBlock).toContain("transform: translateY(5px);");
      expect(keyframeBlock).toContain("opacity: 0.01;");
      expect(keyframeBlock).toContain("transform: translateY(0);");
      expect(keyframeBlock).toContain("opacity: 1;");

      const heartsSrc = readFileSync("src/ui/journal-hearts.ts", "utf8");
      const spotBranch = heartsSrc.match(/if \(spotlightId !== null\) \{[\s\S]*?\n\s{4}\}/);
      expect(spotBranch).not.toBeNull();
      const branchSrc = spotBranch?.[0] ?? "";
      expect(branchSrc).toContain('key === "Backspace" && noMod');
      expect(branchSrc).toContain("closeSpotlight()");
      expect(lineCount("src/ui/journal-hearts.ts")).toBeLessThan(260);
    });

    it(
      "preserves === re-exports, zero cycles, & core-engine routing for vitals-party split",
      () => {
      expect(vitals.PLAIN_SNACK_ENERGY).toBe(vitalsParty.PLAIN_SNACK_ENERGY);
      expect(vitals.PLAIN_SNACK_STAMINA).toBe(vitalsParty.PLAIN_SNACK_STAMINA);
      expect(vitals.treatMagicValue).toBe(vitalsParty.treatMagicValue);
      expect(vitals.treatStaminaValue).toBe(vitalsParty.treatStaminaValue);
      expect(vitals.battleRosterIds).toBe(vitalsParty.battleRosterIds);
      expect(vitals.memberXp).toBe(vitalsParty.memberXp);
      expect(vitals.memberLevel).toBe(vitalsParty.memberLevel);
      expect(vitals.maxMemberVitals).toBe(vitalsParty.maxMemberVitals);
      expect(vitals.currentMemberVitals).toBe(vitalsParty.currentMemberVitals);
      expect(vitals.maxLife).toBe(vitalsParty.maxLife);
      expect(vitals.maxEnergy).toBe(vitalsParty.maxEnergy);
      expect(vitals.maxMagic).toBe(vitalsParty.maxMagic);
      expect(vitals.currentLife).toBe(vitalsParty.currentLife);
      expect(vitals.currentEnergy).toBe(vitalsParty.currentEnergy);
      expect(vitals.currentMagic).toBe(vitalsParty.currentMagic);
      expect(vitals.withVitals).toBe(vitalsParty.withVitals);
      expect(vitals.withMemberVitals).toBe(vitalsParty.withMemberVitals);
      expect(vitals.withPartyVitals).toBe(vitalsParty.withPartyVitals);
      expect(vitals.partyVitalsSnapshot).toBe(vitalsParty.partyVitalsSnapshot);
      expect(vitals.partyRestHealTotals).toBe(vitalsParty.partyRestHealTotals);
      expect(core.partyVitalsSnapshot).toBe(vitalsParty.partyVitalsSnapshot);
      expect(core.partyRestHealTotals).toBe(vitalsParty.partyRestHealTotals);

      const partySrc = readFileSync("src/core/vitals-party.ts", "utf8");
      expect(partySrc).not.toMatch(/from\s+["']\.\/vitals["']/);
      expect(routeModule("/repo/src/core/vitals-party.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/core/vitals.ts")).toBe("core-engine");

      const { world, fixtures } = loadContent();
      const plaza = fixtures.plaza;
      if (plaza === undefined) throw new Error("missing plaza fixture");
      const base = core.createState(world, plaza);
      const hurt = vitals.withPartyVitals(world, base, { fae: { life: 2, magic: 3 } });
      expect(vitals.partyVitalsSnapshot(world, hurt).fae?.life).toBe(2);
      expect(vitals.partyRestHealTotals(world, hurt).needsHeal).toBe(true);
      const healed = vitals.castOverworldRecover(world, hurt, "fae", "fae");
      expect(healed).not.toBeNull();
      expect(healed?.healedLife ?? 0).toBeGreaterThan(0);
    });

    it(
      "preserves === re-exports, zero cycles, & core-engine routing for fish-math split",
      () => {
      expect(fish.newFish).toBe(fishMath.newFish);
      expect(fish.pickFishCatch).toBe(fishMath.pickFishCatch);
      expect(fish.fishAimPower).toBe(fishMath.fishAimPower);
      expect(fish.fishWavePosition).toBe(fishMath.fishWavePosition);
      expect(fish.fishCatalogSummary).toBe(fishMath.fishCatalogSummary);
      expect(core.newFish).toBe(fishMath.newFish);
      expect(core.fishWavePosition).toBe(fishMath.fishWavePosition);

      const fishMathSrc = readFileSync("src/core/fish-math.ts", "utf8");
      expect(fishMathSrc).not.toMatch(/from\s+["']\.\/fish["']/);
      expect(routeModule("/repo/src/core/fish-math.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/core/fish.ts")).toBe("core-engine");

      const { world, fixtures } = loadContent();
      const plaza = fixtures.plaza;
      if (plaza === undefined) throw new Error("missing plaza fixture");
      const base = core.createState(world, plaza);
      const game: FishGame = fish.newFish(world.arcade.fish);
      const phase: FishPhase = game.phase;
      expect(phase).toBe("aim");
      expect(fish.fishAimPower(0, world.arcade.fish.aimPeriod)).toBe(0);
      const pos = fish.fishWavePosition(0.05, 42, 10);
      expect(pos).toBeGreaterThanOrEqual(0.14);
      expect(pos).toBeLessThanOrEqual(0.86);
      const view: FishView = fish.fishView(world, base, game);
      const firstSlot: FishCatalogSlot | undefined = view.catalog[0];
      expect(firstSlot).toBeDefined();
      expect(fish.fishCatalogSummary(world, base).total).toBe(view.totalSpecies);
    });

    it("enforces strict line budgets, <= 100-col lint, zero casts, & core <= 490 gate", () => {
      expect(lineCount("src/ui/journal-hearts.ts")).toBeLessThan(260);
      expect(lineCount("src/core/vitals.ts")).toBeLessThan(290);
      expect(lineCount("src/core/vitals-party.ts")).toBeLessThan(250);
      expect(lineCount("src/core/fish.ts")).toBeLessThan(310);
      expect(lineCount("src/core/fish-math.ts")).toBeLessThan(220);

      for (const file of [
        "src/ui/journal-hearts.ts",
        "src/core/vitals.ts",
        "src/core/vitals-party.ts",
        "src/core/fish.ts",
        "src/core/fish-math.ts",
      ]) {
        const src = readFileSync(file, "utf8");
        const codeOnly = src
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of src.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const coreFiles = listTsFiles("src/core").filter((file) => file !== "src/core/types.ts");
      for (const file of coreFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 490 lines (got ${lines})`).toBeLessThanOrEqual(490);
      }

      const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
      }
    });
  },
);
