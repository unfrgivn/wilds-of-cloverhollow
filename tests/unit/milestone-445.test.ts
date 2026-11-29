import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { battleDefeatCoachTip } from "../../src/shell/defeat-flow";
import { stripComments } from "../../tools/purity";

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

function extractKeyframeBlock(css: string, name: string): string | null {
  const startRe = new RegExp(`@keyframes\\s+${name}\\s*\\{`);
  const match = startRe.exec(css);
  if (match === null) return null;
  let depth = 0;
  for (let i = match.index; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(match.index, i + 1);
    }
  }
  return null;
}

const CLOSED_BANNER_TOAST_KEYFRAMES: readonly (readonly [string, string])[] = [
  ["src/ui/ribbon-toast.css", "ribbon-toast-in"],
  ["src/ui/ribbon-toast.css", "ribbon-toast-touch-in"],
  ["src/ui/battle-cutin-ribbon.css", "battle-cutin-in"],
  ["src/ui/battle.css", "battle-phase2-in"],
];

const ALL_24_NON_SHRINKING_ENTRANCE_KEYFRAMES: readonly (readonly [string, string])[] = [
  ["src/ui/journal-hearts.css", "hearts-album-pop"],
  ["src/ui/discovery-card.css", "discovery-card-pop"],
  ["src/ui/decor-picker.css", "decor-picker-pop"],
  ["src/ui/flute-wheel.css", "flute-wheel-in"],
  ["src/ui/journal-arcade.css", "arcade-ledger-pop"],
  ["src/ui/journal-badges.css", "pins-pop"],
  ["src/ui/journal-bestiary.css", "bestiary-pop"],
  ["src/ui/journal-cast.css", "cast-yearbook-pop"],
  ["src/ui/journal-chronicle.css", "chronicle-pop"],
  ["src/ui/journal-encore.css", "encore-case-pop"],
  ["src/ui/journal-jukebox.css", "jukebox-album-pop"],
  ["src/ui/journal-postcards.css", "postcards-album-pop"],
  ["src/ui/journal-ribbons.css", "ribbons-pop"],
  ["src/ui/journal-skill-book.css", "skill-book-pop"],
  ["src/ui/journal-weather.css", "weather-almanac-pop"],
  ["src/ui/journal-world-atlas.css", "world-atlas-pop"],
  ["src/ui/journal.css", "field-note-pop"],
  ["src/ui/maddie-hint.css", "maddie-hint-pop"],
  ["src/ui/save-bookmarks.css", "bookmarks-card-in"],
  ["src/ui/workbench.css", "workbench-pop"],
  ...CLOSED_BANNER_TOAST_KEYFRAMES,
];

const TRIMMED_THIRTEEN = [
  "src/core/sim.ts",
  "src/ui/journal.ts",
  "src/platform/scores-wave3.ts",
  "src/shell/discovery-catalog.ts",
  "src/render/view.ts",
  "src/platform/scores-town.ts",
  "src/platform/scores-sanctuary.ts",
  "src/content/area-checks.ts",
  "src/ui/journal-field-note-data.ts",
  "src/render/ground-reactivity-math.ts",
  "src/platform/scores-village.ts",
  "src/core/story-chronicle-specs.ts",
  "src/content/npc-parsers.ts",
] as const;

describe(
  "Milestone 445: Battle Defeat I-Key Coach Tip Fix, 24/24 Non-Shrinking UI Entrance " +
    "@keyframes Closure & Historic 100% Global <= 415-Line src/ Gate (Track E19EI)",
  () => {
    it("names KeyI (Peek feelings with I) in battleDefeatCoachTip fallback & hooded-kid", () => {
      const { world } = loadContent();
      const shortcutSrc = readFileSync("src/shell/input-shortcuts.ts", "utf8");
      expect(shortcutSrc).toContain('event.code === "KeyI"');

      const fallback = battleDefeatCoachTip(world, null);
      expect(fallback).toContain("Peek feelings with I");
      expect(fallback).not.toContain("Peek feelings with F");
      expect(fallback).toBe(
        "Peek feelings with I, match counters to charge Together!, " +
          "or pin Bubble Charm & Steady Star!",
      );

      // Strict spec §1.2 secrecy preserved for hooded-kid.
      const hooded = battleDefeatCoachTip(world, "hooded-kid");
      expect(hooded).toBe(fallback);
      expect(hooded).not.toMatch(/milo|hood/i);

      // Tailored critter tips remain unchanged.
      expect(battleDefeatCoachTip(world, "frog")).toBe(
        "Match Bored with Juggle to charge Sparkle, or try Bubble Charm & Steady Star pins!",
      );
    });

    it("guarantees ZERO scale() across all 4 newly closed banner/toast & all 24 UI @keyframes",
      () => {
        expect(CLOSED_BANNER_TOAST_KEYFRAMES.length).toBe(4);
        expect(ALL_24_NON_SHRINKING_ENTRANCE_KEYFRAMES.length).toBe(24);

        for (const [file, keyframe] of ALL_24_NON_SHRINKING_ENTRANCE_KEYFRAMES) {
          const css = readFileSync(file, "utf8");
          const block = extractKeyframeBlock(css, keyframe);
          expect(block, `Missing @keyframes ${keyframe} in ${file}`).not.toBeNull();
          expect(block ?? "", `${file} @keyframes ${keyframe} must not use scale()`).not.toMatch(
            /\bscale\s*\(/i,
          );
          expect(block ?? "", `${file} @keyframes ${keyframe} must keep translate`).toMatch(
            /\btranslate(?:Y|X|\()\s*/i,
          );
          expect(block ?? "", `${file} @keyframes ${keyframe} must keep opacity`).toMatch(
            /\bopacity\s*:/i,
          );
        }

        const toastCss = readFileSync("src/ui/ribbon-toast.css", "utf8");
        expect(extractKeyframeBlock(toastCss, "ribbon-toast-touch-in")).toContain(
          "translate(-50%, -8px)",
        );
        const cutinCss = readFileSync("src/ui/battle-cutin-ribbon.css", "utf8");
        expect(extractKeyframeBlock(cutinCss, "battle-cutin-in")).toContain(
          "translate(-50%, -10px)",
        );
        const battleCss = readFileSync("src/ui/battle.css", "utf8");
        expect(extractKeyframeBlock(battleCss, "battle-phase2-in")).toContain(
          "translate(-50%, -8px)",
        );
      },
    );

    it("enforces historic 100% global <= 415-line src/ gate across all non-types.ts modules",
      () => {
        // 1. All 13 final trimmed modules stay comfortably <= 414 lines.
        expect(TRIMMED_THIRTEEN.length).toBe(13);
        for (const file of TRIMMED_THIRTEEN) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 414 lines (got ${lines})`).toBeLessThanOrEqual(414);
        }

        // 2. Historic 100% Global <= 415-Line src/ Architecture Gate (INCLUDING src/main.ts!).
        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allNonTypes.length).toBeGreaterThanOrEqual(536);
        expect(allNonTypes).toContain("src/main.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 415 lines (got ${lines})`).toBeLessThanOrEqual(415);
        }

        // 3. Zero any, zero non-const as casts, and <= 100 cols across all touched TS files.
        for (const file of ["src/shell/defeat-flow.ts", ...TRIMMED_THIRTEEN]) {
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
