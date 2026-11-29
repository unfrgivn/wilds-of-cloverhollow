import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core";
import * as restSpots from "../../src/core/rest-spots";
import * as restSpotsCatalog from "../../src/core/rest-spots-catalog";
import * as battleView from "../../src/render/battle-view";
import * as battleViewHelpers from "../../src/render/battle-view-helpers";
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
  const sorted = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  for (const group of sorted) {
    if (group.test.test(modulePath)) return group.name;
  }
  return null;
}

describe(
  "Milestone 419: Shrine Star Challenge Presets, Map KeyI Inspector & Headroom Splits (E19DT)",
  () => {
    it("wires Digit0/Numpad0 clear-all & KeyC toggle-all in Shrine and KeyI in Fullscreen Map",
      () => {
        const shrineSrc = readFileSync("src/ui/encore-shrine.ts", "utf8");
        expect(shrineSrc).toContain("const setAllModifiers = (enabled: boolean): void => {");
        expect(shrineSrc).toContain(
          'if (!event.repeat && (code === "Digit0" || code === "Numpad0"))',
        );
        expect(shrineSrc).toContain("return consume(event, () => setAllModifiers(false));");
        expect(shrineSrc).toContain("if (!event.repeat && code === \"KeyC\")");
        expect(shrineSrc).toContain(
          "setAllModifiers(activeModifiers.size < ENCORE_MODIFIER_IDS.length);",
        );
        expect(shrineSrc).toContain("toggleHandler?.(enabled); renderAll();");
        expect(lineCount("src/ui/encore-shrine.ts")).toBeLessThan(370);

        const mapSrc = readFileSync("src/ui/map-fullscreen.ts", "utf8");
        expect(mapSrc).toContain('if (code === "KeyL") { toggleLandmarks(); return stop(); }');
        expect(mapSrc).toContain(
          'if (code === "KeyI") { hud.inspectorToggleBtn.click(); return stop(); }',
        );
        expect(lineCount("src/ui/map-fullscreen.ts")).toBeLessThanOrEqual(420);
      },
    );

    it("splits pure rest-spots-catalog.ts and battle-view-helpers.ts with === & zero cycles",
      () => {
        // 1. Pure rest-spots-catalog.ts -> rest-spots.ts (core-engine chunk, zero cycles).
        const catalogSrc = readFileSync("src/core/rest-spots-catalog.ts", "utf8");
        expect(catalogSrc).not.toMatch(/from\s+["']\.\/rest-spots["']/);
        expect(catalogSrc).not.toMatch(/\b(document|window|HTMLElement|Date|Math\.random)\b/);
        expect(routeModule("/repo/src/core/rest-spots-catalog.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/rest-spots.ts")).toBe("core-engine");
        expect(restSpots.REST_SPOTS).toBe(restSpotsCatalog.REST_SPOTS);
        expect(restSpots.REST_SPOTS).toHaveLength(55);

        // 2. Zero-cycle battle-view-helpers.ts -> battle-view.ts (render-engine chunk).
        const helpersSrc = readFileSync("src/render/battle-view-helpers.ts", "utf8");
        expect(helpersSrc).not.toMatch(/from\s+["']\.\/battle-view["']/);
        expect(routeModule("/repo/src/render/battle-view-helpers.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/battle-view.ts")).toBe("render-engine");
        expect(battleView.FAE_BATTLE_SCALE).toBe(battleViewHelpers.FAE_BATTLE_SCALE);
        expect(battleView.FAE_BATTLE_LAYOUT_HEIGHT).toBe(
          battleViewHelpers.FAE_BATTLE_LAYOUT_HEIGHT,
        );
        expect(battleView.renderSingleBattleFoe).toBe(battleViewHelpers.renderSingleBattleFoe);
        expect(battleView.renderBattlePartyMembers).toBe(
          battleViewHelpers.renderBattlePartyMembers,
        );
        expect(battleView.buildBattleRenderInfo).toBe(battleViewHelpers.buildBattleRenderInfo);

        // 3. Pure buildBattleRenderInfo snapshot behavior for non-battle state.
        const { world, fixtures } = loadContent();
        const plaza = fixtures["plaza"];
        if (plaza === undefined) throw new Error("Missing plaza fixture");
        const idleState = createState(world, plaza);
        const info = battleView.buildBattleRenderInfo({
          state: idleState,
          layout: null,
          check: null,
          backdrop: null,
          faePose: "idle_left",
          partyPoses: { maddie: "idle_left" },
          overworldVisible: true,
          auraAlpha: 0.75,
          weather: { kind: "sunshower", count: 12 },
          defeat: null,
        });
        expect(info.phase).toBeNull();
        expect(info.talk).toBeNull();
        expect(info.critter).toBeNull();
        expect(info.faePose).toBeNull();
        expect(info.partyPoses).toEqual({});
        expect(info.overworldVisible).toBe(true);
        expect(info.auraAlpha).toBe(0);
        expect(info.weather).toEqual({ kind: "clear", count: 0 });
        expect(info.defeat).toBeNull();
      },
    );

    it("enforces strict line budgets, zero casts, <= 100 cols, and global <= 445-line gate", () => {
      expect(lineCount("src/core/rest-spots.ts")).toBeLessThan(165);
      expect(lineCount("src/core/rest-spots-catalog.ts")).toBeLessThan(335);
      expect(lineCount("src/render/battle-view.ts")).toBeLessThan(350);
      expect(lineCount("src/render/battle-view-helpers.ts")).toBeLessThan(145);
      expect(lineCount("src/ui/encore-shrine.ts")).toBeLessThan(370);
      expect(lineCount("src/ui/map-fullscreen.ts")).toBeLessThanOrEqual(420);

      const touched = [
        "src/core/rest-spots.ts",
        "src/core/rest-spots-catalog.ts",
        "src/render/battle-view.ts",
        "src/render/battle-view-helpers.ts",
        "src/ui/encore-shrine.ts",
        "src/ui/map-fullscreen.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = raw
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 445 lines (got ${lines})`).toBeLessThanOrEqual(445);
      }
    });
  },
);
