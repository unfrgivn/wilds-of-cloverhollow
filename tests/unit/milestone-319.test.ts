import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createJournalTreasuresCard,
  formatTreasuresHubCount,
  isTreasuresDismissKey,
  stepTreasuresShelfIndex,
} from "../../src/ui/journal-treasures-card";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

function keyEvent(
  key: string,
  mods?: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
): Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey"> {
  return {
    key,
    ctrlKey: mods?.ctrlKey ?? false,
    metaKey: mods?.metaKey ?? false,
    altKey: mods?.altKey ?? false,
  };
}

describe("Milestone 317: Field Treasures Dedicated Storybook Collections Hub Shelf", () => {
  it("formats hub counts & handles Escape/X/B dismissal while ignoring modified keys", () => {
    expect(typeof createJournalTreasuresCard).toBe("function");
    expect(formatTreasuresHubCount(0)).toBe("");
    expect(formatTreasuresHubCount(1)).toBe("1 Album & Guide");
    expect(formatTreasuresHubCount(10)).toBe("10 Albums & Guides");
    expect(formatTreasuresHubCount(11)).toBe("11 Albums & Guides");

    expect(isTreasuresDismissKey(keyEvent("Escape"))).toBe(true);
    expect(isTreasuresDismissKey(keyEvent("x"))).toBe(true);
    expect(isTreasuresDismissKey(keyEvent("X"))).toBe(true);
    expect(isTreasuresDismissKey(keyEvent("b"))).toBe(true);
    expect(isTreasuresDismissKey(keyEvent("B"))).toBe(true);

    // Browser/OS shortcuts (Ctrl+B, Meta+B, Alt+X) must never dismiss Field Treasures.
    expect(isTreasuresDismissKey(keyEvent("b", { ctrlKey: true }))).toBe(false);
    expect(isTreasuresDismissKey(keyEvent("B", { metaKey: true }))).toBe(false);
    expect(isTreasuresDismissKey(keyEvent("x", { ctrlKey: true }))).toBe(false);
    expect(isTreasuresDismissKey(keyEvent("x", { altKey: true }))).toBe(false);
    expect(isTreasuresDismissKey(keyEvent("ArrowRight"))).toBe(false);
    expect(isTreasuresDismissKey(keyEvent("Enter"))).toBe(false);
  });

  it("steps shelf focus across ArrowLeft/ArrowRight/Home/End with wrap", () => {
    expect(stepTreasuresShelfIndex(-1, 0, "ArrowRight")).toBe(-1);
    expect(stepTreasuresShelfIndex(-1, 11, "ArrowRight")).toBe(0);
    expect(stepTreasuresShelfIndex(-1, 11, "ArrowLeft")).toBe(10);
    expect(stepTreasuresShelfIndex(-1, 11, "Home")).toBe(0);
    expect(stepTreasuresShelfIndex(-1, 11, "End")).toBe(10);

    expect(stepTreasuresShelfIndex(0, 11, "ArrowRight")).toBe(1);
    expect(stepTreasuresShelfIndex(10, 11, "ArrowRight")).toBe(0);
    expect(stepTreasuresShelfIndex(0, 11, "ArrowLeft")).toBe(10);
    expect(stepTreasuresShelfIndex(5, 11, "ArrowLeft")).toBe(4);
    expect(stepTreasuresShelfIndex(5, 11, "Home")).toBe(0);
    expect(stepTreasuresShelfIndex(5, 11, "End")).toBe(10);
  });

  it("mounts dedicated toolbar shelf, groups 11 launchers, and meets CSS/line/col gates", () => {
    expect(routeModule("/repo/src/ui/journal-treasures-card.ts")).toBe("ui-journal-modals");

    const cardTs = readFileSync("src/ui/journal-treasures-card.ts", "utf8");
    expect(cardTs).toContain('import "./journal-treasures-shelf.css";');
    expect(cardTs).toContain('const shelf = element("nav", "journal-treasures-shelf");');
    expect(cardTs).toContain('shelf.setAttribute("role", "toolbar");');
    expect(cardTs).toContain('shelf.setAttribute("aria-label", "Valley collections and guides");');
    expect(cardTs).toContain("titleWrap.append(title, hubCount);");
    expect(cardTs).toContain(
      "head, masteryBar.root, shelf, stamps, blessings.root, " +
        "keepsakesSec.section, catchSec.section,",
    );
    expect(cardTs).toContain("options?.onStep?.()");

    const fieldNoteTs = readFileSync("src/ui/journal-field-note.ts", "utf8");
    expect(fieldNoteTs).toContain("onStep: options?.onStep");
    expect(fieldNoteTs).toContain("treasures.shelf.append(");
    expect(fieldNoteTs).not.toContain("treasures.titleWrap.append(");

    // Verify logical storybook grouping order of all 11 showcase launchers on the shelf.
    const shelfMatch = fieldNoteTs.match(/treasures\.shelf\.append\(([\s\S]*?)\);/);
    expect(shelfMatch).not.toBeNull();
    const shelfOrder = (shelfMatch?.[1] ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    expect(shelfOrder).toEqual([
      "chronicle.treasuresBtn",
      "skillBook.treasuresBtn",
      "cast.treasuresBtn",
      "heartsAlbum.treasuresBtn",
      "badgesShowcase.treasuresBtn",
      "ribbonsShowcase.treasuresBtn",
      "encoreCase.treasuresBtn",
      "arcade.treasuresBtn",
      "worldAtlas.treasuresBtn",
      "jukeboxAlbum.treasuresBtn",
      "postcardsAlbum.treasuresBtn",
      "weatherAlmanac.treasuresBtn",
    ]);

    const shelfCss = readFileSync("src/ui/journal-treasures-shelf.css", "utf8");
    expect(shelfCss).toContain(".journal-treasures-shelf");
    expect(shelfCss).toContain(".journal-treasures-hub-count");
    expect(shelfCss).toContain(":focus-visible");
    expect(shelfCss).toContain("#6b9e56");
    expect(shelfCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(shelfCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(shelfCss).toContain(':root[data-reduced-motion="on"]');
    expect(shelfCss).toContain("-webkit-touch-callout: none;");
    expect(shelfCss).toContain(':root[data-touch="on"] .journal-treasures-shelf > button');
    expect(shelfCss).toContain("min-height: 44px;");

    expect(lineCount("src/ui/journal-treasures-card.ts")).toBeLessThan(270);
    expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);
    expect(lineCount("src/ui/journal-treasures-shelf.css")).toBeLessThan(130);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort();
    for (const file of uiFiles) {
      const count = lineCount(join("src/ui", file));
      expect(count, `src/ui/${file} must stay < 560 lines (got ${count})`).toBeLessThan(560);
    }

    for (const file of ["src/ui/journal-treasures-card.ts", "src/ui/journal-field-note.ts"]) {
      const lines = readFileSync(file, "utf8").split("\n");
      for (const [idx, line] of lines.entries()) {
        expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
      }
    }
  });
});
