import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createPostcardFrameController,
  isPostcardFrameId,
  POSTCARD_FRAME_IDS,
  POSTCARD_FRAME_KEY,
  POSTCARD_FRAMES,
  postcardFrameSpec,
  stepPostcardFrameId,
  type PostcardFrameId,
  type PostcardFrameStorage,
} from "../../src/platform/postcard-album";
import { createInputShortcuts, photoKeyAction } from "../../src/shell/input-shortcuts";
import { stationeryPalette } from "../../src/ui/postcard-frame-paint";

function makeMemoryStorage(): PostcardFrameStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe("Milestone 258: 4 Hand-Inked Storybook Postcard Stationery Frames", () => {
  it("defines all 4 canonical stationery frames with exact labels and watercolor palettes", () => {
    expect(POSTCARD_FRAME_KEY).toBe("cloverhollow-postcard-frame");
    expect(POSTCARD_FRAME_IDS).toEqual(["classic", "meadow", "starlight", "seaside"]);
    expect(Object.keys(POSTCARD_FRAMES)).toEqual(["classic", "meadow", "starlight", "seaside"]);

    expect(postcardFrameSpec("classic")).toEqual({
      id: "classic",
      label: "Classic Cream",
      paper: "#fbf6e8",
      accent: "#d6c3a1",
      ink: "#47321f",
      swatch: "#f6ecd2",
    });
    expect(postcardFrameSpec("meadow")).toEqual({
      id: "meadow",
      label: "Clover Meadow",
      paper: "#edf6e3",
      accent: "#7cb87a",
      ink: "#354a34",
      swatch: "#b8e2a8",
    });
    expect(postcardFrameSpec("starlight")).toEqual({
      id: "starlight",
      label: "Starlight Night",
      paper: "#2c2e54",
      accent: "#f5d87e",
      ink: "#fff8e4",
      swatch: "#474b84",
    });
    expect(postcardFrameSpec("seaside")).toEqual({
      id: "seaside",
      label: "Seaside Shell",
      paper: "#e6f5fa",
      accent: "#e89886",
      ink: "#324c5c",
      swatch: "#9fdcf0",
    });

    // Classic palette remains 100% baseline-identical; Starlight has a dark-mat clover halo.
    expect(stationeryPalette("classic").paper).toBe("#fbf6e8");
    expect(stationeryPalette("classic").ink).toBe("#47321f");
    expect(stationeryPalette("classic").cloverHalo).toBeNull();
    expect(stationeryPalette("starlight").cloverHalo).not.toBeNull();
    expect(stationeryPalette("starlight").stampRing).toBe("#f5d87e");
  });

  it("validates frame ids and wraps forward/backward cleanly via stepPostcardFrameId", () => {
    for (const id of POSTCARD_FRAME_IDS) expect(isPostcardFrameId(id)).toBe(true);
    expect(isPostcardFrameId("")).toBe(false);
    expect(isPostcardFrameId("vintage")).toBe(false);
    expect(isPostcardFrameId(null)).toBe(false);
    expect(isPostcardFrameId(42)).toBe(false);

    expect(stepPostcardFrameId("classic", 1)).toBe("meadow");
    expect(stepPostcardFrameId("meadow", 1)).toBe("starlight");
    expect(stepPostcardFrameId("starlight", 1)).toBe("seaside");
    expect(stepPostcardFrameId("seaside", 1)).toBe("classic");

    expect(stepPostcardFrameId("classic", -1)).toBe("seaside");
    expect(stepPostcardFrameId("seaside", -1)).toBe("starlight");
    expect(stepPostcardFrameId("starlight", -1)).toBe("meadow");
    expect(stepPostcardFrameId("meadow", -1)).toBe("classic");
  });

  it("persists selection in storage, falls back to classic on corrupt data, and notifies", () => {
    const storage = makeMemoryStorage();
    const ctrl = createPostcardFrameController(storage);
    const seen: PostcardFrameId[] = [];
    const unsubscribe = ctrl.subscribe((frame) => seen.push(frame));

    expect(ctrl.get()).toBe("classic");

    // Corrupt storage value falls back cleanly to "classic".
    storage.data.set(POSTCARD_FRAME_KEY, "invalid-paper");
    expect(ctrl.get()).toBe("classic");

    expect(ctrl.step(1)).toBe("meadow");
    expect(storage.data.get(POSTCARD_FRAME_KEY)).toBe("meadow");

    expect(ctrl.step(1)).toBe("starlight");
    expect(storage.data.get(POSTCARD_FRAME_KEY)).toBe("starlight");

    expect(ctrl.step(-1)).toBe("meadow");
    expect(ctrl.set("seaside")).toBe("seaside");
    expect(storage.data.get(POSTCARD_FRAME_KEY)).toBe("seaside");

    unsubscribe();
    expect(ctrl.set("classic")).toBe("classic");
    expect(seen).toEqual(["meadow", "starlight", "meadow", "seaside"]);
  });

  it("maps photoKeyAction('KeyF') to 'frame' and steps strictly while Photo Mode is active", () => {
    expect(photoKeyAction("KeyF")).toBe("frame");

    const cycled: (-1 | 1)[] = [];
    let choiceMoves = 0;
    let invalidations = 0;
    let photoMode = false;

    const shortcuts = createInputShortcuts({
      getContext: () => ({
        state: {
          area: "bay",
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
        consumePhotoAction: () => null,
        consumeBumperStep: () => 0,
        consumeNavStep: () => null,
        consumeConfirmEdge: () => false,
        rightStickY: () => 0,
        clearTaps: () => undefined,
      },
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => {
        choiceMoves += 1;
      },
      invalidate: () => {
        invalidations += 1;
      },
    });

    let prevented = 0;
    const makeKey = (code: string, shiftKey = false) => ({
      code,
      repeat: false,
      shiftKey,
      target: null,
      preventDefault: () => {
        prevented += 1;
      },
      stopPropagation: () => undefined,
    });

    // Outside Photo Mode, KeyF does nothing (never interferes with overworld controls).
    shortcuts.handleKeydown(makeKey("KeyF"));
    expect(cycled).toEqual([]);
    expect(prevented).toBe(0);

    // Inside Photo Mode, F steps +1 and Shift+F steps -1 with choice foley & invalidation.
    photoMode = true;
    shortcuts.handleKeydown(makeKey("KeyF"));
    shortcuts.handleKeydown(makeKey("KeyF", true));
    expect(cycled).toEqual([1, -1]);
    expect(prevented).toBe(2);
    expect(choiceMoves).toBe(2);
    expect(invalidations).toBe(2);
  });

  it("honors strict modular line budgets across all touched files and every src/ui/*.ts", () => {
    expect(lineCount("src/platform/postcard-album.ts")).toBeLessThan(180);
    expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(360);
    expect(lineCount("src/ui/journal-postcards.css")).toBeLessThan(430);
    expect(lineCount("src/ui/postcard-canvas.ts")).toBeLessThan(390);
    expect(lineCount("src/ui/postcard.ts")).toBeLessThan(420);
    expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(510);
    expect(lineCount("src/shell/overworld-feedback.ts")).toBeLessThan(420);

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
