import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as Journal from "../../src/core/journal";
import * as JournalProgress from "../../src/core/journal-progress";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe(
  "Milestone 251: Touch >= 44 px Vitals/Camp, Charm Pins Filter Foley & Journal Progress Split",
  () => {
    it("enforces >= 44 px touch targets on journal camp/treat pills and overworld vitals", () => {
      const journalCss = readFileSync("src/ui/journal.css", "utf8");
      const lastCompactMedia = journalCss.lastIndexOf("@media (max-height: 500px)");
      const touchCampPattern = new RegExp(
        ':root\\[data-touch="on"\\] \\.journal-camp-btn,\\s*' +
          ':root\\[data-touch="on"\\] \\.journal-treat-pill\\s*\\{[^}]*\\}',
      );
      const touchCampRule = journalCss.match(touchCampPattern);
      expect(touchCampRule, "missing :root[data-touch=\"on\"] camp/treat 44px rule").not.toBeNull();
      const ruleText = touchCampRule?.[0] ?? "";
      expect(ruleText).toContain("min-height: 44px;");
      expect(ruleText).toContain("padding: 6px 12px;");
      expect(journalCss.indexOf(ruleText)).toBeGreaterThan(lastCompactMedia);

      const vitalsCss = readFileSync("src/ui/overworld-vitals.css", "utf8");
      const touchVitalsRule = vitalsCss.match(
        /:root\[data-touch="on"\] \.overworld-vitals\s*\{[^}]*\}/,
      );
      expect(touchVitalsRule, "missing :root[data-touch=\"on\"] .overworld-vitals rule")
        .not.toBeNull();
      expect(touchVitalsRule?.[0] ?? "").toContain("min-height: 44px;");
      expect(touchVitalsRule?.[0] ?? "").toContain("justify-content: center;");
      expect(vitalsCss.indexOf(touchVitalsRule?.[0] ?? "")).toBeGreaterThan(
        vitalsCss.lastIndexOf("@media (min-width: 1000px)"),
      );

      const vitalsTs = readFileSync("src/ui/overworld-vitals.ts", "utf8");
      expect(vitalsTs).toContain('toast.setAttribute("aria-live", "polite")');
      expect(vitalsTs).toContain('toast.setAttribute("aria-atomic", "true")');
    });

    it("wires Backpack Charm Pins filter foley through journal -> shell-bindings", () => {
      const badgesTs = readFileSync("src/ui/journal-badges.ts", "utf8");
      expect(badgesTs).toContain("onFilterChange?: () => void;");
      expect(badgesTs).toContain("options?.onFilterChange?.();");

      const fieldNoteTs = readFileSync("src/ui/journal-field-note.ts", "utf8");
      expect(fieldNoteTs).toContain("onBadgesFilter?: () => void;");
      expect(fieldNoteTs).toContain("onFilterChange: options?.onBadgesFilter");

      const journalTs = readFileSync("src/ui/journal.ts", "utf8");
      expect(journalTs).toContain("onBadgesFilter: (callback: () => void) => void;");
      expect(journalTs).toContain("onBadgesFilter: () => onBadgesFilter()");

      const bindingsTs = readFileSync("src/shell/shell-bindings.ts", "utf8");
      const badgesBindingPattern = new RegExp(
        'ui\\.journal\\.onBadgesFilter\\(\\(\\) => \\{\\s*' +
          'sound\\.playEffect\\("paper-flip"\\);\\s*lightHaptic\\(\\);\\s*\\}\\);',
      );
      expect(bindingsTs).toMatch(badgesBindingPattern);
    });

    it("re-exports journal-progress identically, stays pure, and obeys line budgets", () => {
      expect(Journal.STAR_GEM_VARIABLES).toBe(JournalProgress.STAR_GEM_VARIABLES);
      expect(Journal.starGemsFound).toBe(JournalProgress.starGemsFound);
      expect(Journal.journalStarGems).toBe(JournalProgress.journalStarGems);
      expect(Journal.carriedTreats).toBe(JournalProgress.carriedTreats);
      expect(Journal.journalKeepsakes).toBe(JournalProgress.journalKeepsakes);
      expect(Journal.journalFish).toBe(JournalProgress.journalFish);
      expect(Journal.journalProgress).toBe(JournalProgress.journalProgress);
      expect(Journal.valleyCompletion).toBe(JournalProgress.valleyCompletion);
      expect(Journal.creditsSummary).toBe(JournalProgress.creditsSummary);

      const progressSrc = readFileSync("src/core/journal-progress.ts", "utf8");
      for (const forbidden of [
        /\bwindow\b/,
        /\bdocument\b/,
        /from\s+["']pixi\.js["']/,
        /\bsetTimeout\b/,
        /\bsetInterval\b/,
        /\bDate\b/,
        /Math\.random/,
        /from\s+["']\.\/journal["']/,
      ]) {
        expect(progressSrc, `journal-progress.ts must not match ${forbidden}`)
          .not.toMatch(forbidden);
      }

      expect(lineCount("src/core/journal.ts")).toBeLessThan(580);
      expect(lineCount("src/core/journal-progress.ts")).toBeLessThan(430);
      expect(lineCount("src/ui/journal-badges.ts")).toBeLessThan(590);
      expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(600);
      expect(lineCount("src/ui/journal.ts")).toBeLessThan(600);
    });
  },
);
