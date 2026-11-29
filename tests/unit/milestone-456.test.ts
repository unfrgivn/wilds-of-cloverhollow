import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core/sim";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutKeyEvent,
} from "../../src/shell/input-shortcuts";
import { stripComments } from "../../tools/purity";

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

function makeQaEvent(
  code: string,
  overrides: Partial<ShortcutKeyEvent> = {},
): { event: ShortcutKeyEvent; prevented: () => boolean } {
  let didPrevent = false;
  const event: ShortcutKeyEvent = {
    code,
    key: overrides.key ?? code,
    repeat: overrides.repeat ?? false,
    shiftKey: overrides.shiftKey ?? false,
    ctrlKey: overrides.ctrlKey ?? false,
    metaKey: overrides.metaKey ?? false,
    altKey: overrides.altKey ?? false,
    target: overrides.target ?? null,
    preventDefault: () => { didPrevent = true; },
    stopPropagation: () => undefined,
  };
  return { event, prevented: () => didPrevent };
}

describe(
  "Milestone 456: 100% Whole-Repo keydown Editable-Form, OS-Modifier & Repeat Closure + " +
    "Historic 100% Global <= 405-Line src/ Gate (Track E19EO)",
  () => {
    it("enforces 100% whole-repo editable-form (input, textarea, select) keydown coverage", () => {
      const allSrc = listTsFiles("src");
      const missingSelectPattern = new RegExp(
        'closest\\(\\s*["\']input,\\s*textarea["\']\\s*\\)|' +
          'matchesClosest\\([^,]+,\\s*["\']input,\\s*textarea["\']\\s*\\)',
      );

      for (const file of allSrc) {
        const src = readFileSync(file, "utf8");
        expect(
          src,
          `${file} omits select from input, textarea editable-form guard`,
        ).not.toMatch(missingSelectPattern);
      }

      const upgradedFiles = [
        "src/platform/audio.ts",
        "src/ui/journal-nav.ts",
        "src/ui/credits.ts",
        "src/shell/input-shortcuts.ts",
      ];
      for (const file of upgradedFiles) {
        expect(readFileSync(file, "utf8"), `${file} must include select`).toContain(
          "input, textarea, select",
        );
      }
    });

    it("certifies 100% of addEventListener('keydown') sites across ALL of src/", () => {
      const allSrc = listTsFiles("src");
      const delegatedHandlers = [
        "nav.handleKeydown",
        "handleCreditsKey(event)",
        "onKeydown",
        "battleDefeatDigitChoice(event",
        "handleKeydown)",
        "handleQaKeydown)",
      ];
      let totalListeners = 0;

      for (const file of allSrc) {
        const src = readFileSync(file, "utf8");
        const pattern = /addEventListener\("keydown"/g;
        let match = pattern.exec(src);
        while (match !== null) {
          totalListeners += 1;
          const windowSlice = src.slice(match.index, match.index + 520);
          const hasInlineModGuard =
            /event\.ctrlKey/.test(windowSlice) &&
            /event\.metaKey/.test(windowSlice) &&
            /event\.altKey/.test(windowSlice);
          const delegatesToGuarded = delegatedHandlers.some((name) => windowSlice.includes(name));
          expect(
            hasInlineModGuard || delegatesToGuarded,
            `${file}@${match.index} keydown listener must guard ctrlKey/metaKey/altKey`,
          ).toBe(true);
          match = pattern.exec(src);
        }
      }
      expect(totalListeners).toBeGreaterThanOrEqual(28);

      // Verify qa-console-ui.ts slotInput Enter enforces !event.repeat + OS-modifier guards.
      const qaUiSrc = readFileSync("src/dev/qa-console-ui.ts", "utf8");
      const slotIdx = qaUiSrc.indexOf('slotInput.addEventListener("keydown"');
      expect(slotIdx).toBeGreaterThan(-1);
      const slotSlice = qaUiSrc.slice(slotIdx, slotIdx + 260);
      expect(slotSlice).toContain("!event.repeat");
      expect(slotSlice).toContain("!event.ctrlKey");
      expect(slotSlice).toContain("!event.metaKey");
      expect(slotSlice).toContain("!event.altKey");
      expect(slotSlice).toContain('event.code === "Enter"');

      // Verify audio.ts global KeyM mute enforces !event.shiftKey + select + OS-modifier guards.
      const audioSrc = readFileSync("src/platform/audio.ts", "utf8");
      const audioIdx = audioSrc.indexOf('window.addEventListener("keydown"');
      expect(audioIdx).toBeGreaterThan(-1);
      const audioSlice = audioSrc.slice(audioIdx, audioIdx + 360);
      expect(audioSlice).toContain("!event.repeat");
      expect(audioSlice).toContain("!event.ctrlKey");
      expect(audioSlice).toContain("!event.metaKey");
      expect(audioSlice).toContain("!event.altKey");
      expect(audioSlice).toContain('event.code === "KeyM"');
      expect(audioSlice).toContain("!event.shiftKey");
      expect(audioSlice).toContain('closest("input, textarea, select")');
    });

    it("ignores <select> targets and OS-modified chords in handleQaKeydown", () => {
      const { world, fixtures } = loadContent();
      const startFixture = fixtures.start ?? Object.values(fixtures)[0];
      if (startFixture === undefined) throw new Error("Missing start fixture");
      const state = createState(world, startFixture);
      const ctx: OverlayGateContext = {
        state,
        titleMode: null,
        photoMode: false,
        shrineOpen: false,
        decorPickerOpen: false,
        discoveryOpen: false,
        qaMenuOpen: false,
        qaConsoleOpen: false,
        qaBlocked: false,
        loading: false,
      };
      let menuOpens = 0;
      let consoleOpens = 0;
      const shortcuts = createInputShortcuts({
        getContext: () => ctx,
        getBattlePeekOpen: () => false,
        setBattlePeek: () => undefined,
        stepBattleTarget: () => false,
        pickBattleMenuByIndex: () => false,
        pickDialogueChoiceByIndex: () => false,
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
        scrollCredits: () => undefined,
        playChoiceMove: () => undefined,
        invalidate: () => undefined,
        qa: {
          isConsoleOpen: () => false,
          openMenu: () => { menuOpens += 1; },
          openConsole: () => { consoleOpens += 1; },
          setConsoleOpen: () => undefined,
        },
      });

      const selectTarget = {
        closest: (selector: string): object | null =>
          selector.includes("select") ? { tagName: "SELECT" } : null,
      };
      const selectQ = makeQaEvent("KeyQ", { target: selectTarget });
      shortcuts.handleQaKeydown(selectQ.event);
      expect(selectQ.prevented()).toBe(false);
      expect(menuOpens).toBe(0);

      for (const mods of [{ metaKey: true }, { ctrlKey: true }, { altKey: true }]) {
        const modQ = makeQaEvent("KeyQ", mods);
        shortcuts.handleQaKeydown(modQ.event);
        expect(modQ.prevented()).toBe(false);
        const modBackquote = makeQaEvent("Backquote", mods);
        shortcuts.handleQaKeydown(modBackquote.event);
        expect(modBackquote.prevented()).toBe(false);
      }
      expect(menuOpens).toBe(0);
      expect(consoleOpens).toBe(0);

      // Fresh unmodified KeyQ outside form fields still opens the QA menu.
      const freshQ = makeQaEvent("KeyQ");
      shortcuts.handleQaKeydown(freshQ.event);
      expect(freshQ.prevented()).toBe(true);
      expect(menuOpens).toBe(1);
      shortcuts.handleQaBlur();
    });

    it(
      "enforces the historic 100% global <= 405-line src/ gate & zero-any/as/100-col hygiene",
      () => {
      const trimmedFiles = [
        "src/render/npc-life.ts",
        "src/core/sim.ts",
        "src/ui/journal-field-note-data.ts",
        "src/render/view.ts",
        "src/platform/audio.ts",
        "src/ui/battle-foes.ts",
        "src/core/npc-context.ts",
        "src/ui/map-fullscreen.ts",
        "src/main.ts",
        "src/core/journal-progress.ts",
        "src/ui/journal.ts",
        "src/render/ground-reactivity-math.ts",
        "src/platform/scores-expansion.ts",
        "src/core/story-chronicle-specs.ts",
        "src/core/bestiary.ts",
      ];
      for (const file of trimmedFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must be <= 404 lines (got ${lines})`).toBeLessThanOrEqual(404);
      }

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allNonTypes.length).toBeGreaterThanOrEqual(551);
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} exceeds 405 lines (${lines})`).toBeLessThanOrEqual(405);
      }

      const touched = [
        ...trimmedFiles,
        "src/ui/journal-nav.ts",
        "src/ui/credits.ts",
        "src/shell/input-shortcuts.ts",
        "src/dev/qa-console-ui.ts",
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
    });
  },
);
