import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, evaluateWorldAtlas, isJukeboxTrack } from "../../src/core";
import * as worldAtlasModal from "../../src/ui/journal-world-atlas";
import * as worldAtlasDetail from "../../src/ui/journal-world-atlas-detail";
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

function makeWorldWithVars(
  base: ReturnType<typeof loadContent>["world"],
  overrides: Readonly<Record<string, unknown>>,
): ReturnType<typeof loadContent>["world"] {
  return {
    ...base,
    storyVariable: (ink, name) =>
      name in overrides ? overrides[name] : base.storyVariable(ink, name),
  };
}

describe(
  "Milestone 399: World Explorer Atlas Interactive Area Field Spotlight Cards & Live OST Preview",
  () => {
    it(
      "populates puzzles, calmed/mystery critters, trackId & biome while preserving §1.2 secrecy",
      () => {
        const { world, fixtures } = loadContent();
        const plazaFixture = fixtures["plaza"] ?? Object.values(fixtures)[0];
        expect(plazaFixture).toBeDefined();
        if (plazaFixture === undefined) return;
        const freshState = createState(world, plazaFixture);

        // 1. Pre-reveal state with Fountain Frog calmed & Gym Supply Vault solved.
        const preWorld = makeWorldWithVars(world, {
          found_mist_way: false,
          visited_hills: false,
          milo_revealed: false,
        });
        const preSummary = evaluateWorldAtlas(preWorld, {
          area: "plaza",
          ink: freshState.ink,
          puzzles: { "gym-supply-puzzle": true },
          stickers: ["fountain-frog", "bay-bluebird"],
        });

        const plaza = preSummary.entries.find((e) => e.id === "plaza");
        expect(plaza?.trackId).toBe("home");
        expect(plaza?.biome).toBe("town");
        expect(plaza?.puzzles).toEqual([]);
        expect(plaza?.critters).toEqual([
          { id: "fountain-frog", name: "Fountain Frog", calmed: true },
          { id: "ringtail-raccoon", name: "???", calmed: false },
        ]);

        const bay = preSummary.entries.find((e) => e.id === "bay");
        expect(bay?.trackId).toBe("bay");
        expect(bay?.biome).toBe("coast");
        expect(bay?.hasRestSpot).toBe(true);
        expect(bay?.hasBusStop).toBe(true);
        expect(bay?.puzzles).toEqual([
          {
            id: "bay-solar-cache",
            title: "Bay Solar Cache",
            solved: false,
            mechanics: ["Sunlight Prism", "Sue Co-op"],
            rewardLabel: "15 coins · 2 Star Scraps · 1 snack",
          },
        ]);
        expect(bay?.critters).toEqual([
          { id: "lifeguard", name: "???", calmed: false },
          { id: "bay-bluebird", name: "Bay Bluebird", calmed: true },
          { id: "fountain-frog", name: "Fountain Frog", calmed: true },
        ]);

        const gym = preSummary.entries.find((e) => e.id === "gym");
        expect(gym?.trackId).toBe("school");
        expect(gym?.biome).toBe("indoor");
        expect(gym?.puzzles).toHaveLength(1);
        expect(gym?.puzzles[0]?.id).toBe("gym-supply-puzzle");
        expect(gym?.puzzles[0]?.solved).toBe(true);
        expect(gym?.critters).toEqual([{ id: "pond-pup", name: "???", calmed: false }]);

        const cavern = preSummary.entries.find((e) => e.id === "cavern");
        expect(cavern?.trackId).toBe("cavern");
        expect(cavern?.biome).toBe("indoor");
        expect(cavern?.puzzles.map((p) => p.id)).toEqual([
          "cavern-prism",
          "cavern-geode-vault",
        ]);
        expect(cavern?.critters.map((c) => c.id)).toEqual(["cozy-bat", "gem-mole"]);

        // Every revealed area has a valid JukeboxTrack ID.
        for (const entry of preSummary.entries.filter((e) => e.revealed)) {
          expect(entry.trackId).not.toBeNull();
          expect(isJukeboxTrack(entry.trackId)).toBe(true);
        }

        // Unrevealed lands mask trackId, puzzles, and critters cleanly.
        for (const entry of preSummary.entries.filter((e) => !e.revealed)) {
          expect(entry.trackId).toBeNull();
          expect(entry.puzzles).toEqual([]);
          expect(entry.critters).toEqual([]);
        }

        // 2. Strict spec.md §1.2 Milo secrecy even when Enchanted Forest is revealed pre-reveal!
        const mistPreWorld = makeWorldWithVars(world, {
          found_mist_way: true,
          visited_hills: true,
          milo_revealed: false,
        });
        const mistPreSummary = evaluateWorldAtlas(mistPreWorld, {
          area: "enchanted",
          ink: freshState.ink,
          stickers: ["hooded-kid"],
        });
        const serializedPre = JSON.stringify(mistPreSummary);
        expect(serializedPre).not.toMatch(/milo/i);
        expect(serializedPre).not.toMatch(/hooded-kid/i);
        const enchantedPre = mistPreSummary.entries.find((e) => e.id === "enchanted");
        expect(enchantedPre?.critters).toEqual([
          { id: "mystery-hood", name: "???", calmed: false },
        ]);

        // 3. Post-reveal unmasks Milo cleanly when calmed.
        const postWorld = makeWorldWithVars(world, {
          found_mist_way: true,
          visited_hills: true,
          milo_revealed: true,
        });
        const postSummary = evaluateWorldAtlas(postWorld, {
          area: "enchanted",
          ink: freshState.ink,
          stickers: ["hooded-kid"],
        });
        const enchantedPost = postSummary.entries.find((e) => e.id === "enchanted");
        expect(enchantedPost?.critters).toEqual([
          { id: "hooded-kid", name: "Milo", calmed: true },
        ]);
      },
    );

    it("maps all 6 weather biomes and enforces architecture, ARIA, hover, touch & line gates",
      () => {
        expect(worldAtlasDetail.biomeSkyLabel("indoor")).toBe("Cozy Interior");
        expect(worldAtlasDetail.biomeSkyLabel("town")).toBe("Meadow Sky");
        expect(worldAtlasDetail.biomeSkyLabel("woods")).toBe("Woodland Sky");
        expect(worldAtlasDetail.biomeSkyLabel("coast")).toBe("Coastal Sky");
        expect(worldAtlasDetail.biomeSkyLabel("alpine")).toBe("Alpine Sky");
        expect(worldAtlasDetail.biomeSkyLabel("enchanted")).toBe("Enchanted Sky");

        expect(worldAtlasModal.WORLD_ATLAS_COMPASS_MARKUP).toBe(
          worldAtlasDetail.WORLD_ATLAS_COMPASS_MARKUP,
        );
        expect(worldAtlasDetail.WORLD_ATLAS_COMPASS_MARKUP).not.toMatch(/<text\b/i);

        // Automatic Vite chunk routing (zero vite.config.ts edits).
        expect(routeModule("/repo/src/core/world-atlas.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/ui/journal-world-atlas.ts")).toBe("ui-journal-modals");
        expect(routeModule("/repo/src/ui/journal-world-atlas-detail.ts")).toBe(
          "ui-journal-modals",
        );

        // Zero circular imports & core DOM purity.
        const coreSrc = readFileSync("src/core/world-atlas.ts", "utf8");
        expect(coreSrc).not.toMatch(/\b(document|window|HTMLElement|Element|pixi\.js)\b/);

        const detailSrc = readFileSync("src/ui/journal-world-atlas-detail.ts", "utf8");
        expect(detailSrc).not.toMatch(/from\s+["']\.\/journal-world-atlas["']/);
        expect(detailSrc).not.toMatch(/from\s+["']\.\/journal-field-note["']/);
        expect(detailSrc).toContain('setAttribute(root, "role", "region")');
        expect(detailSrc).toContain('setAttribute(pager, "role", "group")');
        expect(detailSrc).toContain('setAttribute(list, "role", "list")');
        expect(detailSrc).toContain('setAttribute(row, "role", "listitem")');
        expect(detailSrc).toContain('setAttribute(chip, "role", "listitem")');
        expect(detailSrc).toContain('btn.type = "button";');
        expect(detailSrc).toContain('svg.setAttribute("aria-hidden", "true");');

        // CSS hygiene: zero-sticky-hover, focus-visible, dual reduced motion, touch >= 44 px.
        const detailCss = readFileSync("src/ui/journal-world-atlas-detail.css", "utf8");
        expect(detailCss).toContain("@media (hover: hover) and (pointer: fine)");
        expect(detailCss).toContain("outline: 3px solid #6b9e56;");
        expect(detailCss).toContain("@media (prefers-reduced-motion: reduce)");
        expect(detailCss).toContain(':root[data-reduced-motion="on"]');
        expect(detailCss).toContain("-webkit-touch-callout: none;");
        const compactIdx = detailCss.indexOf("@media (max-height: 500px)");
        const touchIdx = detailCss.indexOf(':root[data-touch="on"]');
        expect(compactIdx).toBeGreaterThan(-1);
        expect(touchIdx).toBeGreaterThan(compactIdx);
        expect(detailCss.slice(touchIdx)).toContain("min-height: 44px;");

        // Individual strict line budgets.
        expect(lineCount("src/core/world-atlas.ts")).toBeLessThan(215);
        expect(lineCount("src/ui/journal-world-atlas.ts")).toBeLessThan(320);
        expect(lineCount("src/ui/journal-world-atlas-detail.ts")).toBeLessThan(230);
        expect(lineCount("src/ui/journal-world-atlas-detail.css")).toBeLessThan(165);
        expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);

        // Permanent <= 460-line gate across EVERY .ts file in src/ui/ and <= 470 across src/.
        for (const file of listTsFiles("src/ui")) {
          const lines = lineCount(file);
          expect(lines, `${file} exceeds 460 lines (${lines})`).toBeLessThanOrEqual(460);
        }
        for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} exceeds 470 lines (${lines})`).toBeLessThanOrEqual(470);
        }

        // Strict zero-any, zero-non-const-as, and <= 100-col lint on every touched TS file.
        for (const file of [
          "src/core/world-atlas.ts",
          "src/ui/journal-world-atlas.ts",
          "src/ui/journal-world-atlas-detail.ts",
          "src/ui/journal-field-note.ts",
        ]) {
          const src = readFileSync(file, "utf8");
          const codeOnly = src
            .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
            .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
          expect(codeOnly, `${file} has forbidden any / non-const as`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of src.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
