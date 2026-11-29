import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatLandmarkPosition,
  stepFullscreenAtlasFilter,
  stepFullscreenLandmark,
} from "../../src/ui/map-fullscreen-polish";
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

describe("Milestone 417: Fullscreen Interactive Valley Map JRPG Craft Polish", () => {
  it("steps Atlas filters circularly forward and backward across all 4 tabs", () => {
    expect(stepFullscreenAtlasFilter("all", 1)).toBe("gems");
    expect(stepFullscreenAtlasFilter("gems", 1)).toBe("bosses");
    expect(stepFullscreenAtlasFilter("bosses", 1)).toBe("bus");
    expect(stepFullscreenAtlasFilter("bus", 1)).toBe("all");

    expect(stepFullscreenAtlasFilter("all", -1)).toBe("bus");
    expect(stepFullscreenAtlasFilter("bus", -1)).toBe("bosses");
    expect(stepFullscreenAtlasFilter("bosses", -1)).toBe("gems");
    expect(stepFullscreenAtlasFilter("gems", -1)).toBe("all");
  });

  it("tours revealed landmarks circularly, skipping unrevealed and handling empty sets", () => {
    const sample = [
      { id: "hidden-0", revealed: false },
      { id: "plaza", revealed: true },
      { id: "hidden-1", revealed: false },
      { id: "park", revealed: true },
      { id: "school", revealed: true },
      { id: "hidden-2", revealed: false },
    ] as const;

    // Starting from null picks first (+1) or last (-1) revealed landmark.
    expect(stepFullscreenLandmark(sample, null, 1)?.id).toBe("plaza");
    expect(stepFullscreenLandmark(sample, null, -1)?.id).toBe("school");

    // Unknown or unrevealed currentId also enters cleanly at first (+1) or last (-1).
    expect(stepFullscreenLandmark(sample, "hidden-1", 1)?.id).toBe("plaza");
    expect(stepFullscreenLandmark(sample, "unknown", -1)?.id).toBe("school");

    // Forward and backward wrapping skips hidden entries seamlessly.
    expect(stepFullscreenLandmark(sample, "plaza", 1)?.id).toBe("park");
    expect(stepFullscreenLandmark(sample, "park", 1)?.id).toBe("school");
    expect(stepFullscreenLandmark(sample, "school", 1)?.id).toBe("plaza");

    expect(stepFullscreenLandmark(sample, "plaza", -1)?.id).toBe("school");
    expect(stepFullscreenLandmark(sample, "school", -1)?.id).toBe("park");
    expect(stepFullscreenLandmark(sample, "park", -1)?.id).toBe("plaza");

    // Returns null when 0 landmarks are revealed.
    expect(stepFullscreenLandmark([], null, 1)).toBeNull();
    expect(
      stepFullscreenLandmark([{ id: "secret", revealed: false }], null, 1),
    ).toBeNull();
  });

  it("formats landmark tour counter cleanly for 1/11, —/11, and 0/0 states", () => {
    const eleven = Array.from({ length: 11 }, (_, idx) => ({
      id: `lm-${idx + 1}`,
      revealed: true,
    }));
    const withHidden = [{ id: "hidden-a", revealed: false }, ...eleven];

    expect(formatLandmarkPosition(withHidden, "lm-1")).toBe("1/11");
    expect(formatLandmarkPosition(withHidden, "lm-6")).toBe("6/11");
    expect(formatLandmarkPosition(withHidden, "lm-11")).toBe("11/11");
    expect(formatLandmarkPosition(withHidden, null)).toBe("—/11");
    expect(formatLandmarkPosition(withHidden, "hidden-a")).toBe("—/11");
    expect(formatLandmarkPosition(withHidden, "missing")).toBe("—/11");
    expect(formatLandmarkPosition([], null)).toBe("0/0");
    expect(formatLandmarkPosition([{ id: "only-hidden", revealed: false }], "only-hidden")).toBe(
      "0/0",
    );
  });

  it("enforces zero cycles, ui-overlays routing, ARIA/CSS hygiene, strict types & <=445 gate",
    () => {
      const polishSrc = readFileSync("src/ui/map-fullscreen-polish.ts", "utf8");
      expect(polishSrc).not.toMatch(/from\s+["']\.\/map-fullscreen(?:-hud)?["']/);
      expect(polishSrc).toContain('import "./map-fullscreen-polish.css";');

      const hudSrc = readFileSync("src/ui/map-fullscreen-hud.ts", "utf8");
      expect(hudSrc).toContain("map-fs-story-maddie");
      expect(hudSrc).toContain("map-fs-me-fae");
      expect(hudSrc).toContain("map-fs-divider");
      expect(hudSrc).toContain("map-fs-landmarks-count");
      expect(hudSrc).toContain("map-fs-tour-prev");
      expect(hudSrc).toContain("map-fs-tour-pos");
      expect(hudSrc).toContain("map-fs-tour-next");
      expect(hudSrc).toContain("preloadPortraitMedallions()");
      expect(hudSrc).toContain('setAttribute(tourPosNode, "aria-live", "polite")');
      expect(hudSrc).toContain('setAttribute(tourPosNode, "aria-atomic", "true")');

      const mapSrc = readFileSync("src/ui/map-fullscreen.ts", "utf8");
      expect(mapSrc).toContain("stepFilter(");
      expect(mapSrc).toContain("stepFullscreenLandmark");
      expect(mapSrc).toContain('"BracketLeft"');
      expect(mapSrc).toContain('"BracketRight"');
      expect(mapSrc).toContain('"KeyP"');
      expect(mapSrc).toContain("stepLandmark(");

      const css = readFileSync("src/ui/map-fullscreen-polish.css", "utf8");
      expect(css).toContain(".map-fs-overlay::after");
      expect(css).toContain("pointer-events: none;");
      expect(css).toContain(".map-fs-story-maddie");
      expect(css).toContain(".map-fs-me-fae");
      expect(css).toContain(".map-fs-divider");
      expect(css).toContain(".map-fs-landmarks-count");
      expect(css).toContain(".map-fs-kbd");
      expect(css).toContain(".map-fs-tour");
      expect(css).toContain(".map-fs-landmark.is-selected");
      expect(css).toContain("outline: 3px solid #6b9e56;");
      expect(css).toContain("outline-offset: 2px;");
      expect(css).toContain("@media (hover: hover) and (pointer: fine)");
      expect(css).toContain("@media (prefers-reduced-motion: reduce)");
      expect(css).toContain(':root[data-reduced-motion="on"]');
      expect(css).toContain("-webkit-touch-callout: none;");

      const compactIdx = css.indexOf("@media (max-height: 500px)");
      const touchTourIdx = css.indexOf(':root[data-touch="on"] .map-fs-tour-btn');
      expect(compactIdx).toBeGreaterThan(-1);
      expect(touchTourIdx).toBeGreaterThan(compactIdx);
      expect(css).toMatch(
        new RegExp(
          ':root\\[data-touch="on"\\] \\.map-fs-tour-btn\\s*\\{' +
            "[^}]*min-width:\\s*44px;[^}]*min-height:\\s*44px;",
        ),
      );

      expect(routeModule("/repo/src/ui/map-fullscreen-polish.ts")).toBe("ui-overlays");
      expect(routeModule("/repo/src/ui/map-fullscreen-hud.ts")).toBe("ui-overlays");
      expect(routeModule("/repo/src/ui/map-fullscreen.ts")).toBe("ui-overlays");

      expect(lineCount("src/ui/map-fullscreen-polish.ts")).toBeLessThan(85);
      expect(lineCount("src/ui/map-fullscreen-polish.css")).toBeLessThan(130);
      expect(lineCount("src/ui/map-fullscreen-hud.ts")).toBeLessThanOrEqual(435);
      expect(lineCount("src/ui/map-fullscreen.ts")).toBeLessThanOrEqual(420);

      const touched = [
        "src/ui/map-fullscreen-polish.ts",
        "src/ui/map-fullscreen-hud.ts",
        "src/ui/map-fullscreen.ts",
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
        expect(lines, `${file} must stay <= 445 lines (got ${lines})`).toBeLessThanOrEqual(445);
      }
    });
});
