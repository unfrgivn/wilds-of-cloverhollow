import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GamepadInput, type StandardGamepad } from "../../src/platform/gamepad";
import * as motion from "../../src/render/motion";
import * as motionNpc from "../../src/render/motion-npc";
import { createInputShortcuts } from "../../src/shell/input-shortcuts";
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

function makePad(pressedButtons: readonly number[] = []): StandardGamepad {
  const pressed = new Set(pressedButtons);
  return {
    mapping: "standard",
    buttons: Array.from({ length: 16 }, (_, idx) => ({
      pressed: pressed.has(idx),
      value: pressed.has(idx) ? 1 : 0,
    })),
    axes: [0, 0, 0, 0],
  };
}

describe(
  "Milestone 380: Gamepad Photo Stamps, Album/Credits T/Shift+T, & motion-npc <= 475 Gate (E19CV)",
  () => {
    it("cycles Photo Mode corner stamps on Gamepad D-Pad Left/Right while keeping LB/RB weather",
      () => {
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
          let photoMode = false;
          const stampDeltas: (-1 | 1)[] = [];
          const weatherDeltas: (-1 | 1)[] = [];
          let invalidations = 0;

          const shortcuts = createInputShortcuts({
            getContext: () => ({
              state: {
                dialogue: null, battle: null, arcade: null, journalOpen: false,
                transition: null, finale: null, cutscene: undefined,
              },
              titleMode: null, qaMenuOpen: false, qaConsoleOpen: false, qaBlocked: false,
              photoMode,
            }),
            getBattlePeekOpen: () => false,
            setBattlePeek: () => undefined,
            setPhotoMode: (open) => { photoMode = open; },
            snapPostcard: () => undefined,
            onCyclePhotoStamp: (delta) => { stampDeltas.push(delta ?? 1); },
            onCyclePhotoWeather: (delta) => { weatherDeltas.push(delta ?? 1); },
            journal: {
              hasOpenOverlay: () => false, dismissOverlay: () => false, stepOverlay: () => false,
              stepPage: () => undefined, scrollActivePage: () => false,
              navigateFocus: () => false, activateFocused: () => false,
            },
            gamepad,
            clearKeyboardTaps: () => undefined,
            swallow: () => undefined,
            playChoiceMove: () => undefined,
            invalidate: () => { invalidations += 1; },
          });

          const tapButton = (button: number): void => {
            pads = [makePad([button])];
            shortcuts.pollGamepad();
            pads = [makePad()];
            shortcuts.pollGamepad();
          };

          // Outside Photo Mode: D-Pad Left/Right does not cycle stamps.
          tapButton(15);
          tapButton(14);
          expect(stampDeltas).toEqual([]);
          expect(weatherDeltas).toEqual([]);

          // Inside Photo Mode: D-Pad Right (15) -> +1, D-Pad Left (14) -> -1, LB (4)/RB (5) sky.
          photoMode = true;
          const beforeInvalidations = invalidations;
          tapButton(15);
          tapButton(14);
          tapButton(5);
          tapButton(4);
          expect(stampDeltas).toEqual([1, -1]);
          expect(weatherDeltas).toEqual([1, -1]);
          expect(invalidations).toBeGreaterThan(beforeInvalidations);
        } finally {
          if (prevWindow === undefined) {
            Reflect.deleteProperty(globalThis, "window");
          }
        }
      },
    );

    it("wires T / Shift+T stamp cycling in Postcard Scrapbook Album & Ending Credits", () => {
      const postcardsSrc = readFileSync("src/ui/journal-postcards.ts", "utf8");
      expect(postcardsSrc).toContain(
        'import { stepPostcardStamp } from "../platform/postcard-stamps";',
      );
      expect(postcardsSrc).toContain('if (noMod && (key === "t" || key === "T"))');
      expect(postcardsSrc).toContain("stepPostcardStamp(event.shiftKey ? -1 : 1);");
      expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);

      const creditsSrc = readFileSync("src/ui/credits.ts", "utf8");
      expect(creditsSrc).toContain(
        'import { POSTCARD_STAMP_META, stepPostcardStamp } from "../platform/postcard-stamps";',
      );
      expect(creditsSrc).toContain('if (unmodified && (event.key === "t" || event.key === "T"))');
      expect(creditsSrc).toContain("const stamp = stepPostcardStamp(event.shiftKey ? -1 : 1);");
      expect(creditsSrc).toContain(
        "frameLive.textContent = `Postcard stamp: ${POSTCARD_STAMP_META[stamp].label}`;",
      );
      expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);
    });

    it("re-exports motion-npc === identically with zero cycles, Pixi purity, & <= 475 render gate",
      () => {
        expect(motion.npcLivingPose).toBe(motionNpc.npcLivingPose);
        expect(motion.idleBreathing).toBe(motionNpc.idleBreathing);
        expect(motion.fairyHover).toBe(motionNpc.fairyHover);

        // Sanity-check deterministic pose math via extracted module.
        const poseA = motionNpc.npcLivingPose("gardener", "player-greet", 60, 0, 8, 1);
        const poseB = motion.npcLivingPose("gardener", "player-greet", 60, 0, 8, 1);
        expect(poseA).toEqual(poseB);
        expect(poseA.offsetY).toBeLessThan(0);

        const npcSrc = readFileSync("src/render/motion-npc.ts", "utf8");
        expect(npcSrc).not.toMatch(/from\s+["']\.\/motion["']/);
        expect(npcSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(routeModule("/repo/src/render/motion-npc.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/motion.ts")).toBe("render-engine");

        // Strict file budgets & architecture gates.
        expect(lineCount("src/render/motion.ts")).toBeLessThan(280);
        expect(lineCount("src/render/motion-npc.ts")).toBeLessThan(235);
        expect(lineCount("src/shell/input-gamepad.ts")).toBeLessThan(190);
        expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);
        expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);

        // Permanent <= 475-line src/render/ architecture gate across EVERY render module.
        for (const file of listTsFiles("src/render")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 475 lines (got ${lines})`).toBeLessThanOrEqual(475);
        }

        // Hygiene checks across all touched/new source modules.
        const touched = [
          "src/shell/input-gamepad.ts",
          "src/shell/input-shortcuts.ts",
          "src/ui/journal-postcards.ts",
          "src/ui/credits.ts",
          "src/render/motion.ts",
          "src/render/motion-npc.ts",
        ];
        for (const file of touched) {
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

        for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
        }
      },
    );
  },
);
