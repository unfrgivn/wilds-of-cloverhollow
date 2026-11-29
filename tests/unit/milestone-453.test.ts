import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as areaChecks from "../../src/content/area-checks";
import * as areaPropChecks from "../../src/content/area-prop-checks";
import { loadContent } from "../../src/content/load";
import * as overworldEffects from "../../src/render/overworld-effects";
import * as overworldEffectsPools from "../../src/render/overworld-effects-pools";
import { isMaddieHintDismissKey } from "../../src/ui/maddie-hint";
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
  "Milestone 453: Journal MAP OS-Modifier Guard, Maddie/Title Held-Backspace Guards & " +
    "Zero-Cycle area-prop-checks / overworld-effects-pools Splits (Track E19EM)",
  () => {
    it("guards Journal MAP Atlas filterGroup keydown against ctrlKey/metaKey/altKey", () => {
      const src = readFileSync("src/ui/journal-map-inspector.ts", "utf8");
      const listenerStart = src.indexOf('filterGroup.addEventListener("keydown"');
      expect(listenerStart).toBeGreaterThan(-1);
      const listenerBlock = src.slice(listenerStart, listenerStart + 260);
      const modifierGuardIdx = listenerBlock.indexOf(
        "if (event.ctrlKey || event.metaKey || event.altKey) return;",
      );
      const keyCheckIdx = listenerBlock.indexOf("const k = event.key;");
      expect(modifierGuardIdx).toBeGreaterThan(-1);
      expect(keyCheckIdx).toBeGreaterThan(modifierGuardIdx);
      expect(lineCount("src/ui/journal-map-inspector.ts")).toBeLessThan(190);
    });

    it("guards Ask Maddie keydown against editable inputs & absorbs repeating Backspace", () => {
      // Pure helper invariants preserved intact.
      expect(isMaddieHintDismissKey({ key: "Escape" })).toBe(true);
      expect(isMaddieHintDismissKey({ key: "Backspace" })).toBe(true);
      expect(isMaddieHintDismissKey({ key: "Backspace", repeat: true })).toBe(false);
      expect(isMaddieHintDismissKey({ key: "Backspace", ctrlKey: true })).toBe(false);
      expect(isMaddieHintDismissKey({ key: "Backspace", metaKey: true })).toBe(false);
      expect(isMaddieHintDismissKey({ key: "Backspace", altKey: true })).toBe(false);

      const src = readFileSync("src/ui/maddie-hint.ts", "utf8");
      const keydownStart = src.indexOf('window.addEventListener("keydown"');
      expect(keydownStart).toBeGreaterThan(-1);
      const block = src.slice(keydownStart, keydownStart + 650);

      const editableIdx = block.indexOf('event.target.closest("input, textarea, select") !== null');
      const repeatBackspaceIdx = block.indexOf('event.repeat && event.key === "Backspace"');
      const dismissIdx = block.indexOf("if (!isMaddieHintDismissKey(event)) return;");
      expect(editableIdx).toBeGreaterThan(-1);
      expect(repeatBackspaceIdx).toBeGreaterThan(editableIdx);
      expect(dismissIdx).toBeGreaterThan(repeatBackspaceIdx);
      expect(block).toContain("!event.ctrlKey && !event.metaKey && !event.altKey");
      expect(block).toContain("event.preventDefault();");
      expect(lineCount("src/ui/maddie-hint.ts")).toBeLessThan(340);
    });

    it("guards Title Screen bindKeyboard editable inputs & absorbs repeating Backspace", () => {
      const src = readFileSync("src/shell/title-flow.ts", "utf8");
      const bindStart = src.indexOf("bindKeyboard: () =>");
      expect(bindStart).toBeGreaterThan(-1);
      const block = src.slice(bindStart);

      const editableIdx = block.indexOf('event.target.closest("input, textarea, select") !== null');
      const repeatBackspaceIdx = block.indexOf('if (event.repeat && event.code === "Backspace")');
      const generalRepeatIdx = block.indexOf("if (event.repeat) return;");
      const freshConfirmIdx = block.indexOf(
        'if (mode === "confirm" && event.code === "Backspace" && !event.shiftKey)',
      );
      expect(editableIdx).toBeGreaterThan(-1);
      expect(repeatBackspaceIdx).toBeGreaterThan(editableIdx);
      expect(generalRepeatIdx).toBeGreaterThan(repeatBackspaceIdx);
      expect(freshConfirmIdx).toBeGreaterThan(generalRepeatIdx);

      const absorbSlice = block.slice(repeatBackspaceIdx, generalRepeatIdx);
      expect(absorbSlice).toContain("event.preventDefault();");
      expect(absorbSlice).toContain("event.stopPropagation();");
      expect(absorbSlice).toContain("return;");
      expect(lineCount("src/shell/title-flow.ts")).toBeLessThan(335);
    });

    it("enforces === re-exports, zero cycles, chunk routing & strict line budgets", () => {
      // 1. area-prop-checks.ts -> area-checks.ts reference-identical re-exports & zero cycle.
      expect(areaChecks.possibleStates).toBe(areaPropChecks.possibleStates);
      expect(areaChecks.hidersOf).toBe(areaPropChecks.hidersOf);
      expect(areaChecks.bodyCoverage).toBe(areaPropChecks.bodyCoverage);
      expect(areaChecks.propDrawingErrors).toBe(areaPropChecks.propDrawingErrors);
      expect(areaChecks.propBlockerErrors).toBe(areaPropChecks.propBlockerErrors);

      const propChecksSrc = readFileSync("src/content/area-prop-checks.ts", "utf8");
      expect(propChecksSrc).not.toMatch(/from\s+["']\.\/area-checks["']/);
      expect(propChecksSrc).not.toMatch(/from\s+["']\.\/area-connection-checks["']/);

      // Exercise real area validation through the extracted module on live plaza content.
      const { world } = loadContent();
      const plaza = world.areas.plaza;
      if (plaza === undefined) throw new Error("Missing plaza area");
      expect(areaPropChecks.propDrawingErrors(plaza)).toEqual([]);
      expect(areaPropChecks.propBlockerErrors(plaza)).toEqual([]);
      expect(areaPropChecks.hidersOf(plaza).props.length).toBeGreaterThan(0);

      // 2. overworld-effects-pools.ts -> overworld-effects.ts === re-exports & zero cycle.
      expect(overworldEffects.createLanternMotePool).toBe(
        overworldEffectsPools.createLanternMotePool,
      );
      expect(overworldEffects.syncLanternMotePool).toBe(overworldEffectsPools.syncLanternMotePool);
      expect(overworldEffects.createHealBurstPool).toBe(overworldEffectsPools.createHealBurstPool);
      expect(overworldEffects.hideHealBurstPool).toBe(overworldEffectsPools.hideHealBurstPool);
      expect(overworldEffects.syncHealBurstPool).toBe(overworldEffectsPools.syncHealBurstPool);
      expect(overworldEffects.clearStarGemPool).toBe(overworldEffectsPools.clearStarGemPool);
      expect(overworldEffects.syncStarGemPool).toBe(overworldEffectsPools.syncStarGemPool);

      const poolsSrc = readFileSync("src/render/overworld-effects-pools.ts", "utf8");
      expect(poolsSrc).not.toMatch(/from\s+["']\.\/overworld-effects["']/);
      expect(routeModule("/repo/src/render/overworld-effects-pools.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/render/overworld-effects.ts")).toBe("render-engine");

      // 3. Strict per-file line budgets & global <= 410-line src/ gate.
      expect(lineCount("src/content/area-checks.ts")).toBeLessThan(260);
      expect(lineCount("src/content/area-prop-checks.ts")).toBeLessThan(235);
      expect(lineCount("src/render/overworld-effects.ts")).toBeLessThan(305);
      expect(lineCount("src/render/overworld-effects-pools.ts")).toBeLessThan(160);

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} exceeds 410 lines (${lines})`).toBeLessThanOrEqual(410);
      }

      // 4. Strict zero-any, zero non-const as casts, and <= 100-col lint on every touched file.
      const touched = [
        "src/ui/journal-map-inspector.ts",
        "src/ui/maddie-hint.ts",
        "src/shell/title-flow.ts",
        "src/content/area-checks.ts",
        "src/content/area-prop-checks.ts",
        "src/render/overworld-effects.ts",
        "src/render/overworld-effects-pools.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = stripComments(raw).replace(
          /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
          '""',
        );
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }
    });
  },
);
