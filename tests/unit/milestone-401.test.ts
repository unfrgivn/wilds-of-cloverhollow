import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { miloArcIntegrityErrors } from "../../src/content/story-checks";
import * as CoreIndex from "../../src/core";
import * as BattleFormations from "../../src/core/battle-formations";
import * as BattleFormationsRules from "../../src/core/battle-formations-rules";
import { createInkState, createState, evaluateWorldAtlas } from "../../src/core";
import { scores } from "../../src/platform/scores";
import { STINGER_IDS } from "../../src/platform/stingers";
import * as MaddieHint from "../../src/ui/maddie-hint";
import * as MaddieHintIcons from "../../src/ui/maddie-hint-icons";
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
  "Milestone 401: Maddie Backspace Dismiss, Zero-Cycle Splits (<=455 UI) & 400-Milestone Ship Gate",
  () => {
    it("accepts unmodified Escape & Backspace in isMaddieHintDismissKey while blocking chords",
      () => {
        expect(MaddieHint.isMaddieHintDismissKey({ key: "Escape" })).toBe(true);
        expect(MaddieHint.isMaddieHintDismissKey({ key: "Backspace" })).toBe(true);
        expect(
          MaddieHint.isMaddieHintDismissKey({
            key: "Backspace",
            repeat: false,
            ctrlKey: false,
            metaKey: false,
            altKey: false,
          }),
        ).toBe(true);

        // Chords & key-repeat on Backspace or Escape must NEVER dismiss.
        for (const key of ["Escape", "Backspace"]) {
          expect(MaddieHint.isMaddieHintDismissKey({ key, ctrlKey: true })).toBe(false);
          expect(MaddieHint.isMaddieHintDismissKey({ key, metaKey: true })).toBe(false);
          expect(MaddieHint.isMaddieHintDismissKey({ key, altKey: true })).toBe(false);
          expect(MaddieHint.isMaddieHintDismissKey({ key, repeat: true })).toBe(false);
        }
        expect(MaddieHint.isMaddieHintDismissKey({ key: "Enter" })).toBe(false);
        expect(MaddieHint.isMaddieHintDismissKey({ key: "h" })).toBe(false);
      },
    );

    it("splits maddie-hint-icons.ts & battle-formations-rules.ts zero-cycle with === re-exports",
      () => {
        // 1. Reference-identical re-exports: maddie-hint-icons.ts -> maddie-hint.ts.
        expect(MaddieHint.formatMaddieRouteBreadcrumbs).toBe(
          MaddieHintIcons.formatMaddieRouteBreadcrumbs,
        );
        expect(MaddieHint.isMaddieHintDismissKey).toBe(MaddieHintIcons.isMaddieHintDismissKey);
        expect(MaddieHint.pawCompassIcon).toBe(MaddieHintIcons.pawCompassIcon);
        expect(MaddieHint.butterflyBadgeIcon).toBe(MaddieHintIcons.butterflyBadgeIcon);

        const iconsSrc = readFileSync("src/ui/maddie-hint-icons.ts", "utf8");
        expect(iconsSrc).not.toMatch(/from\s+["']\.\/maddie-hint["']/);
        expect(iconsSrc).not.toMatch(/<text\b/i);
        expect(iconsSrc).not.toMatch(/svgElement\(\s*"text"/);
        const ariaHiddenMatches = iconsSrc.match(/svg\.setAttribute\("aria-hidden", "true"\)/g);
        expect(ariaHiddenMatches?.length).toBe(2);

        expect(routeModule("/repo/src/ui/maddie-hint-icons.ts")).toBe("ui-overlays");
        expect(routeModule("/repo/src/ui/maddie-hint.ts")).toBe("ui-overlays");
        expect(lineCount("src/ui/maddie-hint-icons.ts")).toBeLessThan(175);
        expect(lineCount("src/ui/maddie-hint.ts")).toBeLessThan(340);

        // 2. Reference-identical re-exports: battle-formations-rules.ts -> battle-formations.ts.
        expect(BattleFormations.syncBattleTarget).toBe(BattleFormationsRules.syncBattleTarget);
        expect(BattleFormations.updateTargetFoe).toBe(BattleFormationsRules.updateTargetFoe);
        expect(BattleFormations.applyMultiFoeStatuses).toBe(
          BattleFormationsRules.applyMultiFoeStatuses,
        );
        expect(BattleFormations.applyFormationStartBadges).toBe(
          BattleFormationsRules.applyFormationStartBadges,
        );
        expect(CoreIndex.syncBattleTarget).toBe(BattleFormationsRules.syncBattleTarget);
        expect(CoreIndex.applyFormationStartBadges).toBe(
          BattleFormationsRules.applyFormationStartBadges,
        );

        const rulesSrc = readFileSync("src/core/battle-formations-rules.ts", "utf8");
        expect(rulesSrc).not.toMatch(/from\s+["']\.\/battle-formations["']/);
        expect(rulesSrc).not.toMatch(/pixi\.js|\bdocument\b|\bwindow\b|Math\.random|\bDate\b/);

        expect(routeModule("/repo/src/core/battle-formations-rules.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/battle-formations.ts")).toBe("core-engine");
        expect(lineCount("src/core/battle-formations-rules.ts")).toBeLessThan(180);
        expect(lineCount("src/core/battle-formations.ts")).toBeLessThan(325);
      },
    );

    it("enforces permanent <=455-line src/ui/ gate, <=460-line global src/ gate & TS hygiene",
      () => {
        const uiFiles = listTsFiles("src/ui");
        expect(uiFiles.length).toBeGreaterThanOrEqual(70);
        for (const file of uiFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 455 lines (got ${lines})`).toBeLessThanOrEqual(455);
        }

        const nonTypesFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(nonTypesFiles.length).toBeGreaterThanOrEqual(476);
        for (const file of nonTypesFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 460 lines (got ${lines})`).toBeLessThanOrEqual(460);
        }

        for (const file of [
          "src/ui/maddie-hint-icons.ts",
          "src/ui/maddie-hint.ts",
          "src/core/battle-formations-rules.ts",
          "src/core/battle-formations.ts",
        ]) {
          const src = readFileSync(file, "utf8");
          const codeOnly = src
            .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
            .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
          expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of src.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );

    it("certifies Landmark 400-Milestone Full-World Completeness & zero §1.2 Milo secrecy leaks",
      () => {
        const { world, fixtures } = loadContent();

        const playableAreas = Object.values(world.areas).filter((area) => area.id !== "harness");
        expect(playableAreas.length).toBeGreaterThanOrEqual(54);
        expect(Object.keys(world.critters).length).toBeGreaterThanOrEqual(41);
        expect(world.stickers.catalogue.length).toBeGreaterThanOrEqual(36);
        expect(world.encore?.bosses.length ?? 0).toBeGreaterThanOrEqual(16);
        expect(world.skills?.skills.length ?? 0).toBeGreaterThanOrEqual(20);

        const spatialPuzzleCount = playableAreas.reduce(
          (sum, area) => sum + (area.puzzles?.goals?.length ?? 0),
          0,
        );
        expect(spatialPuzzleCount).toBeGreaterThanOrEqual(37);
        expect(Object.keys(scores).length).toBeGreaterThanOrEqual(40);
        expect(STINGER_IDS.length).toBe(5);

        // Zero §1.2 Milo secrecy leaks across story ink, Encore bosses, and pre-reveal atlas.
        const freshInk = createInkState(world.story, 1);
        expect(miloArcIntegrityErrors(world.story, freshInk)).toEqual([]);

        const newGame = fixtures["new-game"];
        expect(newGame).toBeDefined();
        if (newGame !== undefined) {
          const preRevealState = createState(world, newGame);
          const preRevealAtlas = evaluateWorldAtlas(world, preRevealState);
          expect(JSON.stringify(preRevealAtlas)).not.toMatch(/\bmilo\b/i);
        }

        for (const boss of world.encore?.bosses ?? []) {
          expect(boss.title).not.toMatch(/\bmilo\b/i);
          expect(boss.blurb).not.toMatch(/\bmilo\b/i);
          expect(boss.encoreIntro).not.toMatch(/\bmilo\b/i);
        }
      },
    );
  },
);
