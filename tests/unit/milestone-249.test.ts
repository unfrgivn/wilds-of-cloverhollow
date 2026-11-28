import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, type Battle } from "../../src/core";
import * as simCore from "../../src/core/sim";
import * as simState from "../../src/core/sim-state";
import {
  GamepadInput,
  gamepadPhotoButtons,
  type StandardGamepad,
} from "../../src/platform/gamepad";
import { formatDocumentTitle } from "../../src/shell/document-title";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
} from "../../src/shell/input-shortcuts";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function makePad(options: {
  mapping?: string;
  pressedIndices?: readonly number[];
} = {}): StandardGamepad {
  const pressedSet = new Set(options.pressedIndices ?? []);
  return {
    mapping: options.mapping ?? "standard",
    axes: [0, 0],
    buttons: Array.from({ length: 16 }, (_, index) => ({
      pressed: pressedSet.has(index),
      value: pressedSet.has(index) ? 1 : 0,
    })),
  };
}

function makePhotoGateContext(photoMode: boolean, journalOpen = false): OverlayGateContext {
  return {
    state: {
      dialogue: null,
      battle: null,
      arcade: null,
      journalOpen,
      transition: null,
      finale: null,
      cutscene: undefined,
      area: "plaza",
    },
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode,
  };
}

function makeBattle(phase: Battle["phase"], encore?: Battle["encore"]): Battle {
  return {
    critterId: "fountain-frog",
    den: null,
    entry: { x: 800, y: 600 },
    phase,
    message: "",
    revealed: 0,
    selected: 0,
    command: null,
    energy: phase === "rest" ? 0 : 5,
    calm: 12,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: ["zoomy"],
    answered: false,
    lanternPeek: false,
    turn: 1,
    windUp: null,
    talkMode: false,
    talk: null,
    talkTurns: 0,
    rewardSticker: null,
    phaseTicks: 0,
    ...(encore !== undefined ? { encore } : {}),
  };
}

describe("Milestone 249: Photo Grid Parity, Defeat Hygiene/Title & Chronicle Keys (E19AA)", () => {
  it("reads gamepad X (button 2) into photo grid and dispatches only in Photo Mode", () => {
    expect(gamepadPhotoButtons([makePad({ pressedIndices: [2] })])).toEqual({
      toggle: false,
      snap: false,
      grid: true,
      exit: false,
    });
    expect(gamepadPhotoButtons([makePad({ mapping: "xinput", pressedIndices: [2] })])).toEqual({
      toggle: false,
      snap: false,
      grid: false,
      exit: false,
    });
    expect(gamepadPhotoButtons([makePad({ pressedIndices: [0, 1, 8] })]).grid).toBe(false);

    // Edge detection on GamepadInput.consumePhotoAction() for button 2 ("grid").
    let pads: readonly StandardGamepad[] = [];
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: { addEventListener: (): void => undefined },
      configurable: true,
    });
    try {
      const input = new GamepadInput(() => pads);
      input.poll();
      expect(input.consumePhotoAction()).toBeNull();
      pads = [makePad({ pressedIndices: [2] })];
      input.poll();
      expect(input.consumePhotoAction()).toBe("grid");
      input.poll();
      expect(input.consumePhotoAction()).toBeNull();
      pads = [makePad()];
      input.poll();
      pads = [makePad({ pressedIndices: [2] })];
      input.poll();
      expect(input.consumePhotoAction()).toBe("grid");
    } finally {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
      });
    }

    // createInputShortcuts dispatches onTogglePhotoGrid on Gamepad X strictly in Photo Mode.
    let pendingAction: "toggle" | "snap" | "grid" | "exit" | null = null;
    let photoMode = false;
    let journalOpen = false;
    let toggles = 0;
    let clearCount = 0;
    const padSource: ShortcutGamepadSource = {
      poll: () => [],
      consumeActivity: () => false,
      consumePhotoAction: () => {
        const next = pendingAction;
        pendingAction = null;
        return next;
      },
      consumeBumperStep: () => 0,
      consumeNavStep: () => null,
      consumeConfirmEdge: () => false,
      rightStickY: () => 0,
      clearTaps: () => {
        clearCount += 1;
      },
    };
    const shortcuts = createInputShortcuts({
      getContext: () => makePhotoGateContext(photoMode, journalOpen),
      getBattlePeekOpen: () => false,
      setBattlePeek: () => undefined,
      setPhotoMode: (open) => {
        photoMode = open;
      },
      snapPostcard: () => undefined,
      onTogglePhotoGrid: () => {
        toggles += 1;
      },
      journal: {
        hasOpenOverlay: () => false,
        dismissOverlay: () => false,
        stepOverlay: () => false,
        stepPage: () => undefined,
        scrollActivePage: () => false,
        navigateFocus: () => false,
        activateFocused: () => false,
      },
      gamepad: padSource,
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
    });

    // Outside Photo Mode: ignored.
    pendingAction = "grid";
    shortcuts.pollGamepad();
    expect(toggles).toBe(0);
    expect(clearCount).toBe(0);

    // When canPhotoMode is false (e.g. journal open): ignored even if photoMode flag is true.
    photoMode = true;
    journalOpen = true;
    pendingAction = "grid";
    shortcuts.pollGamepad();
    expect(toggles).toBe(0);
    expect(clearCount).toBe(0);

    // Inside active free-overworld Photo Mode: toggles and clears taps.
    journalOpen = false;
    pendingAction = "grid";
    shortcuts.pollGamepad();
    expect(toggles).toBe(1);
    expect(clearCount).toBe(1);
  });

  it("formats document title as Catching a Breath when state.battle.phase === rest", () => {
    const content = loadContent();
    const plazaFixture = content.fixtures.plaza;
    if (plazaFixture === undefined) throw new Error("Missing plaza fixture");
    const baseState = createState(content.world, plazaFixture);

    const restTitle = formatDocumentTitle(
      content.world,
      { ...baseState, battle: makeBattle("rest") },
      { titleOpen: false, creditsOpen: false },
    );
    expect(restTitle).toBe("Catching a Breath · Wilds of Cloverhollow");

    const encoreRestTitle = formatDocumentTitle(
      content.world,
      {
        ...baseState,
        battle: makeBattle("rest", {
          bossId: "fountain-frog",
          modifiers: [],
          trophyId: "trophy-frog",
          trophyName: "Fountain Trophy",
          bonusCoins: 10,
        }),
      },
      { titleOpen: false, creditsOpen: false },
    );
    expect(encoreRestTitle).toBe("Catching a Breath · Wilds of Cloverhollow");

    const activeTitle = formatDocumentTitle(
      content.world,
      { ...baseState, battle: makeBattle("command") },
      { titleOpen: false, creditsOpen: false },
    );
    expect(activeTitle).toBe("Calming Fizzy Frog · Wilds of Cloverhollow");
  });

  it("enforces data-defeat CSS suppression, focus handoff, touch grid, & line budgets", () => {
    const defeatCssChecks: readonly { file: string; selectors: readonly string[] }[] = [
      { file: "src/ui/npc-chatter.css", selectors: [':root[data-defeat="open"] .npc-chatter'] },
      { file: "src/ui/ribbon-toast.css", selectors: [':root[data-defeat="open"] .ribbon-toast'] },
      { file: "src/ui/save-toast.css", selectors: [':root[data-defeat="open"] .save-toast'] },
      { file: "src/ui/hud-hints.css", selectors: [':root[data-defeat="open"] .hud-hints'] },
      {
        file: "src/ui/sticker.css",
        selectors: [
          ':root[data-defeat="open"] .save-toast',
          ':root[data-defeat="open"] .sticker-prompt',
          ':root[data-defeat="open"] .hud-hints',
          ':root[data-defeat="open"] .notice-marks',
        ],
      },
    ];

    for (const { file, selectors } of defeatCssChecks) {
      const css = readFileSync(file, "utf8");
      for (const selector of selectors) {
        expect(css, `${file} missing ${selector}`).toContain(selector);
      }
      expect(css, `${file} data-defeat rule must apply display: none`).toMatch(
        /:root\[data-defeat="open"\][^{]*\{[^}]*display:\s*none;/,
      );
    }

    const defeatTs = readFileSync("src/ui/battle-defeat.ts", "utf8");
    expect(defeatTs).toContain("panel.tabIndex = -1;");
    expect(defeatTs).toContain("panel.focus({ preventScroll: true })");

    const defeatCss = readFileSync("src/ui/battle-defeat.css", "utf8");
    expect(defeatCss).toContain(".battle-defeat-panel:focus,");
    expect(defeatCss).toContain(".battle-defeat-panel:focus-visible");

    const postcardTs = readFileSync("src/ui/postcard.ts", "utf8");
    expect(postcardTs).toContain("export function gridIcon(): SVGSVGElement");
    expect(postcardTs).toContain('aria-label", "Toggle framing grid"');
    expect(postcardTs).not.toContain('svgElement("text"');

    const touchCss = readFileSync("src/ui/touch-controls.css", "utf8");
    expect(touchCss).toContain(".photo-touch-grid");
    expect(touchCss).toContain(".photo-touch-grid.is-on");
    expect(touchCss).toContain(':root[data-reduced-motion="on"] .photo-touch-grid');

    const chronicleTs = readFileSync("src/ui/journal-chronicle.ts", "utf8");
    expect(chronicleTs).toContain('setAttribute(grid, "role", "list")');
    expect(chronicleTs).toContain('setAttribute(card, "role", "listitem")');
    expect(chronicleTs).toContain('"BracketLeft"');
    expect(chronicleTs).toContain('"BracketRight"');

    expect(simCore.blankInput).toBe(simState.blankInput);
    expect(simCore.createState).toBe(simState.createState);
    expect(simCore.npcFacing).toBe(simState.npcFacing);
    expect(simCore.levelUpEvents).toBe(simState.levelUpEvents);
    expect(simCore.stableHash).toBe(simState.stableHash);

    expect(lineCount("src/core/sim.ts")).toBeLessThan(800);
    expect(lineCount("src/core/sim-state.ts")).toBeLessThan(260);
    expect(lineCount("src/main.ts")).toBeLessThan(880);
    expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(510);
  });
});
