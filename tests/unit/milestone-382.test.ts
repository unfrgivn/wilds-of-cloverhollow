import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GamepadInput, type StandardGamepad } from "../../src/platform/gamepad";
import { getPostcardFrame, setPostcardFrame } from "../../src/platform/postcard-frames";
import { getPostcardStamp, setPostcardStamp } from "../../src/platform/postcard-stamps";
import { createInputShortcuts } from "../../src/shell/input-shortcuts";
import * as encoreShrine from "../../src/ui/encore-shrine";
import * as encoreShrineDetail from "../../src/ui/encore-shrine-detail";
import * as workbenchGarden from "../../src/ui/workbench-garden";
import * as workbenchPanels from "../../src/ui/workbench-panels";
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
  "Milestone 382: Credits Gamepad Stamps, Lightbox Home/End, & <= 480-Line src/ui/ Gate (E19CW)",
  () => {
    it("steps Credits corner stamps on Gamepad D-Pad Left/Right while keeping LB/RB & Up/Down",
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
          setPostcardStamp("none");
          setPostcardFrame("classic");
          const gamepad = new GamepadInput(() => pads);
          const scrollDeltas: (-1 | 1)[] = [];
          let choiceMoves = 0;
          let invalidations = 0;

          const shortcuts = createInputShortcuts({
            getContext: () => ({
              state: {
                dialogue: null, battle: null, arcade: null, journalOpen: false,
                transition: null, finale: "credits", cutscene: undefined,
              },
              titleMode: null, qaMenuOpen: false, qaConsoleOpen: false, qaBlocked: false,
              photoMode: false,
            }),
            getBattlePeekOpen: () => false,
            setBattlePeek: () => undefined,
            setPhotoMode: () => undefined,
            snapPostcard: () => undefined,
            scrollCredits: (delta) => { scrollDeltas.push(delta); },
            journal: {
              hasOpenOverlay: () => false, dismissOverlay: () => false, stepOverlay: () => false,
              stepPage: () => undefined, scrollActivePage: () => false,
              navigateFocus: () => false, activateFocused: () => false,
            },
            gamepad,
            clearKeyboardTaps: () => undefined,
            swallow: () => undefined,
            playChoiceMove: () => { choiceMoves += 1; },
            invalidate: () => { invalidations += 1; },
          });

          const tapButton = (button: number): void => {
            pads = [makePad([button])];
            shortcuts.pollGamepad();
            pads = [makePad()];
            shortcuts.pollGamepad();
          };

          // D-Pad Right (15) steps stamp forward none -> clover; D-Pad Left (14) steps back.
          expect(getPostcardStamp()).toBe("none");
          tapButton(15);
          expect(getPostcardStamp()).toBe("clover");
          tapButton(14);
          expect(getPostcardStamp()).toBe("none");
          expect(choiceMoves).toBe(2);

          // LB (4) / RB (5) continue stepping stationery frames cleanly.
          expect(getPostcardFrame()).toBe("classic");
          tapButton(5);
          expect(getPostcardFrame()).toBe("meadow");
          tapButton(4);
          expect(getPostcardFrame()).toBe("classic");

          // D-Pad Down (13) / Up (12) continue scrolling the Credits cast roll cleanly.
          tapButton(13);
          tapButton(12);
          expect(scrollDeltas).toEqual([1, -1]);
          expect(invalidations).toBeGreaterThanOrEqual(6);
        } finally {
          setPostcardStamp("none");
          setPostcardFrame("classic");
          if (prevWindow === undefined) {
            Reflect.deleteProperty(globalThis, "window");
          }
        }
      },
    );

    it("wires subscribePostcardStamp in credits.ts and Lightbox Home/End in journal-postcards.ts",
      () => {
        const creditsSrc = readFileSync("src/ui/credits.ts", "utf8");
        expect(creditsSrc).toContain(
          'import { subscribePostcardStamp } from "../platform/postcard-stamps";',
        );
        expect(creditsSrc).toContain("subscribePostcardStamp((stamp) => {");
        expect(creditsSrc).toContain("if (!screen.hidden && !suppressStampAnnounce)");
        expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);

        const postcardsSrc = readFileSync("src/ui/journal-postcards.ts", "utf8");
        expect(postcardsSrc).toContain("const jumpLightbox = (");
        expect(postcardsSrc).toContain(
          'if (noMod && entries.length > 1 && (key === "Home" || key === "End"))',
        );
        expect(postcardsSrc).toContain(
          'jumpLightbox(key === "Home" ? entries[0] : entries[entries.length - 1]);',
        );
        expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);
      },
    );

    it("re-exports encore-shrine-detail & workbench-garden === with <= 480-line src/ui/ gate",
      () => {
        // 1. Reference-identical re-exports: encore-shrine-detail.ts -> encore-shrine.ts.
        expect(encoreShrine.buildEncoreRenderKey).toBe(encoreShrineDetail.buildEncoreRenderKey);
        expect(encoreShrine.createEncoreSpotlightPanel).toBe(
          encoreShrineDetail.createEncoreSpotlightPanel,
        );
        expect(encoreShrine.renderEncoreShelfPips).toBe(encoreShrineDetail.renderEncoreShelfPips);
        expect(encoreShrine.createEncoreBossCardShell).toBe(
          encoreShrineDetail.createEncoreBossCardShell,
        );
        expect(encoreShrine.createEncoreModifierPill).toBe(
          encoreShrineDetail.createEncoreModifierPill,
        );
        expect(encoreShrine.syncEncoreLaunchSummary).toBe(
          encoreShrineDetail.syncEncoreLaunchSummary,
        );

        // 2. Reference-identical re-exports: workbench-garden.ts -> workbench-panels.ts.
        expect(workbenchPanels.buildGardenPanel).toBe(workbenchGarden.buildGardenPanel);
        expect(workbenchPanels.applyBedSprite).toBe(workbenchGarden.applyBedSprite);
        expect(workbenchPanels.el).toBe(workbenchGarden.el);
        expect(workbenchPanels.mkBtn).toBe(workbenchGarden.mkBtn);

        // 3. Zero circular imports & clean Vite chunk routing.
        const detailSrc = readFileSync("src/ui/encore-shrine-detail.ts", "utf8");
        expect(detailSrc).not.toMatch(/from\s+["']\.\/encore-shrine(?:-session)?["']/);
        expect(detailSrc).not.toMatch(/<text\b/i);
        expect(routeModule("/repo/src/ui/encore-shrine-detail.ts")).toBe("ui-overlays");
        expect(routeModule("/repo/src/ui/encore-shrine.ts")).toBe("ui-overlays");

        const gardenSrc = readFileSync("src/ui/workbench-garden.ts", "utf8");
        expect(gardenSrc).not.toMatch(/from\s+["']\.\/workbench-panels["']/);
        expect(gardenSrc).not.toMatch(/<text\b/i);
        expect(routeModule("/repo/src/ui/workbench-garden.ts")).toBe("ui-overlays");
        expect(routeModule("/repo/src/ui/workbench-panels.ts")).toBe("ui-overlays");

        // 4. Strict individual file budgets.
        expect(lineCount("src/shell/input-gamepad.ts")).toBeLessThan(190);
        expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);
        expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);
        expect(lineCount("src/ui/encore-shrine.ts")).toBeLessThan(370);
        expect(lineCount("src/ui/encore-shrine-detail.ts")).toBeLessThan(160);
        expect(lineCount("src/ui/workbench-panels.ts")).toBeLessThan(340);
        expect(lineCount("src/ui/workbench-garden.ts")).toBeLessThan(180);

        // 5. Permanent <= 480-line src/ui/ architecture gate across EVERY UI module.
        for (const file of listTsFiles("src/ui")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 480 lines (got ${lines})`).toBeLessThanOrEqual(480);
        }

        // 6. Zero any / non-const as casts & <= 100-col lint across all touched/new modules.
        const touched = [
          "src/shell/input-gamepad.ts",
          "src/ui/credits.ts",
          "src/ui/journal-postcards.ts",
          "src/ui/encore-shrine.ts",
          "src/ui/encore-shrine-detail.ts",
          "src/ui/workbench-panels.ts",
          "src/ui/workbench-garden.ts",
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

        // 7. Global <= 500-line ceiling across all non-types.ts files in src/.
        for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
        }
      },
    );
  },
);
