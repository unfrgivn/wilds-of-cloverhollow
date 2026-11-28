import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PORTRAIT_ATLASES,
  PORTRAITS_ATLAS,
  PORTRAITS_CAST_ATLAS,
} from "../../src/ui/portraits";
import {
  saveBookmarkFeedbackEffect,
  saveBookmarksFooterHint,
} from "../../src/ui/save-bookmarks";
import {
  saveBookmarkFeedbackEffect as cardFeedbackEffect,
  saveBookmarksFooterHint as cardFooterHint,
} from "../../src/ui/save-bookmarks-card";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".ts"))
    .sort()
    .map((name) => join(dir, name));
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe("Milestone 277: Wave-D Portrait Pre-Decode, Modal WCAG & <580-Line Gate", () => {
  it("pre-decodes all PORTRAIT_ATLASES (including Wave-D cast) in warmPortraits", () => {
    expect(PORTRAIT_ATLASES).toEqual([PORTRAITS_ATLAS, PORTRAITS_CAST_ATLAS]);
    const mainSrc = readFileSync("src/main.ts", "utf8");
    expect(mainSrc).toContain('import { PORTRAIT_ATLASES } from "./ui/portraits"');
    expect(mainSrc).not.toContain('import { PORTRAITS_ATLAS } from "./ui/portraits"');
    expect(mainSrc).toContain("warmPortraits:");
    expect(mainSrc).toContain(
      "Promise.all(PORTRAIT_ATLASES.map((a) => assets.decodeAtlasImage(a))).then(invalidate)",
    );
  });

  it("declares polite atomic counts & list/listitem roles in Ribbons, Hearts & Encore", () => {
    const ribbonsSrc = readFileSync("src/ui/journal-ribbons.ts", "utf8");
    expect(ribbonsSrc).toContain('setAttribute(count, "aria-live", "polite")');
    expect(ribbonsSrc).toContain('setAttribute(count, "aria-atomic", "true")');
    expect(ribbonsSrc).toContain('setAttribute(grid, "role", "list")');
    expect(ribbonsSrc).toContain('setAttribute(tile, "role", "listitem")');

    const heartsSrc = readFileSync("src/ui/journal-hearts.ts", "utf8");
    expect(heartsSrc).toContain('setAttribute(count, "aria-live", "polite")');
    expect(heartsSrc).toContain('setAttribute(count, "aria-atomic", "true")');
    expect(heartsSrc).toContain('setAttribute(grid, "role", "list")');
    expect(heartsSrc).toContain('setAttribute(tile, "role", "listitem")');

    const encoreSrc = readFileSync("src/ui/journal-encore.ts", "utf8");
    expect(encoreSrc).toContain('setAttribute(count, "aria-live", "polite")');
    expect(encoreSrc).toContain('setAttribute(count, "aria-atomic", "true")');
    expect(encoreSrc).toContain('setAttribute(grid, "role", "list")');
    expect(encoreSrc).toContain('setAttribute(tile, "role", "listitem")');
  });

  it("preserves reference-identical Save Bookmarks re-exports and Vite chunk routing", () => {
    expect(saveBookmarkFeedbackEffect).toBe(cardFeedbackEffect);
    expect(saveBookmarksFooterHint).toBe(cardFooterHint);

    expect(saveBookmarkFeedbackEffect("open")).toBe("card-open");
    expect(saveBookmarkFeedbackEffect("close")).toBe("card-close");
    expect(saveBookmarkFeedbackEffect("select")).toBe("paper-flip");
    expect(saveBookmarkFeedbackEffect("copy")).toBe("toggle-on");
    expect(saveBookmarkFeedbackEffect("erase")).toBe("sticker-peel");

    expect(saveBookmarksFooterHint("keyboard", false)).toContain("Arrows Move");
    expect(saveBookmarksFooterHint("gamepad", false)).toContain("D-Pad Move");
    expect(saveBookmarksFooterHint("keyboard", true)).toContain("Tap a bookmark");

    expect(routeModule("/repo/src/ui/save-bookmarks-card.ts")).toBe("ui-overlays");
    expect(routeModule("/repo/src/ui/fish-art.ts")).toBe("ui-minigames");
  });

  it("enforces global < 580-line gate across every src/ui/*.ts & src/render/*.ts", () => {
    expect(lineCount("src/ui/save-bookmarks.ts")).toBeLessThan(400);
    expect(lineCount("src/ui/save-bookmarks-card.ts")).toBeLessThan(260);
    expect(lineCount("src/ui/fish.ts")).toBeLessThan(400);
    expect(lineCount("src/ui/fish-art.ts")).toBeLessThan(240);
    expect(lineCount("src/ui/journal-ribbons.ts")).toBeLessThan(320);
    expect(lineCount("src/ui/journal-hearts.ts")).toBeLessThan(260);
    expect(lineCount("src/ui/journal-encore.ts")).toBeLessThan(265);
    expect(lineCount("src/main.ts")).toBeLessThan(880);

    const uiFiles = listTsFiles("src/ui");
    const renderFiles = listTsFiles("src/render");
    expect(uiFiles.length).toBeGreaterThan(30);
    expect(renderFiles.length).toBeGreaterThan(20);

    for (const file of [...uiFiles, ...renderFiles]) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 580 lines (got ${lines})`).toBeLessThan(580);
    }
  });
});
