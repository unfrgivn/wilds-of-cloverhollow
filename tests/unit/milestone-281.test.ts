import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseAtlasJson } from "../../src/ui/atlas";
import { encoreBossPortraitCast } from "../../src/ui/portrait-medallion";
import {
  expressionAtlasForCast,
  PORTRAITS_ATLAS,
  PORTRAITS_CAST_ATLAS,
  type ExpressionCastId,
} from "../../src/ui/portraits";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".ts"))
    .sort()
    .map((name) => join(dir, name));
}

const portraitsCoreRaw: unknown = JSON.parse(
  readFileSync("public/assets/portraits/portraits.json", "utf8"),
);
const portraitsCastRaw: unknown = JSON.parse(
  readFileSync("public/assets/portraits/portraits-cast.json", "utf8"),
);
const portraitsCore = parseAtlasJson(portraitsCoreRaw, PORTRAITS_ATLAS);
const portraitsCast = parseAtlasJson(portraitsCastRaw, PORTRAITS_CAST_ATLAS);

describe("Milestone 281: Boss Watercolor Portrait Medallions (Shrine, Bestiary & Peek)", () => {
  it("maps 6 Wave-D mini-bosses + §1.2-safe Milo and returns null for non-human critters", () => {
    const waveDBosses: readonly [string, ExpressionCastId][] = [
      ["lifeguard", "lifeguard"],
      ["lodge-keeper", "lodge-keeper"],
      ["arcade-keeper", "arcade-keeper"],
      ["art-teacher", "art-teacher"],
      ["principal", "principal"],
      ["taco-chef", "taco-chef"],
    ];

    for (const [bossId, expectedCast] of waveDBosses) {
      expect(encoreBossPortraitCast(bossId, false)).toBe(expectedCast);
      expect(encoreBossPortraitCast(bossId, true)).toBe(expectedCast);
      const sheet =
        expressionAtlasForCast(expectedCast) === PORTRAITS_CAST_ATLAS
          ? portraitsCast
          : portraitsCore;
      expect(sheet.frames[`${expectedCast}_happy`]).toBeDefined();
      expect(sheet.frames[`${expectedCast}_determined`]).toBeDefined();
    }

    // Strict spec.md §1.2 Milo secrecy before reveal, Milo bust after reveal.
    expect(encoreBossPortraitCast("hooded-kid", false)).toBeNull();
    expect(encoreBossPortraitCast("hooded-kid", true)).toBe("milo");
    expect(portraitsCore.frames.milo_happy).toBeDefined();
    expect(portraitsCore.frames.milo_determined).toBeDefined();

    // Non-human critters & non-human bosses never get human bust medallions.
    for (const nonHuman of ["fountain-frog", "gull", "moon-owl", "zoomie-pup", "snappy-crab"]) {
      expect(encoreBossPortraitCast(nonHuman, false)).toBeNull();
      expect(encoreBossPortraitCast(nonHuman, true)).toBeNull();
    }
  });

  it("wires portrait medallions across Shrine, Bestiary & Peek within strict line budgets", () => {
    const shrineCss = readFileSync("src/ui/encore-shrine.css", "utf8");
    expect(shrineCss).toContain(
      ":root:has(.battle-peek-card:not([hidden])) .encore-battle-banner",
    );

    const bestiarySrc = readFileSync("src/ui/journal-bestiary.ts", "utf8");
    expect(bestiarySrc).toContain("encoreBossPortraitCast");
    expect(bestiarySrc).toContain("createPortraitMedallion");
    expect(bestiarySrc).toContain("preloadPortraitMedallions");
    expect(bestiarySrc).toContain("journal-bestiary-bust");
    expect(bestiarySrc).toContain('role: "img"');
    expect(lineCount("src/ui/journal-bestiary.ts")).toBeLessThan(510);

    const foesSrc = readFileSync("src/ui/battle-foes.ts", "utf8");
    expect(foesSrc).toContain("encoreBossPortraitCast");
    expect(foesSrc).toContain("createPortraitMedallion");
    expect(foesSrc).toContain("preloadPortraitMedallions");
    expect(foesSrc).toContain("battle-peek-avatar");
    expect(foesSrc).toContain("battle-peek-portrait");
    expect(foesSrc).toContain('peek.critterId !== "hooded-kid" || peek.calmedCount > 0');
    expect(lineCount("src/ui/battle-foes.ts")).toBeLessThan(450);

    expect(readFileSync("src/ui/journal-bestiary.css", "utf8")).toContain(".journal-bestiary-bust");
    expect(readFileSync("src/ui/battle.css", "utf8")).toContain(".battle-peek-avatar");
    expect(readFileSync("src/ui/battle.css", "utf8")).toContain(".battle-peek-portrait");

    for (const file of [...listTsFiles("src/ui"), ...listTsFiles("src/render")]) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 580 lines (got ${lines})`).toBeLessThan(580);
    }
  });
});
