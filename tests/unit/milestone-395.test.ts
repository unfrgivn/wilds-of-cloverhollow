import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, evaluatePuzzleLedger } from "../../src/core";
import {
  snackFavouriteScout,
  toolPuzzleMastery,
} from "../../src/ui/workbench-intel";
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
): Pick<
  ReturnType<typeof loadContent>["world"],
  "areas" | "critters" | "stickers" | "storyVariable"
> {
  return {
    areas: base.areas,
    critters: base.critters,
    stickers: base.stickers,
    storyVariable: (ink, name) =>
      name in overrides ? overrides[name] : base.storyVariable(ink, name),
  };
}

describe(
  "Milestone 394: Inventor Workbench Tactical Crafting Guide (Snack Scout & Tool Puzzle Mastery)",
  () => {
    const { world, fixtures } = loadContent();
    const baseFixture = fixtures.clubhouse ?? fixtures.plaza;

    it("scouts snack favourites across 0-calmed, partial-calmed & strict §1.2 Milo secrecy", () => {
      expect(baseFixture).toBeDefined();
      if (baseFixture === undefined) return;
      const baseState = createState(world, baseFixture);
      const preWorld = makeWorldWithVars(world, { milo_revealed: false });
      const postWorld = makeWorldWithVars(world, { milo_revealed: true });

      const byId = new Map(world.garden.snacks.map((s) => [s.id, s]));
      const mac = byId.get("starberry-mac");
      const cocoa = byId.get("fizzy-mint-cocoa");
      const shortbread = byId.get("snowdrop-shortbread");
      const nuggets = byId.get("golden-dino-nuggets");
      expect(mac && cocoa && shortbread && nuggets).toBeDefined();
      if (!mac || !cocoa || !shortbread || !nuggets) return;

      // 1. Zero calmed stickers: every snack renders inviting mystery prompt.
      const zeroMac = snackFavouriteScout(
        preWorld,
        { stickers: [], ink: baseState.ink },
        mac.favourites,
      );
      expect(zeroMac).toEqual({
        knownNames: [],
        hiddenCount: 7,
        totalCount: 7,
        summary: "Loved by 7 critters · calm critters to reveal!",
      });

      // 2. Partial calmed: reveals exact friendly sticker names + accurate remaining count.
      const partialState = {
        stickers: ["fountain-frog", "pond-pup", "arcade-keeper", "lifeguard", "lodge-keeper"],
        ink: baseState.ink,
      };
      expect(snackFavouriteScout(preWorld, partialState, mac.favourites)).toEqual({
        knownNames: ["Fountain Frog", "Pond Pup"],
        hiddenCount: 5,
        totalCount: 7,
        summary: "Loved by Fountain Frog, Pond Pup + 5 more",
      });
      expect(snackFavouriteScout(preWorld, partialState, cocoa.favourites)).toEqual({
        knownNames: ["Ms. Coral"],
        hiddenCount: 6,
        totalCount: 7,
        summary: "Loved by Ms. Coral + 6 more",
      });
      expect(snackFavouriteScout(preWorld, partialState, shortbread.favourites)).toEqual({
        knownNames: ["Mrs. Flurry"],
        hiddenCount: 6,
        totalCount: 7,
        summary: "Loved by Mrs. Flurry + 6 more",
      });
      expect(snackFavouriteScout(preWorld, partialState, nuggets.favourites)).toEqual({
        knownNames: ["Fountain Frog", "Pond Pup", "Mr. Pip"],
        hiddenCount: 9,
        totalCount: 12,
        summary: "Loved by Fountain Frog, Pond Pup, Mr. Pip + 9 more",
      });

      // Exact <= 3 fully revealed (no "+ N more" suffix) & > 3 fully revealed.
      expect(
        snackFavouriteScout(preWorld, partialState, ["frog", "pup", "arcade-keeper"]).summary,
      ).toBe("Loved by Fountain Frog, Pond Pup, Mr. Pip");
      expect(
        snackFavouriteScout(preWorld, partialState, [
          "frog", "pup", "arcade-keeper", "lifeguard",
        ]).summary,
      ).toBe("Loved by Fountain Frog, Pond Pup, Mr. Pip + 1 more");

      // 3. Strict spec.md §1.2 Milo secrecy even if hooded-kid sticker were present pre-reveal!
      const allStickers = world.stickers.catalogue.map((entry) => entry.id);
      expect(allStickers).toContain("hooded-kid");
      for (const snack of world.garden.snacks) {
        const preScout = snackFavouriteScout(
          preWorld,
          { stickers: allStickers, ink: baseState.ink },
          snack.favourites,
        );
        expect(JSON.stringify(preScout)).not.toMatch(/milo/i);
        expect(preScout.totalCount).toBe(snack.favourites.length);
      }
      const preMacAll = snackFavouriteScout(
        preWorld,
        { stickers: allStickers, ink: baseState.ink },
        mac.favourites,
      );
      expect(preMacAll.hiddenCount).toBe(1);
      expect(preMacAll.knownNames).toHaveLength(6);

      // 4. Post-reveal: Milo appears cleanly once milo_revealed === true & sticker is owned.
      const postMacAll = snackFavouriteScout(
        postWorld,
        { stickers: allStickers, ink: baseState.ink },
        mac.favourites,
      );
      expect(postMacAll.hiddenCount).toBe(0);
      expect(postMacAll.knownNames).toContain("Milo");
    });

    it("computes live spatial-puzzle mastery across Lantern (16), Lasso (11), and Flute (12)",
      () => {
        // 1. 0-solved baseline across all 37 authored spatial puzzles.
        expect(toolPuzzleMastery(world, { puzzles: {} }, "lantern")).toEqual({
          toolId: "lantern",
          solved: 0,
          total: 16,
          percent: 0,
          complete: false,
          mechanicLabel: "Prism & UV Puzzles",
        });
        expect(toolPuzzleMastery(world, { puzzles: {} }, "lasso")).toEqual({
          toolId: "lasso",
          solved: 0,
          total: 11,
          percent: 0,
          complete: false,
          mechanicLabel: "Lasso Puzzles",
        });
        expect(toolPuzzleMastery(world, { puzzles: {} }, "flute")).toEqual({
          toolId: "flute",
          solved: 0,
          total: 12,
          percent: 0,
          complete: false,
          mechanicLabel: "Harmony Flute Puzzles",
        });

        // 2. Partial solved (4 canonical puzzles spanning all 3 tools).
        const partial = {
          puzzles: {
            "gym-supply-puzzle": true,
            "bay-solar-cache": true,
            "cavern-geode-vault": true,
            "woods-sunbeam-cache": true,
          },
        };
        expect(toolPuzzleMastery(world, partial, "lantern")).toMatchObject({
          solved: 2,
          total: 16,
          percent: 13,
          complete: false,
        });
        expect(toolPuzzleMastery(world, partial, "lasso")).toMatchObject({
          solved: 2,
          total: 11,
          percent: 18,
          complete: false,
        });
        expect(toolPuzzleMastery(world, partial, "flute")).toMatchObject({
          solved: 1,
          total: 12,
          percent: 8,
          complete: false,
        });

        // 3. All 37 puzzles solved -> 100% complete across all 3 tools!
        const allSolved: Record<string, boolean> = {};
        for (const entry of evaluatePuzzleLedger(world, {}).entries) allSolved[entry.id] = true;
        expect(Object.keys(allSolved)).toHaveLength(37);
        for (const [toolId, total] of [
          ["lantern", 16],
          ["lasso", 11],
          ["flute", 12],
        ] as const) {
          expect(toolPuzzleMastery(world, { puzzles: allSolved }, toolId)).toMatchObject({
            toolId,
            solved: total,
            total,
            percent: 100,
            complete: true,
          });
        }
      },
    );

    it("enforces zero cycles, ui-overlays routing, ARIA 1.2, CSS hygiene, strict TS & <=475 gate",
      () => {
        expect(routeModule("/repo/src/ui/workbench-intel.ts")).toBe("ui-overlays");
        expect(routeModule("/repo/src/ui/workbench-panels.ts")).toBe("ui-overlays");

        const intelSrc = readFileSync("src/ui/workbench-intel.ts", "utf8");
        expect(intelSrc).not.toMatch(/from\s+["']\.\/workbench/);
        expect(intelSrc).not.toMatch(/<text\b/i);
        expect(intelSrc).toContain('bar.setAttribute("role", "progressbar");');
        expect(intelSrc).toContain('bar.setAttribute("aria-valuemin", "0");');
        expect(intelSrc).toContain('bar.setAttribute("aria-valuemax", String(mastery.total));');
        expect(intelSrc).toContain('bar.setAttribute("aria-valuenow", String(mastery.solved));');
        expect(intelSrc).toContain('heart.setAttribute("aria-hidden", "true");');
        expect(intelSrc).toContain('track.setAttribute("aria-hidden", "true");');

        const css = readFileSync("src/ui/workbench-intel.css", "utf8");
        expect(css).toContain("@media (hover: hover) and (pointer: fine)");
        expect(css).toContain(":focus-visible");
        expect(css).toContain("outline: 3px solid #6b9e56;");
        expect(css).toContain("@media (prefers-reduced-motion: reduce)");
        expect(css).toContain(':root[data-reduced-motion="on"]');
        expect(css).toContain("-webkit-touch-callout: none;");
        expect(css).toContain("@media (max-height: 500px)");

        // Strict file line budgets.
        expect(lineCount("src/ui/workbench-intel.ts")).toBeLessThan(170);
        expect(lineCount("src/ui/workbench-intel.css")).toBeLessThan(105);
        expect(lineCount("src/ui/workbench-panels.ts")).toBeLessThan(250);

        // Global <= 475-line src/ gate (all non-types.ts files).
        for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} exceeds 475 lines (${lines})`).toBeLessThanOrEqual(475);
        }

        // Zero any / non-const as casts & <= 100-col lint on touched/new TS files.
        for (const file of ["src/ui/workbench-intel.ts", "src/ui/workbench-panels.ts"]) {
          const src = readFileSync(file, "utf8");
          const codeOnly = src
            .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
            .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
            .replace(/\b(?:import|export)\b[^;]*/g, "");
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
