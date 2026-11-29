import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as atmosphereCoastal from "../../src/render/atmosphere-coastal";
import * as atmosphereOutdoor from "../../src/render/atmosphere-outdoor";
import * as discoveryCardArt from "../../src/ui/discovery-card-art";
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
  "Milestone 397: Workbench & Music Box OS-Modifier Safety + <= 460-Line ui/render Gates (E19DF)",
  () => {
    it(
      "guards Workbench non-Escape shortcuts with noMod, adds Home/End jump & Music Box safety",
      () => {
        const wbSrc = readFileSync("src/ui/workbench.ts", "utf8");
        expect(lineCount("src/ui/workbench.ts")).toBeLessThan(460);
        expect(lineCount("src/ui/workbench.ts")).toBeLessThanOrEqual(455);
        expect(wbSrc).toContain(
          "const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;",
        );
        expect(wbSrc).toContain('if (!noMod && code !== "Escape") return false;');
        expect(wbSrc).toContain('const focusEdge = (edge: "first" | "last"): void => {');
        expect(wbSrc).toContain('if (code === "Home" || code === "End") {');
        expect(wbSrc).toContain('focusEdge(code === "Home" ? "first" : "last")');

        const optSrc = readFileSync("src/ui/journal-options.ts", "utf8");
        expect(lineCount("src/ui/journal-options.ts")).toBeLessThan(260);
        expect(optSrc).toContain(
          'if (!event.repeat && (event.key === "Enter" || event.key === " ")) {',
        );
        expect(optSrc).toContain(
          "if (event.ctrlKey || event.metaKey || event.altKey) return;",
        );
      },
    );

    it("verifies zero-cycle discovery-card-art & atmosphere-coastal splits & <= 460-line gates",
      () => {
        // 1. Live exports, reference-identical re-exports, and deterministic coastal parity.
        expect(Object.keys(discoveryCardArt.DISCOVERY_ICON_MARKUP).sort()).toEqual([
          "charm-pins",
          "clubhouse-garden",
          "dual-combos",
          "encore-shrine",
          "flute",
          "lantern",
          "lasso",
          "skills",
          "valley-map",
        ]);
        expect(typeof discoveryCardArt.createIconSvg).toBe("function");
        expect(typeof discoveryCardArt.createPortraitBadge).toBe("function");

        expect(atmosphereOutdoor.evaluateCoastalAtmosphere).toBe(
          atmosphereCoastal.evaluateCoastalAtmosphere,
        );
        expect(atmosphereOutdoor.COASTAL_ATMOSPHERE_AREAS).toBe(
          atmosphereCoastal.COASTAL_ATMOSPHERE_AREAS,
        );
        expect(atmosphereCoastal.evaluateCoastalAtmosphere("plaza", 1600, 960, 42)).toBeNull();
        for (const areaId of atmosphereCoastal.COASTAL_ATMOSPHERE_AREAS) {
          const fromOutdoor = atmosphereOutdoor.evaluateOutdoorAtmosphere(areaId, 1600, 960, 42);
          const fromCoastal = atmosphereCoastal.evaluateCoastalAtmosphere(areaId, 1600, 960, 42);
          expect(fromOutdoor).not.toBeNull();
          expect(fromOutdoor).toEqual(fromCoastal);
        }

        // 2. Zero circular imports & Pixi/DOM purity on extracted modules.
        const artSrc = readFileSync("src/ui/discovery-card-art.ts", "utf8");
        expect(artSrc).not.toMatch(/from\s+["']\.\/discovery-card["']/);
        expect(artSrc).toContain('svg.setAttribute("aria-hidden", "true");');
        expect(artSrc).not.toContain("<text");

        const coastalSrc = readFileSync("src/render/atmosphere-coastal.ts", "utf8");
        expect(coastalSrc).not.toMatch(/from\s+["']\.\/atmosphere-outdoor["']/);
        expect(coastalSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(coastalSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);

        // 3. Automatic Vite chunk routing (zero vite.config.ts edits).
        expect(routeModule("/repo/src/ui/discovery-card-art.ts")).toBe("ui-overlays");
        expect(routeModule("/repo/src/render/atmosphere-coastal.ts")).toBe("render-engine");

        // 4. Individual strict line budgets.
        expect(lineCount("src/ui/discovery-card-art.ts")).toBeLessThan(175);
        expect(lineCount("src/ui/discovery-card.ts")).toBeLessThan(310);
        expect(lineCount("src/render/atmosphere-coastal.ts")).toBeLessThan(190);
        expect(lineCount("src/render/atmosphere-outdoor.ts")).toBeLessThan(310);

        // 5. Permanent <= 460-line gates across EVERY .ts file in src/ui/ and src/render/.
        for (const file of [...listTsFiles("src/ui"), ...listTsFiles("src/render")]) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 460 lines (got ${lines})`).toBeLessThanOrEqual(460);
        }

        // 6. Global <= 470-line gate across ALL non-types.ts files in src/.
        for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 470 lines (got ${lines})`).toBeLessThanOrEqual(470);
        }

        // 7. Strict zero-any, zero-non-const-as, and <= 100-col hygiene on every touched file.
        for (const file of [
          "src/ui/workbench.ts",
          "src/ui/journal-options.ts",
          "src/ui/discovery-card.ts",
          "src/ui/discovery-card-art.ts",
          "src/render/atmosphere-outdoor.ts",
          "src/render/atmosphere-coastal.ts",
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
