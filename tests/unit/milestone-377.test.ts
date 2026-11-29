import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as core from "../../src/core";
import * as storyHint from "../../src/core/story-hint";
import * as storyHintFormat from "../../src/core/story-hint-format";
import type { StoryHint, StoryHintState, StoryHintWorld } from "../../src/core/story-hint";
import * as discoveries from "../../src/shell/discoveries";
import * as discoveriesDetect from "../../src/shell/discoveries-detect";
import type { DiscoveryWorld } from "../../src/shell/discoveries";
import type { ShortcutKeyEvent } from "../../src/shell/overlay-gates";
import type { DiscoveryCardOverlay } from "../../src/ui/discovery-card";
import { fluteWheelShortcutAction } from "../../src/ui/flute-wheel";
import { isTravelSkipKey } from "../../src/ui/travel-overlay";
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

function makeKey(
  code: string,
  mods?: Partial<Pick<ShortcutKeyEvent, "ctrlKey" | "metaKey" | "altKey" | "repeat">>,
): ShortcutKeyEvent {
  return {
    code,
    repeat: mods?.repeat ?? false,
    ctrlKey: mods?.ctrlKey ?? false,
    metaKey: mods?.metaKey ?? false,
    altKey: mods?.altKey ?? false,
    target: null,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
  };
}

describe(
  "Milestone 377: Universal OS-Modifier Safety, Backspace Parity & Headroom Splits (E19CT)",
  () => {
    it("maps unmodified Backspace to close/skip and guards OS modifiers on Flute & Travel", () => {
      expect(fluteWheelShortcutAction({ key: "Backspace", code: "Backspace" })).toEqual({
        kind: "close",
      });
      expect(fluteWheelShortcutAction({ key: "", code: "Backspace" })).toEqual({ kind: "close" });
      expect(fluteWheelShortcutAction({ key: "Backspace", code: "" })).toEqual({ kind: "close" });

      expect(fluteWheelShortcutAction({ key: "b", code: "KeyB", metaKey: true })).toBeNull();
      expect(
        fluteWheelShortcutAction({ key: "Backspace", code: "Backspace", ctrlKey: true }),
      ).toBeNull();
      expect(
        fluteWheelShortcutAction({ key: "Backspace", code: "Backspace", metaKey: true }),
      ).toBeNull();
      expect(
        fluteWheelShortcutAction({ key: "Backspace", code: "Backspace", altKey: true }),
      ).toBeNull();

      expect(isTravelSkipKey("Backspace")).toBe(true);
      expect(isTravelSkipKey("KeyB")).toBe(true);
      expect(isTravelSkipKey("Escape")).toBe(true);
      expect(isTravelSkipKey("KeyJ")).toBe(false);

      const travelSrc = readFileSync("src/ui/travel-overlay.ts", "utf8");
      expect(travelSrc).toContain(
        'if ((event.ctrlKey || event.metaKey || event.altKey) && event.code !== "Escape") return;',
      );
    });

    it("guards OS modifiers and supports Backspace dismiss in Shrine, Decor & Discoveries", () => {
      const noModLine = "const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;";

      const shrineSrc = readFileSync("src/ui/encore-shrine.ts", "utf8");
      expect(shrineSrc).toContain(noModLine);
      expect(shrineSrc).toContain('if (!noMod && code !== "Escape") return false;');
      expect(shrineSrc).toContain('if (code === "Escape" || code === "KeyX" || code === "KeyB")');
      expect(shrineSrc).toContain('if (code === "Backspace") return consume(event, close);');

      const decorSrc = readFileSync("src/ui/decor-picker.ts", "utf8");
      expect(decorSrc).toContain(noModLine);
      expect(decorSrc).toContain('if (!noMod && code !== "Escape") return false;');
      expect(decorSrc).toContain(
        '(code === "Escape" || (noMod && ' +
          '(code === "Backspace" || code === "KeyX" || code === "KeyB")))',
      );

      const discSrc = readFileSync("src/shell/discoveries.ts", "utf8");
      expect(discSrc).toContain(noModLine);
      expect(discSrc).toContain('if (!noMod && event.code !== "Escape") return false;');
      expect(discSrc).toContain(
        '(noMod && (event.code === "Backspace" || event.code === "KeyX" || event.code === "KeyB"))',
      );
      expect(discSrc).toContain(
        'if (noMod && (event.code === "Digit1" || ' +
          'event.code === "Digit2" || event.code === "Digit3"))',
      );

      // Runtime check on real DiscoveryController: modified keys never hijack steps or dismiss.
      const { world, fixtures } = loadContent();
      const newGame = fixtures["new-game"];
      if (newGame === undefined) throw new Error("Missing new-game fixture");
      let open = false;
      const store = new Map<string, string>();
      const card: DiscoveryCardOverlay = {
        isOpen: () => open,
        open: () => { open = true; },
        render: (v) => { if (v === null || !v.open) open = false; },
        close: () => { open = false; },
        onDismiss: () => undefined,
      };
      const controller = discoveries.createDiscoveryController({
        world,
        card,
        initialState: core.createState(world, newGame),
        playCue: () => undefined,
        lightHaptic: () => undefined,
        swallow: () => undefined,
        clearTaps: () => undefined,
        invalidate: () => undefined,
        preferenceAdapter: {
          get: async (k) => store.get(k) ?? null,
          set: async (k, v) => { store.set(k, v); },
        },
        autoBindKeyboard: false,
      });
      controller.observe(
        core.createState(world, { ...newGame, variables: { has_lasso: true } }),
        true,
      );
      controller.syncPresentation({
        canShow: true,
        inputMode: "keyboard",
        touchActive: false,
        tick: 12,
      });
      expect(controller.isOpen()).toBe(true);
      expect(controller.activeStepIndex()).toBe(0);

      const shortcuts = controller.shortcuts();
      expect(shortcuts.handleKeydown(makeKey("Digit2", { metaKey: true }))).toBe(false);
      expect(shortcuts.handleKeydown(makeKey("Digit3", { ctrlKey: true }))).toBe(false);
      expect(shortcuts.handleKeydown(makeKey("KeyB", { metaKey: true }))).toBe(false);
      expect(shortcuts.handleKeydown(makeKey("KeyX", { ctrlKey: true }))).toBe(false);
      expect(shortcuts.handleKeydown(makeKey("Backspace", { altKey: true }))).toBe(false);
      expect(controller.isOpen()).toBe(true);
      expect(controller.activeStepIndex()).toBe(0);

      expect(shortcuts.handleKeydown(makeKey("Digit2"))).toBe(true);
      expect(controller.activeStepIndex()).toBe(1);
      expect(shortcuts.handleKeydown(makeKey("Backspace"))).toBe(true);
      expect(controller.isOpen()).toBe(false);
    });

    it("re-exports discoveries-detect & story-hint-format === identically with zero cycles", () => {
      expect(discoveries.detectUnlockedDiscoveries).toBe(
        discoveriesDetect.detectUnlockedDiscoveries,
      );
      expect(discoveries.diffNewDiscoveries).toBe(discoveriesDetect.diffNewDiscoveries);

      const detectSrc = readFileSync("src/shell/discoveries-detect.ts", "utf8");
      expect(detectSrc).not.toMatch(/from\s+["']\.\/discoveries["']/);
      expect(detectSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);

      expect(storyHint.formatWhereNext).toBe(storyHintFormat.formatWhereNext);
      expect(core.formatWhereNext).toBe(storyHintFormat.formatWhereNext);

      const formatSrc = readFileSync("src/core/story-hint-format.ts", "utf8");
      expect(formatSrc).not.toMatch(/from\s+["']\.\/story-hint["']/);
      expect(routeModule("/repo/src/core/story-hint-format.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/core/story-hint.ts")).toBe("core-engine");

      // Compile-time type checks on re-exported types.
      const { world, fixtures } = loadContent();
      const newGame = fixtures["new-game"];
      if (newGame === undefined) throw new Error("Missing new-game fixture");
      const discWorld: DiscoveryWorld = world;
      const hintWorld: StoryHintWorld = world;
      const state: StoryHintState = core.createState(world, newGame);
      const hint: StoryHint = storyHint.resolveStoryHint(hintWorld, state);
      expect(hint.whereNext).toBe("Head to Kitchen");
      expect(discoveries.detectUnlockedDiscoveries(discWorld, core.createState(world, newGame)))
        .toEqual([]);
    });

    it("enforces strict line budgets, <= 100-col lint, zero casts, & <= 480-line src/core gate",
      () => {
        expect(lineCount("src/shell/discoveries.ts")).toBeLessThan(380);
        expect(lineCount("src/shell/discoveries-detect.ts")).toBeLessThan(155);
        expect(lineCount("src/core/story-hint.ts")).toBeLessThan(400);
        expect(lineCount("src/core/story-hint-format.ts")).toBeLessThan(120);
        expect(lineCount("src/ui/encore-shrine.ts")).toBeLessThanOrEqual(485);
        expect(lineCount("src/ui/decor-picker.ts")).toBeLessThan(380);
        expect(lineCount("src/ui/flute-wheel.ts")).toBeLessThan(380);
        expect(lineCount("src/ui/travel-overlay.ts")).toBeLessThan(350);

        for (const file of [
          "src/ui/encore-shrine.ts",
          "src/ui/decor-picker.ts",
          "src/ui/flute-wheel.ts",
          "src/ui/travel-overlay.ts",
          "src/shell/discoveries.ts",
          "src/shell/discoveries-detect.ts",
          "src/core/story-hint.ts",
          "src/core/story-hint-format.ts",
          "src/core/battle-formations-data.ts",
        ]) {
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

        // Permanent 100% <= 480-line gate across all non-types.ts files in src/core/.
        const coreFiles = listTsFiles("src/core").filter((f) => f !== "src/core/types.ts");
        expect(coreFiles.length).toBeGreaterThan(50);
        for (const file of coreFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 480 lines (got ${lines})`).toBeLessThanOrEqual(480);
        }

        // Permanent 100% <= 485-line gate across all files in src/ui/.
        for (const file of listTsFiles("src/ui")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 485 lines (got ${lines})`).toBeLessThanOrEqual(485);
        }

        // Global <= 500-line ceiling across all non-types.ts files in src/.
        for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
        }
      },
    );
  },
);
