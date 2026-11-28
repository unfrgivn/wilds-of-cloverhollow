import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  allyTargetPortraitExpression,
  formatAllyTargetLabel,
} from "../../src/ui/battle-command-menu";
import {
  campTargetPortraitExpression,
  formatCampTargetLabel,
} from "../../src/ui/journal-camp";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe(
  "Milestone 298: Battle Ally Target & Journal Camp Watercolor Portraits, WCAG & Hurt Cues",
  () => {
  it("maps Battle Ally Target rows to health-reactive portrait expressions", () => {
    expect(allyTargetPortraitExpression({ resting: true, disabled: false })).toBe("worried");
    expect(allyTargetPortraitExpression({ resting: true, disabled: true })).toBe("worried");
    expect(allyTargetPortraitExpression({ resting: false, disabled: true })).toBe("happy");
    expect(allyTargetPortraitExpression({ disabled: true })).toBe("happy");
    expect(allyTargetPortraitExpression({ resting: false, disabled: false })).toBe("neutral");
    expect(allyTargetPortraitExpression({ disabled: false })).toBe("neutral");
  });

  it("formats non-redundant VoiceOver aria-labels for Battle Ally Target rows", () => {
    expect(
      formatAllyTargetLabel({
        id: "back",
        label: "Back",
        detail: "",
        disabled: false,
      }),
    ).toBe("Back to battle commands");

    expect(
      formatAllyTargetLabel({
        id: "maddie",
        label: "Maddie",
        detail: "HP 2/6 · +4 HP (2 MP)",
        disabled: false,
      }),
    ).toBe("Maddie, HP 2/6 · +4 HP (2 MP)");

    // Resting already in detail -> never repeats "Resting".
    expect(
      formatAllyTargetLabel({
        id: "sue",
        label: "Sue",
        detail: "Resting · +4 HP (2 MP)",
        resting: true,
        disabled: false,
      }),
    ).toBe("Sue, Resting · +4 HP (2 MP)");

    // Resting absent from detail -> explicitly announces "Resting".
    expect(
      formatAllyTargetLabel({
        id: "sue",
        label: "Sue",
        detail: "+4 HP (2 MP)",
        resting: true,
        disabled: false,
      }),
    ).toBe("Sue, Resting, +4 HP (2 MP)");

    // Disabled with "Full" in detail -> never appends redundant "unavailable".
    expect(
      formatAllyTargetLabel({
        id: "fae",
        label: "Fae",
        detail: "HP 6/6 · Full",
        disabled: true,
      }),
    ).toBe("Fae, HP 6/6 · Full");

    // Disabled without "Full" -> clearly appends "unavailable".
    expect(
      formatAllyTargetLabel({
        id: "all",
        label: "All Party",
        detail: "Need 3 MP",
        disabled: true,
      }),
    ).toBe("All Party, Need 3 MP, unavailable");

    expect(
      formatAllyTargetLabel({
        id: "all",
        label: "All Party",
        detail: "+2 HP each · 3 MP",
        disabled: false,
      }),
    ).toBe("All Party, +2 HP each · 3 MP");
  });

  it("maps Journal Camp party targets to health-reactive expressions and VoiceOver labels", () => {
    expect(campTargetPortraitExpression(2, 6)).toBe("worried");
    expect(campTargetPortraitExpression(0, 6)).toBe("worried");
    expect(campTargetPortraitExpression(6, 6)).toBe("happy");
    expect(campTargetPortraitExpression(7, 6)).toBe("happy");

    expect(
      formatCampTargetLabel({
        name: "Maddie",
        life: 2,
        lifeMax: 6,
        energy: 6,
        energyMax: 6,
        magic: 2,
        magicMax: 2,
      }),
    ).toBe("Maddie, 2 of 6 HP, needs healing");

    expect(
      formatCampTargetLabel({
        name: "Fae",
        life: 6,
        lifeMax: 6,
        energy: 6,
        energyMax: 6,
        magic: 4,
        magicMax: 4,
      }),
    ).toBe("Fae, full health, 6 of 6 HP");
  });

  it("enforces CSS polish hygiene, zero SVG <text>, and strict < 560 line budgets", () => {
    const battleCss = readFileSync("src/ui/battle-ally-polish.css", "utf8");
    const campCss = readFileSync("src/ui/journal-camp-polish.css", "utf8");
    for (const [name, css] of [
      ["src/ui/battle-ally-polish.css", battleCss],
      ["src/ui/journal-camp-polish.css", campCss],
    ] as const) {
      expect(css, `${name} hover media query`).toContain("@media (hover: hover)");
      expect(css, `${name} :focus-visible`).toContain(":focus-visible");
      expect(css, `${name} touch-callout`).toContain("-webkit-touch-callout: none;");
      expect(css, `${name} prefers-reduced-motion`).toContain(
        "@media (prefers-reduced-motion: reduce)",
      );
      expect(css, `${name} data-reduced-motion`).toContain(':root[data-reduced-motion="on"]');
    }

    const battleTs = readFileSync("src/ui/battle-command-menu.ts", "utf8");
    const campTs = readFileSync("src/ui/journal-camp.ts", "utf8");
    expect(battleTs).not.toMatch(/<text\b/i);
    expect(campTs).not.toMatch(/<text\b/i);

    expect(lineCount("src/ui/battle-command-menu.ts")).toBeLessThan(480);
    expect(lineCount("src/ui/battle-ally-polish.css")).toBeLessThan(120);
    expect(lineCount("src/ui/journal-camp.ts")).toBeLessThan(520);
    expect(lineCount("src/ui/journal-camp-polish.css")).toBeLessThan(110);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/ui", name));
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
    }
  });
});
