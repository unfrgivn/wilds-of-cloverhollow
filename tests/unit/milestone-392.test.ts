import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, startBattle } from "../../src/core";
import * as checksV2 from "../../src/core/checks-v2";
import * as checksV2View from "../../src/core/checks-v2-view";
import * as encore from "../../src/core/encore";
import * as encoreChecks from "../../src/core/encore-checks";
import {
  createInputShortcuts,
  photoKeyAction,
  type OverlayGateContext,
  type ShortcutGamepadSource,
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

function makeBaseContext(overrides?: Partial<OverlayGateContext>): OverlayGateContext {
  return {
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode: false,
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
    ...overrides,
  };
}

describe(
  "Milestone 392: OS-Modifier Safety, Backspace Exit Parity & encore-checks/checks-v2-view (E19DC)",
  () => {
    it("blocks OS-modified chords across global/Photo/Journal shortcuts & adds Backspace exit",
      () => {
        const { world, fixtures } = loadContent();
        const plaza = fixtures.plaza;
        const frog = world.critters["fountain-frog"];
        if (plaza === undefined || frog === undefined) throw new Error("missing plaza or frog");
        const base = createState(world, plaza);
        const battle = { ...startBattle(world, base, frog), phase: "command" as const };

        let ctx = makeBaseContext();
        let peekOpen = false;
        let askMaddieCalls = 0;
        let decorOpenCalls = 0;
        const pageSteps: number[] = [];
        const stampSteps: number[] = [];
        const weatherSteps: number[] = [];
        const swallowed: string[] = [];
        let clearTaps = 0;

        const shortcuts = createInputShortcuts({
          getContext: () => ctx,
          getBattlePeekOpen: () => peekOpen,
          setBattlePeek: (open) => { peekOpen = open; },
          setPhotoMode: (open) => { ctx = { ...ctx, photoMode: open }; },
          snapPostcard: () => undefined,
          onAskMaddie: () => { askMaddieCalls += 1; },
          onCyclePhotoStamp: (delta) => { stampSteps.push(delta ?? 1); },
          onCyclePhotoWeather: (delta) => { weatherSteps.push(delta ?? 1); },
          decorPicker: {
            isOpen: () => false,
            openForArea: () => { decorOpenCalls += 1; return true; },
            close: () => undefined,
            handleKeydown: () => false,
          },
          journal: {
            hasOpenOverlay: () => false,
            dismissOverlay: () => false,
            stepOverlay: () => false,
            stepPage: (delta) => { pageSteps.push(delta); },
            scrollActivePage: () => false,
            navigateFocus: () => false,
            activateFocused: () => false,
          },
          gamepad: makeIdleGamepad(),
          clearKeyboardTaps: () => { clearTaps += 1; },
          swallow: (button) => { swallowed.push(button); },
          playChoiceMove: () => undefined,
          invalidate: () => undefined,
        });

        // 1. Overworld: Meta/Control+KeyP, Control+KeyH, Meta+KeyB are ignored cleanly.
        const metaP = makeKeyEvent("KeyP", { metaKey: true });
        const ctrlP = makeKeyEvent("KeyP", { ctrlKey: true });
        const ctrlH = makeKeyEvent("KeyH", { ctrlKey: true });
        const metaB = makeKeyEvent("KeyB", { metaKey: true });
        shortcuts.handleKeydown(metaP.event);
        shortcuts.handleKeydown(ctrlP.event);
        shortcuts.handleKeydown(ctrlH.event);
        shortcuts.handleKeydown(metaB.event);
        expect(ctx.photoMode).toBe(false);
        expect(askMaddieCalls).toBe(0);
        expect(decorOpenCalls).toBe(0);
        expect(metaP.prevented()).toBe(false);
        expect(ctrlP.prevented()).toBe(false);
        expect(ctrlH.prevented()).toBe(false);
        expect(metaB.prevented()).toBe(false);

        // 2. Photo Mode: unmodified KeyP enters, Control+KeyT / Meta+KeyW / Meta+Backspace ignored,
        //    and unmodified Backspace exits cleanly via photoKeyAction("Backspace") === "exit".
        expect(photoKeyAction("Backspace")).toBe("exit");
        const plainP = makeKeyEvent("KeyP");
        shortcuts.handleKeydown(plainP.event);
        expect(ctx.photoMode).toBe(true);
        expect(plainP.prevented()).toBe(true);

        const ctrlT = makeKeyEvent("KeyT", { ctrlKey: true });
        const metaW = makeKeyEvent("KeyW", { metaKey: true });
        const metaBack = makeKeyEvent("Backspace", { metaKey: true });
        shortcuts.handleKeydown(ctrlT.event);
        shortcuts.handleKeydown(metaW.event);
        shortcuts.handleKeydown(metaBack.event);
        expect(stampSteps).toEqual([]);
        expect(weatherSteps).toEqual([]);
        expect(ctx.photoMode).toBe(true);
        expect(ctrlT.prevented()).toBe(false);
        expect(metaW.prevented()).toBe(false);
        expect(metaBack.prevented()).toBe(false);

        const plainBackspace = makeKeyEvent("Backspace");
        shortcuts.handleKeydown(plainBackspace.event);
        expect(ctx.photoMode).toBe(false);
        expect(plainBackspace.prevented()).toBe(true);
        expect(plainBackspace.stopped()).toBe(true);
        expect(swallowed).toEqual(["cancel"]);
        expect(clearTaps).toBe(1);

        // 3. Journal: Control+BracketRight / Meta+BracketLeft do NOT flip pages.
        ctx = makeBaseContext({ state: { ...ctx.state, journalOpen: true } });
        const ctrlBracket = makeKeyEvent("BracketRight", { ctrlKey: true });
        const metaBracket = makeKeyEvent("BracketLeft", { metaKey: true });
        shortcuts.handleKeydown(ctrlBracket.event);
        shortcuts.handleKeydown(metaBracket.event);
        expect(pageSteps).toEqual([]);
        expect(ctrlBracket.prevented()).toBe(false);
        expect(metaBracket.prevented()).toBe(false);

        // 4. Battle Field Guide Peek: Control+KeyI ignored, unmodified KeyI opens,
        //    Alt+Backspace ignored, unmodified Backspace closes Peek cleanly!
        ctx = makeBaseContext({ state: { ...ctx.state, journalOpen: false, battle } });
        const ctrlI = makeKeyEvent("KeyI", { ctrlKey: true });
        shortcuts.handleKeydown(ctrlI.event);
        expect(peekOpen).toBe(false);
        expect(ctrlI.prevented()).toBe(false);

        const plainI = makeKeyEvent("KeyI");
        shortcuts.handleKeydown(plainI.event);
        expect(peekOpen).toBe(true);
        expect(plainI.prevented()).toBe(true);

        const altBack = makeKeyEvent("Backspace", { altKey: true });
        shortcuts.handleKeydown(altBack.event);
        expect(peekOpen).toBe(true);
        expect(altBack.prevented()).toBe(false);

        const peekBack = makeKeyEvent("Backspace");
        shortcuts.handleKeydown(peekBack.event);
        expect(peekOpen).toBe(false);
        expect(peekBack.prevented()).toBe(true);
        expect(peekBack.stopped()).toBe(true);
        expect(swallowed).toEqual(["cancel", "cancel"]);
        expect(clearTaps).toBe(2);
      },
    );

    it("guards journal-nav.ts vertical scroll & Arrow/a/d page flips against Ctrl/Meta/Alt", () => {
      const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
      const guardIdx = navSrc.indexOf(
        "if (event.ctrlKey || event.metaKey || event.altKey) return;",
      );
      const pageFlipIdx = navSrc.indexOf(
        'if (event.key === "ArrowRight" || event.key.toLowerCase()',
      );
      const notesScrollIdx = navSrc.indexOf('page === "notes" &&\n      !host.hasOpenOverlay()');
      expect(guardIdx).toBeGreaterThan(-1);
      expect(notesScrollIdx).toBeGreaterThan(guardIdx);
      expect(pageFlipIdx).toBeGreaterThan(guardIdx);
    });

    it("extracts 100% pure zero-cycle encore-checks.ts & checks-v2-view.ts with === re-exports",
      () => {
        const encoreChecksSrc = readFileSync("src/core/encore-checks.ts", "utf8");
        const encoreChecksCode = stripComments(encoreChecksSrc);
        expect(encoreChecksSrc).not.toMatch(/from\s+["']\.\/encore["']/);
        expect(encoreChecksCode).not.toMatch(
          /\b(document|window|Math\.random|Date\b|setTimeout)\b/,
        );
        expect(routeModule("/repo/src/core/encore-checks.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/encore.ts")).toBe("core-engine");
        expect(encore.applyEncoreCheckSpec).toBe(encoreChecks.applyEncoreCheckSpec);

        const ringSpec = {
          kind: "ring" as const, ticks: 70, targetTick: 40, greatWindow: 6, goodWindow: 12,
        };
        const briskRing = encoreChecks.applyEncoreCheckSpec(ringSpec, ["brisk-breeze"], false);
        expect(briskRing.kind === "ring" ? briskRing.greatWindow : 0).toBeLessThan(6);
        const gentleBrisk = encoreChecks.applyEncoreCheckSpec(ringSpec, ["brisk-breeze"], true);
        expect(gentleBrisk.kind === "ring" ? gentleBrisk.greatWindow : 0).toBeGreaterThanOrEqual(6);

        const checksV2ViewSrc = readFileSync("src/core/checks-v2-view.ts", "utf8");
        const checksV2ViewCode = stripComments(checksV2ViewSrc);
        expect(checksV2ViewSrc).not.toMatch(/from\s+["']\.\/checks-v2["']/);
        expect(checksV2ViewCode).not.toMatch(
          /\b(document|window|Math\.random|Date\b|setTimeout)\b/,
        );
        expect(routeModule("/repo/src/core/checks-v2-view.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/checks-v2.ts")).toBe("core-engine");
        expect(checksV2.viewCheckV2).toBe(checksV2View.viewCheckV2);
        expect(checksV2.checkHintV2).toBe(checksV2View.checkHintV2);
        expect(checksV2.whichOneSlotsAfter).toBe(checksV2View.whichOneSlotsAfter);
        expect(checksV2.whichOneTargetSlot).toBe(checksV2View.whichOneTargetSlot);

        const whichState = checksV2.createCheckV2(
          { kind: "which-one", showTicks: 20, shuffles: 2, swapTicks: 10, pickTicks: 60 },
          "fae",
          false,
          [1, 0, 1],
        );
        const view = checksV2View.viewCheckV2(whichState);
        expect(view.kind).toBe("which-one");
        expect(checksV2View.checkHintV2(whichState, { "which-one": "Watch the cups!" })).toBe(
          "Watch the cups!",
        );
      },
    );

    it("enforces strict line budgets, global <= 475-line src/ gate, lint & zero any/as casts",
      () => {
        expect(lineCount("src/core/encore.ts")).toBeLessThan(290);
        expect(lineCount("src/core/encore-checks.ts")).toBeLessThan(195);
        expect(lineCount("src/core/checks-v2.ts")).toBeLessThan(365);
        expect(lineCount("src/core/checks-v2-view.ts")).toBeLessThan(140);
        expect(lineCount("src/shell/overlay-gates.ts")).toBeLessThan(220);

        const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allFiles.length).toBeGreaterThanOrEqual(464);
        for (const file of allFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 475 lines (got ${lines})`).toBeLessThanOrEqual(475);
        }

        for (const file of [
          "src/shell/input-shortcuts.ts",
          "src/shell/overlay-gates.ts",
          "src/ui/journal-nav.ts",
          "src/core/encore.ts",
          "src/core/encore-checks.ts",
          "src/core/checks-v2.ts",
          "src/core/checks-v2-view.ts",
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
      },
    );
  },
);
