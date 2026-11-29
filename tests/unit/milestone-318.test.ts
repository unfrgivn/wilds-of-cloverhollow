import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as core from "../../src/core";
import * as checks from "../../src/core/checks";
import * as checksView from "../../src/core/checks-view";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
} from "../../src/shell/input-shortcuts";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function makeJournalContext(journalOpen: boolean): OverlayGateContext {
  return {
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode: false,
    state: {
      journalOpen,
      dialogue: null,
      battle: null,
      arcade: null,
      transition: null,
      finale: null,
      cutscene: undefined,
    },
  };
}

describe("Milestone 318: Gamepad LB/RB Overlay Parity & Pure checks-view.ts Split", () => {
  it("routes Gamepad LB/RB into journal.stepOverlay when an overlay is open", () => {
    let pendingBumper: -1 | 0 | 1 = 0;
    let overlayOpen = true;
    let overlayHandlesBumper = true;
    let clearTapsCalls = 0;
    let invalidations = 0;
    const overlaySteps: (-1 | 1)[] = [];
    const pageSteps: (-1 | 1)[] = [];

    const gamepad: ShortcutGamepadSource = {
      poll: () => [],
      consumeActivity: () => false,
      consumePhotoAction: () => null,
      consumeBumperStep: () => {
        const next = pendingBumper;
        pendingBumper = 0;
        return next;
      },
      consumeNavStep: () => null,
      consumeConfirmEdge: () => false,
      rightStickY: () => 0,
      clearTaps: () => {
        clearTapsCalls += 1;
      },
    };

    const shortcuts = createInputShortcuts({
      getContext: () => makeJournalContext(true),
      getBattlePeekOpen: () => false,
      setBattlePeek: () => undefined,
      setPhotoMode: () => undefined,
      snapPostcard: () => undefined,
      journal: {
        hasOpenOverlay: () => overlayOpen,
        dismissOverlay: () => false,
        stepOverlay: (delta) => {
          overlaySteps.push(delta);
          return overlayHandlesBumper;
        },
        stepPage: (delta) => {
          pageSteps.push(delta);
        },
        scrollActivePage: () => false,
        navigateFocus: () => false,
        activateFocused: () => false,
      },
      gamepad,
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => {
        invalidations += 1;
      },
    });

    // With overlay open: RB (+1) and LB (-1) route to stepOverlay, never stepPage.
    pendingBumper = 1;
    shortcuts.pollGamepad();
    pendingBumper = -1;
    shortcuts.pollGamepad();
    expect(overlaySteps).toEqual([1, -1]);
    expect(pageSteps).toEqual([]);
    expect(clearTapsCalls).toBe(2);
    expect(invalidations).toBe(2);

    // Non-stepping overlays return false: no tap clear or invalidation, still no stepPage.
    overlayHandlesBumper = false;
    pendingBumper = 1;
    shortcuts.pollGamepad();
    expect(overlaySteps).toEqual([1, -1, 1]);
    expect(pageSteps).toEqual([]);
    expect(clearTapsCalls).toBe(2);
    expect(invalidations).toBe(2);

    // Once the overlay closes, LB/RB resumes stepping the underlying Journal pages.
    overlayOpen = false;
    pendingBumper = 1;
    shortcuts.pollGamepad();
    expect(pageSteps).toEqual([1]);
    expect(invalidations).toBe(3);
  });

  it("wires stepTab across all 6 tabbed/filtered Journal modals & journal-field-note.ts", () => {
    const fieldNoteSrc = readFileSync("src/ui/journal-field-note.ts", "utf8");
    expect(fieldNoteSrc).toContain("stepTab?: (delta: -1 | 1) => boolean;");
    expect(fieldNoteSrc).toContain("modal.stepTab?.(delta)");

    for (const file of [
      "src/ui/journal-cast.ts",
      "src/ui/journal-chronicle.ts",
      "src/ui/journal-skill-book.ts",
      "src/ui/journal-badges.ts",
      "src/ui/journal-jukebox.ts",
      "src/ui/journal-postcards.ts",
    ]) {
      const src = readFileSync(file, "utf8");
      expect(src, `${file} must declare and expose stepTab`).toContain("stepTab:");
      expect(src, `${file} must implement stepTab`).toContain("const stepTab =");
    }
  });

  it("extracts pure zero-cycle checks-view.ts with identical re-exports and line budgets", () => {
    const checksViewSrc = readFileSync("src/core/checks-view.ts", "utf8");
    expect(checksViewSrc).not.toMatch(/from\s+["']\.\/checks["']/);

    expect(checks.viewCheck).toBe(checksView.viewCheck);
    expect(checks.checkHint).toBe(checksView.checkHint);
    expect(checks.laneFromStick).toBe(checksView.laneFromStick);
    expect(checks.leanFromStick).toBe(checksView.leanFromStick);
    expect(checks.laneFromDraw).toBe(checksView.laneFromDraw);
    expect(checks.checkDraws).toBe(checksView.checkDraws);
    expect(checks.pickFromDraw).toBe(checksView.pickFromDraw);
    expect(checks.peekabooStatus).toBe(checksView.peekabooStatus);
    expect(checks.echoNoteFromEdge).toBe(checksView.echoNoteFromEdge);

    expect(core.viewCheck).toBe(checksView.viewCheck);
    expect(core.checkHint).toBe(checksView.checkHint);
    expect(core.peekabooStatus).toBe(checksView.peekabooStatus);

    expect(lineCount("src/core/checks.ts")).toBeLessThan(560);
    expect(lineCount("src/core/checks-view.ts")).toBeLessThan(250);
    expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(510);
    expect(lineCount("src/ui/journal-cast.ts")).toBeLessThan(360);
    expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);
    expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
  });
});
