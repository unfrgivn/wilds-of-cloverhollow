import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { syncOverlayDomFlags } from "../../src/shell/shell-bindings";
import { createTickEffects } from "../../src/shell/tick-effects";

/** Official W3C WAI-ARIA 1.2 states and properties vocabulary (48 attributes). */
const W3C_ARIA_1_2_ATTRIBUTES = new Set<string>([
  "aria-activedescendant",
  "aria-atomic",
  "aria-autocomplete",
  "aria-busy",
  "aria-checked",
  "aria-colcount",
  "aria-colindex",
  "aria-colspan",
  "aria-controls",
  "aria-current",
  "aria-describedby",
  "aria-details",
  "aria-disabled",
  "aria-dropeffect",
  "aria-errormessage",
  "aria-expanded",
  "aria-flowto",
  "aria-grabbed",
  "aria-haspopup",
  "aria-hidden",
  "aria-invalid",
  "aria-keyshortcuts",
  "aria-label",
  "aria-labelledby",
  "aria-level",
  "aria-live",
  "aria-modal",
  "aria-multiline",
  "aria-multiselectable",
  "aria-orientation",
  "aria-owns",
  "aria-placeholder",
  "aria-posinset",
  "aria-pressed",
  "aria-readonly",
  "aria-relevant",
  "aria-required",
  "aria-roledescription",
  "aria-rowcount",
  "aria-rowindex",
  "aria-rowspan",
  "aria-selected",
  "aria-setsize",
  "aria-sort",
  "aria-valuemax",
  "aria-valuemin",
  "aria-valuenow",
  "aria-valuetext",
]);

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listFiles(dir: string, exts: readonly string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listFiles(full, exts));
    else if (exts.some((ext) => full.endsWith(ext))) out.push(full);
  }
  return out.sort();
}

describe(
  "Milestone 332: 100% W3C ARIA 1.2 Valid-Attribute Closure & Global <=600-Line src/ Gate",
  () => {
    it("enforces 100% valid W3C ARIA 1.2 attributes across all src/ files and index.html", () => {
      const scanFiles = [...listFiles("src", [".ts", ".css"]), "index.html"];
      expect(scanFiles.length).toBeGreaterThan(250);

      const invalid: string[] = [];
      let totalMatches = 0;

      for (const file of scanFiles) {
        const content = readFileSync(file, "utf8");
        for (const match of content.matchAll(/\baria-[a-z]+\b/g)) {
          totalMatches += 1;
          const attr = match[0];
          if (!W3C_ARIA_1_2_ATTRIBUTES.has(attr)) invalid.push(`${file}: ${attr}`);
        }
      }

      expect(totalMatches).toBeGreaterThan(500);
      expect(invalid, `invalid ARIA attributes found: ${invalid.join(", ")}`).toEqual([]);

      const optionsSrc = readFileSync("src/ui/journal-options.ts", "utf8");
      expect(optionsSrc).not.toContain("aria-valuestep");
      expect(optionsSrc).toContain('button.setAttribute("aria-orientation", "horizontal");');
    });

    it("enforces 100% global <= 600-line src/ architecture gate including src/main.ts", () => {
      expect(typeof createTickEffects).toBe("function");
      expect(typeof syncOverlayDomFlags).toBe("function");

      const tickEffectsSrc = readFileSync("src/shell/tick-effects.ts", "utf8");
      expect(tickEffectsSrc).not.toMatch(/from\s+["']\.\.\/main["']/);

      const mainSrc = readFileSync("src/main.ts", "utf8");
      expect(mainSrc).toContain(
        'import { createTickEffects, type SwallowButton } from "./shell/tick-effects"',
      );
      expect(mainSrc).toContain("syncOverlayDomFlags(");

      expect(lineCount("src/main.ts")).toBeLessThanOrEqual(595);
      expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);
      expect(lineCount("src/shell/shell-bindings.ts")).toBeLessThanOrEqual(600);

      const allSrcTs = listFiles("src", [".ts"]);
      expect(allSrcTs.length).toBeGreaterThan(150);

      for (const file of allSrcTs) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(
          lines,
          `${file} must stay <= 600 lines (got ${lines})`,
        ).toBeLessThanOrEqual(600);
      }
    });
  },
);
