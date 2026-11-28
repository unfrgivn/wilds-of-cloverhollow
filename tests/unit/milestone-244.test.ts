import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe("Milestone 244: Area-Banner / Touch-QA Hygiene & < 600-Line Render/UI Gate", () => {
  it("syncs data-banner=\"open\" in area-banner.ts and hides .qa-touch-trigger in qa.css", () => {
    const bannerSrc = readFileSync("src/ui/area-banner.ts", "utf8");
    expect(bannerSrc).toContain('document.documentElement.dataset.banner = "open"');
    expect(bannerSrc).toContain("delete document.documentElement.dataset.banner");

    const qaCss = readFileSync("src/ui/qa.css", "utf8");
    expect(qaCss).toContain(':root[data-banner="open"] .qa-touch-trigger:not([hidden])');
    expect(qaCss).toMatch(/:root\[data-banner="open"\][^{]*\{[^}]*display:\s*none;/);
    expect(qaCss).not.toContain(':root[data-banner="open"] .qa-badge');
  });

  it("enforces strict < 600-line cap across every .ts file in src/ui/ and src/render/", () => {
    expect(lineCount("src/render/overworld-effects.ts")).toBeLessThan(520);
    expect(lineCount("src/render/overworld-emotes.ts")).toBeLessThan(180);

    const emotesSrc = readFileSync("src/render/emotes.ts", "utf8");
    expect(emotesSrc).not.toContain("pixi.js");
    expect(emotesSrc).not.toMatch(/\b(document|window)\b/);

    for (const dir of ["src/ui", "src/render"] as const) {
      const files = readdirSync(dir)
        .filter((name) => name.endsWith(".ts"))
        .sort()
        .map((name) => join(dir, name));
      expect(files.length, `${dir} should contain modular TS files`).toBeGreaterThan(20);
      for (const file of files) {
        const lines = lineCount(file);
        expect(lines, `${file} must be < 600 lines (got ${lines})`).toBeLessThan(600);
      }
    }
  });
});
