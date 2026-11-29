import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as battleChecks from "../../src/ui/battle-checks";
import * as battleChecksV2 from "../../src/ui/battle-checks-v2";
import * as battleChecksV2Meta from "../../src/ui/battle-checks-v2-meta";
import type {
  AccessibleActionButtonTarget,
  AccessibleClickEvent,
  AccessibleKeyEvent,
  AccessiblePointerEvent,
} from "../../src/ui/battle-checks-v2-meta";
import * as battleCommandIcons from "../../src/ui/battle-command-icons";
import * as battleCommandMenu from "../../src/ui/battle-command-menu";
import * as battleOverlays from "../../src/ui/battle-overlays";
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

type FakeButtonHarness = {
  button: AccessibleActionButtonTarget & { disabled: boolean; hidden: boolean | string };
  firePointerDown: () => { prevented: boolean; stopped: boolean };
  fireClick: (detail: number) => void;
  fireKeyDown: (key: string, repeat?: boolean) => { prevented: boolean; stopped: boolean };
};

type FakeDispatchEvent = AccessiblePointerEvent & AccessibleClickEvent & AccessibleKeyEvent;

function makeFakeButton(): FakeButtonHarness {
  const pointerListeners: ((event: FakeDispatchEvent) => void)[] = [];
  const clickListeners: ((event: FakeDispatchEvent) => void)[] = [];
  const keyListeners: ((event: FakeDispatchEvent) => void)[] = [];

  function addEventListener(
    type: "pointerdown",
    listener: (event: AccessiblePointerEvent) => void,
  ): void;
  function addEventListener(
    type: "click",
    listener: (event: AccessibleClickEvent) => void,
  ): void;
  function addEventListener(
    type: "keydown",
    listener: (event: AccessibleKeyEvent) => void,
  ): void;
  function addEventListener(
    type: "pointerdown" | "click" | "keydown",
    listener: (event: FakeDispatchEvent) => void,
  ): void {
    if (type === "pointerdown") pointerListeners.push(listener);
    else if (type === "click") clickListeners.push(listener);
    else keyListeners.push(listener);
  }

  const button: AccessibleActionButtonTarget & { disabled: boolean; hidden: boolean | string } = {
    disabled: false,
    hidden: false,
    addEventListener,
  };

  return {
    button,
    firePointerDown: () => {
      let prevented = false;
      let stopped = false;
      const event: FakeDispatchEvent = {
        detail: 1,
        key: "",
        repeat: false,
        preventDefault: () => { prevented = true; },
        stopPropagation: () => { stopped = true; },
      };
      for (const listener of pointerListeners) listener(event);
      return { prevented, stopped };
    },
    fireClick: (detail: number) => {
      const event: FakeDispatchEvent = {
        detail,
        key: "",
        repeat: false,
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
      };
      for (const listener of clickListeners) listener(event);
    },
    fireKeyDown: (key: string, repeat = false) => {
      let prevented = false;
      let stopped = false;
      const event: FakeDispatchEvent = {
        detail: 0,
        key,
        repeat,
        preventDefault: () => { prevented = true; },
        stopPropagation: () => { stopped = true; },
      };
      for (const listener of keyListeners) listener(event);
      return { prevented, stopped };
    },
  };
}

describe(
  "Milestone 386: 100% WCAG 2.1.1 Battle Check Parity & <= 475-Line src/ui/ Gate (E19CY)",
  () => {
    it("enforces bindAccessibleActionButton runtime contract across pointer, VO, & keyboard",
      () => {
      const harness = makeFakeButton();
      let activations = 0;
      battleChecksV2Meta.bindAccessibleActionButton(harness.button, () => {
        activations += 1;
      });

      // 1. pointerdown fires once, calls preventDefault, does NOT stopPropagation by default.
      const pd = harness.firePointerDown();
      expect(pd).toEqual({ prevented: true, stopped: false });
      expect(activations).toBe(1);

      // 2. Mouse click (detail === 1 / 2) does NOT double-fire after pointerdown.
      harness.fireClick(1);
      harness.fireClick(2);
      expect(activations).toBe(1);

      // 3. VoiceOver / Switch Control click (detail === 0) fires cleanly.
      harness.fireClick(0);
      expect(activations).toBe(2);

      // 4. Keyboard Enter & Space fire once with preventDefault + stopPropagation; repeat ignored.
      expect(harness.fireKeyDown("Enter")).toEqual({ prevented: true, stopped: true });
      expect(activations).toBe(3);
      expect(harness.fireKeyDown(" ")).toEqual({ prevented: true, stopped: true });
      expect(activations).toBe(4);
      expect(harness.fireKeyDown("Enter", true)).toEqual({ prevented: false, stopped: false });
      expect(harness.fireKeyDown("ArrowRight")).toEqual({ prevented: false, stopped: false });
      expect(activations).toBe(4);

      // 5. Disabled or hidden buttons ignore every event.
      harness.button.disabled = true;
      expect(harness.firePointerDown()).toEqual({ prevented: false, stopped: false });
      harness.fireClick(0);
      expect(harness.fireKeyDown("Enter")).toEqual({ prevented: false, stopped: false });
      expect(harness.fireKeyDown(" ")).toEqual({ prevented: false, stopped: false });
      expect(activations).toBe(4);

      harness.button.disabled = false;
      harness.button.hidden = true;
      expect(harness.firePointerDown()).toEqual({ prevented: false, stopped: false });
      harness.fireClick(0);
      expect(harness.fireKeyDown("Enter")).toEqual({ prevented: false, stopped: false });
      expect(activations).toBe(4);

      harness.button.hidden = "until-found";
      harness.fireClick(0);
      expect(activations).toBe(4);

      // 6. stopPropagation option propagates cleanly on pointerdown.
      const stopHarness = makeFakeButton();
      let stopHits = 0;
      battleChecksV2Meta.bindAccessibleActionButton(
        stopHarness.button,
        () => { stopHits += 1; },
        { stopPropagation: true },
      );
      expect(stopHarness.firePointerDown()).toEqual({ prevented: true, stopped: true });
      expect(stopHits).toBe(1);
    });

    it("enforces 100% repo-wide WCAG 2.1.1 button-activation parity across checks & minigames",
      () => {
        const checksV2Src = readFileSync("src/ui/battle-checks-v2.ts", "utf8");
        const checksSrc = readFileSync("src/ui/battle-checks.ts", "utf8");

        // All 4 v2 button families + echo chimes use bindAccessibleActionButton (no raw button pd).
        expect(checksV2Src.match(/bindAccessibleActionButton\(/g)?.length ?? 0).toBe(4);
        expect(checksV2Src).toContain("{ stopPropagation: true }");
        expect(checksV2Src).not.toMatch(/\b(?:button|snagBtn)\.addEventListener\("pointerdown"/);
        expect(checksSrc.match(/bindAccessibleActionButton\(/g)?.length ?? 0).toBe(1);
        expect(checksSrc).not.toMatch(/\bbutton\.addEventListener\("pointerdown"/);

        // Minigame buttons (fish, taco, mole) maintain pointerdown + detail===0 click + keydown.
        for (const file of ["src/ui/fish.ts", "src/ui/taco.ts", "src/ui/mole.ts"]) {
          const src = readFileSync(file, "utf8");
          expect(src, `${file} pointerdown`).toContain('addEventListener("pointerdown"');
          expect(src, `${file} VoiceOver click detail===0`).toContain("event.detail === 0");
          expect(src, `${file} keyboard Enter/Space`).toContain('addEventListener("keydown"');
        }
      },
    );

    it("enforces === re-exports, zero cycles, ui-overlays routing, & <= 475-line src/ui/ gate",
      () => {
        // 1. Reference-identical re-exports: battle-checks-v2-meta -> battle-checks-v2 -> checks.
        expect(battleChecksV2.bindAccessibleActionButton).toBe(
          battleChecksV2Meta.bindAccessibleActionButton,
        );
        expect(battleChecksV2.WHACK_SLOT_META).toBe(battleChecksV2Meta.WHACK_SLOT_META);
        expect(battleChecksV2.SPIN_PETALS).toBe(battleChecksV2Meta.SPIN_PETALS);
        expect(battleChecksV2.whackKeyCap).toBe(battleChecksV2Meta.whackKeyCap);
        expect(battleChecksV2.spinSnagButtonLabel).toBe(battleChecksV2Meta.spinSnagButtonLabel);
        expect(battleChecksV2.whichOnePhaseLabel).toBe(battleChecksV2Meta.whichOnePhaseLabel);
        expect(battleChecks.bindAccessibleActionButton).toBe(
          battleChecksV2Meta.bindAccessibleActionButton,
        );
        expect(battleChecks.whackKeyCap).toBe(battleChecksV2Meta.whackKeyCap);
        expect(battleChecks.spinSnagButtonLabel).toBe(battleChecksV2Meta.spinSnagButtonLabel);

        // 2. Reference-identical re-exports: battle-command-icons -> command-menu -> overlays.
        expect(battleCommandMenu.drawFeeling).toBe(battleCommandIcons.drawFeeling);
        expect(battleCommandMenu.battleCommandPreview).toBe(
          battleCommandIcons.battleCommandPreview,
        );
        expect(battleCommandMenu.allyTargetPortraitExpression).toBe(
          battleCommandIcons.allyTargetPortraitExpression,
        );
        expect(battleCommandMenu.formatAllyTargetLabel).toBe(
          battleCommandIcons.formatAllyTargetLabel,
        );
        expect(battleOverlays.battleCommandPreview).toBe(battleCommandIcons.battleCommandPreview);

        // 3. Zero circular imports & ui-overlays Vite chunk routing.
        const v2MetaSrc = readFileSync("src/ui/battle-checks-v2-meta.ts", "utf8");
        expect(v2MetaSrc).not.toMatch(/from\s+["']\.\/battle-checks-v2["']/);
        expect(v2MetaSrc).not.toMatch(/from\s+["']\.\/battle-checks["']/);
        expect(routeModule("/repo/src/ui/battle-checks-v2-meta.ts")).toBe("ui-overlays");

        const cmdIconsSrc = readFileSync("src/ui/battle-command-icons.ts", "utf8");
        expect(cmdIconsSrc).not.toMatch(/from\s+["']\.\/battle-command-menu["']/);
        expect(cmdIconsSrc).not.toMatch(/<text\b/i);
        expect(routeModule("/repo/src/ui/battle-command-icons.ts")).toBe("ui-overlays");

        // 4. Individual strict line budgets.
        expect(lineCount("src/ui/battle-checks-v2-meta.ts")).toBeLessThan(180);
        expect(lineCount("src/ui/battle-checks-v2.ts")).toBeLessThan(340);
        expect(lineCount("src/ui/battle-checks.ts")).toBeLessThan(340);
        expect(lineCount("src/ui/battle-command-icons.ts")).toBeLessThan(190);
        expect(lineCount("src/ui/battle-command-menu.ts")).toBeLessThan(350);

        // 5. Permanent <= 475-line src/ui/ gate (and core <= 475, render <= 475, all <= 500).
        for (const file of listTsFiles("src/ui")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 475 lines (got ${lines})`).toBeLessThanOrEqual(475);
        }
        for (const file of listTsFiles("src/core").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 475 lines (got ${lines})`).toBeLessThanOrEqual(475);
        }
        for (const file of listTsFiles("src/render")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 475 lines (got ${lines})`).toBeLessThanOrEqual(475);
        }
        for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
        }

        // 6. Zero any / non-const as casts & <= 100-col lint across all touched/new modules.
        const touched = [
          "src/ui/battle-checks-v2-meta.ts",
          "src/ui/battle-checks-v2.ts",
          "src/ui/battle-checks.ts",
          "src/ui/battle-command-icons.ts",
          "src/ui/battle-command-menu.ts",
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
      },
    );
  },
);
