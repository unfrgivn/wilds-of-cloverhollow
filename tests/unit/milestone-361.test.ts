import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as checkParsers from "../../src/content/check-parsers";
import * as contentLoad from "../../src/content/load";
import * as parsers from "../../src/content/parsers";
import * as storyChecks from "../../src/content/story-checks";
import * as storyMiloChecks from "../../src/content/story-milo-checks";
import { createInkState } from "../../src/core/ink";
import { TouchInput } from "../../src/platform/touch";
import { createMoleHoleHandler } from "../../src/shell/asset-touch";
import * as feedback from "../../src/shell/feedback";
import * as feedbackHaptics from "../../src/shell/feedback-haptics";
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
  "Milestone 361: WCAG 2.1.1 Minigame Button Parity & 3 Zero-Cycle Splits (Track E19CI)",
  () => {
    it("enforces WCAG 2.1.1 click (detail === 0) & keyboard parity on fish, taco & mole buttons",
      () => {
        const fishSrc = readFileSync("src/ui/fish.ts", "utf8");
        const tacoSrc = readFileSync("src/ui/taco.ts", "utf8");
        const moleSrc = readFileSync("src/ui/mole.ts", "utf8");

        // Fish escape pill retains pointerdown + detail === 0 click parity.
        expect(fishSrc).toContain('escape.addEventListener("pointerdown"');
        expect(fishSrc).toContain('escape.addEventListener("click"');
        expect(fishSrc).toContain("event.detail === 0 && !escape.hidden");

        // Taco escape pill & topping bowls pair pointerdown + detail === 0 click + Enter/Space.
        expect(tacoSrc).toContain('escape.addEventListener("pointerdown"');
        expect(tacoSrc).toContain('escape.addEventListener("click"');
        expect(tacoSrc).toContain('if (event.detail === 0 && lastView?.phase === "ready")');
        expect(tacoSrc).toContain('escape.addEventListener("keydown"');
        expect(tacoSrc).toContain('button.addEventListener("pointerdown"');
        expect(tacoSrc).toContain('button.addEventListener("click"');
        expect(tacoSrc).toContain('if (event.detail === 0 && lastView?.phase === "serving")');
        expect(tacoSrc).toContain('button.addEventListener("keydown"');

        // Mole hit buttons pair pointerdown + detail === 0 click + Enter/Space 1-tick tap.
        expect(moleSrc).toContain('hit.addEventListener("pointerdown"');
        expect(moleSrc).toContain('hit.addEventListener("click"');
        expect(moleSrc).toContain("if (event.detail === 0) tapHole();");
        expect(moleSrc).toContain('hit.addEventListener("keydown"');
        expect(moleSrc).toContain("onHole(hole, true);");
        expect(moleSrc).toContain("onHole(hole, false);");

        // Real TouchInput + createMoleHoleHandler: same-turn down+up yields exact 1-tick tap.
        const touch = new TouchInput();
        const onHole = createMoleHoleHandler(touch);
        onHole("up", true);
        onHole("up", false);
        expect(touch.sample().move).toEqual({ x: 0, y: -1 });
        expect(touch.sample().move).toEqual({ x: 0, y: 0 });

        onHole("middle", true);
        onHole("middle", false);
        expect(touch.sample().confirm).toBe(true);
        expect(touch.sample().confirm).toBe(false);
      },
    );

    it("re-exports story-milo-checks.ts, feedback-haptics.ts & check-parsers.ts with zero cycles",
      () => {
        // 1. story-milo-checks.ts -> story-checks.ts -> load.ts.
        expect(storyChecks.MILO_FORESHADOW_BEATS).toBe(storyMiloChecks.MILO_FORESHADOW_BEATS);
        expect(storyChecks.MINIBOSS_VIGNETTES).toBe(storyMiloChecks.MINIBOSS_VIGNETTES);
        expect(storyChecks.collectKnotBranches).toBe(storyMiloChecks.collectKnotBranches);
        expect(storyChecks.miloArcIntegrityErrors).toBe(storyMiloChecks.miloArcIntegrityErrors);
        expect(storyChecks.endingContentErrors).toBe(storyMiloChecks.endingContentErrors);

        expect(contentLoad.MILO_FORESHADOW_BEATS).toBe(storyMiloChecks.MILO_FORESHADOW_BEATS);
        expect(contentLoad.MINIBOSS_VIGNETTES).toBe(storyMiloChecks.MINIBOSS_VIGNETTES);
        expect(contentLoad.miloArcIntegrityErrors).toBe(storyMiloChecks.miloArcIntegrityErrors);
        expect(contentLoad.endingContentErrors).toBe(storyMiloChecks.endingContentErrors);

        const { world } = contentLoad.loadContent();
        expect(storyMiloChecks.endingContentErrors(world.story, world.areas)).toEqual([]);
        expect(
          storyMiloChecks.miloArcIntegrityErrors(world.story, createInkState(world.story, 1)),
        ).toEqual([]);

        const miloSrc = readFileSync("src/content/story-milo-checks.ts", "utf8");
        expect(miloSrc).not.toMatch(/from\s+["']\.\/story-checks["']/);
        expect(miloSrc).not.toMatch(/from\s+["']\.\/load["']/);

        // 2. feedback-haptics.ts -> feedback.ts.
        expect(feedback.countBattleStatuses).toBe(feedbackHaptics.countBattleStatuses);
        expect(feedback.didSwitchBattleTarget).toBe(feedbackHaptics.didSwitchBattleTarget);
        expect(feedback.playgroundHaptic).toBe(feedbackHaptics.playgroundHaptic);
        expect(feedback.hapticForTick).toBe(feedbackHaptics.hapticForTick);

        expect(feedbackHaptics.countBattleStatuses(null)).toBe(0);
        expect(
          feedbackHaptics.hapticForTick({ battle: null }, { battle: null }, ["mole-boop"]),
        ).toBe("light");
        expect(
          feedbackHaptics.hapticForTick({ battle: null }, { battle: null }, ["taco-order"]),
        ).toBe("celebrate");

        const hapticsSrc = readFileSync("src/shell/feedback-haptics.ts", "utf8");
        expect(hapticsSrc).not.toMatch(/from\s+["']\.\/feedback["']/);

        // 3. check-parsers.ts -> parsers.ts.
        expect(parsers.checkSpec).toBe(checkParsers.checkSpec);
        expect(parsers.faeSideCheck).toBe(checkParsers.faeSideCheck);

        const ring = checkParsers.faeSideCheck(
          { kind: "ring", ticks: 60, targetTick: 30, greatWindow: 4, goodWindow: 8 },
          "test.json",
          "ring",
        );
        expect(ring.kind).toBe("ring");
        const catchInput = { kind: "catch", travelTicks: 20, arrivals: [24], toys: ["ball"] };
        expect(checkParsers.checkSpec(catchInput, "test.json", "catch").kind).toBe("catch");
        expect(() => checkParsers.faeSideCheck(catchInput, "test.json", "catch")).toThrow(
          /invalid catch\.kind/,
        );

        const checkSrc = readFileSync("src/content/check-parsers.ts", "utf8");
        expect(checkSrc).not.toMatch(/from\s+["']\.\/parsers["']/);
        expect(routeModule("/repo/src/content/story-milo-checks.ts")).toBe("world-content");
        expect(routeModule("/repo/src/content/check-parsers.ts")).toBe("world-content");
      },
    );

    it("enforces strict line budgets, hygiene, and global <= 510-line gate across all src/",
      () => {
        expect(lineCount("src/content/story-checks.ts")).toBeLessThan(265);
        expect(lineCount("src/content/story-milo-checks.ts")).toBeLessThan(280);
        expect(lineCount("src/shell/feedback.ts")).toBeLessThan(310);
        expect(lineCount("src/shell/feedback-haptics.ts")).toBeLessThan(240);
        expect(lineCount("src/content/parsers.ts")).toBeLessThan(285);
        expect(lineCount("src/content/check-parsers.ts")).toBeLessThan(280);

        const touchedFiles = [
          "src/ui/taco.ts",
          "src/ui/mole.ts",
          "src/content/story-checks.ts",
          "src/content/story-milo-checks.ts",
          "src/shell/feedback.ts",
          "src/shell/feedback-haptics.ts",
          "src/content/parsers.ts",
          "src/content/check-parsers.ts",
        ];
        for (const file of touchedFiles) {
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

        // Global <= 510-line architecture gate across every non-types.ts file in src/.
        for (const file of listTsFiles("src")) {
          if (file === "src/core/types.ts") continue;
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 510 lines (got ${lines})`).toBeLessThanOrEqual(510);
        }
      },
    );
  },
);
