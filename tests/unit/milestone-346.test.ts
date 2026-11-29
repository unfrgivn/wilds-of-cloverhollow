import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as battleMeterIcons from "../../src/ui/battle-meter-icons";
import * as battleMeters from "../../src/ui/battle-meters";
import { ATLAS_FILTER_SPECS } from "../../src/ui/journal-map-helpers";
import { modalDigitIndex } from "../../src/ui/journal-nav";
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
  "Milestone 346: Atlas Digit1-4 Switching & Zero-Cycle UI Splits (E19BZ)",
  () => {
    it("wires Digit1-Digit4 instant Valley Atlas filter switching on Journal MAP", () => {
      expect(ATLAS_FILTER_SPECS.map((spec) => spec.id)).toEqual([
        "all",
        "gems",
        "bosses",
        "bus",
      ]);

      expect(modalDigitIndex({ code: "Digit1", key: "1" }, 4)).toBe(0);
      expect(modalDigitIndex({ code: "Digit2", key: "2" }, 4)).toBe(1);
      expect(modalDigitIndex({ code: "Digit3", key: "3" }, 4)).toBe(2);
      expect(modalDigitIndex({ code: "Digit4", key: "4" }, 4)).toBe(3);
      expect(modalDigitIndex({ code: "Digit5", key: "5" }, 4)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit2", key: "2", ctrlKey: true }, 4)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit2", key: "2", metaKey: true }, 4)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit2", key: "2", altKey: true }, 4)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit2", key: "2", shiftKey: true }, 4)).toBe(-1);

      const mapSrc = readFileSync("src/ui/journal-map.ts", "utf8");
      expect(mapSrc).toContain("selectAtlasFilterByIndex: (index: number) => boolean;");
      expect(mapSrc).toContain("const spec = ATLAS_FILTER_SPECS[index];");
      expect(mapSrc).toContain("if (changed) options?.onFilterChange?.(spec.id);");
      expect(mapSrc).toContain("entry.button.focus({ preventScroll: true });");

      const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
      expect(navSrc).toContain("selectMapFilterByIndex?: (index: number) => boolean;");
      expect(navSrc).toContain("const digitIdx = modalDigitIndex(event, 4);");
      expect(navSrc).toContain("host.selectMapFilterByIndex?.(digitIdx) === true");

      const journalSrc = readFileSync("src/ui/journal.ts", "utf8");
      expect(journalSrc).toContain("selectMapFilterByIndex: mapPage.selectAtlasFilterByIndex");
    });

    it("preserves === re-exports, zero cycles, chunk routing, & < 530-line src/ui/ gate", () => {
      // Reference-identical re-exports: battle-meter-icons.ts -> battle-meters.ts.
      expect(battleMeters.classifyBattleHealthState).toBe(
        battleMeterIcons.classifyBattleHealthState,
      );
      expect(battleMeters.isLowBattleLife).toBe(battleMeterIcons.isLowBattleLife);
      expect(battleMeters.battlePartyHealthAlert).toBe(battleMeterIcons.battlePartyHealthAlert);
      expect(battleMeters.battleLassoIcon).toBe(battleMeterIcons.battleLassoIcon);

      // Pure helper sanity checks on extracted battle-meter-icons module.
      expect(battleMeterIcons.classifyBattleHealthState(0, 6)).toBe("resting");
      expect(battleMeterIcons.classifyBattleHealthState(1, 6)).toBe("danger");
      expect(battleMeterIcons.classifyBattleHealthState(3, 6)).toBe("caution");
      expect(battleMeterIcons.classifyBattleHealthState(6, 6)).toBe("ok");
      expect(battleMeterIcons.isLowBattleLife(1, 5)).toBe(true);
      expect(battleMeterIcons.isLowBattleLife(2, 5)).toBe(false);
      expect(
        battleMeterIcons.battlePartyHealthAlert(new Map([["fae", "ok"]]), [
          { id: "fae", name: "Fae", healthState: "danger" },
        ]),
      ).toBe("Fae is low on health!");

      // Zero circular imports & zero-<text> SVG invariant.
      const inspectorSrc = readFileSync("src/ui/journal-map-inspector.ts", "utf8");
      expect(inspectorSrc).not.toMatch(/from\s+["']\.\/journal-map["']/);
      expect(inspectorSrc).not.toMatch(/<text\b/i);

      const iconsSrc = readFileSync("src/ui/battle-meter-icons.ts", "utf8");
      expect(iconsSrc).not.toMatch(/from\s+["']\.\/battle-meters["']/);
      expect(iconsSrc).not.toMatch(/<text\b/i);

      // Vite chunk routing.
      expect(routeModule("/repo/src/ui/journal-map-inspector.ts")).toBe("ui-journal-modals");
      expect(routeModule("/repo/src/ui/battle-meter-icons.ts")).toBe("ui-overlays");

      // Strict file line budgets.
      expect(lineCount("src/ui/journal-map.ts")).toBeLessThan(420);
      expect(lineCount("src/ui/journal-map-inspector.ts")).toBeLessThan(190);
      expect(lineCount("src/ui/journal.ts")).toBeLessThan(460);
      expect(lineCount("src/ui/battle-meters.ts")).toBeLessThan(410);
      expect(lineCount("src/ui/battle-meter-icons.ts")).toBeLessThan(175);

      // 100% < 530-line src/ui/ architecture gate.
      const uiFiles = listTsFiles("src/ui");
      expect(uiFiles.length).toBeGreaterThan(50);
      for (const file of uiFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay strictly < 530 lines (got ${lines})`).toBeLessThan(530);
      }

      // Global < 560-line non-types.ts src/ gate.
      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
      }
    });
  },
);
