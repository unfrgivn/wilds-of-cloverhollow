import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { stripComments } from "../../tools/purity";
import { COZY_WEATHER_MODES, weatherModeLabel } from "../../src/core/weather";
import { battleWeatherResonance } from "../../src/core/weather-effects";
import { weatherBattleForecastNote } from "../../src/ui/journal-weather";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) out.push(...walkTsFiles(full));
    else if (name.endsWith(".ts")) out.push(full);
  }
  return out;
}

describe("Milestone 322: 11-of-11 Journal Curator Medallions & Almanac Battle Resonance", () => {
  it("derives weatherBattleForecastNote from battleWeatherResonance for all 6 modes", () => {
    expect(COZY_WEATHER_MODES).toHaveLength(6);

    expect(weatherBattleForecastNote("auto")).toBe(
      "Matching a biome sky's resonant feeling adds bonus Calm in battle!",
    );

    const clearNote = weatherBattleForecastNote("clear");
    expect(clearNote).toContain("Steady cozy battles");
    expect(clearNote).toContain("+2 Calm");

    for (const mode of COZY_WEATHER_MODES) {
      if (mode === "auto" || mode === "clear") continue;
      const base = battleWeatherResonance("plaza", 0, mode);
      expect(base.active, `${mode} should be active`).toBe(true);
      expect(base.resonantFeelings.length).toBeGreaterThan(0);
      const expectedBonus =
        base.feelingBonus > 0
          ? base.feelingBonus
          : battleWeatherResonance("plaza", 0, mode, base.resonantFeelings[0]).feelingBonus;
      const expectedFeelings = base.resonantFeelings
        .map((f) => f.slice(0, 1).toUpperCase() + f.slice(1))
        .join(" or ");
      expect(weatherBattleForecastNote(mode)).toBe(
        `+${expectedBonus} bonus Calm when matching ${expectedFeelings} feelings under ` +
          `${weatherModeLabel(mode)}!`,
      );
    }
  });

  it("mounts painted watercolor curator medallions with zero <text> across final 4 modals", () => {
    const expectations: readonly {
      file: string;
      castSnippet: string;
      className: string;
    }[] = [
      {
        file: "src/ui/journal-weather.ts",
        castSnippet: 'createPortraitMedallion("fern", "happy"',
        className: "journal-weather-curator",
      },
      {
        file: "src/ui/journal-gems-ledger.ts",
        castSnippet: 'createPortraitMedallion("barnaby", "happy"',
        className: "journal-gems-curator",
      },
      {
        file: "src/ui/journal-badges.ts",
        castSnippet: 'createPortraitMedallion("fae", "happy"',
        className: "journal-badges-curator",
      },
      {
        file: "src/ui/journal-ribbons.ts",
        castSnippet: 'createPortraitMedallionStack(["fae", "maddie"], "happy"',
        className: "journal-ribbons-curators",
      },
    ];

    for (const entry of expectations) {
      const src = readFileSync(entry.file, "utf8");
      expect(src, `${entry.file} imports portrait-medallion`).toContain(
        'from "./portrait-medallion"',
      );
      expect(src, `${entry.file} imports shared curator CSS`).toContain(
        'import "./journal-curator-medallions.css";',
      );
      expect(src, `${entry.file} preloads portrait atlases on open`).toContain(
        "preloadPortraitMedallions()",
      );
      expect(src, `${entry.file} mounts curator medallion`).toContain(entry.castSnippet);
      expect(src, `${entry.file} uses curator class`).toContain(entry.className);
      expect(stripComments(src).toLowerCase(), `${entry.file} zero SVG <text>`).not.toContain(
        "<text",
      );
    }

    const weatherSrc = readFileSync("src/ui/journal-weather.ts", "utf8");
    expect(weatherSrc).toContain('makeEffectRow(effectsCard, "Battle Calm")');
    expect(weatherSrc).toContain("weatherBattleForecastNote(active)");
  });

  it("keeps shared curator CSS lean, touch-safe, reduced-motion & focus-visible clean", () => {
    const cssPath = "src/ui/journal-curator-medallions.css";
    const css = readFileSync(cssPath, "utf8");
    expect(lineCount(cssPath)).toBeLessThan(70);
    expect(css).toContain("@media (max-height: 500px)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(':root[data-reduced-motion="on"]');
    expect(css).toContain("-webkit-touch-callout: none");
    expect(css).toContain(":focus-visible");
    expect(css).not.toContain(":hover");
    expect(css.toLowerCase()).not.toContain("<text");
  });

  it("enforces strict line caps across touched modals and the entire src/ tree", () => {
    expect(readFileSync("src/ui/journal-weather.ts", "utf8").split("\n").length).toBeLessThan(260);
    expect(lineCount("src/ui/journal-gems-ledger.ts")).toBeLessThan(310);
    expect(lineCount("src/ui/journal-ribbons.ts")).toBeLessThan(320);
    expect(lineCount("src/ui/journal-badges.ts")).toBeLessThan(370);

    for (const file of walkTsFiles("src")) {
      const lines = lineCount(file);
      if (file.startsWith("src/ui/")) {
        expect(lines, `${file} exceeds 560 lines (${lines})`).toBeLessThan(560);
      }
      if (!file.endsWith("types.ts")) {
        expect(lines, `${file} exceeds 780 lines (${lines})`).toBeLessThanOrEqual(780);
      }
    }
  });

  it("commits valid vision-reviewed JPEG artifacts for Milestone 322", () => {
    for (const reviewPath of [
      "art/review/m322-weather-almanac-fern-1280.jpg",
      "art/review/m322-gems-ledger-barnaby-1280.jpg",
    ]) {
      expect(existsSync(reviewPath), `missing ${reviewPath}`).toBe(true);
      const bytes = readFileSync(reviewPath);
      expect(bytes[0]).toBe(0xff);
      expect(bytes[1]).toBe(0xd8);
    }
  });
});
