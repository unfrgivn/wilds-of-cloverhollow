import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as core from "../../src/core";
import * as roam from "../../src/core/roam";
import * as roamMath from "../../src/core/roam-math";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
} from "../../src/shell/input-shortcuts";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

function makeTitleContext(titleMode: OverlayGateContext["titleMode"]): OverlayGateContext {
  return {
    titleMode,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode: false,
    discoveryOpen: false,
    state: {
      journalOpen: false,
      dialogue: null,
      battle: null,
      arcade: null,
      transition: null,
      finale: null,
      cutscene: undefined,
    },
  };
}

describe(
  "Milestone 323: Save Bookmarks & Field Treasures Parity + Pure roam-math.ts Split",
  () => {
    it("defers gamepad consumeBumperStep() in inputShortcuts when ctx.titleMode !== null", () => {
      let titleMode: OverlayGateContext["titleMode"] = "fresh";
      let consumeCalls = 0;

      const gamepad: ShortcutGamepadSource = {
        poll: () => [],
        consumeActivity: () => false,
        consumePhotoAction: () => null,
        consumeBumperStep: () => {
          consumeCalls += 1;
          return 1;
        },
        consumeNavStep: () => null,
        consumeConfirmEdge: () => false,
        rightStickY: () => 0,
        clearTaps: () => undefined,
      };

      const shortcuts = createInputShortcuts({
        getContext: () => makeTitleContext(titleMode),
        getBattlePeekOpen: () => false,
        setBattlePeek: () => undefined,
        setPhotoMode: () => undefined,
        snapPostcard: () => undefined,
        journal: {
          hasOpenOverlay: () => false,
          dismissOverlay: () => false,
          stepOverlay: () => false,
          stepPage: () => undefined,
          scrollActivePage: () => false,
          navigateFocus: () => false,
          activateFocused: () => false,
        },
        gamepad,
        clearKeyboardTaps: () => undefined,
        swallow: () => undefined,
        playChoiceMove: () => undefined,
        invalidate: () => undefined,
      });

      for (const mode of ["fresh", "continue", "confirm"] as const) {
        titleMode = mode;
        shortcuts.pollGamepad();
        expect(consumeCalls).toBe(0);
      }

      titleMode = null;
      shortcuts.pollGamepad();
      expect(consumeCalls).toBe(1);
    });

    it("wires KeyB, BracketLeft/Right, Digit1-3 & Gamepad LB/RB across Save Bookmarks", () => {
      const bookmarksSrc = readFileSync("src/ui/save-bookmarks.ts", "utf8");
      expect(bookmarksSrc).toContain('KeyB: "cancel"');
      expect(bookmarksSrc).toContain('BracketLeft: "up"');
      expect(bookmarksSrc).toContain('BracketRight: "down"');
      expect(bookmarksSrc).toContain("Digit1: 1, Digit2: 2, Digit3: 3");
      expect(bookmarksSrc).toContain("stepGamepad: (frame, prev, bumperStep = 0) =>");
      expect(bookmarksSrc).toContain('if (bumperStep === 1) { performNav("down"); return true; }');
      expect(bookmarksSrc).toContain('if (bumperStep === -1) { performNav("up"); return true; }');

      const titleFlowSrc = readFileSync("src/shell/title-flow.ts", "utf8");
      expect(titleFlowSrc).toContain("pollGamepad: (padFrame, bumperStep = 0) =>");
      expect(titleFlowSrc).toContain("bookmarks.stepGamepad(padFrame, prevPadFrame, bumperStep)");

      const mainSrc = readFileSync("src/main.ts", "utf8");
      expect(mainSrc).toContain(
        "titleCtrl.pollGamepad(gamepad.frame(), gamepad.consumeBumperStep())",
      );
    });

    it("wires [/] and Gamepad LB/RB shelf stepping in Field Treasures & journal-field-note", () => {
      const treasuresSrc = readFileSync("src/ui/journal-treasures-card.ts", "utf8");
      expect(treasuresSrc).toContain('key === "[" || event.code === "BracketLeft"');
      expect(treasuresSrc).toContain('key === "]" || event.code === "BracketRight"');
      expect(treasuresSrc).toContain("stepShelf: (delta: -1 | 1) => boolean;");
      expect(treasuresSrc).toContain(
        'openState && !covered && stepShelfFocus(delta === 1 ? "ArrowRight" : "ArrowLeft")',
      );

      const fieldNoteSrc = readFileSync("src/ui/journal-field-note.ts", "utf8");
      expect(fieldNoteSrc).toContain("if (treasures.isOpen()) return treasures.stepShelf(delta);");
    });

    it("extracts zero-cycle roam-math.ts with === re-exports & strict line budgets", () => {
      const roamMathSrc = readFileSync("src/core/roam-math.ts", "utf8");
      expect(roamMathSrc).not.toMatch(/from\s+["']\.\/roam["']/);
      expect(routeModule("/repo/src/core/roam-math.ts")).toBe("core-engine");

      expect(roam.WILD_GRID).toBe(roamMath.WILD_GRID);
      expect(roam.WILD_BOX).toBe(roamMath.WILD_BOX);
      expect(roam.WILD_ATTEMPTS).toBe(roamMath.WILD_ATTEMPTS);
      expect(roam.WILD_FACINGS).toBe(roamMath.WILD_FACINGS);
      expect(roam.solidBox).toBe(roamMath.solidBox);
      expect(roam.pointClearOfSolids).toBe(roamMath.pointClearOfSolids);
      expect(roam.cellPassable).toBe(roamMath.cellPassable);
      expect(roam.roamSegmentClear).toBe(roamMath.roamSegmentClear);
      expect(roam.segmentInsideClear).toBe(roamMath.segmentInsideClear);
      expect(roam.reachableFrom).toBe(roamMath.reachableFrom);
      expect(roam.isReachablePoint).toBe(roamMath.isReachablePoint);
      expect(roam.sceneryHidden).toBe(roamMath.sceneryHidden);
      expect(roam.chooseRoamTarget).toBe(roamMath.chooseRoamTarget);
      expect(roam.sendHome).toBe(roamMath.sendHome);

      expect(core.chooseRoamTarget).toBe(roamMath.chooseRoamTarget);
      expect(core.sendHome).toBe(roamMath.sendHome);
      expect(core.WILD_GRID).toBe(roamMath.WILD_GRID);

      expect(lineCount("src/core/roam.ts")).toBeLessThan(500);
      expect(lineCount("src/core/roam-math.ts")).toBeLessThan(270);
      expect(lineCount("src/ui/journal-treasures-card.ts")).toBeLessThan(270);
      expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);
      expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(510);
      expect(lineCount("src/main.ts")).toBeLessThanOrEqual(695);
      expect(lineCount("src/ui/save-bookmarks.ts")).toBeLessThan(400);

      for (const file of [
        "src/core/roam.ts",
        "src/core/roam-math.ts",
        "src/ui/save-bookmarks.ts",
        "src/shell/title-flow.ts",
        "src/shell/input-shortcuts.ts",
        "src/main.ts",
        "src/ui/journal-treasures-card.ts",
        "src/ui/journal-field-note.ts",
      ]) {
        const lines = readFileSync(file, "utf8").split("\n");
        for (const [idx, line] of lines.entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }
    });
  },
);
