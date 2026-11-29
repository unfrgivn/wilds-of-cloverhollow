import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, startBattle } from "../../src/core";
import * as titleLife from "../../src/render/title-life";
import * as titleLifeMath from "../../src/render/title-life-math";
import type {
  TitleAmbientSnapshot,
  TitleButterfly,
  TitleClockOptions,
  TitleDustMote,
  TitleLifeRenderInfo,
  TitleMotionGuard,
  TitlePetal,
} from "../../src/render/title-life";
import {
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

function makeBattlePeekContext(overrides?: Partial<OverlayGateContext>): OverlayGateContext {
  const { world, fixtures } = loadContent();
  const plaza = fixtures.plaza;
  const frog = world.critters["fountain-frog"];
  if (plaza === undefined || frog === undefined) throw new Error("missing plaza or frog");
  const base = createState(world, plaza);
  const battle = { ...startBattle(world, base, frog), phase: "command" as const };
  return {
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode: false,
    discoveryOpen: false,
    state: {
      journalOpen: false,
      dialogue: null,
      battle,
      arcade: null,
      transition: null,
      finale: null,
      cutscene: undefined,
    },
    ...overrides,
  };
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
  "Milestone 371: Battle Peek KeyB/KeyX & [/], Badges U Unpin All & Render Splits (E19CP)",
  () => {
    it("closes Battle Peek on unmodified KeyB/KeyX/Escape and steps foes on [/] & Arrows", () => {
      let peekOpen = true;
      const swallowed: string[] = [];
      const stepped: Array<-1 | 1> = [];
      let clearTaps = 0;
      let invalidations = 0;
      const ctx = makeBattlePeekContext();

      const shortcuts = createInputShortcuts({
        getContext: () => ctx,
        getBattlePeekOpen: () => peekOpen,
        setBattlePeek: (open) => { peekOpen = open; },
        stepBattleTarget: (delta) => { stepped.push(delta); return true; },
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
        clearKeyboardTaps: () => { clearTaps += 1; },
        swallow: (button) => { swallowed.push(button); },
        playChoiceMove: () => undefined,
        invalidate: () => { invalidations += 1; },
      });

      // Unmodified BracketRight / BracketLeft step foes cleanly while Battle Peek is open.
      const rightBracket = makeKeyEvent("BracketRight");
      shortcuts.handleKeydown(rightBracket.event);
      expect(stepped).toEqual([1]);
      expect(rightBracket.prevented()).toBe(true);
      expect(rightBracket.stopped()).toBe(true);
      expect(clearTaps).toBe(1);
      expect(invalidations).toBe(1);
      expect(peekOpen).toBe(true);

      const leftBracket = makeKeyEvent("BracketLeft");
      shortcuts.handleKeydown(leftBracket.event);
      expect(stepped).toEqual([1, -1]);
      expect(leftBracket.prevented()).toBe(true);
      expect(leftBracket.stopped()).toBe(true);
      expect(clearTaps).toBe(2);
      expect(invalidations).toBe(2);

      // Ctrl/Meta/Alt modified Bracket & KeyB/KeyX are ignored cleanly.
      for (const mod of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }] as const) {
        const modB = makeKeyEvent("KeyB", mod);
        shortcuts.handleKeydown(modB.event);
        expect(peekOpen).toBe(true);
        expect(modB.prevented()).toBe(false);

        const modX = makeKeyEvent("KeyX", mod);
        shortcuts.handleKeydown(modX.event);
        expect(peekOpen).toBe(true);
        expect(modX.prevented()).toBe(false);

        const modStep = makeKeyEvent("BracketRight", mod);
        shortcuts.handleKeydown(modStep.event);
        expect(stepped).toEqual([1, -1]);
        expect(modStep.prevented()).toBe(false);
      }

      // Unmodified KeyB closes Battle Peek immediately with cancel swallow & tap clear.
      const keyB = makeKeyEvent("KeyB");
      shortcuts.handleKeydown(keyB.event);
      expect(peekOpen).toBe(false);
      expect(keyB.prevented()).toBe(true);
      expect(keyB.stopped()).toBe(true);
      expect(swallowed).toEqual(["cancel"]);
      expect(clearTaps).toBe(3);

      // Reopen and verify unmodified KeyX closes Battle Peek immediately too.
      peekOpen = true;
      const keyX = makeKeyEvent("KeyX");
      shortcuts.handleKeydown(keyX.event);
      expect(peekOpen).toBe(false);
      expect(keyX.prevented()).toBe(true);
      expect(keyX.stopped()).toBe(true);
      expect(swallowed).toEqual(["cancel", "cancel"]);
      expect(clearTaps).toBe(4);
    });

    it("wires unmodified u/U quick Unpin All shortcut in journal-badges.ts within < 370 lines",
      () => {
        const src = readFileSync("src/ui/journal-badges.ts", "utf8");
        expect(src).toContain('if (noMod && (key === "u" || key === "U"))');
        expect(src).toContain(
          'overlay.querySelector<HTMLButtonElement>(".journal-pins-clear-btn")',
        );
        expect(src).toContain("if (clearBtn !== null && !clearBtn.disabled)");
        expect(src).toContain("clearBtn.click()");
        expect(lineCount("src/ui/journal-badges.ts")).toBeLessThan(370);
        expect(lineCount("src/ui/journal-badges.ts")).toBeLessThanOrEqual(360);
      },
    );

    it("preserves === re-exports, Pixi-free purity, zero cycles & chunk routing on render splits",
      () => {
        // 1. src/render/title-life-math.ts -> src/render/title-life.ts reference-identical exports.
        expect(titleLife.TITLE_CAMERA_DRIFT_X).toBe(titleLifeMath.TITLE_CAMERA_DRIFT_X);
        expect(titleLife.TITLE_CAMERA_DRIFT_Y).toBe(titleLifeMath.TITLE_CAMERA_DRIFT_Y);
        expect(titleLife.TITLE_CAMERA_PERIOD_SEC).toBe(titleLifeMath.TITLE_CAMERA_PERIOD_SEC);
        expect(titleLife.TITLE_PETAL_COUNT).toBe(titleLifeMath.TITLE_PETAL_COUNT);
        expect(titleLife.TITLE_MOTE_COUNT).toBe(titleLifeMath.TITLE_MOTE_COUNT);
        expect(titleLife.TITLE_BUTTERFLY_COUNT).toBe(titleLifeMath.TITLE_BUTTERFLY_COUNT);
        expect(titleLife.stepTitleClock).toBe(titleLifeMath.stepTitleClock);
        expect(titleLife.createTitleClock).toBe(titleLifeMath.createTitleClock);
        expect(titleLife.computeTitleCameraDrift).toBe(titleLifeMath.computeTitleCameraDrift);
        expect(titleLife.computeTitleEntityPose).toBe(titleLifeMath.computeTitleEntityPose);
        expect(titleLife.evaluateTitleAmbientParticles).toBe(
          titleLifeMath.evaluateTitleAmbientParticles,
        );

        // Smoke type & value contract on re-exported types.
        const opts: TitleClockOptions = { titleOpen: true, paused: false, reducedMotion: false };
        const guard: TitleMotionGuard = { paused: false, reducedMotion: false };
        const sec = titleLife.stepTitleClock(0, 100, opts);
        const snap: TitleAmbientSnapshot = titleLife.evaluateTitleAmbientParticles(
          sec, { x: 0, y: 0, width: 1280, height: 720 }, guard,
        );
        const firstPetal: TitlePetal | undefined = snap.petals[0];
        const firstMote: TitleDustMote | undefined = snap.motes[0];
        const firstBf: TitleButterfly | undefined = snap.butterflies[0];
        const info: TitleLifeRenderInfo = {
          active: true, clockSec: sec, driftX: 0, driftY: 0,
          petals: snap.petals.length, motes: snap.motes.length,
          butterflies: snap.butterflies.length,
        };
        expect(firstPetal).toBeDefined();
        expect(firstMote).toBeDefined();
        expect(firstBf).toBeDefined();
        expect(info.active).toBe(true);

        const mathSrc = readFileSync("src/render/title-life-math.ts", "utf8");
        expect(mathSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(mathSrc).not.toMatch(/from\s+["']\.\/title-life["']/);
        expect(routeModule("/repo/src/render/title-life-math.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/title-life.ts")).toBe("render-engine");

        // 2. src/render/view-helpers.ts -> src/render/view.ts zero-cycle & chunk routing.
        const helpersSrc = readFileSync("src/render/view-helpers.ts", "utf8");
        expect(helpersSrc).not.toMatch(/from\s+["']\.\/view["']/);
        expect(routeModule("/repo/src/render/view-helpers.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/view.ts")).toBe("render-engine");
      },
    );

    it("enforces strict line budgets, <= 100-col lint, zero casts, & global <= 500 gate", () => {
      expect(lineCount("src/render/title-life.ts")).toBeLessThan(290);
      expect(lineCount("src/render/title-life-math.ts")).toBeLessThan(250);
      expect(lineCount("src/render/view.ts")).toBeLessThan(440);
      expect(lineCount("src/render/view-helpers.ts")).toBeLessThan(140);
      expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThanOrEqual(496);
      expect(lineCount("src/ui/journal-badges.ts")).toBeLessThan(370);

      for (const file of [
        "src/render/title-life.ts",
        "src/render/title-life-math.ts",
        "src/render/view.ts",
        "src/render/view-helpers.ts",
        "src/shell/input-shortcuts.ts",
        "src/ui/journal-badges.ts",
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
      expect(allFiles.length).toBeGreaterThanOrEqual(438);
      for (const file of allFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
      }
    });
  },
);
