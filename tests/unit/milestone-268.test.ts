import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GamepadInput,
  gamepadPhotoFramePressed,
  type GamepadPhotoAction,
  type StandardGamepad,
} from "../../src/platform/gamepad";
import { createInputShortcuts } from "../../src/shell/input-shortcuts";
import { photoFrameIcon as photoFrameIconFromIcons } from "../../src/ui/photo-icons";
import { photoFrameIcon } from "../../src/ui/postcard";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  const match = ordered.find((group) => group.test.test(modulePath));
  return match?.name ?? null;
}

function makePad(options?: {
  mapping?: string;
  pressedIndices?: readonly number[];
  axes?: readonly number[];
}): StandardGamepad {
  const pressedSet = new Set(options?.pressedIndices ?? []);
  return {
    mapping: options?.mapping ?? "standard",
    axes: options?.axes ?? [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, (_, index) => ({
      pressed: pressedSet.has(index),
      value: pressedSet.has(index) ? 1 : 0,
    })),
  };
}

describe("Milestone 264: Photo Stationery Parity, Bestiary B-Dismiss & ui-minigames Split", () => {
  it("emits GamepadPhotoAction 'frame' on button 3 (Y) rising edge for standard pads only", () => {
    expect(gamepadPhotoFramePressed([])).toBe(false);
    expect(gamepadPhotoFramePressed([makePad({ pressedIndices: [0, 1, 2, 8] })])).toBe(false);
    expect(gamepadPhotoFramePressed([makePad({ mapping: "xinput", pressedIndices: [3] })])).toBe(
      false,
    );
    expect(gamepadPhotoFramePressed([makePad({ pressedIndices: [3] })])).toBe(true);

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

      // Fresh rising edge on Y (button 3) emits "frame" once; holding does not re-fire.
      pads = [makePad({ pressedIndices: [3] })];
      input.poll();
      const first: GamepadPhotoAction | null = input.consumePhotoAction();
      expect(first).toBe("frame");

      input.poll();
      expect(input.consumePhotoAction()).toBeNull();

      // Releasing and pressing Y again emits another "frame" edge.
      pads = [makePad()];
      input.poll();
      expect(input.consumePhotoAction()).toBeNull();
      pads = [makePad({ pressedIndices: [3] })];
      input.poll();
      expect(input.consumePhotoAction()).toBe("frame");
    } finally {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
      });
    }
  });

  it("cycles stationery via Gamepad Y strictly in Photo Mode and swallows menu", () => {
    let photoMode = false;
    let nextPhotoAction: GamepadPhotoAction | null = null;
    const cycled: (-1 | 1)[] = [];
    const swallowed: ("confirm" | "cancel" | "menu")[] = [];
    let tapsCleared = 0;
    let choiceMoves = 0;
    let invalidations = 0;

    const shortcuts = createInputShortcuts({
      getContext: () => ({
        state: {
          dialogue: null,
          battle: null,
          arcade: null,
          journalOpen: false,
          transition: null,
          finale: null,
          cutscene: undefined,
        },
        titleMode: null,
        qaMenuOpen: false,
        qaConsoleOpen: false,
        qaBlocked: false,
        photoMode,
      }),
      getBattlePeekOpen: () => false,
      setBattlePeek: () => undefined,
      setPhotoMode: (open) => {
        photoMode = open;
      },
      snapPostcard: () => undefined,
      onCyclePhotoFrame: (delta) => {
        cycled.push(delta ?? 1);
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
      gamepad: {
        poll: () => [],
        consumeActivity: () => false,
        consumePhotoAction: () => {
          const action = nextPhotoAction;
          nextPhotoAction = null;
          return action;
        },
        consumeBumperStep: () => 0,
        consumeNavStep: () => null,
        consumeConfirmEdge: () => false,
        rightStickY: () => 0,
        clearTaps: () => {
          tapsCleared += 1;
        },
      },
      clearKeyboardTaps: () => undefined,
      swallow: (button) => {
        swallowed.push(button);
      },
      playChoiceMove: () => {
        choiceMoves += 1;
      },
      invalidate: () => {
        invalidations += 1;
      },
    });

    // Outside Photo Mode: Y ("frame") does NOT swallow menu or cycle frames so Journal opens.
    nextPhotoAction = "frame";
    shortcuts.pollGamepad();
    expect(cycled).toEqual([]);
    expect(swallowed).toEqual([]);
    expect(tapsCleared).toBe(0);
    expect(choiceMoves).toBe(0);

    // Inside Photo Mode: Y ("frame") swallows "menu", clears taps, cycles +1, plays foley.
    photoMode = true;
    nextPhotoAction = "frame";
    shortcuts.pollGamepad();
    expect(cycled).toEqual([1]);
    expect(swallowed).toEqual(["menu"]);
    expect(tapsCleared).toBe(1);
    expect(choiceMoves).toBe(1);
    expect(invalidations).toBe(1);
  });

  it("exports zero-<text> photoFrameIcon() and styles .photo-touch-frame", () => {
    expect(typeof photoFrameIcon).toBe("function");
    expect(photoFrameIcon).toBe(photoFrameIconFromIcons);

    const iconSrc = readFileSync("src/ui/photo-icons.ts", "utf8");
    expect(iconSrc).toContain('svgElement("svg", "photo-touch-frame-icon")');
    expect(iconSrc).toContain('svgElement("rect", "photo-frame-icon-mat"');
    expect(iconSrc).toContain('svgElement("rect", "photo-frame-icon-window"');
    expect(iconSrc).toContain('svgElement("path", "photo-frame-icon-star"');
    expect(iconSrc).not.toMatch(/<text\b|svgElement\(\s*["']text["']/i);

    const postcardSrc = readFileSync("src/ui/postcard.ts", "utf8");
    expect(postcardSrc).toContain("photo-touch-frame");
    expect(postcardSrc).toContain("subscribePostcardFrame(syncFrame)");
    expect(postcardSrc).toContain("stepPostcardFrame(1)");

    const touchCss = readFileSync("src/ui/touch-controls.css", "utf8");
    expect(touchCss).toContain(".photo-touch-frame");
    expect(touchCss).toContain('.photo-touch-frame[data-frame="meadow"]');
    expect(touchCss).toContain('.photo-touch-frame[data-frame="starlight"]');
    expect(touchCss).toContain('.photo-touch-frame[data-frame="seaside"]');
    expect(touchCss).toContain(':root[data-reduced-motion="on"] .photo-touch-frame');
    expect(touchCss).toContain("-webkit-touch-callout: none;");

    const bestiarySrc = readFileSync("src/ui/journal-bestiary.ts", "utf8");
    expect(bestiarySrc).toContain('key === "b" || key === "B"');
  });

  it("routes all 7 minigame UI files to ui-minigames while keeping journal.ts & battle.ts", () => {
    const minigamesGroup = chunkGroups.find((group) => group.name === "ui-minigames");
    const uiGroup = chunkGroups.find((group) => group.name === "ui-overlays");
    const renderGroup = chunkGroups.find((group) => group.name === "render-engine");
    const worldGroup = chunkGroups.find((group) => group.name === "world-content");
    const coreGroup = chunkGroups.find((group) => group.name === "core-engine");

    expect(minigamesGroup?.priority).toBe(18);
    expect(minigamesGroup?.includeDependenciesRecursively).toBe(false);
    expect(uiGroup?.priority).toBe(17);
    expect(renderGroup?.priority).toBe(16);
    expect(worldGroup?.priority).toBe(15);
    expect(coreGroup?.priority).toBe(14);

    const minigameModules = [
      "/repo/src/ui/claw.ts",
      "/repo/src/ui/claw-layout.ts",
      "/repo/src/ui/skee.ts",
      "/repo/src/ui/skee-layout.ts",
      "/repo/src/ui/mole.ts",
      "/repo/src/ui/mole-layout.ts",
      "/repo/src/ui/comet.ts",
      "/repo/src/ui/comet-layout.ts",
      "/repo/src/ui/cook.ts",
      "/repo/src/ui/cook-layout.ts",
      "/repo/src/ui/fish.ts",
      "/repo/src/ui/fish-layout.ts",
      "/repo/src/ui/taco.ts",
      "/repo/src/ui/taco-layout.ts",
      "/repo/src/ui/arcade.ts",
      "/repo/src/ui/arcade-popups.ts",
      "/repo/src/ui/minigame-weather.ts",
    ] as const;
    for (const modulePath of minigameModules) {
      expect(routeModule(modulePath), modulePath).toBe("ui-minigames");
    }

    expect(routeModule("/repo/src/ui/journal.ts")).toBe("ui-overlays");
    expect(routeModule("/repo/src/ui/battle.ts")).toBe("ui-overlays");
    expect(routeModule("/repo/src/ui/postcard.ts")).toBe("ui-overlays");
    expect(routeModule("/repo/src/ui/photo-icons.ts")).toBe("ui-overlays");
    expect(routeModule("/repo/src/ui/journal-bestiary.ts")).toBe("ui-journal-modals");
  });

  it("honors strict line caps across all touched src/ files and every src/ui/*.ts", () => {
    expect(lineCount("src/ui/postcard.ts")).toBeLessThan(420);
    expect(lineCount("src/ui/postcard-delivery.ts")).toBeLessThan(120);
    expect(lineCount("src/ui/photo-icons.ts")).toBeLessThan(60);
    expect(lineCount("src/platform/gamepad.ts")).toBeLessThan(360);
    expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(510);
    expect(lineCount("src/ui/journal-bestiary.ts")).toBeLessThan(480);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/ui", name));
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be < 600 lines (got ${lines})`).toBeLessThan(600);
    }
  });
});
