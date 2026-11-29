import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  HEART_TO_HEARTS,
  heartToHeartMeta,
  heartToHeartSummary,
  setInkVariables,
  type HeartToHeartId,
} from "../../src/core";
import * as hearts from "../../src/ui/journal-hearts";
import * as heartsArt from "../../src/ui/journal-hearts-art";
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

describe(
  "Milestone 370: Heart-to-Heart Filter Pills, Keepsake Memory Spotlight & Key Hygiene",
  () => {
    it("steps filter pills circularly and filters 6 Heart-to-Hearts accurately", () => {
      expect(heartsArt.HEART_ALBUM_FILTERS).toEqual(["all", "done", "ready"]);
      expect(heartsArt.stepHeartAlbumFilter("all", 1)).toBe("done");
      expect(heartsArt.stepHeartAlbumFilter("done", 1)).toBe("ready");
      expect(heartsArt.stepHeartAlbumFilter("ready", 1)).toBe("all");
      expect(heartsArt.stepHeartAlbumFilter("all", -1)).toBe("ready");
      expect(heartsArt.stepHeartAlbumFilter("ready", -1)).toBe("done");
      expect(heartsArt.stepHeartAlbumFilter("done", -1)).toBe("all");

      const { world, fixtures } = loadContent();
      const plaza = fixtures.plaza;
      expect(plaza).toBeDefined();
      if (plaza === undefined) return;
      const base = createState(world, plaza);
      const ink = setInkVariables(base.ink, {
        ate_breakfast: true,
        sue_joined: true,
        bluebird_calmed: true,
        jordan_joined: true,
        has_lantern: true,
        clubhouse_claimed: true,
        milo_revealed: false,
        h2h_fae_maddie_done: true,
        h2h_fae_sue_done: true,
        h2h_fae_jordan_done: true,
        h2h_sue_jordan_done: false,
        h2h_clubhouse_trio_done: false,
        h2h_sanctuary_encore_done: false,
      });
      const summary = heartToHeartSummary(world, { ...base, ink });
      expect(summary.total).toBe(6);
      expect(summary.completed).toBe(3);

      const all = heartsArt.filterHeartEntries(summary.entries, "all");
      const done = heartsArt.filterHeartEntries(summary.entries, "done");
      const ready = heartsArt.filterHeartEntries(summary.entries, "ready");
      expect(all.map((e) => e.id)).toEqual(HEART_TO_HEARTS.map((s) => s.id));
      expect(done.map((e) => e.id)).toEqual(["fae-maddie", "fae-sue", "fae-jordan"]);
      expect(ready.map((e) => e.id)).toEqual(["sue-jordan", "clubhouse-trio"]);

      expect(heartsArt.emptyHeartFilterMessage("done")).toContain("floating heart bubbles");
      expect(heartsArt.emptyHeartFilterMessage("ready")).toContain("keep exploring");
      expect(heartsArt.emptyHeartFilterMessage("all")).toContain("No Heart-to-Hearts");
    });

    it("provides heartwarming keepsake quotes with strict spec §1.2 Milo secrecy", () => {
      const ids: readonly HeartToHeartId[] = HEART_TO_HEARTS.map((spec) => spec.id);
      expect(ids).toHaveLength(6);

      for (const id of ids) {
        const hidden = heartsArt.heartMemoryKeepsake(id, false);
        const metaHidden = heartToHeartMeta(id, false);
        expect(hidden.quote.trim().length, `${id} hidden quote`).toBeGreaterThan(15);
        expect(hidden.speaker.trim().length, `${id} hidden speaker`).toBeGreaterThan(0);
        expect(hidden.pinLabel).toBe(metaHidden.pinLabel);
        expect(hidden.quote, `${id} hidden quote no Milo`).not.toMatch(/milo/i);
        expect(hidden.speaker, `${id} hidden speaker no Milo`).not.toMatch(/milo/i);
        expect(hidden.pinLabel, `${id} hidden pin no Milo`).not.toMatch(/milo/i);

        const revealed = heartsArt.heartMemoryKeepsake(id, true);
        expect(revealed.quote.trim().length, `${id} revealed quote`).toBeGreaterThan(15);
        expect(revealed.pinLabel).toBe(heartToHeartMeta(id, true).pinLabel);
        if (id !== "sanctuary-encore") {
          expect(revealed.quote, `${id} no Milo`).not.toMatch(/milo/i);
          expect(revealed.speaker, `${id} speaker no Milo`).not.toMatch(/milo/i);
        }
      }

      const maddie = heartsArt.heartMemoryKeepsake("fae-maddie", true);
      expect(maddie.speaker).toBe("Fae");
      expect(maddie.pinLabel).toBe("Pawprint Co-Captain Pin");

      const encoreLocked = heartsArt.heartMemoryKeepsake("sanctuary-encore", false);
      expect(encoreLocked.speaker).toBe("Whole Crew");
      expect(encoreLocked.quote).not.toMatch(/milo/i);

      const encoreRevealed = heartsArt.heartMemoryKeepsake("sanctuary-encore", true);
      expect(encoreRevealed.speaker).toBe("Milo");
      expect(encoreRevealed.quote).toContain("beats any high score");
      expect(encoreRevealed.pinLabel).toBe("Sunlit Clover Encore Pin");
    });

    it("enforces identical re-exports, zero cycles, chunk routing, ARIA, CSS & line caps", () => {
      // Reference-identical re-exports between journal-hearts.ts and journal-hearts-art.ts.
      expect(hearts.heartEmblemMarkup).toBe(heartsArt.heartEmblemMarkup);
      expect(hearts.createHeartEmblem).toBe(heartsArt.createHeartEmblem);
      expect(hearts.HEART_ALBUM_FILTERS).toBe(heartsArt.HEART_ALBUM_FILTERS);
      expect(hearts.stepHeartAlbumFilter).toBe(heartsArt.stepHeartAlbumFilter);
      expect(hearts.filterHeartEntries).toBe(heartsArt.filterHeartEntries);
      expect(hearts.heartMemoryKeepsake).toBe(heartsArt.heartMemoryKeepsake);

      // Automatic ui-journal-modals chunk routing and zero circular imports.
      expect(routeModule("/repo/src/ui/journal-hearts.ts")).toBe("ui-journal-modals");
      expect(routeModule("/repo/src/ui/journal-hearts-art.ts")).toBe("ui-journal-modals");

      const artSrc = readFileSync("src/ui/journal-hearts-art.ts", "utf8");
      const heartsSrc = readFileSync("src/ui/journal-hearts.ts", "utf8");
      const css = readFileSync("src/ui/journal-hearts.css", "utf8");

      expect(artSrc).not.toMatch(/from\s+["']\.\/journal-hearts["']/);
      expect(stripComments(artSrc)).not.toMatch(/<text\b/i);
      expect(stripComments(heartsSrc)).not.toMatch(/<text\b/i);

      // ARIA 1.2, WCAG 1.1.1, stepTab & modified-key hygiene checks.
      expect(heartsSrc).toContain('setAttribute(filterBar, "role", "group")');
      expect(heartsSrc).toContain(
        'setAttribute(filterBar, "aria-label", "Filter Heart-to-Hearts")',
      );
      expect(heartsSrc).toContain("stepTab: (delta: -1 | 1) => boolean;");
      expect(heartsSrc).toContain("modalDigitIndex(event, HEART_ALBUM_FILTERS.length)");
      expect(heartsSrc).toContain("!event.ctrlKey && !event.metaKey && !event.altKey");
      expect(artSrc).toContain('setAttribute(root, "role", "region")');
      expect(artSrc).toContain('setAttribute(root, "data-spotlight-heart", entry.id)');
      expect(artSrc).toContain('setAttribute(indexEl, "aria-live", "polite")');
      expect(artSrc).toContain('setAttribute(indexEl, "aria-atomic", "true")');

      // CSS zero-sticky-hover, focus-visible, reduced-motion, touch >= 44px after compact media.
      expect(css).toContain("@media (hover: hover) and (pointer: fine)");
      expect(css).toContain(":focus-visible");
      expect(css).toContain("outline: 3px solid #6b9e56;");
      expect(css).toContain("@media (prefers-reduced-motion: reduce)");
      expect(css).toContain(':root[data-reduced-motion="on"]');
      expect(css).toContain("-webkit-touch-callout: none;");
      const compactIdx = css.indexOf("@media (max-height: 500px)");
      expect(compactIdx).toBeGreaterThan(-1);
      const afterCompact = css.slice(compactIdx);
      expect(afterCompact).toContain(':root[data-touch="on"] .journal-hearts-btn');
      expect(afterCompact).toContain(':root[data-touch="on"] .journal-hearts-filter');
      expect(afterCompact).toContain(':root[data-touch="on"] .journal-hearts-spot-back');
      expect(afterCompact).toContain(':root[data-touch="on"] .journal-hearts-spot-nav');

      // Strict line caps, <= 100-col lint, zero any / non-const as casts.
      expect(lineCount("src/ui/journal-hearts.ts")).toBeLessThan(260);
      expect(lineCount("src/ui/journal-hearts-art.ts")).toBeLessThan(215);
      for (const file of ["src/ui/journal-hearts.ts", "src/ui/journal-hearts-art.ts"]) {
        const src = readFileSync(file, "utf8");
        const codeOnly = src
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of src.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
      }
    });
  },
);
