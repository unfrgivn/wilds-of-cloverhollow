import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  getPostcardFrame, POSTCARD_FRAME_IDS, setPostcardFrame, type PostcardFrameId,
} from "../../src/platform/postcard-album";
import {
  createInputShortcuts, photoKeyAction, type OverlayGateContext, type ShortcutKeyEvent,
} from "../../src/shell/input-shortcuts";
import * as photoActions from "../../src/shell/photo-actions";
import * as shellBindings from "../../src/shell/shell-bindings";
import { optionsTrackStep } from "../../src/ui/journal-nav";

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

function makeKeyEvent(
  code: string,
  extra: Partial<ShortcutKeyEvent> = {},
): ShortcutKeyEvent & { prevented: boolean; stopped: boolean } {
  const event = {
    code,
    repeat: false,
    target: null,
    prevented: false,
    stopped: false,
    preventDefault: () => { event.prevented = true; },
    stopPropagation: () => { event.stopped = true; },
    ...extra,
  };
  return event;
}

function makeOverworldContext(photoMode: boolean): OverlayGateContext {
  return {
    state: {
      area: "plaza",
      dialogue: null,
      battle: null,
      arcade: null,
      journalOpen: false,
      transition: null,
      finale: null,
      cutscene: undefined,
    },
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode,
  };
}

function makeStubJournal() {
  return {
    hasOpenOverlay: () => false,
    dismissOverlay: () => false,
    stepOverlay: () => false,
    stepPage: () => undefined,
    scrollActivePage: () => false,
    navigateFocus: () => false,
    activateFocused: () => false,
  };
}

function makeStubGamepad() {
  return {
    poll: () => [],
    consumeActivity: () => false,
    consumePhotoAction: () => null,
    consumeBumperStep: () => 0 as const,
    consumeNavStep: () => null,
    consumeConfirmEdge: () => false,
    rightStickY: () => 0,
    clearTaps: () => undefined,
  };
}

describe(
  "Milestone 357: Photo Digit1-4/[/]/KeyB, OPTIONS Music Box Keys & photo-actions Split (E19CF)",
  () => {
    it("maps KeyB to exit, Digit1-4 to frames, and [/] to sky stepping strictly in Photo Mode",
      () => {
        expect(photoKeyAction("KeyB")).toBe("exit");
        expect(photoKeyAction("Escape")).toBe("exit");
        expect(photoKeyAction("KeyP")).toBe("toggle");
        expect(photoKeyAction("KeyW")).toBe("weather");
        expect(photoKeyAction("KeyG")).toBe("grid");
        expect(photoKeyAction("KeyF")).toBe("frame");
        expect(photoKeyAction("Enter")).toBe("snap");
        expect(photoKeyAction("Space")).toBe("snap");

        let photoMode = false;
        const selectedFrames: PostcardFrameId[] = [];
        const weatherSteps: number[] = [];
        let choiceMoves = 0;
        let invalidations = 0;
        let decorOpens = 0;

        const shortcuts = createInputShortcuts({
          getContext: () => makeOverworldContext(photoMode),
          getBattlePeekOpen: () => false,
          setBattlePeek: () => undefined,
          setPhotoMode: (open) => { photoMode = open; },
          snapPostcard: () => undefined,
          onCyclePhotoWeather: (delta) => { weatherSteps.push(delta ?? 1); },
          onSelectPhotoFrame: (frame) => { selectedFrames.push(frame); },
          decorPicker: {
            isOpen: () => false,
            openForArea: () => { decorOpens += 1; return true; },
            close: () => undefined,
            handleKeydown: () => false,
          },
          journal: makeStubJournal(),
          gamepad: makeStubGamepad(),
          clearKeyboardTaps: () => undefined,
          swallow: () => undefined,
          playChoiceMove: () => { choiceMoves += 1; },
          invalidate: () => { invalidations += 1; },
        });

        // Outside Photo Mode: Digit1-4 and [/] never trigger Photo Mode frame or sky handlers.
        shortcuts.handleKeydown(makeKeyEvent("Digit3", { key: "3" }));
        shortcuts.handleKeydown(makeKeyEvent("BracketLeft", { key: "[" }));
        shortcuts.handleKeydown(makeKeyEvent("BracketRight", { key: "]" }));
        expect(selectedFrames).toEqual([]);
        expect(weatherSteps).toEqual([]);

        // Inside Photo Mode: Digit1-Digit4 jump directly across POSTCARD_FRAME_IDS.
        photoMode = true;
        for (const [idx, code] of ["Digit1", "Digit2", "Digit3", "Digit4"].entries()) {
          const ev = makeKeyEvent(code, { key: String(idx + 1) });
          shortcuts.handleKeydown(ev);
          expect(ev.prevented).toBe(true);
        }
        expect(selectedFrames).toEqual([...POSTCARD_FRAME_IDS]);
        expect(choiceMoves).toBe(4);
        expect(invalidations).toBe(4);

        // Out-of-range Digit5 and modified Digit2 are ignored cleanly.
        const digit5 = makeKeyEvent("Digit5", { key: "5" });
        const ctrlDigit = makeKeyEvent("Digit2", { key: "2", ctrlKey: true });
        shortcuts.handleKeydown(digit5);
        shortcuts.handleKeydown(ctrlDigit);
        expect(digit5.prevented).toBe(false);
        expect(ctrlDigit.prevented).toBe(false);
        expect(selectedFrames).toHaveLength(4);

        // Unmodified BracketLeft / BracketRight step Photo Sky Weather (-1 / +1).
        const brLeft = makeKeyEvent("BracketLeft", { key: "[" });
        const brRight = makeKeyEvent("BracketRight", { key: "]" });
        const shiftBracket = makeKeyEvent("BracketRight", { key: "}", shiftKey: true });
        shortcuts.handleKeydown(brLeft);
        shortcuts.handleKeydown(brRight);
        shortcuts.handleKeydown(shiftBracket);
        expect(brLeft.prevented).toBe(true);
        expect(brRight.prevented).toBe(true);
        expect(shiftBracket.prevented).toBe(false);
        expect(weatherSteps).toEqual([-1, 1]);

        // KeyB exits Photo Mode cleanly without opening the Room Decor Picker.
        const keyB = makeKeyEvent("KeyB", { key: "b" });
        shortcuts.handleKeydown(keyB);
        expect(keyB.prevented).toBe(true);
        expect(photoMode).toBe(false);
        expect(decorOpens).toBe(0);

        // Without custom onSelectPhotoFrame callback, Digit1-Digit4 persists via setPostcardFrame.
        setPostcardFrame("classic");
        let fallbackPhoto = true;
        const fallbackShortcuts = createInputShortcuts({
          getContext: () => makeOverworldContext(fallbackPhoto),
          getBattlePeekOpen: () => false,
          setBattlePeek: () => undefined,
          setPhotoMode: (open) => { fallbackPhoto = open; },
          snapPostcard: () => undefined,
          journal: makeStubJournal(),
          gamepad: makeStubGamepad(),
          clearKeyboardTaps: () => undefined,
          swallow: () => undefined,
          playChoiceMove: () => undefined,
          invalidate: () => undefined,
        });
        fallbackShortcuts.handleKeydown(makeKeyEvent("Digit3", { key: "3" }));
        expect(getPostcardFrame()).toBe("starlight");
        fallbackShortcuts.handleKeydown(makeKeyEvent("Digit2", { key: "2" }));
        expect(getPostcardFrame()).toBe("meadow");
        setPostcardFrame("classic");
      },
    );

    it("routes Journal OPTIONS Music Box ,/. & MediaTrackPrevious/MediaTrackNext to stepTrack",
      () => {
        expect(optionsTrackStep({ code: "Comma", key: "," })).toBe(-1);
        expect(optionsTrackStep({ code: "Period", key: "." })).toBe(1);
        expect(optionsTrackStep({ code: "MediaTrackPrevious", key: "MediaTrackPrevious" })).toBe(
          -1,
        );
        expect(optionsTrackStep({ code: "MediaTrackNext", key: "MediaTrackNext" })).toBe(1);
        expect(optionsTrackStep({ code: "Comma", key: "<", shiftKey: true })).toBe(0);
        expect(optionsTrackStep({ code: "Period", key: ">", shiftKey: true })).toBe(0);
        expect(optionsTrackStep({ code: "Comma", key: ",", ctrlKey: true })).toBe(0);
        expect(optionsTrackStep({ code: "Period", key: ".", metaKey: true })).toBe(0);
        expect(optionsTrackStep({ code: "Period", key: ".", altKey: true })).toBe(0);
        expect(optionsTrackStep({ code: "KeyA", key: "a" })).toBe(0);

        const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
        expect(navSrc).toContain('if (page === "options" && !host.hasOpenOverlay())');
        expect(navSrc).toContain("const trackDelta = optionsTrackStep(event);");
        expect(navSrc).toContain("host.stepTrack(trackDelta);");
      },
    );

    it("re-exports photo-actions identically from shell-bindings with zero cycles & line budgets",
      () => {
        expect(shellBindings.canCyclePhotoWeather).toBe(photoActions.canCyclePhotoWeather);
        expect(shellBindings.createPhotoWeatherCycler).toBe(photoActions.createPhotoWeatherCycler);
        expect(shellBindings.createPhotoGridToggler).toBe(photoActions.createPhotoGridToggler);
        expect(shellBindings.createPostcardSnapper).toBe(photoActions.createPostcardSnapper);

        expect(photoActions.canCyclePhotoWeather("plaza")).toBe(true);
        expect(photoActions.canCyclePhotoWeather("bedroom")).toBe(false);

        const photoActionsSrc = readFileSync("src/shell/photo-actions.ts", "utf8");
        expect(photoActionsSrc).not.toMatch(/from\s+["']\.\/shell-bindings["']/);

        expect(lineCount("src/shell/shell-bindings.ts")).toBeLessThan(430);
        expect(lineCount("src/shell/photo-actions.ts")).toBeLessThan(140);
        expect(lineCount("src/shell/overlay-gates.ts")).toBeLessThan(220);
        expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(510);

        for (const file of listTsFiles("src")) {
          if (file === "src/core/types.ts") continue;
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 520 lines (got ${lines})`).toBeLessThanOrEqual(520);
        }

        for (const file of [
          "src/shell/overlay-gates.ts",
          "src/shell/input-shortcuts.ts",
          "src/shell/photo-actions.ts",
          "src/shell/shell-bindings.ts",
          "src/shell/photo-flow.ts",
          "src/ui/journal-nav.ts",
        ]) {
          const lines = readFileSync(file, "utf8").split("\n");
          for (const [idx, line] of lines.entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
