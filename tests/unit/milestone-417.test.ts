import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GamepadInput, type StandardGamepad } from "../../src/platform/gamepad";
import { createInputShortcuts } from "../../src/shell/input-shortcuts";
import type { JournalNavDirection } from "../../src/ui/journal-nav";
import {
  mapPanDirectionForKey,
  mapPanVectorForDirection,
  mapZoomDeltaForKey,
} from "../../src/ui/map-fullscreen-input";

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

function makePad(
  pressedButtons: readonly number[] = [],
  axes: [number, number, number, number] = [0, 0, 0, 0],
): StandardGamepad {
  const pressed = new Set(pressedButtons);
  return {
    mapping: "standard",
    buttons: Array.from({ length: 16 }, (_, idx) => ({
      pressed: pressed.has(idx),
      value: pressed.has(idx) ? 1 : 0,
    })),
    axes,
  };
}

describe(
  "Milestone 417: Fullscreen Valley Map Gamepad Parity & Keyboard Controls (E19DR)",
  () => {
    it("maps pan directions, pan keys, and zoom keys cleanly in map-fullscreen-input.ts", () => {
      expect(mapPanVectorForDirection("left", 140)).toEqual({ dx: 140, dy: 0 });
      expect(mapPanVectorForDirection("right", 140)).toEqual({ dx: -140, dy: 0 });
      expect(mapPanVectorForDirection("up", 140)).toEqual({ dx: 0, dy: 140 });
      expect(mapPanVectorForDirection("down", 140)).toEqual({ dx: 0, dy: -140 });

      expect(mapPanDirectionForKey("ArrowLeft")).toBe("left");
      expect(mapPanDirectionForKey("KeyA")).toBe("left");
      expect(mapPanDirectionForKey("ArrowRight")).toBe("right");
      expect(mapPanDirectionForKey("KeyD")).toBe("right");
      expect(mapPanDirectionForKey("ArrowUp")).toBe("up");
      expect(mapPanDirectionForKey("KeyW")).toBe("up");
      expect(mapPanDirectionForKey("ArrowDown")).toBe("down");
      expect(mapPanDirectionForKey("KeyS")).toBe("down");
      expect(mapPanDirectionForKey("Space")).toBeNull();

      expect(mapZoomDeltaForKey("PageUp", "PageUp")).toBe(1);
      expect(mapZoomDeltaForKey("Equal", "=")).toBe(1);
      expect(mapZoomDeltaForKey("NumpadAdd", "+")).toBe(1);
      expect(mapZoomDeltaForKey("PageDown", "PageDown")).toBe(-1);
      expect(mapZoomDeltaForKey("Minus", "-")).toBe(-1);
      expect(mapZoomDeltaForKey("NumpadSubtract", "-")).toBe(-1);
      expect(mapZoomDeltaForKey("KeyZ", "z")).toBe(0);
    });

    it("routes L3, LB/RB, D-Pad, Right-Stick, and A through Journal overlay gamepad poller", () => {
      let pads: StandardGamepad[] = [makePad()];
      const prevWindow = globalThis.window;
      if (typeof globalThis.window === "undefined") {
        Object.defineProperty(globalThis, "window", {
          configurable: true,
          value: { addEventListener: () => undefined },
        });
      }
      try {
        const gamepad = new GamepadInput(() => pads);
        const events: string[] = [];
        const scrollDeltas: number[] = [];
        let swallowedConfirm = 0;
        let invalidations = 0;

        const shortcuts = createInputShortcuts({
          getContext: () => ({
            state: {
              dialogue: null, battle: null, arcade: null, journalOpen: true,
              transition: null, finale: null, cutscene: undefined,
            },
            titleMode: null, qaMenuOpen: false, qaConsoleOpen: false, qaBlocked: false,
            photoMode: false,
          }),
          getBattlePeekOpen: () => false,
          setBattlePeek: () => undefined,
          setPhotoMode: () => undefined,
          snapPostcard: () => undefined,
          journal: {
            hasOpenOverlay: () => true,
            dismissOverlay: () => { events.push("dismiss"); return true; },
            stepOverlay: (delta) => { events.push(`step:${delta}`); return true; },
            navigateOverlay: (dir: JournalNavDirection) => {
              events.push(`nav:${dir}`); return true;
            },
            activateOverlay: () => { events.push("activate"); return true; },
            scrollOverlay: (dy) => { scrollDeltas.push(dy); return true; },
            focusStoryObjectiveLand: () => { events.push("goal"); return true; },
            stepPage: () => { events.push("page"); },
            scrollActivePage: () => false,
            navigateFocus: () => false,
            activateFocused: () => false,
          },
          gamepad,
          clearKeyboardTaps: () => undefined,
          swallow: (button) => { if (button === "confirm") swallowedConfirm += 1; },
          playChoiceMove: () => undefined,
          invalidate: () => { invalidations += 1; },
        });

        const tapButton = (button: number): void => {
          pads = [makePad([button])];
          shortcuts.pollGamepad();
          pads = [makePad()];
          shortcuts.pollGamepad();
        };

        // L3 (button 10) -> center on story goal even when Fullscreen Map overlay is open.
        tapButton(10);
        // RB (button 5) / LB (button 4) -> zoom in / out via stepOverlay.
        tapButton(5);
        tapButton(4);
        // D-Pad Up (12), Down (13), Left (14), Right (15) -> pan via navigateOverlay.
        tapButton(12);
        tapButton(13);
        tapButton(14);
        tapButton(15);
        // A (button 0) -> activate focused overlay button via activateOverlay.
        tapButton(0);

        // Right stick up (negative Y) and down (positive Y) -> zoom via scrollOverlay.
        pads = [makePad([], [0, 0, 0, -0.9])];
        shortcuts.pollGamepad();
        pads = [makePad([], [0, 0, 0, 0.9])];
        shortcuts.pollGamepad();
        pads = [makePad()];
        shortcuts.pollGamepad();

        expect(events).toEqual([
          "goal",
          "step:1",
          "step:-1",
          "nav:up",
          "nav:down",
          "nav:left",
          "nav:right",
          "activate",
        ]);
        expect(swallowedConfirm).toBe(1);
        expect(scrollDeltas.length).toBe(2);
        expect(scrollDeltas[0]).toBeLessThan(0);
        expect(scrollDeltas[1]).toBeGreaterThan(0);
        expect(invalidations).toBeGreaterThanOrEqual(8);
      } finally {
        if (prevWindow === undefined) {
          Reflect.deleteProperty(globalThis, "window");
        }
      }
    });

    it("enforces strict line-cap, zero-cast, <= 100-col, and global <= 445-line gates", () => {
      expect(lineCount("src/ui/map-fullscreen.ts")).toBeLessThanOrEqual(420);
      expect(lineCount("src/ui/map-fullscreen-input.ts")).toBeLessThan(200);
      expect(lineCount("src/ui/journal.ts")).toBeLessThanOrEqual(445);
      expect(lineCount("src/shell/input-gamepad.ts")).toBeLessThan(190);

      const touched = [
        "src/ui/map-fullscreen.ts",
        "src/ui/map-fullscreen-input.ts",
        "src/ui/journal.ts",
        "src/shell/input-gamepad.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = raw
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 445 lines (got ${lines})`).toBeLessThanOrEqual(445);
      }
    });
  },
);
