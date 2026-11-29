import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as core from "../../src/core";
import * as wayfinder from "../../src/core/wayfinder";
import * as wayfinderActs from "../../src/core/wayfinder-acts";
import * as journalMap from "../../src/ui/journal-map";
import * as journalMapHelpers from "../../src/ui/journal-map-helpers";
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

const NON_SHRINKING_MODAL_KEYFRAMES: readonly (readonly [string, string])[] = [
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
];

describe(
  "Milestone 444: 100% Frame-1 Apple HIG >= 44 px Non-Shrinking Modal Entrances + " +
    "wayfinder-acts & journal-map-routes Splits (Track E19EH)",
  () => {
    it("guarantees ZERO scale() across all 20 interactive modal/dialog entrance @keyframes", () => {
      expect(NON_SHRINKING_MODAL_KEYFRAMES.length).toBe(20);
      for (const [file, keyframe] of NON_SHRINKING_MODAL_KEYFRAMES) {
        const css = readFileSync(file, "utf8");
        const block = extractKeyframeBlock(css, keyframe);
        expect(block, `Missing @keyframes ${keyframe} in ${file}`).not.toBeNull();
        expect(block ?? "", `${file} @keyframes ${keyframe} must not use scale()`).not.toMatch(
          /\bscale\s*\(/i,
        );
        expect(block ?? "", `${file} @keyframes ${keyframe} must keep translate`).toMatch(
          /\btranslate(?:Y|X|\()\s*/i,
        );
      }

      const fluteBlock = extractKeyframeBlock(
        readFileSync("src/ui/flute-wheel.css", "utf8"),
        "flute-wheel-in",
      );
      expect(fluteBlock).toContain("translate(-50%, 6px)");
      expect(fluteBlock).toContain("translate(-50%, 0)");

      const hintBlock = extractKeyframeBlock(
        readFileSync("src/ui/maddie-hint.css", "utf8"),
        "maddie-hint-pop",
      );
      expect(hintBlock).toContain("translateX(-50%) translateY(-6px)");
      expect(hintBlock).toContain("translateX(-50%) translateY(0)");
    });

    it("verifies zero-cycle purity, routing, & behavior for wayfinder-acts & journal-map-routes",
      () => {
        // 1. wayfinder-acts.ts -> wayfinder.ts (core-engine, 100% pure, zero-cycle).
        const actsSrc = readFileSync("src/core/wayfinder-acts.ts", "utf8");
        expect(actsSrc).not.toMatch(/from\s+["']\.\/wayfinder["']/);
        expect(actsSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(actsSrc).not.toMatch(/\b(document|window|HTMLElement|Date|Math\.random)\b/);
        expect(routeModule("/repo/src/core/wayfinder-acts.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/wayfinder.ts")).toBe("core-engine");

        // Real-world behavioral verification across Act 1, Act 2, Act 3 & Post-Finale Star Gems.
        const { world, fixtures } = loadContent();
        const newGame = fixtures["new-game"];
        if (newGame === undefined) throw new Error("Missing new-game fixture");
        const act1State = core.createState(world, newGame);
        const act1Goal = wayfinder.resolveWayfinderObjective(world, act1State);
        expect(act1Goal.area).toBe("kitchen");
        expect(act1Goal.label).toBe("Kitchen Breakfast");

        const act2State = core.createState(world, {
          ...newGame,
          area: "bay",
          spawn: "plaza-road",
          variables: { bay_road_open: true, sue_joined: true },
        });
        const act2Goal = wayfinder.resolveWayfinderObjective(world, act2State);
        expect(act2Goal.area).toBe("bay");
        expect(act2Goal.label).toBe("Bubblegum Bay");

        const postFinaleState = core.createState(world, {
          ...newGame,
          area: "plaza",
          spawn: "fountain",
          variables: { festival_toast_done: true },
        });
        const gemGoal = wayfinderActs.resolvePostFinaleGem(
          world,
          postFinaleState,
          (v) => world.storyVariable(postFinaleState.ink, v) === true,
        );
        expect(gemGoal).not.toBeNull();
        expect(wayfinder.resolveWayfinder(world, postFinaleState).objective).toEqual(gemGoal);

        // 2. journal-map-routes.ts -> journal-map.ts (ui-journal-modals, zero-cycle, a11y).
        expect(journalMap.busRoutePath).toBe(journalMapHelpers.busRoutePath);
        expect(journalMap.busStopIcon).toBe(journalMapHelpers.busStopIcon);
        const routesSrc = readFileSync("src/ui/journal-map-routes.ts", "utf8");
        expect(routesSrc).not.toMatch(/from\s+["']\.\/journal-map["']/);
        expect(routesSrc).toContain('root.setAttribute("aria-hidden", "true");');
        expect(routesSrc).toContain('treasuresBtn.type = "button";');
        expect(routesSrc).not.toMatch(/<text\b/i);
        expect(routeModule("/repo/src/ui/journal-map-routes.ts")).toBe("ui-journal-modals");
        expect(routeModule("/repo/src/ui/journal-map.ts")).toBe("ui-journal-modals");

        // 3. Strict line budgets + global <= 420-line src/ gate.
        expect(lineCount("src/core/wayfinder.ts")).toBeLessThan(245);
        expect(lineCount("src/core/wayfinder-acts.ts")).toBeLessThan(215);
        expect(lineCount("src/ui/journal-map.ts")).toBeLessThan(315);
        expect(lineCount("src/ui/journal-map-routes.ts")).toBeLessThan(155);

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allNonTypes.length).toBeGreaterThanOrEqual(533);
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 420 lines (got ${lines})`).toBeLessThanOrEqual(420);
        }

        // 4. Zero any, zero non-const as casts, and <= 100 cols across touched/new files.
        for (const file of [
          "src/core/wayfinder.ts",
          "src/core/wayfinder-acts.ts",
          "src/ui/journal-map.ts",
          "src/ui/journal-map-routes.ts",
        ]) {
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
