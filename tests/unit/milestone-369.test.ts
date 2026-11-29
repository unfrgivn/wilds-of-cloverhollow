import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  attackGradeOdds,
  burstDefenseOdds,
  createState,
  journalBadges,
  toggleBadge,
  type Battle,
  type State,
} from "../../src/core";
import {
  BADGE_PRESETS,
  planBadgePreset,
  previewCharmLoadoutOdds,
  type BadgePresetId,
} from "../../src/ui/journal-badges-loadout";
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

function makePreviewBattle(critterId: string): Battle {
  return {
    critterId,
    den: null,
    entry: { x: 0, y: 0 },
    phase: "command",
    message: "",
    revealed: 0,
    selected: 0,
    command: null,
    energy: 3,
    calm: 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: [],
    answered: false,
    lanternPeek: false,
    turn: 1,
    windUp: null,
    rewardSticker: null,
    phaseTicks: 0,
  };
}

describe(
  "Milestone 366: Backpack Charm Pins Live Battle Odds, Unpin All & Smart Loadout Presets",
  () => {
    it("matches real attackGradeOdds & burstDefenseOdds for Lv 2 Plaza critter across combos",
      () => {
        const { world, fixtures } = loadContent();
        const plaza = fixtures.plaza;
        const frog = world.critters["fountain-frog"];
        expect(plaza).toBeDefined();
        expect(frog).toBeDefined();
        expect(frog?.level).toBe(2);
        if (plaza === undefined || frog === undefined) return;

        const baseState = createState(world, plaza);
        const battle = makePreviewBattle(frog.id);
        const cases: readonly {
          label: string;
          equipped: readonly string[];
          gentle: boolean;
          boosted: boolean;
        }[] = [
          { label: "bare", equipped: [], gentle: false, boosted: false },
          {
            label: "non-rng",
            equipped: ["bubble-charm", "cozy-apron"],
            gentle: false,
            boosted: false,
          },
          { label: "steady-star", equipped: ["steady-star"], gentle: false, boosted: true },
          { label: "lucky-clover", equipped: ["lucky-clover"], gentle: false, boosted: true },
          {
            label: "steady+lucky",
            equipped: ["steady-star", "lucky-clover"],
            gentle: false,
            boosted: true,
          },
          { label: "gentle-bare", equipped: [], gentle: true, boosted: true },
          {
            label: "gentle+both",
            equipped: ["steady-star", "lucky-clover"],
            gentle: true,
            boosted: true,
          },
        ];

        for (const item of cases) {
          const state: State = {
            ...baseState,
            badges: [...new Set([...(baseState.badges ?? []), ...item.equipped])],
            equippedBadges: [...item.equipped],
          };
          const realAtk = attackGradeOdds(world, state, battle, item.gentle);
          const realDef = burstDefenseOdds(world, state, battle, frog, item.gentle);
          const preview = previewCharmLoadoutOdds(item.equipped, item.gentle);

          expect(preview.greatPct, `${item.label} greatPct`).toBe(Math.round(realAtk.great * 100));
          expect(preview.missPct, `${item.label} missPct`).toBe(Math.round(realAtk.miss * 100));
          expect(preview.dodgePct, `${item.label} dodgePct`).toBe(Math.round(realDef.great * 100));
          expect(preview.boosted, `${item.label} boosted`).toBe(item.boosted);
          expect(preview.gentleTiming, `${item.label} gentleTiming`).toBe(item.gentle);
          expect(preview.summary).toBe(
            `Great ${preview.greatPct}% · Miss ${preview.missPct}% · Dodge ${preview.dodgePct}%`,
          );
        }

        expect(previewCharmLoadoutOdds([], false).summary).toBe(
          "Great 20% · Miss 5% · Dodge 28%",
        );
      },
    );

    it("plans Luck, Sparkle, and Cozy presets within ownership & PP cap with unpins before pins",
      () => {
        const { world, fixtures } = loadContent();
        const newGame = fixtures["new-game"];
        expect(newGame).toBeDefined();
        if (newGame === undefined) return;

        expect(BADGE_PRESETS.map((p) => p.id)).toEqual(["lucky", "sparkle", "cozy"]);

        const owned = [
          "steady-star",
          "lucky-clover",
          "bubble-charm",
          "cozy-apron",
          "encore-ribbon",
          "friendship-ribbon",
          "buddy-beat",
          "sparkle-magnet",
        ];
        // Level 5 grants 6 PP (base 4 + floor((5 - 1) / 2) = 6).
        const lv5Xp = world.levels.thresholds[4] ?? 240;
        let state: State = {
          ...createState(world, newGame),
          xp: lv5Xp,
          badges: owned,
        };
        const view0 = journalBadges(world, state);
        expect(view0.maxPp).toBe(6);

        const toRenderView = (v: ReturnType<typeof journalBadges>) => ({
          ...v,
          entries: v.entries.map((entry) => ({ ...entry, image: null })),
        });

        const expectPresetSwap = (presetId: BadgePresetId, expectedTarget: readonly string[]) => {
          const before = journalBadges(world, state);
          const plan = planBadgePreset(toRenderView(before), presetId);
          expect(plan.targetIds).toEqual(expectedTarget);

          // Every chosen badge must be owned and fit within maxPp.
          const byId = new Map(before.entries.map((e) => [e.id, e]));
          let totalPp = 0;
          for (const id of plan.targetIds) {
            const entry = byId.get(id);
            expect(entry?.owned).toBe(true);
            totalPp += entry?.pp ?? 0;
          }
          expect(totalPp).toBeLessThanOrEqual(before.maxPp);

          // Applying unpins before pins via real toggleBadge always succeeds cleanly.
          for (const id of plan.unpinIds) state = toggleBadge(world, state, id);
          for (const id of plan.pinIds) state = toggleBadge(world, state, id);
          const after = journalBadges(world, state);
          expect(new Set(after.equippedIds)).toEqual(new Set(expectedTarget));
          expect(after.usedPp).toBeLessThanOrEqual(after.maxPp);

          // Re-planning the already-active preset is a clean no-op.
          const noop = planBadgePreset(toRenderView(after), presetId);
          expect(noop.unpinIds).toEqual([]);
          expect(noop.pinIds).toEqual([]);
        };

        // Luck: lucky-clover(2) + steady-star(1) + sparkle-magnet(1) = 4/6 PP (skips unowned).
        expectPresetSwap("lucky", ["lucky-clover", "steady-star", "sparkle-magnet"]);
        // Sparkle: encore-ribbon(2) + friendship-ribbon(3) = 5/6 PP (skips buddy-beat(2), 5+2>6).
        expectPresetSwap("sparkle", ["encore-ribbon", "friendship-ribbon"]);
        // Cozy: bubble-charm(2) + cozy-apron(2) + steady-star(1) = 5/6 PP.
        expectPresetSwap("cozy", ["bubble-charm", "cozy-apron", "steady-star"]);

        // Tight 2 PP budget skips 3-PP friendship-ribbon and still picks 2-PP encore-ribbon.
        const tightPlan = planBadgePreset(
          { ...toRenderView(journalBadges(world, state)), maxPp: 2 },
          "sparkle",
        );
        expect(tightPlan.targetIds).toEqual(["encore-ribbon"]);

        // When no preset badges are owned, targetIds is empty.
        const bareView = journalBadges(world, createState(world, newGame));
        const bareSparkle = planBadgePreset(toRenderView(bareView), "sparkle");
        expect(bareSparkle.targetIds).toEqual([]);
      },
    );

    it("enforces strict line caps, chunk routing, zero-cycle, CSS & type-safety hygiene", () => {
      expect(routeModule("/repo/src/ui/journal-badges-loadout.ts")).toBe("ui-journal-modals");

      const loadoutTs = readFileSync("src/ui/journal-badges-loadout.ts", "utf8");
      expect(loadoutTs).not.toMatch(/from\s+["']\.\/journal-badges["']/);
      expect(loadoutTs).toContain('oddsBox.setAttribute("role", "status")');
      expect(loadoutTs).toContain('oddsBox.setAttribute("aria-live", "polite")');
      expect(loadoutTs).toContain('oddsBox.setAttribute("aria-atomic", "true")');
      expect(loadoutTs).toContain('toolsRow.setAttribute("role", "group")');

      const loadoutCss = readFileSync("src/ui/journal-badges-loadout.css", "utf8");
      expect(loadoutCss).toContain("@media (hover: hover) and (pointer: fine)");
      expect(loadoutCss).toContain(":focus-visible");
      expect(loadoutCss).toContain("#6b9e56");
      expect(loadoutCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(loadoutCss).toContain(':root[data-reduced-motion="on"]');
      expect(loadoutCss).toContain("-webkit-touch-callout: none");
      expect(loadoutCss.indexOf(':root[data-touch="on"]')).toBeGreaterThan(
        loadoutCss.indexOf("@media (max-height: 500px)"),
      );

      expect(lineCount("src/ui/journal-badges.ts")).toBeLessThan(370);
      expect(lineCount("src/ui/journal-badges.ts")).toBeLessThanOrEqual(360);
      expect(lineCount("src/ui/journal-badges-card.ts")).toBeLessThan(240);
      expect(lineCount("src/ui/journal-badges-loadout.ts")).toBeLessThan(210);
      expect(lineCount("src/ui/journal-badges-loadout.css")).toBeLessThan(130);

      for (const file of ["src/ui/journal-badges.ts", "src/ui/journal-badges-loadout.ts"]) {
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
