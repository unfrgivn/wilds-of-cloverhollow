import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, startBattle, type Battle } from "../../src/core";
import * as navSignposts from "../../src/render/nav-signposts";
import * as overworldVfxGlints from "../../src/render/overworld-vfx-glints";
import * as overworldVfxMath from "../../src/render/overworld-vfx-math";
import {
  canBattleDigitPick,
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
  type ShortcutKeyEvent,
} from "../../src/shell/input-shortcuts";
import * as overlayGates from "../../src/shell/overlay-gates";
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

function makeGamepadStub(): ShortcutGamepadSource {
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

function makeKeyEvent(
  code: string,
  overrides?: Partial<Omit<ShortcutKeyEvent, "code" | "preventDefault" | "stopPropagation">>,
): { event: ShortcutKeyEvent; prevented: () => boolean; stopped: () => boolean } {
  let didPrevent = false;
  let didStop = false;
  return {
    event: {
      code,
      repeat: overrides?.repeat ?? false,
      target: overrides?.target ?? null,
      key: overrides?.key,
      shiftKey: overrides?.shiftKey,
      ctrlKey: overrides?.ctrlKey,
      metaKey: overrides?.metaKey,
      altKey: overrides?.altKey,
      preventDefault: () => {
        didPrevent = true;
      },
      stopPropagation: () => {
        didStop = true;
      },
    },
    prevented: () => didPrevent,
    stopped: () => didStop,
  };
}

describe("Milestone 348: Battle Digit1-Digit6 Picking & Zero-Cycle Render Splits (E19CA)", () => {
  it("gates canBattleDigitPick across all 4 battle menus and blocks overlays/peek", () => {
    expect(canBattleDigitPick).toBe(overlayGates.canBattleDigitPick);

    const { world, fixtures } = loadContent();
    const plaza = fixtures.plaza;
    const frog = world.critters["fountain-frog"];
    if (plaza === undefined || frog === undefined) throw new Error("Missing plaza or frog");
    const base = createState(world, plaza);
    const battle: Battle = { ...startBattle(world, base, frog), phase: "command" };

    const makeCtx = (
      patch?: Partial<OverlayGateContext>,
      battlePatch?: Partial<Battle> | null,
    ): OverlayGateContext => ({
      titleMode: null,
      qaMenuOpen: false,
      qaConsoleOpen: false,
      qaBlocked: false,
      photoMode: false,
      shrineOpen: false,
      decorPickerOpen: false,
      discoveryOpen: false,
      ...patch,
      state: {
        ...base,
        ...(patch?.state ?? {}),
        battle: battlePatch === null ? null : { ...battle, ...(battlePatch ?? {}) },
      },
    });

    // Allowed during command phase across all 4 menus (Commands, Skills, Treats, Ally Target Tray).
    expect(canBattleDigitPick(makeCtx(), false)).toBe(true);
    expect(canBattleDigitPick(makeCtx({}, { skillMenu: true, skillSelected: 0 }), false)).toBe(
      true,
    );
    expect(canBattleDigitPick(makeCtx({}, { treatMenu: true, treatSelected: 0 }), false)).toBe(
      true,
    );
    expect(
      canBattleDigitPick(makeCtx({}, { allyTarget: { action: "recover", selected: 0 } }), false),
    ).toBe(true);

    // Blocked when Battle Field Guide Peek, non-command phase, or any modal/overlay is open.
    expect(canBattleDigitPick(makeCtx(), true)).toBe(false);
    expect(canBattleDigitPick(makeCtx({}, null), false)).toBe(false);
    expect(canBattleDigitPick(makeCtx({}, { phase: "intro" }), false)).toBe(false);
    expect(canBattleDigitPick(makeCtx({}, { phase: "result" }), false)).toBe(false);
    expect(canBattleDigitPick(makeCtx({}, { phase: "check" }), false)).toBe(false);
    expect(canBattleDigitPick(makeCtx({ state: { ...base, journalOpen: true } }), false)).toBe(
      false,
    );
    expect(canBattleDigitPick(makeCtx({ titleMode: "continue" }), false)).toBe(false);
    expect(canBattleDigitPick(makeCtx({ qaMenuOpen: true }), false)).toBe(false);
    expect(canBattleDigitPick(makeCtx({ qaConsoleOpen: true }), false)).toBe(false);
    expect(canBattleDigitPick(makeCtx({ qaBlocked: true }), false)).toBe(false);
    expect(canBattleDigitPick(makeCtx({ photoMode: true }), false)).toBe(false);
    expect(canBattleDigitPick(makeCtx({ shrineOpen: true }), false)).toBe(false);
    expect(canBattleDigitPick(makeCtx({ decorPickerOpen: true }), false)).toBe(false);
    expect(canBattleDigitPick(makeCtx({ discoveryOpen: true }), false)).toBe(false);
  });

  it("dispatches unmodified Digit1-Digit6 to pickBattleMenuByIndex and ignores guards", () => {
    const { world, fixtures } = loadContent();
    const plaza = fixtures.plaza;
    const frog = world.critters["fountain-frog"];
    if (plaza === undefined || frog === undefined) throw new Error("Missing plaza or frog");
    const base = createState(world, plaza);
    const battle: Battle = { ...startBattle(world, base, frog), phase: "command" };

    let peekOpen = false;
    let invalidations = 0;
    const picked: number[] = [];
    let allowPick = true;

    const shortcuts = createInputShortcuts({
      getContext: () => ({
        state: { ...base, battle },
        titleMode: null,
        qaMenuOpen: false,
        qaConsoleOpen: false,
        qaBlocked: false,
        photoMode: false,
        shrineOpen: false,
        decorPickerOpen: false,
        discoveryOpen: false,
      }),
      getBattlePeekOpen: () => peekOpen,
      setBattlePeek: (open) => {
        peekOpen = open;
      },
      pickBattleMenuByIndex: (index) => {
        if (!allowPick) return false;
        picked.push(index);
        return true;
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
      gamepad: makeGamepadStub(),
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => {
        invalidations += 1;
      },
    });

    // Unmodified Digit1..Digit6 map cleanly to indices 0..5.
    for (let digit = 1; digit <= 6; digit += 1) {
      const k = makeKeyEvent(`Digit${digit}`, { key: String(digit) });
      shortcuts.handleKeydown(k.event);
      expect(k.prevented()).toBe(true);
      expect(k.stopped()).toBe(true);
    }
    expect(picked).toEqual([0, 1, 2, 3, 4, 5]);
    expect(invalidations).toBe(6);

    // Digit7, Shift+Digit1, repeat, and Peek-open states must NOT fire.
    for (const bad of [
      makeKeyEvent("Digit7", { key: "7" }),
      makeKeyEvent("Digit1", { key: "!", shiftKey: true }),
      makeKeyEvent("Digit2", { key: "2", ctrlKey: true }),
      makeKeyEvent("Digit3", { key: "3", metaKey: true }),
      makeKeyEvent("Digit4", { key: "4", altKey: true }),
      makeKeyEvent("Digit1", { key: "1", repeat: true }),
    ]) {
      shortcuts.handleKeydown(bad.event);
      expect(bad.prevented()).toBe(false);
    }
    expect(picked).toEqual([0, 1, 2, 3, 4, 5]);

    peekOpen = true;
    const whilePeek = makeKeyEvent("Digit1", { key: "1" });
    shortcuts.handleKeydown(whilePeek.event);
    expect(whilePeek.prevented()).toBe(false);
    expect(picked).toEqual([0, 1, 2, 3, 4, 5]);

    // When pickBattleMenuByIndex returns false (disabled/out-of-range), do not swallow.
    peekOpen = false;
    allowPick = false;
    const miss = makeKeyEvent("Digit6", { key: "6" });
    shortcuts.handleKeydown(miss.event);
    expect(miss.prevented()).toBe(false);
    expect(invalidations).toBe(6);
  });

  it("preserves === re-exports, zero cycles, Pixi purity, routing, & strict line gates", () => {
    // Reference-identical re-exports: overworld-vfx-glints.ts -> overworld-vfx-math.ts.
    expect(overworldVfxMath.computeBackdropTransform).toBe(
      overworldVfxGlints.computeBackdropTransform,
    );
    expect(overworldVfxMath.computeLanternBlend).toBe(overworldVfxGlints.computeLanternBlend);
    expect(overworldVfxMath.computeGlowTransform).toBe(overworldVfxGlints.computeGlowTransform);
    expect(overworldVfxMath.evaluateStarGemGlints).toBe(overworldVfxGlints.evaluateStarGemGlints);
    expect(overworldVfxMath.computeOverworldEmoteInputs).toBe(
      overworldVfxGlints.computeOverworldEmoteInputs,
    );

    // Pure helper sanity checks on extracted modules.
    expect(overworldVfxGlints.computeLanternBlend(0, 10, 11, true, false)).toBeCloseTo(0.12, 6);
    expect(navSignposts.arrowBoardPoints(30, 10, 11, true)).toEqual([
      -30, 0, -19, -10, 30, -10, 30, 10, -19, 10,
    ]);
    expect(navSignposts.arrowBoardPoints(30, 10, 11, false)).toEqual([
      -30, -10, 19, -10, 30, 0, 19, 10, -30, 10,
    ]);

    // Zero circular imports & Pixi-free purity on overworld-vfx-glints.ts.
    const glintsSrc = readFileSync("src/render/overworld-vfx-glints.ts", "utf8");
    expect(glintsSrc).not.toContain("pixi.js");
    expect(glintsSrc).not.toMatch(/from\s+["']\.\/overworld-vfx-math["']/);

    const signpostsSrc = readFileSync("src/render/nav-signposts.ts", "utf8");
    expect(signpostsSrc).not.toMatch(/from\s+["']\.\/nav-overlay["']/);

    // Vite chunk routing into render-engine.
    expect(routeModule("/repo/src/render/overworld-vfx-glints.ts")).toBe("render-engine");
    expect(routeModule("/repo/src/render/nav-signposts.ts")).toBe("render-engine");

    // Strict line budgets for all Milestone 348 split & touched modules.
    expect(lineCount("src/render/overworld-vfx-math.ts")).toBeLessThan(340);
    expect(lineCount("src/render/overworld-vfx-glints.ts")).toBeLessThan(240);
    expect(lineCount("src/render/nav-overlay.ts")).toBeLessThan(310);
    expect(lineCount("src/render/nav-signposts.ts")).toBeLessThan(270);
    expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(510);
    expect(lineCount("src/main.ts")).toBeLessThan(555);

    // Global < 560-line non-types.ts src/ gate & < 530-line src/ui/ gate.
    for (const file of listTsFiles("src/ui")) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay strictly < 530 lines (got ${lines})`).toBeLessThan(530);
    }
    for (const file of listTsFiles("src")) {
      if (file === "src/core/types.ts") continue;
      const lines = lineCount(file);
      expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
    }
  });
});
