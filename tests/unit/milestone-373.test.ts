import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, startBattle } from "../../src/core";
import * as battleStageHelpers from "../../src/render/battle-stage-helpers";
import * as battleStageRender from "../../src/render/battle-stage-render";
import type { BattleBackdropBounds } from "../../src/render/battle-stage-render";
import * as battleVfxChecksV2 from "../../src/render/battle-vfx-checks-v2";
import * as battleVfxSpin from "../../src/render/battle-vfx-spin";
import type { SpinSnagColors, SpinSnagMotion } from "../../src/render/battle-vfx-checks-v2";
import * as inputShortcuts from "../../src/shell/input-shortcuts";
import * as overlayGates from "../../src/shell/overlay-gates";
import {
  canDialogueDigitPick,
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
  type ShortcutKeyEvent,
} from "../../src/shell/input-shortcuts";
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

function makeBaseContext(overrides?: Partial<OverlayGateContext>): OverlayGateContext {
  const { world, fixtures } = loadContent();
  const plaza = fixtures.plaza;
  if (plaza === undefined) throw new Error("missing plaza fixture");
  const base = createState(world, plaza);
  return {
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode: false,
    shrineOpen: false,
    decorPickerOpen: false,
    discoveryOpen: false,
    state: {
      journalOpen: false,
      dialogue: {
        knot: "mom",
        speaker: "Mom",
        text: "Morning, sleepyhead!",
        revealed: 20,
        choices: ["Eat a pancake", "Give Mom a hug"],
        selected: 0,
        ended: false,
      },
      battle: null,
      arcade: null,
      transition: null,
      finale: null,
      cutscene: undefined,
    },
    ...overrides,
  };
}

function makeBattleTalkContext(phase: "talk" | "command"): OverlayGateContext {
  const { world, fixtures } = loadContent();
  const plaza = fixtures.plaza;
  const frog = world.critters["fountain-frog"];
  if (plaza === undefined || frog === undefined) throw new Error("missing plaza or frog");
  const base = createState(world, plaza);
  const battle = { ...startBattle(world, base, frog), phase };
  return makeBaseContext({
    state: {
      journalOpen: false,
      dialogue: null,
      battle,
      arcade: null,
      transition: null,
      finale: null,
      cutscene: undefined,
    },
  });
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

describe(
  "Milestone 373: Overworld Dialogue & Battle Talk Digit1-Digit6 Picking & Render Splits (E19CQ)",
  () => {
    it("gates canDialogueDigitPick strictly to overworld dialogue & Battle Talk when modal-free",
      () => {
        expect(inputShortcuts.canDialogueDigitPick).toBe(overlayGates.canDialogueDigitPick);

        const dialogueCtx = makeBaseContext();
        expect(canDialogueDigitPick(dialogueCtx, false)).toBe(true);

        const battleTalkCtx = makeBattleTalkContext("talk");
        expect(canDialogueDigitPick(battleTalkCtx, false)).toBe(true);

        const battleCommandCtx = makeBattleTalkContext("command");
        expect(canDialogueDigitPick(battleCommandCtx, false)).toBe(false);

        const freeRoamCtx = makeBaseContext({
          state: { ...dialogueCtx.state, dialogue: null, battle: null },
        });
        expect(canDialogueDigitPick(freeRoamCtx, false)).toBe(false);

        // Modal blockers must block digit picking cleanly.
        expect(canDialogueDigitPick(dialogueCtx, true)).toBe(false);
        expect(canDialogueDigitPick(battleTalkCtx, true)).toBe(false);
        expect(
          canDialogueDigitPick(
            makeBaseContext({ state: { ...dialogueCtx.state, journalOpen: true } }),
            false,
          ),
        ).toBe(false);
        expect(canDialogueDigitPick(makeBaseContext({ titleMode: "fresh" }), false)).toBe(false);
        expect(canDialogueDigitPick(makeBaseContext({ qaMenuOpen: true }), false)).toBe(false);
        expect(canDialogueDigitPick(makeBaseContext({ qaConsoleOpen: true }), false)).toBe(false);
        expect(canDialogueDigitPick(makeBaseContext({ qaBlocked: true }), false)).toBe(false);
        expect(canDialogueDigitPick(makeBaseContext({ photoMode: true }), false)).toBe(false);
        expect(canDialogueDigitPick(makeBaseContext({ shrineOpen: true }), false)).toBe(false);
        expect(canDialogueDigitPick(makeBaseContext({ decorPickerOpen: true }), false)).toBe(false);
        expect(canDialogueDigitPick(makeBaseContext({ discoveryOpen: true }), false)).toBe(false);
      },
    );

    it("dispatches unmodified Digit1-Digit6 to pickDialogueChoiceByIndex and ignores modifiers",
      () => {
        let activeCtx = makeBaseContext();
        let peekOpen = false;
        let pickResult = true;
        const picked: number[] = [];
        let invalidations = 0;

        const shortcuts = createInputShortcuts({
          getContext: () => activeCtx,
          getBattlePeekOpen: () => peekOpen,
          setBattlePeek: (open) => { peekOpen = open; },
          pickDialogueChoiceByIndex: (index) => {
            picked.push(index);
            return pickResult;
          },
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
          gamepad: makeIdleGamepad(),
          clearKeyboardTaps: () => undefined,
          swallow: () => undefined,
          playChoiceMove: () => undefined,
          invalidate: () => { invalidations += 1; },
        });

        // Unmodified Digit1..Digit6 map cleanly to 0..5 during overworld dialogue.
        for (let i = 1; i <= 6; i += 1) {
          const k = makeKeyEvent(`Digit${i}`);
          shortcuts.handleKeydown(k.event);
          expect(k.prevented()).toBe(true);
          expect(k.stopped()).toBe(true);
        }
        expect(picked).toEqual([0, 1, 2, 3, 4, 5]);
        expect(invalidations).toBe(6);

        // Also dispatches during Battle Talk phase.
        activeCtx = makeBattleTalkContext("talk");
        const talkPick = makeKeyEvent("Digit2");
        shortcuts.handleKeydown(talkPick.event);
        expect(picked).toEqual([0, 1, 2, 3, 4, 5, 1]);
        expect(talkPick.prevented()).toBe(true);
        expect(talkPick.stopped()).toBe(true);
        expect(invalidations).toBe(7);

        // Shift, Ctrl, Meta, Alt, repeat, and Digit7 are ignored.
        for (const opts of [
          { shiftKey: true },
          { ctrlKey: true },
          { metaKey: true },
          { altKey: true },
          { repeat: true },
        ] as const) {
          const blocked = makeKeyEvent("Digit1", opts);
          shortcuts.handleKeydown(blocked.event);
          expect(blocked.prevented()).toBe(false);
          expect(blocked.stopped()).toBe(false);
        }
        const digit7 = makeKeyEvent("Digit7");
        shortcuts.handleKeydown(digit7.event);
        expect(digit7.prevented()).toBe(false);
        expect(digit7.stopped()).toBe(false);
        expect(picked).toEqual([0, 1, 2, 3, 4, 5, 1]);

        // Mid-typewriter / out-of-range callback returning false leaves event untouched.
        pickResult = false;
        const midType = makeKeyEvent("Digit1");
        shortcuts.handleKeydown(midType.event);
        expect(midType.prevented()).toBe(false);
        expect(midType.stopped()).toBe(false);
        expect(invalidations).toBe(7);

        // Battle Peek open blocks dispatch cleanly.
        pickResult = true;
        peekOpen = true;
        const whilePeek = makeKeyEvent("Digit1");
        shortcuts.handleKeydown(whilePeek.event);
        expect(whilePeek.prevented()).toBe(false);
        expect(picked).toEqual([0, 1, 2, 3, 4, 5, 1, 0]);
      },
    );

    it("preserves === re-exports, Pixi-free spin VFX, zero cycles, & render-engine chunk routing",
      () => {
        // 1. battle-vfx-spin.ts -> battle-vfx-checks-v2.ts
        expect(battleVfxChecksV2.RAINBOW_LASSO_COLORS).toBe(battleVfxSpin.RAINBOW_LASSO_COLORS);
        expect(battleVfxChecksV2.SPIN_SNAG_COLORS).toBe(battleVfxSpin.SPIN_SNAG_COLORS);
        expect(battleVfxChecksV2.emitSpinSnagVfx).toBe(battleVfxSpin.emitSpinSnagVfx);
        const colors: SpinSnagColors = battleVfxChecksV2.SPIN_SNAG_COLORS;
        const motion: SpinSnagMotion = { faeOffsetX: 0, faeOffsetY: 0, faeRotation: 0 };
        expect(colors.lasso).toHaveLength(7);
        expect(motion.faeRotation).toBe(0);

        const spinSrc = readFileSync("src/render/battle-vfx-spin.ts", "utf8");
        expect(spinSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(spinSrc).not.toMatch(/from\s+["']\.\/battle-vfx-checks-v2["']/);
        expect(routeModule("/repo/src/render/battle-vfx-spin.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/battle-vfx-checks-v2.ts")).toBe("render-engine");

        // 2. battle-stage-helpers.ts -> battle-stage-render.ts
        expect(battleStageRender.makeShadowSprite).toBe(battleStageHelpers.makeShadowSprite);
        const bounds: BattleBackdropBounds = { x: 0, y: 0, width: 1280, height: 720 };
        expect(bounds.width).toBe(1280);

        const stageHelpersSrc = readFileSync("src/render/battle-stage-helpers.ts", "utf8");
        expect(stageHelpersSrc).not.toMatch(/from\s+["']\.\/battle-stage-render["']/);
        expect(routeModule("/repo/src/render/battle-stage-helpers.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/battle-stage-render.ts")).toBe("render-engine");
      },
    );

    it("enforces strict line budgets, <= 100-col lint, zero casts, & global <= 500 gate", () => {
      expect(lineCount("src/render/battle-stage-render.ts")).toBeLessThan(430);
      expect(lineCount("src/render/battle-stage-helpers.ts")).toBeLessThan(120);
      expect(lineCount("src/render/battle-vfx-checks-v2.ts")).toBeLessThan(350);
      expect(lineCount("src/render/battle-vfx-spin.ts")).toBeLessThan(180);
      expect(lineCount("src/shell/overlay-gates.ts")).toBeLessThan(220);
      expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThanOrEqual(500);
      expect(lineCount("src/main.ts")).toBeLessThanOrEqual(500);

      for (const file of [
        "src/ui/sticker.ts",
        "src/shell/overlay-gates.ts",
        "src/shell/input-shortcuts.ts",
        "src/main.ts",
        "src/render/battle-vfx-spin.ts",
        "src/render/battle-vfx-checks-v2.ts",
        "src/render/battle-stage-helpers.ts",
        "src/render/battle-stage-render.ts",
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

      const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allFiles.length).toBeGreaterThanOrEqual(440);
      for (const file of allFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
      }
    });
  },
);
