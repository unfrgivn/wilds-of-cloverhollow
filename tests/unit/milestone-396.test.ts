import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as groundPools from "../../src/render/ground-reactivity-pools";
import * as battle from "../../src/ui/battle";
import * as battlePopups from "../../src/ui/battle-popups";
import * as tacoStage from "../../src/ui/taco-stage";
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
  "Milestone 396: Atlas KeyH Jump + 3 Zero-Cycle Splits & <= 465-Line ui/render Gates (E19DE)",
  () => {
    it("wires unmodified KeyH jump-to-Here and OS-modifier scroll safety in World Explorer Atlas",
      () => {
        const atlasSrc = readFileSync("src/ui/journal-world-atlas.ts", "utf8");
        expect(lineCount("src/ui/journal-world-atlas.ts")).toBeLessThan(320);
        expect(atlasSrc).toContain(
          "const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;",
        );
        expect(atlasSrc).toContain(
          'if (noMod && (key === "h" || key === "H") && latestSummary !== undefined)',
        );
        expect(atlasSrc).toContain(
          "const here = latestSummary.entries.find((e) => e.isCurrent);",
        );
        expect(atlasSrc).toContain("selectFilter(here.landId, true);");
        expect(atlasSrc).toContain(".journal-world-atlas-item.is-current");
        expect(atlasSrc).toContain('scrollIntoView?.({ block: "nearest" })');
        expect(atlasSrc).toContain(
          'if (noMod && ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]' +
            ".includes(key))",
        );
      },
    );

    it("verifies zero-cycle splits, chunk routing, & permanent <= 465-line ui/ and render/ gates",
      () => {
        // 1. Exported runtime helpers stay live and reference-identical where re-exported.
        expect(typeof tacoStage.createTacoTicket).toBe("function");
        expect(typeof tacoStage.createTacoHud).toBe("function");
        expect(typeof tacoStage.createTacoOrderBanner).toBe("function");
        expect(typeof tacoStage.renderTacoAssembly).toBe("function");
        expect(typeof groundPools.getGroundTextures).toBe("function");
        expect(typeof groundPools.createGrassTuftPool).toBe("function");
        expect(typeof groundPools.createFootstepPool).toBe("function");
        expect(typeof battlePopups.createBattlePopupsLayer).toBe("function");
        expect(battle.classifyBattlePopup).toBe(battlePopups.classifyBattlePopup);

        // 2. Zero circular imports across all 3 split modules.
        const tacoStageSrc = readFileSync("src/ui/taco-stage.ts", "utf8");
        expect(tacoStageSrc).not.toMatch(/from\s+["']\.\/taco["']/);

        const poolsSrc = readFileSync("src/render/ground-reactivity-pools.ts", "utf8");
        expect(poolsSrc).not.toMatch(/from\s+["']\.\/ground-reactivity["']/);

        const popupsSrc = readFileSync("src/ui/battle-popups.ts", "utf8");
        expect(popupsSrc).not.toMatch(/from\s+["']\.\/battle["']/);

        // 3. Automatic Vite chunk routing (zero vite.config.ts edits).
        expect(routeModule("/repo/src/ui/taco-stage.ts")).toBe("ui-minigames");
        expect(routeModule("/repo/src/render/ground-reactivity-pools.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/ui/battle-popups.ts")).toBe("ui-overlays");

        // 4. Individual strict line budgets.
        expect(lineCount("src/ui/journal-world-atlas.ts")).toBeLessThan(320);
        expect(lineCount("src/ui/taco-stage.ts")).toBeLessThan(175);
        expect(lineCount("src/ui/taco.ts")).toBeLessThan(340);
        expect(lineCount("src/render/ground-reactivity-pools.ts")).toBeLessThan(170);
        expect(lineCount("src/render/ground-reactivity.ts")).toBeLessThan(340);
        expect(lineCount("src/ui/battle.ts")).toBeLessThan(365);
        expect(lineCount("src/ui/battle-popups.ts")).toBeLessThan(310);

        // 5. Permanent <= 465-line gates across EVERY .ts file in src/ui/ and src/render/.
        for (const file of [...listTsFiles("src/ui"), ...listTsFiles("src/render")]) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 465 lines (got ${lines})`).toBeLessThanOrEqual(465);
        }

        // 6. Global <= 470-line gate across ALL non-types.ts files in src/.
        for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 470 lines (got ${lines})`).toBeLessThanOrEqual(470);
        }

        // 7. Strict zero-any, zero-non-const-as, and <= 100-col hygiene on every touched file.
        for (const file of [
          "src/ui/journal-world-atlas.ts",
          "src/ui/taco.ts",
          "src/ui/taco-stage.ts",
          "src/render/ground-reactivity.ts",
          "src/render/ground-reactivity-pools.ts",
          "src/ui/battle.ts",
          "src/ui/battle-popups.ts",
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
      },
    );
  },
);
