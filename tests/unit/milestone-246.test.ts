import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core";
import { formatDocumentTitle } from "../../src/shell/document-title";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
} from "../../src/shell/input-shortcuts";
import type { JournalNavDirection } from "../../src/ui/journal-nav";
import { stepWorkbenchTab } from "../../src/ui/workbench";

function makeClubhouseContext(decorPickerOpen: boolean): OverlayGateContext {
  return {
    state: {
      dialogue: null,
      battle: null,
      arcade: null,
      journalOpen: false,
      transition: null,
      finale: null,
      cutscene: undefined,
      area: "clubhouse",
    },
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode: false,
    decorPickerOpen,
  };
}

function makeGamepadHarness(): {
  gamepad: ShortcutGamepadSource;
  setBumper: (step: -1 | 0 | 1) => void;
  clearCount: () => number;
} {
  let bumper: -1 | 0 | 1 = 0;
  let nav: JournalNavDirection | null = null;
  let clears = 0;
  return {
    gamepad: {
      poll: () => [],
      consumeActivity: () => false,
      consumePhotoAction: () => null,
      consumeBumperStep: () => {
        const next = bumper;
        bumper = 0;
        return next;
      },
      consumeNavStep: () => {
        const next = nav;
        nav = null;
        return next;
      },
      consumeConfirmEdge: () => false,
      rightStickY: () => 0,
      clearTaps: () => {
        clears += 1;
      },
    },
    setBumper: (step) => {
      bumper = step;
    },
    clearCount: () => clears,
  };
}

describe("Milestone 246: Workbench Overlay Hygiene, Tab Flipping & Document Titles (E19Z)", () => {
  it("wraps stepWorkbenchTab cleanly forward and backward across garden, snacks, upgrades", () => {
    expect(stepWorkbenchTab("garden", 1)).toBe("snacks");
    expect(stepWorkbenchTab("snacks", 1)).toBe("upgrades");
    expect(stepWorkbenchTab("upgrades", 1)).toBe("garden");

    expect(stepWorkbenchTab("garden", -1)).toBe("upgrades");
    expect(stepWorkbenchTab("upgrades", -1)).toBe("snacks");
    expect(stepWorkbenchTab("snacks", -1)).toBe("garden");
  });

  it("formats Magical Garden, Inventor Workbench, and Decor Picker document titles cleanly", () => {
    const content = loadContent();
    const clubhouseFixture = content.fixtures.clubhouse;
    if (clubhouseFixture === undefined) throw new Error("Missing clubhouse fixture");
    const clubhouseState = createState(content.world, clubhouseFixture);

    expect(
      formatDocumentTitle(content.world, clubhouseState, {
        titleOpen: false,
        creditsOpen: false,
        workbenchTab: "garden",
      }),
    ).toBe("Magical Garden · Wilds of Cloverhollow");

    expect(
      formatDocumentTitle(content.world, clubhouseState, {
        titleOpen: false,
        creditsOpen: false,
        workbenchTab: "snacks",
      }),
    ).toBe("Inventor Workbench · Wilds of Cloverhollow");

    expect(
      formatDocumentTitle(content.world, clubhouseState, {
        titleOpen: false,
        creditsOpen: false,
        workbenchTab: "upgrades",
      }),
    ).toBe("Inventor Workbench · Wilds of Cloverhollow");

    expect(
      formatDocumentTitle(content.world, clubhouseState, {
        titleOpen: false,
        creditsOpen: false,
        decorOpen: true,
        workbenchTab: null,
      }),
    ).toBe("Decorating Clubhouse · Wilds of Cloverhollow");

    expect(
      formatDocumentTitle(content.world, clubhouseState, {
        titleOpen: false,
        creditsOpen: false,
        decorOpen: false,
        workbenchTab: null,
      }),
    ).toBe("Clubhouse · Wilds of Cloverhollow");
  });

  it("routes gamepad LB/RB to decorPicker.stepTab while decorPickerOpen is true", () => {
    let open = true;
    const tabSteps: (-1 | 1)[] = [];
    let invalidations = 0;
    const pad = makeGamepadHarness();

    const shortcuts = createInputShortcuts({
      getContext: () => makeClubhouseContext(open),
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
      decorPicker: {
        isOpen: () => open,
        openForArea: () => false,
        close: () => {
          open = false;
        },
        stepTab: (delta) => {
          tabSteps.push(delta);
        },
        handleKeydown: () => false,
      },
      gamepad: pad.gamepad,
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => {
        invalidations += 1;
      },
    });

    pad.setBumper(1);
    shortcuts.pollGamepad();
    pad.setBumper(-1);
    shortcuts.pollGamepad();
    expect(tabSteps).toEqual([1, -1]);
    expect(pad.clearCount()).toBe(2);
    expect(invalidations).toBe(2);

    // Closed modal must ignore bumpers.
    open = false;
    pad.setBumper(1);
    shortcuts.pollGamepad();
    expect(tabSteps).toEqual([1, -1]);
    expect(pad.clearCount()).toBe(2);
  });

  it("defensively suppresses qa, chatter, ribbon, save-toast, and hud-hints on workbench", () => {
    const cssChecks: readonly { file: string; selector: string }[] = [
      {
        file: "src/ui/qa.css",
        selector: ':root[data-workbench="open"] .qa-touch-trigger:not([hidden])',
      },
      {
        file: "src/ui/npc-chatter.css",
        selector: ':root[data-workbench="open"] .npc-chatter',
      },
      {
        file: "src/ui/ribbon-toast.css",
        selector: ':root[data-workbench="open"] .ribbon-toast',
      },
      {
        file: "src/ui/save-toast.css",
        selector: ':root[data-workbench="open"] .save-toast',
      },
      {
        file: "src/ui/hud-hints.css",
        selector: ':root[data-workbench="open"] .hud-hints',
      },
    ];

    for (const { file, selector } of cssChecks) {
      const css = readFileSync(file, "utf8");
      expect(css, `${file} missing ${selector}`).toContain(selector);
      expect(css, `${file} workbench rule must apply display: none`).toMatch(
        /:root\[data-workbench="open"\][^{]*\{[^}]*display:\s*none;/,
      );
    }

    const bindingsSrc = readFileSync("src/shell/shell-bindings.ts", "utf8");
    expect(bindingsSrc).toContain('"workbench"');
    const mainSrc = readFileSync("src/main.ts", "utf8");
    expect(mainSrc).toContain('syncOpenFlag("workbench", clubhouseHub.workbench.isOpen())');
  });
});
