import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { HEART_TO_HEARTS, type HeartToHeartId } from "../../src/core/heart-to-hearts";
import { evaluateStoryChronicle } from "../../src/core/story-chronicle";
import { parseAtlasJson } from "../../src/ui/atlas";
import {
  chronicleQuestPortraitCast,
  encoreBossPortraitCast,
  heartToHeartPortraitCast,
} from "../../src/ui/portrait-medallion";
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
const REQUIRED_EXPRESSIONS: readonly PortraitExpression[] = ["happy", "neutral", "determined"];

function assertValidPortraitCast(castId: ExpressionCastId): void {
  expect(CAST_ID_SET.has(castId), `${castId} in EXPRESSION_CAST_IDS`).toBe(true);
  const atlasPath = expressionAtlasForCast(castId);
  const sheet = atlasPath === PORTRAITS_CAST_ATLAS ? portraitsCast : portraitsCore;
  for (const expr of REQUIRED_EXPRESSIONS) {
    const frameKey = `${castId}_${expr}`;
    const entry = sheet.frames[frameKey];
    expect(entry, `frame ${frameKey} in ${atlasPath}`).toBeDefined();
    if (entry !== undefined) {
      const bust = cropPortraitFrame(entry.frame, "bust");
      expect(bust.w).toBeGreaterThan(0);
      expect(bust.h).toBe(bust.w);
    }
  }
}

describe("Milestone 273: Watercolor Portrait Medallions Across Journal Albums", () => {
  it("maps all 16 Dream Encore bosses with strict §1.2 Milo secrecy", () => {
    const bosses = world.encore?.bosses ?? [];
    expect(bosses).toHaveLength(16);

    const expectedRevealed: Record<string, ExpressionCastId | null> = {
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

    for (const boss of bosses) {
      const revealedCast = encoreBossPortraitCast(boss.critterId, true);
      expect(revealedCast, `revealed ${boss.critterId}`).toBe(expectedRevealed[boss.critterId]);
      if (revealedCast !== null) assertValidPortraitCast(revealedCast);

      const hiddenCast = encoreBossPortraitCast(boss.critterId, false);
      if (boss.critterId === "hooded-kid") {
        expect(hiddenCast, "hooded-kid pre-reveal must be null").toBeNull();
      } else {
        expect(hiddenCast).toBe(expectedRevealed[boss.critterId]);
      }
    }
    expect(encoreBossPortraitCast("unknown-boss", true)).toBeNull();
  });

  it("maps all 6 Heart-to-Hearts with zero Milo leak on locked sanctuary-encore", () => {
    const ids: readonly HeartToHeartId[] = HEART_TO_HEARTS.map((spec) => spec.id);
    expect(ids).toHaveLength(6);

    const expectedUnlocked: Record<HeartToHeartId, readonly ExpressionCastId[]> = {
      "fae-maddie": ["fae", "maddie"],
      "fae-sue": ["fae", "sue"],
      "fae-jordan": ["fae", "jordan"],
      "sue-jordan": ["sue", "jordan"],
      "clubhouse-trio": ["fae", "sue", "jordan"],
      "sanctuary-encore": ["fae", "maddie", "milo"],
    };

    for (const id of ids) {
      const unlocked = heartToHeartPortraitCast(id, true);
      expect(unlocked, `unlocked ${id}`).toEqual(expectedUnlocked[id]);
      for (const castId of unlocked) assertValidPortraitCast(castId);

      const locked = heartToHeartPortraitCast(id, false);
      expect(locked, `locked ${id} must never include milo`).not.toContain("milo");
    }

    expect(heartToHeartPortraitCast("sanctuary-encore", false)).toEqual([]);
  });

  it("maps Valley Chronicle Town Quest givers (Barnaby & Rosie) cleanly", () => {
    const chronicle = evaluateStoryChronicle(
      { storyVariable: () => false },
      { ink: "", cutscenesSeen: [] },
    );
    expect(chronicle.quests).toHaveLength(8);

    const mapped = Object.fromEntries(
      chronicle.quests.map((quest) => [quest.id, chronicleQuestPortraitCast(quest.id)]),
    );
    expect(mapped).toEqual({
      "star-chart": "barnaby",
      "kite-chain": "rosie",
      lullaby: null,
      "valley-spice": null,
      "brass-locket": null,
      "town-sprout": null,
      "plaza-bulletin": null,
      "catch-of-the-tide": null,
    });

    assertValidPortraitCast("barnaby");
    assertValidPortraitCast("rosie");
    expect(chronicleQuestPortraitCast("unknown-quest")).toBeNull();
  });

  it("keeps portrait-medallion compact, every src/ui/*.ts < 600 lines, and zero SVG <text>", () => {
    const lineCount = (filePath: string): number =>
      readFileSync(filePath, "utf8").trimEnd().split("\n").length;

    expect(lineCount("src/ui/portrait-medallion.ts")).toBeLessThan(140);
    expect(lineCount("src/ui/portrait-medallion.css")).toBeLessThan(140);

    for (const file of [
      "src/ui/portrait-medallion.ts",
      "src/ui/journal-encore.ts",
      "src/ui/journal-hearts.ts",
      "src/ui/journal-chronicle.ts",
    ]) {
      expect(stripComments(readFileSync(file, "utf8")), `${file} no SVG text`).not.toMatch(
        /<text\b/i,
      );
    }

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
