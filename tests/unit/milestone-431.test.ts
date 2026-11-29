import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as statuses from "../../src/core/statuses";
import * as statusesChecks from "../../src/core/statuses-checks";
import * as uiGalleryArcade from "../../src/dev/ui-gallery-arcade";
import * as uiGalleryFixtures from "../../src/dev/ui-gallery-fixtures";
import * as journalNav from "../../src/ui/journal-nav";
import * as journalNavKeys from "../../src/ui/journal-nav-keys";
import { stripComments } from "../../tools/purity";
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

const GROUP_A_MODALS: readonly string[] = [
  "src/ui/journal-arcade.ts",
  "src/ui/journal-world-atlas.ts",
  "src/ui/journal-hearts.ts",
  "src/ui/journal-gems-ledger.ts",
  "src/ui/journal-skill-book.ts",
  "src/ui/journal-bestiary.ts",
  "src/ui/journal-cast.ts",
];

const GROUP_B_MODALS: readonly string[] = [
  "src/ui/journal-badges.ts",
  "src/ui/journal-chronicle.ts",
  "src/ui/journal-encore.ts",
  "src/ui/journal-jukebox.ts",
  "src/ui/journal-postcards.ts",
  "src/ui/journal-ribbons.ts",
  "src/ui/journal-weather.ts",
  "src/ui/encore-shrine.ts",
];

describe(
  "Milestone 431: 100% Repeat-Safe [/] Tab/Filter Stepping via modalBracketDelta + " +
    "statuses-checks & ui-gallery-arcade Headroom Splits (E19EA)",
  () => {
    it("evaluates modalBracketDelta for BracketLeft/Right, repeat, modifiers & unrelated keys",
      () => {
        expect(journalNav.modalBracketDelta).toBe(journalNavKeys.modalBracketDelta);

        const fn = journalNav.modalBracketDelta;
        expect(fn({ code: "BracketLeft", key: "[" })).toBe(-1);
        expect(fn({ code: "BracketLeft" })).toBe(-1);
        expect(fn({ code: "KeyQ", key: "[" })).toBe(-1);
        expect(fn({ code: "BracketRight", key: "]" })).toBe(1);
        expect(fn({ code: "BracketRight" })).toBe(1);
        expect(fn({ code: "KeyW", key: "]" })).toBe(1);

        // Held key-repeat and OS/Shift modifiers return 0 cleanly.
        expect(fn({ code: "BracketLeft", key: "[", repeat: true })).toBe(0);
        expect(fn({ code: "BracketRight", key: "]", repeat: true })).toBe(0);
        expect(fn({ code: "BracketLeft", key: "[", ctrlKey: true })).toBe(0);
        expect(fn({ code: "BracketRight", key: "]", metaKey: true })).toBe(0);
        expect(fn({ code: "BracketLeft", key: "[", altKey: true })).toBe(0);
        expect(fn({ code: "BracketRight", key: "}", shiftKey: true })).toBe(0);

        // Unrelated keys return 0 cleanly.
        expect(fn({ code: "ArrowLeft", key: "ArrowLeft" })).toBe(0);
        expect(fn({ code: "Digit1", key: "1" })).toBe(0);
        expect(fn({ code: "KeyF", key: "f" })).toBe(0);
      },
    );

    it("enforces zero duplicate bracketDelta helpers & 100% repeat-safe [/] across all modals",
      () => {
        // 1. Zero local `function bracketDelta(` declarations anywhere in src/ui/.
        for (const file of listTsFiles("src/ui")) {
          const src = readFileSync(file, "utf8");
          expect(src, `${file} must not declare local bracketDelta()`).not.toContain(
            "function bracketDelta(",
          );
        }

        // 2. All 7 Group-A modals call shared modalBracketDelta(event).
        for (const file of GROUP_A_MODALS) {
          const src = readFileSync(file, "utf8");
          expect(src, `${file} must import and use modalBracketDelta(event)`).toContain(
            "modalBracketDelta(event)",
          );
        }

        // 3. All 7 Group-B modals + encore-shrine guard bracket stepping against event.repeat.
        const badges = readFileSync("src/ui/journal-badges.ts", "utf8");
        expect(badges).toContain("if (!event.repeat) stepFilter(-1);");
        expect(badges).toContain("if (!event.repeat) stepFilter(1);");

        const chronicle = readFileSync("src/ui/journal-chronicle.ts", "utf8");
        expect(chronicle).toContain(
          "if (tabDelta !== 0) { stop(); if (!event.repeat) stepTab(tabDelta); return true; }",
        );

        const encore = readFileSync("src/ui/journal-encore.ts", "utf8");
        expect(encore).toMatch(/BracketLeft[\s\S]{0,160}if \(!event\.repeat\)/);

        const jukebox = readFileSync("src/ui/journal-jukebox.ts", "utf8");
        expect(jukebox).toContain(
          "if (filterDelta !== 0) { stop(); if (!event.repeat) stepTab(filterDelta);" +
            " return true; }",
        );

        const postcards = readFileSync("src/ui/journal-postcards.ts", "utf8");
        expect(postcards).toContain(
          "if (frameDelta !== 0) { stop(); if (!event.repeat) stepTab(frameDelta);" +
            " return true; }",
        );

        const ribbons = readFileSync("src/ui/journal-ribbons.ts", "utf8");
        expect(ribbons).toMatch(/BracketLeft[\s\S]{0,160}if \(!event\.repeat\)/);

        const weather = readFileSync("src/ui/journal-weather.ts", "utf8");
        expect(weather).toContain("if (!event.repeat) stepTab(-1);");
        expect(weather).toContain("if (!event.repeat) stepTab(1);");

        const shrine = readFileSync("src/ui/encore-shrine.ts", "utf8");
        expect(shrine).toContain('if (code === "BracketLeft" || code === "BracketRight")');
        expect(shrine).toContain(
          'if (!event.repeat) cycleModifier(code === "BracketLeft" ? -1 : 1);',
        );
      },
    );

    it("verifies zero-cycle === splits, chunk routing, line budgets & zero any/as/100-col hygiene",
      () => {
        // 1. Pure statuses-checks.ts -> statuses.ts (===, zero cycle, core-engine).
        expect(statuses.widenCheckSpec).toBe(statusesChecks.widenCheckSpec);
        expect(routeModule("/repo/src/core/statuses-checks.ts")).toBe("core-engine");
        const checksSrc = readFileSync("src/core/statuses-checks.ts", "utf8");
        expect(checksSrc).not.toMatch(/from\s+["']\.\/statuses["']/);

        // 2. Dev-only ui-gallery-arcade.ts -> ui-gallery-fixtures.ts (===, zero cycle, src/dev/).
        expect(uiGalleryFixtures.buildGalleryBattleHudView).toBe(
          uiGalleryArcade.buildGalleryBattleHudView,
        );
        expect(uiGalleryFixtures.buildGalleryCommandMenuView).toBe(
          uiGalleryArcade.buildGalleryCommandMenuView,
        );
        expect(uiGalleryFixtures.buildGalleryFeelingBubble).toBe(
          uiGalleryArcade.buildGalleryFeelingBubble,
        );
        expect(uiGalleryFixtures.buildGalleryWindUpBubbles).toBe(
          uiGalleryArcade.buildGalleryWindUpBubbles,
        );
        expect(uiGalleryFixtures.buildGalleryBattleCheck).toBe(
          uiGalleryArcade.buildGalleryBattleCheck,
        );
        const arcadeGallerySrc = readFileSync("src/dev/ui-gallery-arcade.ts", "utf8");
        expect(arcadeGallerySrc).not.toMatch(/from\s+["']\.\/ui-gallery-fixtures["']/);

        // 3. Strict line budgets on split & touched files + global <= 430 src/ gate.
        expect(lineCount("src/core/statuses.ts")).toBeLessThan(235);
        expect(lineCount("src/core/statuses-checks.ts")).toBeLessThan(235);
        expect(lineCount("src/dev/ui-gallery-fixtures.ts")).toBeLessThan(265);
        expect(lineCount("src/dev/ui-gallery-arcade.ts")).toBeLessThan(220);
        expect(lineCount("src/ui/journal-nav-keys.ts")).toBeLessThan(195);

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 430 lines (got ${lines})`).toBeLessThanOrEqual(430);
        }

        // 4. Zero any, zero non-const as casts, and <= 100 cols across all touched files.
        const touched = [
          "src/ui/journal-nav-keys.ts",
          "src/ui/journal-nav.ts",
          ...GROUP_A_MODALS,
          ...GROUP_B_MODALS,
          "src/core/statuses.ts",
          "src/core/statuses-checks.ts",
          "src/dev/ui-gallery-fixtures.ts",
          "src/dev/ui-gallery-arcade.ts",
        ];
        for (const file of touched) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw).replace(
            /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
            '""',
          );
          expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of raw.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
