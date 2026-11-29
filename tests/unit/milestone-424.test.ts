import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as journalNav from "../../src/ui/journal-nav";
import * as journalNavKeys from "../../src/ui/journal-nav-keys";
import * as sticker from "../../src/ui/sticker";
import * as stickerPrompts from "../../src/ui/sticker-prompts";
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

const ALL_JOURNAL_MODAL_FILES: readonly string[] = [
  "src/ui/journal-arcade.ts",
  "src/ui/journal-badges.ts",
  "src/ui/journal-bestiary.ts",
  "src/ui/journal-cast.ts",
  "src/ui/journal-chronicle.ts",
  "src/ui/journal-encore.ts",
  "src/ui/journal-gems-ledger.ts",
  "src/ui/journal-hearts.ts",
  "src/ui/journal-jukebox.ts",
  "src/ui/journal-postcards.ts",
  "src/ui/journal-ribbons.ts",
  "src/ui/journal-skill-book.ts",
  "src/ui/journal-weather.ts",
  "src/ui/journal-world-atlas.ts",
  "src/ui/journal-treasures-card.ts",
];

const UPGRADED_ACTIVATE_KEY_FILES: readonly string[] = [
  "src/ui/journal-arcade.ts",
  "src/ui/journal-chronicle.ts",
  "src/ui/journal-encore.ts",
  "src/ui/journal-gems-ledger.ts",
  "src/ui/journal-hearts.ts",
  "src/ui/journal-jukebox.ts",
  "src/ui/journal-postcards.ts",
  "src/ui/journal-ribbons.ts",
  "src/ui/journal-skill-book.ts",
  "src/ui/journal-treasures-card.ts",
];

describe(
  "Milestone 424: 100% Repeat-Safe Journal Enter/Space, OST Toolbar Parity & Headroom Splits",
  () => {
    it(
      "guards Enter/Space activation against repeat & Ctrl/Meta/Alt via isModalActivateKey",
      () => {
      expect(journalNav.isModalActivateKey({ code: "Enter", key: "Enter" })).toBe(true);
      expect(journalNav.isModalActivateKey({ code: "Space", key: " " })).toBe(true);
      expect(journalNav.isModalActivateKey({ code: "Enter", key: "Enter", repeat: false })).toBe(
        true,
      );

      expect(journalNav.isModalActivateKey({ code: "Enter", key: "Enter", repeat: true })).toBe(
        false,
      );
      expect(journalNav.isModalActivateKey({ code: "Space", key: " ", repeat: true })).toBe(false);
      expect(journalNav.isModalActivateKey({ code: "Enter", key: "Enter", ctrlKey: true })).toBe(
        false,
      );
      expect(journalNav.isModalActivateKey({ code: "Enter", key: "Enter", metaKey: true })).toBe(
        false,
      );
      expect(journalNav.isModalActivateKey({ code: "Space", key: " ", altKey: true })).toBe(false);
      expect(journalNav.isModalActivateKey({ code: "Escape", key: "Escape" })).toBe(false);
      expect(journalNav.isModalActivateKey({ code: "KeyA", key: "a" })).toBe(false);
      expect(journalNav.isModalActivateKey({ code: "Enter" })).toBe(false);
    });

    it(
      "enforces 100% repeat-safe Enter/Space activation across all 14 Journal modals & Hub",
      () => {
        expect(ALL_JOURNAL_MODAL_FILES).toHaveLength(15);

        const unguardedPattern = new RegExp(
          String.raw`(?<!repeat\s*&&\s*)\(\s*(?:event\.)?key\s*===\s*"Enter"\s*\|\|` +
            String.raw`\s*(?:event\.)?key\s*===\s*" "\s*\)`,
        );
        for (const file of ALL_JOURNAL_MODAL_FILES) {
          const code = stripComments(readFileSync(file, "utf8"));
          expect(code, `${file} must have zero unguarded Enter/Space checks`).not.toMatch(
            unguardedPattern,
          );
        }

        for (const file of UPGRADED_ACTIVATE_KEY_FILES) {
          const src = readFileSync(file, "utf8");
          expect(src, `${file} must call isModalActivateKey(event)`).toContain(
            "isModalActivateKey(event)",
          );
        }

        const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
        expect(navSrc).toContain("isModalActivateKey(event)");
      },
    );

    it(
      "wires nowEnhancer.jumpBtn into Soundtrack Album barBtns & repeat-safe S/F/P (< 360 lines)",
      () => {
        const jukeboxSrc = readFileSync("src/ui/journal-jukebox.ts", "utf8");
        expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
        expect(jukeboxSrc.split("\n").length).toBeLessThan(360);

        const barStart = jukeboxSrc.indexOf("const barBtns = [");
        const barEnd = jukeboxSrc.indexOf(
          ".filter((btn) => !btn.disabled && !btn.hidden);",
          barStart,
        );
        expect(barStart).toBeGreaterThan(-1);
        expect(barEnd).toBeGreaterThan(barStart);
        const barBlock = jukeboxSrc.slice(barStart, barEnd);
        expect(barBlock).toContain("homeRecordBtn");
        expect(barBlock).toContain("nowEnhancer.jumpBtn");

        const sIdx = jukeboxSrc.indexOf('if ((key === "s" || key === "S") && noMod)');
        const fIdx = jukeboxSrc.indexOf('if ((key === "f" || key === "F") && noMod)');
        const pIdx = jukeboxSrc.indexOf('if ((key === "p" || key === "P") && noMod)');
        expect(sIdx).toBeGreaterThan(-1);
        expect(fIdx).toBeGreaterThan(sIdx);
        expect(pIdx).toBeGreaterThan(fIdx);
        expect(jukeboxSrc.slice(sIdx, fIdx)).toContain("!event.repeat");
        expect(jukeboxSrc.slice(fIdx, pIdx)).toContain("!event.repeat");
        expect(jukeboxSrc.slice(pIdx, pIdx + 140)).toContain("event.repeat");
      },
    );

    it(
      "re-exports journal-nav-keys & sticker-prompts identically with zero cycles & line gates",
      () => {
        // 1. Reference-identical (===) re-exports: journal-nav-keys.ts -> journal-nav.ts.
        expect(journalNav.modalScrollDelta).toBe(journalNavKeys.modalScrollDelta);
        expect(journalNav.applyModalScrollKey).toBe(journalNavKeys.applyModalScrollKey);
        expect(journalNav.cycleIndex).toBe(journalNavKeys.cycleIndex);
        expect(journalNav.stepGridCardIndex).toBe(journalNavKeys.stepGridCardIndex);
        expect(journalNav.modalDigitIndex).toBe(journalNavKeys.modalDigitIndex);
        expect(journalNav.optionsTrackStep).toBe(journalNavKeys.optionsTrackStep);
        expect(journalNav.computeJournalScrollDelta).toBe(
          journalNavKeys.computeJournalScrollDelta,
        );
        expect(journalNav.pickNotesScrollTarget).toBe(journalNavKeys.pickNotesScrollTarget);
        expect(journalNav.isElementVisible).toBe(journalNavKeys.isElementVisible);
        expect(journalNav.isModalDismissKey).toBe(journalNavKeys.isModalDismissKey);
        expect(journalNav.isModalActivateKey).toBe(journalNavKeys.isModalActivateKey);

        // 2. Reference-identical (===) re-exports: sticker-prompts.ts -> sticker.ts.
        expect(sticker.clampPromptPosition).toBe(stickerPrompts.clampPromptPosition);
        expect(sticker.createPrompt).toBe(stickerPrompts.createPrompt);
        expect(sticker.createNoticeMarks).toBe(stickerPrompts.createNoticeMarks);

        // Pure runtime sanity checks on extracted modules.
        expect(
          stickerPrompts.clampPromptPosition(10, 10, 100, 40, 800, 600, {
            top: 10, right: 10, bottom: 10, left: 10,
          }),
        ).toEqual({ x: 60, y: 50 });
        expect(journalNavKeys.cycleIndex(0, 4, -1)).toBe(3);

        // 3. Zero circular imports & clean Vite chunk routing.
        const navKeysSrc = readFileSync("src/ui/journal-nav-keys.ts", "utf8");
        expect(navKeysSrc).not.toMatch(/from\s+["']\.\/journal-nav["']/);
        expect(routeModule("/repo/src/ui/journal-nav-keys.ts")).toBe("ui-journal-modals");
        expect(routeModule("/repo/src/ui/journal-nav.ts")).toBe("ui-journal-modals");

        const promptsSrc = readFileSync("src/ui/sticker-prompts.ts", "utf8");
        expect(promptsSrc).not.toMatch(/from\s+["']\.\/sticker["']/);
        expect(routeModule("/repo/src/ui/sticker-prompts.ts")).toBe("ui-overlays");
        expect(routeModule("/repo/src/ui/sticker.ts")).toBe("ui-overlays");

        // 4. Strict per-file headroom budgets & global <= 440 gate across all non-types.ts files.
        expect(lineCount("src/ui/journal-nav.ts")).toBeLessThan(290);
        expect(lineCount("src/ui/journal-nav-keys.ts")).toBeLessThan(200);
        expect(lineCount("src/ui/sticker.ts")).toBeLessThan(295);
        expect(lineCount("src/ui/sticker-prompts.ts")).toBeLessThan(180);
        expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
        expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(340);
        expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);
        expect(lineCount("src/ui/journal-treasures-card.ts")).toBeLessThan(270);
        expect(lineCount("src/ui/journal-hearts.ts")).toBeLessThan(260);
        expect(lineCount("src/ui/journal-encore.ts")).toBeLessThan(265);
        expect(lineCount("src/ui/journal-gems-ledger.ts")).toBeLessThan(310);

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 440 lines (got ${lines})`).toBeLessThanOrEqual(440);
        }

        // 5. Strict zero-any, zero-non-const-as, <= 100-col lint on every modified/created file.
        for (const file of [
          "src/ui/journal-nav-keys.ts",
          "src/ui/journal-nav.ts",
          "src/ui/sticker-prompts.ts",
          "src/ui/sticker.ts",
          ...UPGRADED_ACTIVATE_KEY_FILES,
        ]) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw).replace(
            /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
            '""',
          );
          expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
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
