import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as npcParsers from "../../src/content/npc-parsers";
import * as npcScheduleParsers from "../../src/content/npc-schedule-parsers";
import * as core from "../../src/core";
import * as nav from "../../src/core/nav";
import * as navAudit from "../../src/core/nav-audit";
import * as navField from "../../src/core/nav-field";
import { GamepadInput, type StandardGamepad } from "../../src/platform/gamepad";
import { createInputShortcuts } from "../../src/shell/input-shortcuts";
import { stripComments } from "../../tools/purity";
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

function makePad(
  pressedButtons: readonly number[] = [],
  axes: readonly number[] = [0, 0, 0, 0],
): StandardGamepad {
  const pressed = new Set(pressedButtons);
  return {
    mapping: "standard",
    buttons: Array.from({ length: 16 }, (_, idx) => ({
      pressed: pressed.has(idx),
      value: pressed.has(idx) ? 1 : 0,
    })),
    axes: [...axes],
  };
}

describe(
  "Milestone 459: Gamepad Photo Frame + Stamp Audio & Credits Right-Stick, 100% ARIA tablist/" +
    "WCAG svg+img Gate, & Pure nav-audit + npc-schedule-parsers Splits (E19EQ)",
  () => {
    it(
      "cycles Photo Mode Frame on D-Pad Up/Down + Stamp audio on Left/Right & scrolls Credits " +
        "via Right-Stick Y",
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
          let finale: "credits" | null = null;
          const frameDeltas: (-1 | 1)[] = [];
          const stampDeltas: (-1 | 1)[] = [];
          const creditScrolls: (-1 | 1)[] = [];
          let choiceMoves = 0;
          let invalidations = 0;

          const shortcuts = createInputShortcuts({
            getContext: () => ({
              state: {
                dialogue: null, battle: null, arcade: null, journalOpen: false,
                transition: null, finale, cutscene: undefined,
              },
              titleMode: null, qaMenuOpen: false, qaConsoleOpen: false, qaBlocked: false,
              photoMode,
            }),
            getBattlePeekOpen: () => false,
            setBattlePeek: () => undefined,
            setPhotoMode: (open) => { photoMode = open; },
            snapPostcard: () => undefined,
            onCyclePhotoFrame: (delta) => { frameDeltas.push(delta ?? 1); },
            onCyclePhotoStamp: (delta) => { stampDeltas.push(delta ?? 1); },
            scrollCredits: (delta) => { creditScrolls.push(delta); },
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

          // Outside Photo Mode: D-Pad Up/Down and Left/Right do not fire photo dials.
          tapButton(13);
          tapButton(12);
          tapButton(15);
          tapButton(14);
          expect(frameDeltas).toEqual([]);
          expect(stampDeltas).toEqual([]);
          expect(choiceMoves).toBe(0);

          // Inside Photo Mode: D-Pad Down/Up cycle Frame & Left/Right cycle Stamp with audio.
          photoMode = true;
          const invBeforePhoto = invalidations;
          tapButton(13);
          tapButton(12);
          tapButton(15);
          tapButton(14);
          expect(frameDeltas).toEqual([1, -1]);
          expect(stampDeltas).toEqual([1, -1]);
          expect(choiceMoves).toBe(4);
          expect(invalidations).toBeGreaterThanOrEqual(invBeforePhoto + 4);

          // Ending Credits: Right-Stick Y scrolls smoothly + D-Pad Up/Down still works.
          photoMode = false;
          finale = "credits";
          const invBeforeCredits = invalidations;
          pads = [makePad([], [0, 0, 0, 0.1])];
          shortcuts.pollGamepad();
          expect(creditScrolls).toEqual([]);

          pads = [makePad([], [0, 0, 0, 0.9])];
          shortcuts.pollGamepad();
          pads = [makePad([], [0, 0, 0, -0.9])];
          shortcuts.pollGamepad();
          pads = [makePad()];
          shortcuts.pollGamepad();
          tapButton(13);
          tapButton(12);
          expect(creditScrolls).toEqual([1, -1, 1, -1]);
          expect(invalidations).toBeGreaterThanOrEqual(invBeforeCredits + 4);
        } finally {
          if (prevWindow === undefined) {
            Reflect.deleteProperty(globalThis, "window");
          }
        }
      },
    );

    it(
      "certifies 100% whole-repo W3C ARIA 1.2 role='tablist' & WCAG 1.1.1 <svg>/<img> naming",
      () => {
        const workbenchSrc = readFileSync("src/ui/workbench-chrome.ts", "utf8");
        expect(workbenchSrc).toContain('tabs.setAttribute("role", "tablist");');
        expect(workbenchSrc).toContain('tabs.setAttribute("aria-label", "Workbench sections");');

        const allSrc = listTsFiles("src");
        let tablistCount = 0;
        let svgCount = 0;
        let imgCount = 0;

        const tablistRe = /role["']\s*,\s*["']tablist["']|role="tablist"/g;
        const svgRe = /(?:createElementNS\([^)]*,\s*["']svg["']\)|svgElement\(["']svg["']|<svg\b)/g;
        const imgRe = /(?:(?:createElement|element|el)\(["']img["']|<img\b)/g;

        for (const file of allSrc) {
          const src = readFileSync(file, "utf8");

          for (const match of src.matchAll(tablistRe)) {
            tablistCount += 1;
            const win = src.slice(match.index, match.index + 240);
            expect(
              /aria-label|aria-labelledby/.test(win),
              `${file}@${match.index} role="tablist" must set aria-label or aria-labelledby`,
            ).toBe(true);
          }

          for (const match of src.matchAll(svgRe)) {
            svgCount += 1;
            const win = src.slice(match.index, match.index + 420);
            expect(
              /aria-hidden|aria-label|role["']\s*,\s*["']img["']|role="img"/.test(win),
              `${file}@${match.index} <svg> must set aria-hidden, aria-label, or role="img"`,
            ).toBe(true);
          }

          for (const match of src.matchAll(imgRe)) {
            imgCount += 1;
            const win = src.slice(match.index, match.index + 420);
            expect(
              /\.alt\s*=|setAttribute\([^)]*["']alt["']|aria-hidden|\balt=/.test(win),
              `${file}@${match.index} <img> must set alt or aria-hidden`,
            ).toBe(true);
          }
        }

        expect(tablistCount).toBeGreaterThanOrEqual(3);
        expect(svgCount).toBeGreaterThanOrEqual(75);
        expect(imgCount).toBeGreaterThanOrEqual(6);
      },
    );

    it(
      "preserves === re-exports, zero cycles, chunk routing, & strict line/hygiene budgets",
      () => {
        // 1. Pure zero-cycle nav-field & nav-audit re-exports through nav.ts and core/index.ts.
        expect(nav.buildNavField).toBe(navField.buildNavField);
        expect(nav.auditAreaNavigation).toBe(navAudit.auditAreaNavigation);
        expect(core.buildNavField).toBe(navField.buildNavField);
        expect(core.auditAreaNavigation).toBe(navAudit.auditAreaNavigation);

        const navFieldSrc = readFileSync("src/core/nav-field.ts", "utf8");
        const navAuditSrc = readFileSync("src/core/nav-audit.ts", "utf8");
        expect(navFieldSrc).not.toMatch(/from\s+["']\.\/nav(?:-audit)?["']/);
        expect(navAuditSrc).not.toMatch(/from\s+["']\.\/nav["']/);
        expect(routeModule("/repo/src/core/nav.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/nav-field.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/nav-audit.ts")).toBe("core-engine");

        // 2. Zero-cycle npc-schedule-parsers re-exports through npc-parsers.ts.
        expect(npcParsers.parseNpcStroll).toBe(npcScheduleParsers.parseNpcStroll);
        expect(npcParsers.npcScheduleErrors).toBe(npcScheduleParsers.npcScheduleErrors);
        const scheduleSrc = readFileSync("src/content/npc-schedule-parsers.ts", "utf8");
        expect(scheduleSrc).not.toMatch(/from\s+["']\.\/npc-parsers["']/);

        // 3. Strict individual file budgets.
        expect(lineCount("src/shell/input-gamepad.ts")).toBeLessThan(190);
        expect(lineCount("src/core/nav.ts")).toBeLessThan(310);
        expect(lineCount("src/core/nav-field.ts")).toBeLessThan(120);
        expect(lineCount("src/core/nav-audit.ts")).toBeLessThan(120);
        expect(lineCount("src/content/npc-parsers.ts")).toBeLessThan(230);
        expect(lineCount("src/content/npc-schedule-parsers.ts")).toBeLessThan(195);

        // 4. Global <= 400-line src/ architecture gate across ALL non-types.ts modules.
        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} exceeds 400 lines (${lines})`).toBeLessThanOrEqual(400);
        }

        // 5. Zero any / non-const as casts & <= 100-col lint on every touched/new module.
        const touched = [
          "src/shell/input-gamepad.ts",
          "src/ui/workbench-chrome.ts",
          "src/core/nav.ts",
          "src/core/nav-field.ts",
          "src/core/nav-audit.ts",
          "src/content/npc-parsers.ts",
          "src/content/npc-schedule-parsers.ts",
        ];
        for (const file of touched) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw)
            .replace(/^import\b[\s\S]*?from\s+["'][^"']+["'];?/gm, "")
            .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
          expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of raw.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
