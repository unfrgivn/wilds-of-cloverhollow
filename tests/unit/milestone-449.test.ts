import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as playgroundProps from "../../src/render/playground-props";
import * as playgroundRender from "../../src/render/playground-render";
import {
  createInputShortcuts,
  photoKeyAction,
  type OverlayGateContext,
  type ShortcutGamepadSource,
  type ShortcutKeyEvent,
} from "../../src/shell/input-shortcuts";
import * as saveSlotsStorage from "../../src/shell/save-slots-storage";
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
  opts?: Partial<Pick<ShortcutKeyEvent, "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "repeat">>,
): { event: ShortcutKeyEvent; prevented: () => boolean; stopped: () => boolean } {
  let isPrevented = false;
  let isStopped = false;
  const event: ShortcutKeyEvent = {
    code,
    repeat: opts?.repeat ?? false,
    ctrlKey: opts?.ctrlKey ?? false,
    metaKey: opts?.metaKey ?? false,
    altKey: opts?.altKey ?? false,
    shiftKey: opts?.shiftKey ?? false,
    target: null,
    preventDefault: () => { isPrevented = true; },
    stopPropagation: () => { isStopped = true; },
  };
  return { event, prevented: () => isPrevented, stopped: () => isStopped };
}

function makeIdleGamepad(): ShortcutGamepadSource {
  return {
    poll: () => [],
    consumeActivity: () => false,
    consumePhotoAction: () => null,
    consumeBumperStep: () => 0,
    consumeNavStep: () => null,
    consumeConfirmEdge: () => false,
    rightStickY: () => 0,
    clearTaps: () => undefined,
  };
}

function makePhotoContext(photoMode: boolean): OverlayGateContext {
  return {
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode,
    discoveryOpen: false,
    state: {
      area: "plaza",
      journalOpen: false,
      dialogue: null,
      battle: null,
      arcade: null,
      transition: null,
      finale: null,
      cutscene: undefined,
    },
  };
}

describe(
  "Milestone 449: Photo Mode KeyX Exit/Swallow, KeyT Audio & Storage/Playground Splits (E19EK)",
  () => {
    it("maps KeyX alongside Escape/Backspace/KeyB to exit & wires stamp audio + cancel swallow",
      () => {
        expect(photoKeyAction("Escape")).toBe("exit");
        expect(photoKeyAction("Backspace")).toBe("exit");
        expect(photoKeyAction("KeyB")).toBe("exit");
        expect(photoKeyAction("KeyX")).toBe("exit");

        let photoMode = true;
        const stampDeltas: (-1 | 1)[] = [];
        const swallowed: string[] = [];
        let choiceMoves = 0;
        let clearTaps = 0;
        let invalidations = 0;

        const shortcuts = createInputShortcuts({
          getContext: () => makePhotoContext(photoMode),
          getBattlePeekOpen: () => false,
          setBattlePeek: () => undefined,
          setPhotoMode: (open) => { photoMode = open; },
          snapPostcard: () => undefined,
          onCyclePhotoStamp: (delta) => { stampDeltas.push(delta ?? 1); },
          journal: {
            hasOpenOverlay: () => false,
            dismissOverlay: () => false,
            stepOverlay: () => false,
            stepPage: () => undefined,
            scrollActivePage: () => false,
            navigateFocus: () => false,
            activateFocused: () => false,
          },
          gamepad: makeIdleGamepad(),
          clearKeyboardTaps: () => { clearTaps += 1; },
          swallow: (button) => { swallowed.push(button); },
          playChoiceMove: () => { choiceMoves += 1; },
          invalidate: () => { invalidations += 1; },
        });

        // Unmodified KeyT & Shift+KeyT both step stamps and invoke playChoiceMove().
        const keyT = makeKeyEvent("KeyT");
        const shiftKeyT = makeKeyEvent("KeyT", { shiftKey: true });
        shortcuts.handleKeydown(keyT.event);
        shortcuts.handleKeydown(shiftKeyT.event);
        expect(keyT.prevented()).toBe(true);
        expect(shiftKeyT.prevented()).toBe(true);
        expect(stampDeltas).toEqual([1, -1]);
        expect(choiceMoves).toBe(2);
        expect(invalidations).toBe(2);
        expect(clearTaps).toBe(2);

        // Ctrl+KeyX passes through untouched (OS-modifier safe).
        const ctrlX = makeKeyEvent("KeyX", { ctrlKey: true });
        shortcuts.handleKeydown(ctrlX.event);
        expect(photoMode).toBe(true);
        expect(ctrlX.prevented()).toBe(false);
        expect(ctrlX.stopped()).toBe(false);
        expect(swallowed).toEqual([]);
        expect(clearTaps).toBe(2);

        // Unmodified KeyX exits Photo Mode cleanly and swallows cancel + clears keyboard taps.
        const plainX = makeKeyEvent("KeyX");
        shortcuts.handleKeydown(plainX.event);
        expect(photoMode).toBe(false);
        expect(plainX.prevented()).toBe(true);
        expect(plainX.stopped()).toBe(true);
        expect(swallowed).toEqual(["cancel"]);
        expect(clearTaps).toBe(3);
      },
    );

    it("enforces zero-cycle save-slots-storage & playground-props splits and global <= 415 gate",
      () => {
        // 1. save-slots-storage.ts -> save-slots.ts (zero-cycle + pure metadata round-trip).
        const storageSrc = readFileSync("src/shell/save-slots-storage.ts", "utf8");
        expect(storageSrc).not.toMatch(/from\s+["']\.\/save-slots["']/);

        expect(saveSlotsStorage.slotKeyOf(1)).toBe("1");
        expect(saveSlotsStorage.slotKeyOf(2)).toBe("2");
        expect(saveSlotsStorage.slotKeyOf(3)).toBe("3");
        expect(saveSlotsStorage.emptyStoredMeta()).toEqual({
          savedAt: {},
          slot1MirrorDigest: null,
        });
        const formatted = saveSlotsStorage.formatSlotMeta(
          { 1: 1700000000000, 2: null, 3: 1700000005000 },
          "deadbeef",
        );
        expect(saveSlotsStorage.parseSlotMeta(formatted)).toEqual({
          savedAt: { "1": 1700000000000, "3": 1700000005000 },
          slot1MirrorDigest: "deadbeef",
        });
        expect(saveSlotsStorage.parseSlotMeta("not-json")).toEqual({
          savedAt: {},
          slot1MirrorDigest: null,
        });

        // 2. playground-props.ts -> playground-render.ts (zero-cycle, render-engine, === export).
        const propsSrc = readFileSync("src/render/playground-props.ts", "utf8");
        expect(propsSrc).not.toMatch(/from\s+["']\.\/playground-render["']/);
        expect(routeModule("/repo/src/render/playground-props.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/playground-render.ts")).toBe("render-engine");
        expect(playgroundRender.mountPlaygroundProp).toBe(playgroundProps.mountPlaygroundProp);
        expect(playgroundRender.updateMountedPlaygroundProp).toBe(
          playgroundProps.updateMountedPlaygroundProp,
        );

        // 3. Strict individual file line budgets & global <= 415-line src/ gate.
        expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThanOrEqual(340);
        expect(lineCount("src/shell/overlay-gates.ts")).toBeLessThan(220);
        expect(lineCount("src/shell/save-slots.ts")).toBeLessThan(290);
        expect(lineCount("src/shell/save-slots-storage.ts")).toBeLessThan(165);
        expect(lineCount("src/render/playground-render.ts")).toBeLessThan(290);
        expect(lineCount("src/render/playground-props.ts")).toBeLessThan(170);

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allNonTypes.length).toBeGreaterThanOrEqual(540);
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 415 lines (got ${lines})`).toBeLessThanOrEqual(415);
        }

        // 4. Zero any, zero non-const as casts, and <= 100 cols across all touched/new files.
        for (const file of [
          "src/shell/overlay-gates.ts",
          "src/shell/input-shortcuts.ts",
          "src/shell/save-slots.ts",
          "src/shell/save-slots-storage.ts",
          "src/render/playground-render.ts",
          "src/render/playground-props.ts",
        ]) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw).replace(
            /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
            '""',
          );
          expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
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
