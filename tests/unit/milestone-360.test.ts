import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as battleParsers from "../../src/content/battle-parsers";
import * as critterParsers from "../../src/content/critter-parsers";
import * as contentLoad from "../../src/content/load";
import * as guidingButterfly from "../../src/render/guiding-butterfly";
import * as guidingButterflyMath from "../../src/render/guiding-butterfly-math";
import * as battleChecks from "../../src/ui/battle-checks";
import * as battleChecksModes from "../../src/ui/battle-checks-modes";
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
  "Milestone 360: Soundtrack P Pin Shortcut + 3 Zero-Cycle 518-Line Splits (Track E19CH)",
  () => {
    it("wires unmodified P -> homeRecordBtn.click() in journal-jukebox.ts within < 360 lines",
      () => {
        const src = readFileSync("src/ui/journal-jukebox.ts", "utf8");
        expect(src).toContain('if ((key === "p" || key === "P") && noMod) {');
        expect(src).toContain("stop(); if (activeTrack !== null) homeRecordBtn.click();");
        // Existing shortcuts remain intact alongside P.
        expect(src).toContain('if ((key === "s" || key === "S") && noMod)');
        expect(src).toContain('if ((key === "f" || key === "F") && noMod)');
        expect(src).toContain('"MediaTrackPrevious"');
        expect(src).toContain('"MediaTrackNext"');
        expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
      },
    );

    it("re-exports guiding-butterfly-math.ts identically (Pixi-free, zero-cycle, < 300 lines)",
      () => {
        expect(guidingButterfly.GUIDING_BUTTERFLY_DURATION_MS).toBe(
          guidingButterflyMath.GUIDING_BUTTERFLY_DURATION_MS,
        );
        expect(guidingButterfly.GUIDING_BUTTERFLY_MAX_REACH).toBe(
          guidingButterflyMath.GUIDING_BUTTERFLY_MAX_REACH,
        );
        expect(guidingButterfly.GUIDING_BUTTERFLY_REDUCED_REACH).toBe(
          guidingButterflyMath.GUIDING_BUTTERFLY_REDUCED_REACH,
        );
        expect(guidingButterfly.computeButterflyDestination).toBe(
          guidingButterflyMath.computeButterflyDestination,
        );
        expect(guidingButterfly.sampleGuidingButterfly).toBe(
          guidingButterflyMath.sampleGuidingButterfly,
        );

        // Pure deterministic math sanity check.
        const clamped = guidingButterflyMath.computeButterflyDestination(
          { x: 0, y: 0 },
          { x: 1000, y: 0 },
          false,
        );
        expect(clamped).toEqual({ x: guidingButterflyMath.GUIDING_BUTTERFLY_MAX_REACH, y: 0 });
        const sample = guidingButterflyMath.sampleGuidingButterfly(
          {
            origin: { x: 100, y: 200 },
            target: { x: 400, y: 200 },
            area: "plaza",
            targetArea: "park",
            complete: false,
            startMs: 1000,
            durationMs: 4000,
          },
          2000,
          false,
        );
        expect(sample.active).toBe(true);
        expect(sample.progress).toBeCloseTo(0.25, 6);

        // Pixi-free, DOM-free, zero circular imports, clean chunk routing & budgets.
        const mathSrc = readFileSync("src/render/guiding-butterfly-math.ts", "utf8");
        expect(mathSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(mathSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);
        expect(mathSrc).not.toMatch(/from\s+["']\.\/guiding-butterfly["']/);
        expect(routeModule("/repo/src/render/guiding-butterfly-math.ts")).toBe("render-engine");
        expect(lineCount("src/render/guiding-butterfly.ts")).toBeLessThan(300);
        expect(lineCount("src/render/guiding-butterfly-math.ts")).toBeLessThan(250);
      },
    );

    it("re-exports critter-parsers.ts & battle-checks-modes.ts identically with zero cycles",
      () => {
        // Reference-identical re-exports: critter-parsers.ts -> battle-parsers.ts -> load.ts.
        expect(battleParsers.parseRecurring).toBe(critterParsers.parseRecurring);
        expect(battleParsers.talkErrors).toBe(critterParsers.talkErrors);
        expect(battleParsers.parseCritter).toBe(critterParsers.parseCritter);
        expect(battleParsers.feelingErrors).toBe(critterParsers.feelingErrors);
        expect(battleParsers.critterErrors).toBe(critterParsers.critterErrors);

        expect(contentLoad.parseCritter).toBe(critterParsers.parseCritter);
        expect(contentLoad.talkErrors).toBe(critterParsers.talkErrors);
        expect(contentLoad.feelingErrors).toBe(critterParsers.feelingErrors);
        expect(contentLoad.critterErrors).toBe(critterParsers.critterErrors);

        // Pure parser sanity check against real world content.
        const { world } = contentLoad.loadContent();
        expect(critterParsers.feelingErrors(world.battle, world.party)).toEqual([]);
        expect(critterParsers.critterErrors(world.areas, world.critters, world.stickers)).toEqual(
          [],
        );

        // Reference-identical re-exports: battle-checks-modes.ts -> battle-checks.ts.
        expect(battleChecks.createClassicBattleChecks).toBe(
          battleChecksModes.createClassicBattleChecks,
        );
        expect(battleChecks.isClassicCheckView).toBe(battleChecksModes.isClassicCheckView);

        // Zero circular imports.
        const critterSrc = readFileSync("src/content/critter-parsers.ts", "utf8");
        expect(critterSrc).not.toMatch(/from\s+["']\.\/battle-parsers["']/);
        expect(critterSrc).not.toMatch(/from\s+["']\.\/load["']/);

        const modesSrc = readFileSync("src/ui/battle-checks-modes.ts", "utf8");
        expect(modesSrc).not.toMatch(/from\s+["']\.\/battle-checks["']/);
        expect(modesSrc).toContain('ring.setAttribute("aria-hidden", "true");');
        expect(routeModule("/repo/src/ui/battle-checks-modes.ts")).toBe("ui-overlays");

        // Strict line budgets & 100-col / zero-any / zero-non-const-as hygiene across all 7 files.
        expect(lineCount("src/content/battle-parsers.ts")).toBeLessThan(280);
        expect(lineCount("src/content/critter-parsers.ts")).toBeLessThan(280);
        expect(lineCount("src/ui/battle-checks.ts")).toBeLessThan(350);
        expect(lineCount("src/ui/battle-checks.ts")).toBeLessThan(340);
        expect(lineCount("src/ui/battle-checks-modes.ts")).toBeLessThan(240);

        const touchedFiles = [
          "src/ui/journal-jukebox.ts",
          "src/render/guiding-butterfly.ts",
          "src/render/guiding-butterfly-math.ts",
          "src/content/battle-parsers.ts",
          "src/content/critter-parsers.ts",
          "src/ui/battle-checks.ts",
          "src/ui/battle-checks-modes.ts",
        ];
        for (const file of touchedFiles) {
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

        // Global <= 520-line architecture gate across all non-types.ts files in src/.
        for (const file of listTsFiles("src")) {
          if (file === "src/core/types.ts") continue;
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 520 lines (got ${lines})`).toBeLessThanOrEqual(520);
        }
      },
    );
  },
);
