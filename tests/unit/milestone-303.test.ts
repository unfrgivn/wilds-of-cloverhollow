import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as Qa from "../../src/dev/qa";
import * as QaPacks from "../../src/dev/qa-packs";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsFiles(full));
    else if (entry.name.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

describe("Milestone 303: 100% WCAG :focus-visible, aria-atomic & <=825-Line src/ Gate", () => {
  it("declares crisp #6b9e56 :focus-visible rings across mole/taco/hud/touch/qa CSS", () => {
    const expectations: readonly { file: string; selectors: readonly string[] }[] = [
      { file: "src/ui/mole.css", selectors: [".mole-hit:focus-visible"] },
      {
        file: "src/ui/taco.css",
        selectors: [".taco-bowl:focus-visible", ".taco-escape:focus-visible"],
      },
      {
        file: "src/ui/hud-hints.css",
        selectors: [
          ".hud-hint:focus-visible",
          ".hud-battle-hint:focus-visible",
          ".hud-wayfinder-touch:focus-visible",
        ],
      },
      {
        file: "src/ui/touch-controls.css",
        selectors: [".touch-button:focus-visible", ".photo-touch-btn:focus-visible"],
      },
      {
        file: "src/ui/qa.css",
        selectors: [
          ".qa-option:focus-visible",
          ".qa-back:focus-visible",
          ".qa-badge:focus-visible",
          ".qa-touch-trigger:focus-visible",
          ".qa-console-tab:focus-visible",
          ".qa-console-pack:focus-visible",
          ".qa-toggle:focus-visible",
          ".qa-action:focus-visible",
          ".qa-seg-btn:focus-visible",
          ".qa-reset-btn:focus-visible",
          ".qa-console-run:focus-visible",
          ".qa-console-close:focus-visible",
          ".qa-select:focus-visible",
          ".qa-slider:focus-visible",
        ],
      },
    ];

    for (const { file, selectors } of expectations) {
      const css = readFileSync(file, "utf8");
      for (const selector of selectors) {
        expect(css, `${file} missing ${selector}`).toContain(selector);
      }
      expect(css, `${file} missing #6b9e56 focus ring`).toContain("outline: 3px solid #6b9e56;");
      expect(css, `${file} missing outline-offset: 2px`).toContain("outline-offset: 2px;");
    }

    // Every src/ui/*.css file outside non-button display/canvas stages must declare :focus-visible.
    const nonButtonCssFiles = new Set([
      "arcade-popups.css",
      "area-banner.css",
      "battle-skill-polish.css",
      "claw.css",
      "comet.css",
      "cook.css",
      "exit-markers.css",
      "fish.css",
      "journal-blessings.css",
      "maddie-hint.css",
      "minigame-weather.css",
      "npc-chatter.css",
      "photo-grid.css",
      "portrait-medallion.css",
      "ribbon-toast.css",
      "save-toast.css",
      "skee.css",
    ]);
    const cssFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".css"))
      .sort();
    expect(cssFiles.length).toBeGreaterThanOrEqual(49);
    const missingFocus: string[] = [];
    for (const file of cssFiles) {
      if (nonButtonCssFiles.has(file)) continue;
      const css = readFileSync(join("src/ui", file), "utf8");
      if (!css.includes(":focus-visible")) missingFocus.push(file);
    }
    expect(missingFocus).toEqual([]);
  });

  it("enforces 100% aria-atomic parity across flute-wheel.ts & every aria-live='polite' UI", () => {
    const fluteSrc = readFileSync("src/ui/flute-wheel.ts", "utf8");
    expect(fluteSrc).toContain('orbs.setAttribute("aria-live", "polite");');
    expect(fluteSrc).toContain('orbs.setAttribute("aria-atomic", "true");');

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort();
    const missing: string[] = [];
    let checked = 0;

    for (const file of uiFiles) {
      const lines = readFileSync(join("src/ui", file), "utf8").split("\n");
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i] ?? "";
        if (!line.includes("aria-live") || !line.includes("polite")) continue;
        checked += 1;
        const windowText = lines.slice(Math.max(0, i - 1), Math.min(lines.length, i + 3)).join(" ");
        if (!windowText.includes("aria-atomic")) {
          missing.push(`src/ui/${file}:${i + 1}`);
        }
      }
    }

    expect(checked).toBeGreaterThanOrEqual(55);
    expect(missing).toEqual([]);
  });

  it("re-exports qa-packs identically with zero cycles & enforces <=825-line global src/ gate",
    () => {
      expect(Qa.loadQaSlots).toBe(QaPacks.loadQaSlots);
      expect(Qa.saveQaSlot).toBe(QaPacks.saveQaSlot);
      expect(Qa.loadQaPacks).toBe(QaPacks.loadQaPacks);
      expect(Qa.qaPackFromUrl).toBe(QaPacks.qaPackFromUrl);
      expect(Qa.createQaMenu).toBe(QaPacks.createQaMenu);
      expect(Qa.createQaBadge).toBe(QaPacks.createQaBadge);
      expect(Qa.createSandboxPack).toBe(QaPacks.createSandboxPack);
      expect(Qa.ensureSandboxPack).toBe(QaPacks.ensureSandboxPack);
      expect(Qa.shouldShowQaTouchTrigger).toBe(QaPacks.shouldShowQaTouchTrigger);
      expect(Qa.createQaTouchTrigger).toBe(QaPacks.createQaTouchTrigger);
      expect(Qa.createQaError).toBe(QaPacks.createQaError);

      const packsSrc = readFileSync("src/dev/qa-packs.ts", "utf8");
      expect(packsSrc).not.toMatch(/from\s+["']\.\/qa["']/);
      expect(packsSrc).not.toMatch(/from\s+["']\.\/console["']/);

      expect(lineCount("src/dev/qa.ts")).toBeLessThan(640);
      expect(lineCount("src/dev/qa-packs.ts")).toBeLessThan(270);

      const nonTypesFiles = walkTsFiles("src").filter((file) => !file.endsWith("types.ts"));
      expect(nonTypesFiles.length).toBeGreaterThan(150);
      for (const file of nonTypesFiles) {
        const lines = lineCount(file);
        expect(
          lines,
          `${file} exceeds 825-line global src/ ceiling (${lines})`,
        ).toBeLessThanOrEqual(825);
      }
    },
  );
});
