import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { parseAtlasJson } from "../../src/ui/atlas";
import { encoreBossPortraitCast } from "../../src/ui/portrait-medallion";
import {
  cropPortraitFrame,
  EXPRESSION_CAST_IDS,
  expressionAtlasForCast,
  PORTRAITS_ATLAS,
  PORTRAITS_CAST_ATLAS,
  type ExpressionCastId,
  type PortraitExpression,
} from "../../src/ui/portraits";
import { stripComments } from "../../tools/purity";

const { world } = loadContent();

const portraitsCoreRaw: unknown = JSON.parse(
  readFileSync("public/assets/portraits/portraits.json", "utf8"),
);
const portraitsCastRaw: unknown = JSON.parse(
  readFileSync("public/assets/portraits/portraits-cast.json", "utf8"),
);
const portraitsCore = parseAtlasJson(portraitsCoreRaw, PORTRAITS_ATLAS);
const portraitsCast = parseAtlasJson(portraitsCastRaw, PORTRAITS_CAST_ATLAS);

const CAST_ID_SET: ReadonlySet<string> = new Set(EXPRESSION_CAST_IDS);

function assertPortraitFrames(
  castId: ExpressionCastId,
  expressions: readonly PortraitExpression[],
): void {
  expect(CAST_ID_SET.has(castId), `${castId} in EXPRESSION_CAST_IDS`).toBe(true);
  const atlasPath = expressionAtlasForCast(castId);
  const sheet = atlasPath === PORTRAITS_CAST_ATLAS ? portraitsCast : portraitsCore;
  for (const expr of expressions) {
    const entry = sheet.frames[`${castId}_${expr}`];
    expect(entry, `frame ${castId}_${expr} in ${atlasPath}`).toBeDefined();
    if (entry !== undefined) {
      const bust = cropPortraitFrame(entry.frame, "bust");
      expect(bust.w).toBeGreaterThan(0);
      expect(bust.h).toBe(bust.w);
    }
  }
}

describe("Milestone 277: Portrait Medallions in Shrine, Workbench & Decor Picker", () => {
  it("maps all 7 portrait bosses in encore.json and returns null for crest bosses", () => {
    const bosses = world.encore?.bosses ?? [];
    expect(bosses).toHaveLength(16);

    const expected: Record<string, ExpressionCastId | null> = {
      gull: null,
      "arcade-keeper": "arcade-keeper",
      lifeguard: "lifeguard",
      "lodge-keeper": "lodge-keeper",
      "art-teacher": "art-teacher",
      principal: "principal",
      "moon-owl": null,
      "taco-chef": "taco-chef",
      custodian: null,
      "mill-keeper": null,
      "harbor-master": null,
      "glass-sculptor": null,
      "quartz-guardian": null,
      "ski-captain": null,
      "dream-stag": null,
      "hooded-kid": "milo",
    };

    let portraitCount = 0;
    let crestCount = 0;
    for (const boss of bosses) {
      const castId = encoreBossPortraitCast(boss.critterId, true);
      expect(castId, `${boss.critterId} revealed cast`).toBe(expected[boss.critterId]);
      if (castId !== null) {
        portraitCount += 1;
        assertPortraitFrames(castId, ["happy", "determined"]);
      } else {
        crestCount += 1;
      }
    }

    expect(portraitCount).toBe(7);
    expect(crestCount).toBe(9);
    expect(encoreBossPortraitCast("gull", true)).toBeNull();
    expect(encoreBossPortraitCast("moon-owl", true)).toBeNull();
    assertPortraitFrames("fae", ["happy"]);
    assertPortraitFrames("maddie", ["happy"]);
  });

  it("wires portrait-medallion cleanly with zero SVG <text> and strict src/ui line caps", () => {
    const lineCount = (filePath: string): number =>
      readFileSync(filePath, "utf8").trimEnd().split("\n").length;

    const modalSources = [
      "src/ui/encore-shrine.ts",
      "src/ui/workbench.ts",
      "src/ui/decor-picker.ts",
    ];
    for (const file of modalSources) {
      const raw = readFileSync(file, "utf8");
      expect(raw, `${file} imports ./portrait-medallion`).toMatch(
        /from\s+"\.\/portrait-medallion"/,
      );
    }

    for (const file of [
      "src/ui/encore-shrine.ts",
      "src/ui/encore-shrine-session.ts",
      "src/ui/workbench.ts",
      "src/ui/decor-picker.ts",
      "src/ui/decor-picker-sections.ts",
    ]) {
      expect(stripComments(readFileSync(file, "utf8")), `${file} zero SVG <text>`).not.toMatch(
        /<text\b/i,
      );
    }

    expect(lineCount("src/ui/encore-shrine.ts")).toBeLessThan(550);
    expect(lineCount("src/ui/workbench.ts")).toBeLessThan(460);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/ui", name));
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be < 600 lines (got ${lines})`).toBeLessThan(600);
    }
  });
});
