import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, evaluatePuzzleLedger, resolveStoryHint } from "../../src/core";
import {
  emptyPuzzleFilterMessage,
  filterPuzzleEntries,
  PUZZLE_FILTERS,
  type PuzzleFilterId,
} from "../../src/ui/journal-chronicle-puzzles";
import {
  formatChronicleRouteBreadcrumbs,
  storyHintSignature,
} from "../../src/ui/journal-chronicle-story";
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

describe(
  "Milestone 401: Valley Chronicle Multi-Step ROUTE Breadcrumbs & 37-Puzzle Filter Bar",
  () => {
    it("formats ROUTE breadcrumbs cleanly across undefined, 0, 1, 2-4, and 6 areas", () => {
      expect(formatChronicleRouteBreadcrumbs(undefined)).toEqual([]);
      expect(formatChronicleRouteBreadcrumbs([])).toEqual([]);
      expect(formatChronicleRouteBreadcrumbs(["", "   "])).toEqual([]);
      expect(formatChronicleRouteBreadcrumbs(["Town plaza"])).toEqual([]);
      expect(formatChronicleRouteBreadcrumbs(["  Town plaza  ", " "])).toEqual([]);

      expect(formatChronicleRouteBreadcrumbs(["Town plaza", "Cloverhollow Arcade"])).toEqual([
        "Town plaza",
        "Cloverhollow Arcade",
      ]);
      expect(
        formatChronicleRouteBreadcrumbs([" Town plaza ", " ", "Meadow Park", " Clover Hills "]),
      ).toEqual(["Town plaza", "Meadow Park", "Clover Hills"]);
      expect(
        formatChronicleRouteBreadcrumbs([
          "Town plaza",
          "Meadow Park",
          "Clover Hills",
          "Whispering Woods",
        ]),
      ).toEqual(["Town plaza", "Meadow Park", "Clover Hills", "Whispering Woods"]);
      expect(
        formatChronicleRouteBreadcrumbs([
          "Fae's bedroom",
          "Kitchen",
          "Town plaza",
          "Sunberry Lane",
          "Willowbrook Crossing",
          "Bubblegum Bay",
        ]),
      ).toEqual(["Fae's bedroom", "Kitchen", "…", "Bubblegum Bay"]);

      // Live resolveStoryHint verification + storyHintSignature sensitivity to routeNames.
      const { world, fixtures } = loadContent();
      const plazaFixture = fixtures.plaza;
      if (plazaFixture === undefined) throw new Error("Missing plaza fixture");

      const sameHint = resolveStoryHint(
        world,
        createState(world, {
          ...plazaFixture,
          variables: { ...plazaFixture.variables, ate_breakfast: true },
        }),
      );
      expect(formatChronicleRouteBreadcrumbs(sameHint.routeNames)).toEqual([]);

      const hillsBase = createState(world, {
        ...plazaFixture,
        variables: {
          ...plazaFixture.variables,
          ate_breakfast: true,
          club_open: true,
          art_open: true,
          mill_bell_keepsake: true,
        },
      });
      const hillsHint = resolveStoryHint(world, {
        ...hillsBase,
        critters: {
          ...hillsBase.critters,
          "art-teacher": "calm" as const,
          custodian: "calm" as const,
          "mill-keeper": "calm" as const,
        },
      });
      expect(formatChronicleRouteBreadcrumbs(hillsHint.routeNames)).toEqual([
        "Town plaza",
        "Meadow Park",
        "Clover Hills",
      ]);

      const bayHint = resolveStoryHint(
        world,
        createState(world, {
          ...plazaFixture,
          variables: {
            ...plazaFixture.variables,
            ate_breakfast: true,
            club_open: true,
            bay_road_open: true,
          },
        }),
      );
      expect(formatChronicleRouteBreadcrumbs(bayHint.routeNames)).toEqual([
        "Town plaza",
        "Sunberry Lane",
        "…",
        "Bubblegum Bay",
      ]);
      expect(storyHintSignature(hillsHint)).not.toBe(
        storyHintSignature({ ...hillsHint, routeNames: ["Town plaza", "Clover Hills"] }),
      );
    });

    it("filters all 37 real spatial puzzles cleanly across all 6 status/tool PuzzleFilterIds",
      () => {
      expect(PUZZLE_FILTERS.map((f) => f.id)).toEqual([
        "all",
        "unsolved",
        "solved",
        "lantern",
        "lasso",
        "flute",
      ]);

      const { world } = loadContent();
      const partial = evaluatePuzzleLedger(world, {
        puzzles: {
          "gym-supply-puzzle": true,
          "bay-solar-cache": true,
          "cavern-geode-vault": true,
          "woods-sunbeam-cache": true,
        },
      });

      expect(filterPuzzleEntries(partial.entries, "all")).toHaveLength(37);
      expect(filterPuzzleEntries(partial.entries, "unsolved")).toHaveLength(33);
      expect(filterPuzzleEntries(partial.entries, "solved")).toHaveLength(4);
      expect(filterPuzzleEntries(partial.entries, "lantern")).toHaveLength(16);
      expect(filterPuzzleEntries(partial.entries, "lasso")).toHaveLength(11);
      expect(filterPuzzleEntries(partial.entries, "flute")).toHaveLength(12);

      // Every returned entry strictly matches its filter predicate.
      expect(filterPuzzleEntries(partial.entries, "solved").every((e) => e.solved)).toBe(true);
      expect(filterPuzzleEntries(partial.entries, "unsolved").every((e) => !e.solved)).toBe(true);
      expect(
        filterPuzzleEntries(partial.entries, "lantern").every((e) =>
          e.mechanics.some((m) => /Prism|Lantern/i.test(m)),
        ),
      ).toBe(true);
      expect(
        filterPuzzleEntries(partial.entries, "lasso").every((e) =>
          e.mechanics.some((m) => /Lasso/i.test(m)),
        ),
      ).toBe(true);
      expect(
        filterPuzzleEntries(partial.entries, "flute").every((e) =>
          e.mechanics.some((m) => /Flute/i.test(m)),
        ),
      ).toBe(true);

      // Empty/full edge cases & empty-state copy across all 6 filter IDs (zero Milo).
      const empty = evaluatePuzzleLedger(world, {});
      expect(filterPuzzleEntries(empty.entries, "solved")).toHaveLength(0);
      expect(filterPuzzleEntries(empty.entries, "unsolved")).toHaveLength(37);

      const allFlags: Record<string, boolean> = Object.fromEntries(
        empty.entries.map((entry) => [entry.id, true]),
      );
      const full = evaluatePuzzleLedger(world, { puzzles: allFlags });
      expect(filterPuzzleEntries(full.entries, "solved")).toHaveLength(37);
      expect(filterPuzzleEntries(full.entries, "unsolved")).toHaveLength(0);

      const allFilters: readonly PuzzleFilterId[] = [
        "all",
        "unsolved",
        "solved",
        "lantern",
        "lasso",
        "flute",
      ];
      for (const id of allFilters) {
        const msg = emptyPuzzleFilterMessage(id);
        expect(msg.length).toBeGreaterThan(10);
        expect(msg).not.toMatch(/milo/i);
      }
    });

    it(
      "enforces zero-cycle routing, ARIA 1.2, CSS hygiene, strict TS & <= 460-line src/ gate",
      () => {
        expect(routeModule("/repo/src/ui/journal-chronicle.ts")).toBe("ui-journal-modals");
        expect(routeModule("/repo/src/ui/journal-chronicle-story.ts")).toBe("ui-journal-modals");
        expect(routeModule("/repo/src/ui/journal-chronicle-puzzles.ts")).toBe("ui-journal-modals");

        const storySrc = readFileSync("src/ui/journal-chronicle-story.ts", "utf8");
        expect(storySrc).not.toMatch(/from\s+["']\.\/maddie-hint["']/);
        expect(storySrc).not.toMatch(/from\s+["']\.\/journal-chronicle["']/);
        expect(storySrc).toContain('setAttribute(routeTrail, "role", "list")');
        expect(storySrc).toContain('setAttribute(routeTrail, "aria-label", "Story route steps")');
        expect(storySrc).toContain('setAttribute(hop, "role", "listitem")');
        expect(storySrc).toContain('setAttribute(sep, "aria-hidden", "true")');
        expect(storySrc).toContain("routeRow.hidden = hops.length === 0;");

        const puzSrc = readFileSync("src/ui/journal-chronicle-puzzles.ts", "utf8");
        expect(puzSrc).not.toMatch(/from\s+["']\.\/journal-chronicle(?:-acts)?["']/);
        expect(puzSrc).toContain('setAttribute(root, "role", "group")');
        expect(puzSrc).toContain('setAttribute(root, "aria-label", "Filter spatial puzzles")');
        expect(puzSrc).toContain('btn.type = "button";');
        expect(puzSrc).toContain('setAttribute(btn, "aria-pressed"');
        expect(puzSrc).toContain('setAttribute(empty, "role", "listitem")');

        const puzCss = readFileSync("src/ui/journal-chronicle-puzzles.css", "utf8");
        expect(puzCss).toContain(".journal-puzzle-filters[hidden]");
        expect(puzCss).toContain(".journal-puzzle-filter:focus-visible");
        expect(puzCss).toContain("outline: 3px solid #6b9e56;");
        expect(puzCss).toContain("@media (hover: hover) and (pointer: fine)");
        expect(puzCss).toContain("@media (prefers-reduced-motion: reduce)");
        expect(puzCss).toContain(':root[data-reduced-motion="on"] .journal-puzzle-filter');
        const compactIdx = puzCss.indexOf("@media (max-height: 500px)");
        const touchIdx = puzCss.indexOf(':root[data-touch="on"] .journal-puzzle-filter');
        expect(compactIdx).toBeGreaterThan(-1);
        expect(touchIdx).toBeGreaterThan(compactIdx);
        expect(puzCss.slice(touchIdx)).toContain("min-height: 44px;");

        const chronCss = readFileSync("src/ui/journal-chronicle.css", "utf8");
        expect(chronCss).toContain(".journal-chronicle-route[hidden]");
        expect(chronCss).toContain(".journal-chronicle-route .journal-chronicle-step-tag");
        expect(chronCss).toContain(".journal-chronicle-hop.is-dest");

        // Individual strict line budgets + permanent global <= 460-line gate.
        expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(340);
        expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThanOrEqual(336);
        expect(lineCount("src/ui/journal-chronicle-story.ts")).toBeLessThan(120);
        expect(lineCount("src/ui/journal-chronicle-puzzles.ts")).toBeLessThan(120);
        expect(lineCount("src/ui/journal-chronicle-puzzles.css")).toBeLessThan(160);

        for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 460 lines (got ${lines})`).toBeLessThanOrEqual(460);
        }

        // Strict zero-any, zero non-const as casts, and <= 100-col lint on touched TS files.
        for (const file of [
          "src/ui/journal-chronicle.ts",
          "src/ui/journal-chronicle-story.ts",
          "src/ui/journal-chronicle-puzzles.ts",
        ]) {
          const src = readFileSync(file, "utf8");
          const codeOnly = src
            .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
            .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
            .replace(/\b(?:import|export)\b[^;]*/g, "");
          expect(codeOnly, `${file} has forbidden any / non-const as`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of src.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} > 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
