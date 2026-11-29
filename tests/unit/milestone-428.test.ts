import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as core from "../../src/core";
import * as playground from "../../src/core/playground";
import * as playgroundCues from "../../src/core/playground-cues";
import * as battleLayoutMod from "../../src/render/battle-layout";
import * as battleLayoutChecks from "../../src/render/battle-layout-checks";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutKeyEvent,
} from "../../src/shell/input-shortcuts";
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

function makeKeyEvent(
  code: string,
  overrides: Partial<ShortcutKeyEvent> = {},
): { event: ShortcutKeyEvent; prevented: () => boolean; stopped: () => boolean } {
  let defaultPrevented = false;
  let propagationStopped = false;
  const event: ShortcutKeyEvent = {
    code,
    key: code === "Backspace" ? "Backspace" : code,
    repeat: false,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    target: null,
    preventDefault: () => { defaultPrevented = true; },
    stopPropagation: () => { propagationStopped = true; },
    ...overrides,
  };
  return {
    event,
    prevented: () => defaultPrevented,
    stopped: () => propagationStopped,
  };
}

function makeBaseContext(overrides: Partial<OverlayGateContext> = {}): OverlayGateContext {
  return {
    state: {
      dialogue: null,
      battle: null,
      arcade: null,
      journalOpen: false,
      transition: null,
      finale: null,
      cutscene: undefined,
      area: "plaza",
    },
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode: false,
    ...overrides,
  };
}

describe(
  "Milestone 428: Universal Held-Backspace Browser-Back Protection & Pure Headroom Splits (E19DY)",
  () => {
    it("absorbs repeating Backspace in createInputShortcuts without dismissing overlays or inputs",
      () => {
        let photoMode = true;
        let peekOpen = false;
        let shrineOpen = false;
        let shrineCalls = 0;
        let decorOpen = false;
        let decorCalls = 0;

        const shortcuts = createInputShortcuts({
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
          getContext: () =>
            makeBaseContext({
              photoMode,
              shrineOpen,
              decorPickerOpen: decorOpen,
            }),
          journal: {
            hasOpenOverlay: () => false,
            dismissOverlay: () => false,
            stepOverlay: () => false,
            stepPage: () => undefined,
            scrollActivePage: () => false,
            navigateFocus: () => false,
            activateFocused: () => false,
          },
          encoreShrine: {
            isOpen: () => shrineOpen,
            close: () => { shrineOpen = false; },
            stepNav: () => undefined,
            cycleModifier: () => undefined,
            activateLaunch: () => undefined,
            handleKeydown: () => { shrineCalls += 1; return true; },
          },
          decorPicker: {
            isOpen: () => decorOpen,
            openForArea: () => false,
            close: () => { decorOpen = false; },
            handleKeydown: () => { decorCalls += 1; return true; },
            stepFocus: () => undefined,
            activateFocused: () => undefined,
          },
          getBattlePeekOpen: () => peekOpen,
          setBattlePeek: (open) => { peekOpen = open; },
          setPhotoMode: (open) => { photoMode = open; },
          snapPostcard: () => undefined,
          playChoiceMove: () => undefined,
          swallow: () => undefined,
          invalidate: () => undefined,
          clearKeyboardTaps: () => undefined,
        });

        // 1. Photo Mode: repeating Backspace is absorbed WITHOUT exiting Photo Mode.
        const photoRepeat = makeKeyEvent("Backspace", { repeat: true });
        shortcuts.handleKeydown(photoRepeat.event);
        expect(photoRepeat.prevented()).toBe(true);
        expect(photoRepeat.stopped()).toBe(true);
        expect(photoMode).toBe(true);

        // Fresh Backspace exits Photo Mode cleanly.
        const photoFresh = makeKeyEvent("Backspace", { repeat: false });
        shortcuts.handleKeydown(photoFresh.event);
        expect(photoFresh.prevented()).toBe(true);
        expect(photoMode).toBe(false);

        // 2. Battle Peek: repeating Backspace is absorbed WITHOUT closing Peek.
        peekOpen = true;
        const peekRepeat = makeKeyEvent("Backspace", { repeat: true });
        shortcuts.handleKeydown(peekRepeat.event);
        expect(peekRepeat.prevented()).toBe(true);
        expect(peekRepeat.stopped()).toBe(true);
        expect(peekOpen).toBe(true);

        // 3. Dream Encore Shrine & Room Decor Picker: repeating Backspace absorbed without closing.
        peekOpen = false;
        shrineOpen = true;
        const shrineRepeat = makeKeyEvent("Backspace", { repeat: true });
        shortcuts.handleKeydown(shrineRepeat.event);
        expect(shrineRepeat.prevented()).toBe(true);
        expect(shrineRepeat.stopped()).toBe(true);
        expect(shrineOpen).toBe(true);
        expect(shrineCalls).toBe(0);

        shrineOpen = false;
        decorOpen = true;
        const decorRepeat = makeKeyEvent("Backspace", { repeat: true });
        shortcuts.handleKeydown(decorRepeat.event);
        expect(decorRepeat.prevented()).toBe(true);
        expect(decorRepeat.stopped()).toBe(true);
        expect(decorOpen).toBe(true);
        expect(decorCalls).toBe(0);

        // 4. OS chords (Meta+Backspace, Ctrl+Backspace, Alt+Backspace) pass through cleanly.
        decorOpen = false;
        for (const mod of [{ metaKey: true }, { ctrlKey: true }, { altKey: true }] as const) {
          const chord = makeKeyEvent("Backspace", { repeat: true, ...mod });
          shortcuts.handleKeydown(chord.event);
          expect(chord.prevented()).toBe(false);
          expect(chord.stopped()).toBe(false);
        }

        // 5. Editable inputs/textareas/selects pass repeating Backspace through untouched.
        for (const tag of ["input", "textarea", "select"] as const) {
          const target = {
            closest: (selector: string): object | null => (selector.includes(tag) ? {} : null),
          };
          const editRepeat = makeKeyEvent("Backspace", { repeat: true, target });
          shortcuts.handleKeydown(editRepeat.event);
          expect(editRepeat.prevented()).toBe(false);
          expect(editRepeat.stopped()).toBe(false);
        }
      },
    );

    it("guards repeating Backspace in credits.ts (< 335 lines) and flute-wheel.ts (< 380 lines)",
      () => {
        const creditsSrc = readFileSync("src/ui/credits.ts", "utf8");
        expect(lineCount("src/ui/credits.ts")).toBeLessThan(335);
        expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);
        const creditsBackIdx = creditsSrc.indexOf(
          'if (event.repeat && unmodified && event.key === "Backspace")',
        );
        const creditsRepeatIdx = creditsSrc.indexOf("if (event.repeat) return;");
        expect(creditsBackIdx).toBeGreaterThan(-1);
        expect(creditsRepeatIdx).toBeGreaterThan(creditsBackIdx);
        expect(creditsSrc.slice(creditsBackIdx, creditsRepeatIdx)).toContain(
          "event.preventDefault(); event.stopPropagation(); return;",
        );

        const fluteSrc = readFileSync("src/ui/flute-wheel.ts", "utf8");
        expect(lineCount("src/ui/flute-wheel.ts")).toBeLessThan(380);
        expect(lineCount("src/ui/flute-wheel.ts")).toBeLessThanOrEqual(366);
        const fluteInputIdx = fluteSrc.indexOf('closest("input, textarea, select")');
        const fluteRepeatIdx = fluteSrc.indexOf("if (event.repeat) {");
        const fluteActionIdx = fluteSrc.indexOf("const action = fluteWheelShortcutAction(event);");
        expect(fluteInputIdx).toBeGreaterThan(-1);
        expect(fluteRepeatIdx).toBeGreaterThan(fluteInputIdx);
        expect(fluteActionIdx).toBeGreaterThan(fluteRepeatIdx);
        const fluteRepeatBlock = fluteSrc.slice(fluteRepeatIdx, fluteActionIdx);
        expect(fluteRepeatBlock).toContain(
          'event.code === "Backspace" || event.key === "Backspace"',
        );
        expect(fluteRepeatBlock).toContain("event.preventDefault(); event.stopPropagation();");
      },
    );

    it("keeps battle-layout-checks.ts & playground-cues.ts zero-cycle, pure, ===, & within budgets",
      () => {
        // 1. battle-layout-checks.ts -> battle-layout.ts reference-identical re-exports.
        expect(battleLayoutMod.formationFoeLayouts).toBe(battleLayoutChecks.formationFoeLayouts);
        expect(battleLayoutMod.computeBattleCheckGeometryV2).toBe(
          battleLayoutChecks.computeBattleCheckGeometryV2,
        );
        expect(battleLayoutMod.computeBattleCheckGeometry).toBe(
          battleLayoutChecks.computeBattleCheckGeometry,
        );

        const checksSrc = readFileSync("src/render/battle-layout-checks.ts", "utf8");
        expect(checksSrc).not.toMatch(/from\s+["']\.\/battle-layout["']/);
        expect(checksSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(checksSrc).not.toMatch(/\b(window|document)\b/);
        expect(routeModule("/repo/src/render/battle-layout-checks.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/battle-layout.ts")).toBe("render-engine");

        // Functional smoke check on split geometry calculators.
        const layout = battleLayoutMod.battleLayout(1280, 720, 640, 360, 145, 110, 2);
        const v2 = battleLayoutMod.computeBattleCheckGeometryV2(
          {
            kind: "which-one",
            side: "critter",
            phase: "pick",
            hidingCup: 1,
            cupSlots: [0, 1, 2],
            activeSwap: null,
            cursor: 1,
            picked: null,
            targetSlot: 1,
            time: 0.5,
            revealProgress: 0,
          },
          layout,
          1280,
          720,
        );
        expect(v2?.kind).toBe("which-one");
        expect(battleLayoutMod.formationFoeLayouts(1280, 720, layout.scale, [
          { battleHeight: 140 },
          { battleHeight: 120 },
        ])).toHaveLength(2);

        // 2. playground-cues.ts -> playground.ts -> core reference-identical re-exports.
        expect(playground.resolvePlaygroundStoryTrigger).toBe(
          playgroundCues.resolvePlaygroundStoryTrigger,
        );
        expect(playground.playgroundSoundCues).toBe(playgroundCues.playgroundSoundCues);
        expect(core.resolvePlaygroundStoryTrigger).toBe(
          playgroundCues.resolvePlaygroundStoryTrigger,
        );
        expect(core.playgroundSoundCues).toBe(playgroundCues.playgroundSoundCues);

        const cuesSrc = readFileSync("src/core/playground-cues.ts", "utf8");
        expect(cuesSrc).not.toMatch(/from\s+["']\.\/playground["']/);
        expect(routeModule("/repo/src/core/playground-cues.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/playground.ts")).toBe("core-engine");

        // Functional smoke check on playgroundSoundCues.
        const { world, fixtures } = loadContent();
        const start = core.createState(world, fixtures["new-game"]!);
        expect(playground.playgroundSoundCues(start, start)).toEqual([]);

        // 3. Strict line budgets & global <= 435-line src/ architecture gate.
        expect(lineCount("src/render/battle-layout.ts")).toBeLessThan(240);
        expect(lineCount("src/render/battle-layout-checks.ts")).toBeLessThan(235);
        expect(lineCount("src/core/playground.ts")).toBeLessThan(375);
        expect(lineCount("src/core/playground-cues.ts")).toBeLessThan(100);

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 435 lines (got ${lines})`).toBeLessThanOrEqual(435);
        }

        // 4. Zero any, zero non-const as casts, and <= 100 cols across all touched/new files.
        for (const file of [
          "src/ui/credits.ts",
          "src/ui/flute-wheel.ts",
          "src/shell/input-shortcuts.ts",
          "src/render/battle-layout.ts",
          "src/render/battle-layout-checks.ts",
          "src/core/playground.ts",
          "src/core/playground-cues.ts",
        ]) {
          const src = readFileSync(file, "utf8");
          const codeOnly = stripComments(src).replace(
            /([\"'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
            '""',
          );
          expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of src.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
