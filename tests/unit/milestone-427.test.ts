import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { POSTCARD_ALBUM_LIMIT, type SavedPostcard } from "../../src/platform/postcard-album";
import * as journalPostcards from "../../src/ui/journal-postcards";
import * as postcardFilters from "../../src/ui/journal-postcards-filters";
import { chunkGroups } from "../../vite.config";

const SAMPLE_JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/";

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

function makeCard(id: string, caption: string, subcaption = "Golden Afternoon"): SavedPostcard {
  return {
    id,
    filename: `cloverhollow-${id}.png`,
    caption,
    subcaption,
    dataUrl: SAMPLE_JPEG,
  };
}

describe(
  "Milestone 426: Postcard Scrapbook Dynamic Area/Pinned Filter Bar & Capacity Progress Meter",
  () => {
    it("extracts area labels, builds dynamic filter chips, filters & auto-recovers cleanly", () => {
      const bay1 = makeCard("pc-bay-1", "Bubblegum Bay · Wilds of Cloverhollow", "Coastal Breeze");
      const bay2 = makeCard("pc-bay-2", "Bubblegum Bay · Wilds of Cloverhollow", "Sunshower");
      const plaza = makeCard("pc-plaza-1", "Town Plaza · Wilds of Cloverhollow", "Sunny Stroll");

      expect(postcardFilters.postcardAreaLabel(bay1)).toBe("Bubblegum Bay");
      expect(postcardFilters.postcardAreaLabel(plaza)).toBe("Town Plaza");
      expect(postcardFilters.postcardAreaLabel({ caption: "Wilds of Cloverhollow" })).toBe(
        "Wilds of Cloverhollow",
      );

      // Empty album produces no chips.
      expect(postcardFilters.buildPostcardFilterChips([], null)).toEqual([]);

      // Single-photo unpinned album stays ultra-clean with All · 1 only.
      expect(postcardFilters.buildPostcardFilterChips([bay1], null)).toEqual([
        { id: "all", label: "All", count: 1 },
      ]);

      // Single-photo pinned album shows All · 1 + ★ In Room · 1 with no redundant area chip.
      expect(postcardFilters.buildPostcardFilterChips([bay1], bay1.id)).toEqual([
        { id: "all", label: "All", count: 1 },
        { id: "pinned", label: "★ In Room", count: 1 },
      ]);

      // Multi-area + pinned album builds All, ★ In Room, and distinct areas in album order.
      const entries = [bay1, plaza, bay2];
      const chips = postcardFilters.buildPostcardFilterChips(entries, bay1.id);
      expect(chips).toEqual([
        { id: "all", label: "All", count: 3 },
        { id: "pinned", label: "★ In Room", count: 1 },
        { id: "area:Bubblegum Bay", label: "Bubblegum Bay", count: 2 },
        { id: "area:Town Plaza", label: "Town Plaza", count: 1 },
      ]);

      // Filtering covers all, pinned, and area:... cleanly.
      expect(postcardFilters.filterSavedPostcards(entries, "all", bay1.id)).toEqual(entries);
      expect(postcardFilters.filterSavedPostcards(entries, "pinned", bay1.id)).toEqual([bay1]);
      expect(postcardFilters.filterSavedPostcards(entries, "pinned", null)).toEqual([]);
      expect(
        postcardFilters.filterSavedPostcards(entries, "area:Bubblegum Bay", bay1.id),
      ).toEqual([bay1, bay2]);
      expect(postcardFilters.filterSavedPostcards(entries, "area:Town Plaza", bay1.id)).toEqual([
        plaza,
      ]);

      // Auto-recovers to "all" when a pinned card is unpinned or the last area card is deleted.
      expect(postcardFilters.resolveActivePostcardFilter(chips, "pinned")).toBe("pinned");
      expect(postcardFilters.resolveActivePostcardFilter(chips, "area:Bubblegum Bay")).toBe(
        "area:Bubblegum Bay",
      );
      const afterUnpin = postcardFilters.buildPostcardFilterChips(entries, null);
      expect(postcardFilters.resolveActivePostcardFilter(afterUnpin, "pinned")).toBe("all");
      const afterDeletePlaza = postcardFilters.buildPostcardFilterChips([bay1, bay2], null);
      expect(
        postcardFilters.resolveActivePostcardFilter(afterDeletePlaza, "area:Town Plaza"),
      ).toBe("all");
    });

    it("enforces === re-exports, zero cycles, ARIA 1.2, CSS hygiene, type safety & line gates",
      () => {
        // 1. Reference-identical re-exports & zero <text> SVG nodes.
        expect(journalPostcards.HEADER_POSTCARD_ALBUM_MARKUP).toBe(
          postcardFilters.HEADER_POSTCARD_ALBUM_MARKUP,
        );
        expect(journalPostcards.EMPTY_ALBUM_MARKUP).toBe(postcardFilters.EMPTY_ALBUM_MARKUP);
        expect(postcardFilters.HEADER_POSTCARD_ALBUM_MARKUP).not.toMatch(/<text\b/i);
        expect(postcardFilters.EMPTY_ALBUM_MARKUP).not.toMatch(/<text\b/i);

        // 2. Zero circular imports & clean Vite ui-journal-modals chunk routing.
        const filtersSrc = readFileSync("src/ui/journal-postcards-filters.ts", "utf8");
        expect(filtersSrc).not.toMatch(/from\s+["']\.\/journal-postcards["']/);
        expect(filtersSrc).not.toMatch(/<text\b/i);
        expect(routeModule("/repo/src/ui/journal-postcards-filters.ts")).toBe("ui-journal-modals");
        expect(routeModule("/repo/src/ui/journal-postcards.ts")).toBe("ui-journal-modals");

        // 3. ARIA 1.2 & capacity progressbar wiring.
        expect(POSTCARD_ALBUM_LIMIT).toBe(6);
        expect(filtersSrc).toContain('setAttribute(filtersEl, "role", "group")');
        expect(filtersSrc).toContain('setAttribute(meter, "role", "progressbar")');
        expect(filtersSrc).toContain('setAttribute(meter, "aria-valuemin", "0")');
        expect(filtersSrc).toContain(
          'setAttribute(meter, "aria-valuemax", String(POSTCARD_ALBUM_LIMIT))',
        );
        expect(filtersSrc).toContain(
          'setAttribute(btn, "aria-pressed", pressed ? "true" : "false")',
        );

        // 4. CSS hygiene: zero-sticky-hover, #6b9e56 :focus-visible, dual Reduced Motion, touch.
        const css = readFileSync("src/ui/journal-postcards-filters.css", "utf8");
        expect(css).toContain(".journal-postcards-toolbar[hidden]");
        expect(css).toContain(".journal-postcards-filter:focus-visible");
        expect(css).toContain("outline: 3px solid #6b9e56;");
        expect(css).toContain("@media (hover: hover) and (pointer: fine)");
        expect(css).toContain("@media (prefers-reduced-motion: reduce)");
        expect(css).toContain(':root[data-reduced-motion="on"]');
        expect(css).toContain("-webkit-touch-callout: none;");
        const compactIdx = css.indexOf("@media (max-height: 500px)");
        const touchIdx = css.indexOf(':root[data-touch="on"] .journal-postcards-filter');
        expect(compactIdx).toBeGreaterThan(-1);
        expect(touchIdx).toBeGreaterThan(compactIdx);
        expect(css.slice(touchIdx)).toContain("min-height: 44px;");

        // 5. Strict per-file budgets, zero any/non-const as casts, <= 100-col lint & <= 440 gate.
        expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);
        expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThanOrEqual(330);
        expect(lineCount("src/ui/journal-postcards-filters.ts")).toBeLessThan(215);
        expect(lineCount("src/ui/journal-postcards-filters.css")).toBeLessThan(115);

        for (const file of [
          "src/ui/journal-postcards.ts",
          "src/ui/journal-postcards-filters.ts",
        ]) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = raw
            .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
            .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
            .replace(/\b(?:import|export)\b[^;]*/g, "");
          expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of raw.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 440 lines (got ${lines})`).toBeLessThanOrEqual(440);
        }
      },
    );
  },
);
