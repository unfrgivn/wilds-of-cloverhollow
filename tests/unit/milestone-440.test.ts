import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as cutsceneMath from "../../src/render/cutscene-math";
import * as cutsceneRender from "../../src/render/cutscene-render";
import * as cutsceneRenderFx from "../../src/render/cutscene-render-fx";
import * as journalNav from "../../src/ui/journal-nav";
import * as journalNavKeys from "../../src/ui/journal-nav-keys";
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

describe(
  "Milestone 440: Docked Journal MAP Home/End & N/Shift+N/,/. Parity + " +
    "journal-field-note-dialog & cutscene-render-fx Splits (E19EF)",
  () => {
    it("maps N/Shift+N and ,/. cleanly via mapLandStepDelta and wires Home/End in journal-nav",
      () => {
        expect(journalNav.mapLandStepDelta).toBe(journalNavKeys.mapLandStepDelta);

        // Positive stepping: KeyN and unmodified Period (.).
        expect(journalNavKeys.mapLandStepDelta({ code: "KeyN", key: "n" })).toBe(1);
        expect(journalNavKeys.mapLandStepDelta({ code: "Period", key: "." })).toBe(1);
        expect(journalNavKeys.mapLandStepDelta({ code: "", key: "." })).toBe(1);

        // Backward stepping: Shift+KeyN and unmodified Comma (,).
        expect(journalNavKeys.mapLandStepDelta({ code: "KeyN", key: "N", shiftKey: true })).toBe(
          -1,
        );
        expect(journalNavKeys.mapLandStepDelta({ code: "Comma", key: "," })).toBe(-1);
        expect(journalNavKeys.mapLandStepDelta({ code: "", key: "," })).toBe(-1);

        // Shifted ,/. (< / >), repeats, OS modifiers, and unrelated keys return 0.
        expect(journalNavKeys.mapLandStepDelta({ code: "Comma", key: "<", shiftKey: true })).toBe(
          0,
        );
        expect(journalNavKeys.mapLandStepDelta({ code: "Period", key: ">", shiftKey: true })).toBe(
          0,
        );
        for (const ignored of [
          { code: "KeyN", key: "n", repeat: true },
          { code: "KeyN", key: "N", shiftKey: true, repeat: true },
          { code: "Period", key: ".", repeat: true },
          { code: "Comma", key: ",", repeat: true },
          { code: "KeyN", key: "n", ctrlKey: true },
          { code: "KeyN", key: "n", metaKey: true },
          { code: "KeyN", key: "n", altKey: true },
          { code: "Period", key: ".", ctrlKey: true },
          { code: "Comma", key: ",", metaKey: true },
          { code: "KeyA", key: "a" },
        ]) {
          expect(journalNavKeys.mapLandStepDelta(ignored)).toBe(0);
        }

        // Verify Home/End & mapLandStepDelta wiring in src/ui/journal-nav.ts.
        const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
        expect(lineCount("src/ui/journal-nav.ts")).toBeLessThan(280);
        expect(lineCount("src/ui/journal-nav-keys.ts")).toBeLessThan(195);
        expect(navSrc).toContain(
          'freshUnshifted && event.code === "KeyH" && host.focusStoryObjectiveLand?.() === true',
        );
        expect(navSrc).toContain(
          'freshUnshifted && event.code === "End" && host.focusStoryObjectiveLand?.() === true',
        );
        expect(navSrc).toContain(
          'freshUnshifted && event.code === "KeyC" && host.focusCurrentLand?.() === true',
        );
        expect(navSrc).toContain(
          'freshUnshifted && event.code === "Home" && host.focusCurrentLand?.() === true',
        );
        expect(navSrc).toContain("const landDelta = mapLandStepDelta(event);");
        expect(navSrc).toContain("if (landDelta !== 0 && host.stepMapLandFocus(landDelta))");
      },
    );

    it("enforces zero cycles, chunk routing, exports, line budgets & hygiene for both splits",
      () => {
        // 1. journal-field-note-dialog.ts -> journal-field-note.ts (ui-journal-modals, zero-cycle).
        const dialogSrc = readFileSync("src/ui/journal-field-note-dialog.ts", "utf8");
        expect(dialogSrc).not.toMatch(/from\s+["']\.\/journal-field-note["']/);
        expect(dialogSrc).toContain('btn.type = "button";');
        expect(dialogSrc).toContain('portrait.setAttribute("role", "img");');
        expect(dialogSrc).toContain('charm.setAttribute("role", "img");');
        expect(routeModule("/repo/src/ui/journal-field-note-dialog.ts")).toBe("ui-journal-modals");
        expect(routeModule("/repo/src/ui/journal-field-note.ts")).toBe("ui-journal-modals");

        // 2. cutscene-render-fx.ts -> cutscene-render.ts (render-engine, zero-cycle).
        const fxSrc = readFileSync("src/render/cutscene-render-fx.ts", "utf8");
        expect(fxSrc).not.toMatch(/from\s+["']\.\/cutscene-render["']/);
        expect(routeModule("/repo/src/render/cutscene-render-fx.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/cutscene-render.ts")).toBe("render-engine");
        expect(cutsceneRenderFx.CUTSCENE_PARTICLE_POOL_SIZE).toBe(48);
        expect(typeof cutsceneRenderFx.CutsceneFxRenderer).toBe("function");
        expect(typeof cutsceneRenderFx.buildCutsceneSpritePool).toBe("function");
        expect(typeof cutsceneRenderFx.hideCutsceneLayerPool).toBe("function");
        expect(cutsceneRender.computeLetterboxHeight).toBe(cutsceneMath.computeLetterboxHeight);
        expect(cutsceneRender.computeCutsceneBurstParticles).toBe(
          cutsceneMath.computeCutsceneBurstParticles,
        );

        // 3. Strict line budgets on split modules + global <= 420-line src/ gate.
        expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(315);
        expect(lineCount("src/ui/journal-field-note-dialog.ts")).toBeLessThan(170);
        expect(lineCount("src/render/cutscene-render.ts")).toBeLessThan(300);
        expect(lineCount("src/render/cutscene-render-fx.ts")).toBeLessThan(160);

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allNonTypes.length).toBeGreaterThanOrEqual(529);
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 420 lines (got ${lines})`).toBeLessThanOrEqual(420);
        }

        // 4. Zero any, zero non-const as casts, and <= 100 cols across every touched/new file.
        const touched = [
          "src/ui/journal-nav.ts",
          "src/ui/journal-nav-keys.ts",
          "src/ui/journal-field-note.ts",
          "src/ui/journal-field-note-dialog.ts",
          "src/render/cutscene-render.ts",
          "src/render/cutscene-render-fx.ts",
        ];
        for (const file of touched) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw).replace(
            /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
            '""',
          );
          expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of raw.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
