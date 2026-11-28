import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as JournalViewModel from "../../src/shell/journal-view-model";
import * as ViewModels from "../../src/shell/view-models";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe(
  "Milestone 250: Charm Pins Keyboard/ARIA, Vitals Overlay Hygiene & Journal View-Model Split",
  () => {
    it("hides .overworld-vitals and .overworld-heal-toast across all 13 overlay states", () => {
      const css = readFileSync("src/ui/overworld-vitals.css", "utf8");
      const states: readonly string[] = [
        ':root[data-photo="on"]',
        ':root[data-title="open"]',
        ':root[data-credits="open"]',
        ':root[data-battle="open"]',
        ':root[data-defeat="open"]',
        ':root[data-cutscene="open"]',
        ':root[data-journal="open"]',
        ':root[data-arcade="open"]',
        ':root[data-shrine="open"]',
        ':root[data-decor="open"]',
        ':root[data-workbench="open"]',
        ':root[data-flute-wheel="open"]',
        ':root[data-travel-vignette="open"]',
      ];
      expect(states).toHaveLength(13);

      const hideBlock =
        css.match(/:root\[data-photo="on"\][^{]*\{[^}]*display:\s*none;/s)?.[0] ?? "";
      expect(hideBlock.length).toBeGreaterThan(0);

      for (const state of states) {
        expect(hideBlock, `missing ${state} .overworld-vitals`).toContain(
          `${state} .overworld-vitals`,
        );
        expect(hideBlock, `missing ${state} .overworld-heal-toast`).toContain(
          `${state} .overworld-heal-toast`,
        );
      }

      expect(css).toContain(':root[data-reduced-motion="on"]');
      expect(css).toContain("-webkit-touch-callout: none;");
    });

    it("wires aria-live, [/], PageUp/PageDown, Arrow/Home/End, and x/b close in badges", () => {
      const src = readFileSync("src/ui/journal-badges.ts", "utf8");

      expect(src).toContain('ppPill.setAttribute("aria-live", "polite")');
      expect(src).toContain('countPill.setAttribute("aria-live", "polite")');
      expect(src).toContain('from "./journal-nav"');
      expect(src).toContain("applyModalScrollKey");
      expect(src).toContain('from "./journal-overlay-nav"');
      expect(src).toContain("focusableOverlayButtons");

      expect(src).toContain("BracketLeft");
      expect(src).toContain("BracketRight");
      expect(src).toContain("PageDown");
      expect(src).toContain("PageUp");
      expect(src).toContain("ArrowDown");
      expect(src).toContain("ArrowUp");
      expect(src).toContain("ArrowLeft");
      expect(src).toContain("ArrowRight");
      expect(src).toContain("Home");
      expect(src).toContain("End");
      expect(src).toContain('"x"');
      expect(src).toContain('"b"');
      expect(src).toContain("!event.ctrlKey && !event.metaKey && !event.altKey");
    });

    it("re-exports Journal & Credits view models identically and enforces line budgets", () => {
      expect(ViewModels.buildJournalView).toBe(JournalViewModel.buildJournalView);
      expect(ViewModels.buildCreditsView).toBe(JournalViewModel.buildCreditsView);
      expect(ViewModels.cropCreditFrame).toBe(JournalViewModel.cropCreditFrame);

      const journalVmSrc = readFileSync("src/shell/journal-view-model.ts", "utf8");
      expect(journalVmSrc).not.toMatch(/from\s+["']pixi\.js["']/);
      expect(journalVmSrc).not.toMatch(/from\s+["']\.\/view-models["']/);

      expect(lineCount("src/shell/view-models.ts")).toBeLessThan(560);
      expect(lineCount("src/shell/journal-view-model.ts")).toBeLessThan(480);
      expect(lineCount("src/ui/journal-badges.ts")).toBeLessThan(580);
    });
  },
);
