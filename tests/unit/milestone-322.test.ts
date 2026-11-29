import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as core from "../../src/core";
import * as playground from "../../src/core/playground";
import * as playgroundTypes from "../../src/core/playground-types";
import * as sim from "../../src/core/sim";
import * as simDialogue from "../../src/core/sim-dialogue";
import { getPostcardFrame, setPostcardFrame } from "../../src/platform/postcard-frames";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutGamepadSource,
} from "../../src/shell/input-shortcuts";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listAllTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listAllTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function makeCreditsContext(overrides?: Partial<OverlayGateContext>): OverlayGateContext {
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
      battle: null,
      arcade: null,
      transition: null,
      finale: "credits",
      cutscene: undefined,
    },
    ...overrides,
  };
}

describe(
  "Milestone 322: Credits Gamepad LB/RB Frames & Global <=700-Line src/ Gate",
  () => {
    it("cycles stationery frames on Credits via Gamepad RB/LB with foley & invalidation", () => {
      setPostcardFrame("classic");
      let nextBumper: -1 | 0 | 1 = 0;
      let clearTapCalls = 0;
      let choiceMoveCalls = 0;
      let invalidateCalls = 0;
      let ctx = makeCreditsContext();

      const gamepad: ShortcutGamepadSource = {
        poll: () => [],
        consumeActivity: () => false,
        consumePhotoAction: () => null,
        consumeBumperStep: () => {
          const step = nextBumper;
          nextBumper = 0;
          return step;
        },
        consumeNavStep: () => null,
        consumeConfirmEdge: () => false,
        rightStickY: () => 0,
        clearTaps: () => {
          clearTapCalls += 1;
        },
      };

      const shortcuts = createInputShortcuts({
        getContext: () => ctx,
        getBattlePeekOpen: () => false,
        setBattlePeek: () => undefined,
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
        gamepad,
        clearKeyboardTaps: () => undefined,
        swallow: () => undefined,
        playChoiceMove: () => {
          choiceMoveCalls += 1;
        },
        invalidate: () => {
          invalidateCalls += 1;
        },
      });

      // RB (+1): classic -> meadow
      nextBumper = 1;
      shortcuts.pollGamepad();
      expect(getPostcardFrame()).toBe("meadow");
      expect(clearTapCalls).toBe(1);
      expect(choiceMoveCalls).toBe(1);
      expect(invalidateCalls).toBe(1);

      // RB (+1): meadow -> starlight
      nextBumper = 1;
      shortcuts.pollGamepad();
      expect(getPostcardFrame()).toBe("starlight");
      expect(choiceMoveCalls).toBe(2);
      expect(invalidateCalls).toBe(2);

      // LB (-1): starlight -> meadow -> classic
      nextBumper = -1;
      shortcuts.pollGamepad();
      expect(getPostcardFrame()).toBe("meadow");
      nextBumper = -1;
      shortcuts.pollGamepad();
      expect(getPostcardFrame()).toBe("classic");
      expect(clearTapCalls).toBe(4);
      expect(choiceMoveCalls).toBe(4);
      expect(invalidateCalls).toBe(4);

      // Guard: QA menu open suppresses Credits bumper cycling cleanly.
      ctx = makeCreditsContext({ qaMenuOpen: true });
      nextBumper = 1;
      shortcuts.pollGamepad();
      expect(getPostcardFrame()).toBe("classic");
      expect(choiceMoveCalls).toBe(4);
      setPostcardFrame("classic");
    });

    it("preserves zero-cycle identical re-exports for sim-dialogue & playground-types", () => {
      const simDialogueSrc = readFileSync("src/core/sim-dialogue.ts", "utf8");
      expect(simDialogueSrc).not.toMatch(/from\s+["']\.\/sim["']/);

      const playgroundTypesSrc = readFileSync("src/core/playground-types.ts", "utf8");
      expect(playgroundTypesSrc).not.toMatch(/from\s+["']\.\/playground["']/);

      const chromeMountSrc = readFileSync("src/shell/chrome-mount.ts", "utf8");
      expect(chromeMountSrc).not.toMatch(/from\s+["']\.\.\/main["']/);

      expect(sim.FLUTE_KNOT).toBe(simDialogue.FLUTE_KNOT);
      expect(sim.respawnAtSafeSpot).toBe(simDialogue.respawnAtSafeSpot);
      expect(sim.startDialogue).toBe(simDialogue.startDialogue);
      expect(core.FLUTE_KNOT).toBe(simDialogue.FLUTE_KNOT);
      expect(core.respawnAtSafeSpot).toBe(simDialogue.respawnAtSafeSpot);
      expect(core.startDialogue).toBe(simDialogue.startDialogue);

      expect(playground.DEFAULT_PLAYGROUND_RANGE).toBe(playgroundTypes.DEFAULT_PLAYGROUND_RANGE);
      expect(playground.SWING_PERIOD).toBe(playgroundTypes.SWING_PERIOD);
      expect(playground.SLIDE_DURATION).toBe(playgroundTypes.SLIDE_DURATION);
      expect(playground.SEESAW_PERIOD).toBe(playgroundTypes.SEESAW_PERIOD);
      expect(playground.SANDBOX_DIG_DURATION).toBe(playgroundTypes.SANDBOX_DIG_DURATION);
      expect(playground.BINOCULARS_SWEEP_TICKS).toBe(playgroundTypes.BINOCULARS_SWEEP_TICKS);
      expect(playground.SANDBOX_TREASURES).toBe(playgroundTypes.SANDBOX_TREASURES);
      expect(playground.isInteractivePlaygroundKind).toBe(
        playgroundTypes.isInteractivePlaygroundKind,
      );
      expect(playground.playgroundPromptLabel).toBe(playgroundTypes.playgroundPromptLabel);
      expect(core.SANDBOX_TREASURES).toBe(playgroundTypes.SANDBOX_TREASURES);
      expect(core.isInteractivePlaygroundKind).toBe(playgroundTypes.isInteractivePlaygroundKind);
    });

    it("enforces global <= 700-line ceiling across every non-types.ts file in src/", () => {
      expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(510);
      expect(lineCount("src/core/sim.ts")).toBeLessThan(480);
      expect(lineCount("src/core/sim-dialogue.ts")).toBeLessThan(360);
      expect(lineCount("src/core/playground.ts")).toBeLessThan(620);
      expect(lineCount("src/core/playground-types.ts")).toBeLessThan(180);
      expect(lineCount("src/shell/chrome-mount.ts")).toBeLessThan(110);
      expect(lineCount("src/main.ts")).toBeLessThanOrEqual(700);

      const allSrcTs = listAllTsFiles("src");
      expect(allSrcTs.length).toBeGreaterThan(100);

      for (const file of allSrcTs) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(
          lines,
          `${file} must stay <= 700 lines (got ${lines})`,
        ).toBeLessThanOrEqual(700);
      }
    });
  },
);
