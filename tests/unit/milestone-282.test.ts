import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseAtlasJson } from "../../src/ui/atlas";
import type { DiscoveryIconKind } from "../../src/ui/discovery-card";
import { discoveryPortraitCast } from "../../src/ui/portrait-medallion";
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

const portraitsCoreRaw: unknown = JSON.parse(
  readFileSync("public/assets/portraits/portraits.json", "utf8"),
);
const portraitsCastRaw: unknown = JSON.parse(
  readFileSync("public/assets/portraits/portraits-cast.json", "utf8"),
);
const portraitsCore = parseAtlasJson(portraitsCoreRaw, PORTRAITS_ATLAS);
const portraitsCast = parseAtlasJson(portraitsCastRaw, PORTRAITS_CAST_ATLAS);

const CAST_ID_SET: ReadonlySet<string> = new Set(EXPRESSION_CAST_IDS);

const ALL_DISCOVERY_KINDS: readonly DiscoveryIconKind[] = [
  "lantern",
  "lasso",
  "flute",
  "charm-pins",
  "dual-combos",
  "clubhouse-garden",
  "encore-shrine",
  "skills",
  "valley-map",
];

function assertPortraitFrame(castId: ExpressionCastId, expression: PortraitExpression): void {
  expect(CAST_ID_SET.has(castId), `${castId} must be in EXPRESSION_CAST_IDS`).toBe(true);
  const atlasPath = expressionAtlasForCast(castId);
  const sheet = atlasPath === PORTRAITS_CAST_ATLAS ? portraitsCast : portraitsCore;
  const entry = sheet.frames[`${castId}_${expression}`];
  expect(entry, `frame ${castId}_${expression} in ${atlasPath}`).toBeDefined();
  if (entry !== undefined) {
    const bust = cropPortraitFrame(entry.frame, "bust");
    expect(bust.w).toBeGreaterThan(0);
    expect(bust.h).toBe(bust.w);
  }
}

describe("Milestone 280: Portrait Medallions on Ask Maddie & New Discovery Cards", () => {
  it("maps all 9 DiscoveryIconKinds exhaustively to valid canonical portrait frames", () => {
    const expected: Record<
      DiscoveryIconKind,
      { castIds: readonly ExpressionCastId[]; expression: PortraitExpression }
    > = {
      lantern: { castIds: ["jordan"], expression: "happy" },
      lasso: { castIds: ["coach"], expression: "happy" },
      flute: { castIds: ["fae"], expression: "happy" },
      "charm-pins": { castIds: ["fae", "maddie"], expression: "happy" },
      "dual-combos": { castIds: ["sue", "jordan"], expression: "happy" },
      "clubhouse-garden": { castIds: ["fae"], expression: "happy" },
      "encore-shrine": { castIds: ["fern"], expression: "happy" },
      skills: { castIds: ["fae", "maddie"], expression: "happy" },
      "valley-map": { castIds: ["fae", "jordan"], expression: "happy" },
    };

    expect(ALL_DISCOVERY_KINDS).toHaveLength(9);
    for (const kind of ALL_DISCOVERY_KINDS) {
      const cast = discoveryPortraitCast(kind);
      expect(cast, `discoveryPortraitCast(${kind})`).toEqual(expected[kind]);
      expect(cast.castIds.length, `${kind} has at least one cast portrait`).toBeGreaterThanOrEqual(
        1,
      );
      for (const castId of cast.castIds) {
        assertPortraitFrame(castId, cast.expression);
      }
    }

    // Ask Maddie bubble uses smiling Maddie from portraits.json.
    assertPortraitFrame("maddie", "happy");
  });

  it("wires ./portrait-medallion cleanly with zero SVG <text> and strict <580 src/ui gate", () => {
    const lineCount = (filePath: string): number =>
      readFileSync(filePath, "utf8").trimEnd().split("\n").length;

    for (const file of ["src/ui/maddie-hint.ts", "src/ui/discovery-card.ts"]) {
      const raw = readFileSync(file, "utf8");
      expect(raw, `${file} imports ./portrait-medallion`).toMatch(
        /from\s+"\.\/portrait-medallion"/,
      );
      expect(raw, `${file} preloads portrait medallions`).toContain("preloadPortraitMedallions");
      expect(stripComments(raw), `${file} zero SVG <text>`).not.toMatch(/<text\b/i);
    }

    expect(stripComments(readFileSync("src/ui/portrait-medallion.ts", "utf8"))).not.toMatch(
      /<text\b/i,
    );
    expect(lineCount("src/ui/portrait-medallion.ts")).toBeLessThan(180);
    expect(lineCount("src/ui/discovery-card.css")).toBeLessThan(600);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/ui", name));
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 580 lines (got ${lines})`).toBeLessThan(580);
    }
  });
});
