import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  createInputShortcuts,
  type OverlayGateContext,
  type ShortcutKeyEvent,
} from "../../src/shell/input-shortcuts";
import { battleDefeatDigitChoice } from "../../src/ui/battle-defeat";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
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

function makeOverworldContext(): OverlayGateContext {
  return {
    state: {
      area: "bedroom",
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
    photoMode: false,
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
  "Milestone 364: iOS Tap-Highlight Hygiene, Universal KeyM Mute & Battle Defeat Digit1/Digit2",
  () => {
    it("declares global iOS WKWebView tap-highlight & touch-action hygiene", () => {
      const indexHtml = readFileSync("index.html", "utf8");
      const stickerCss = readFileSync("src/ui/sticker.css", "utf8");

      const bootRule = /html,\s*body,\s*#app\s*\{[^}]*\}/.exec(indexHtml)?.[0] ?? "";
      expect(bootRule).toContain("-webkit-touch-callout: none;");
      expect(bootRule).toContain("-webkit-tap-highlight-color: transparent;");

      const controlRuleRe =
        /button,\s*\[role="button"\],\s*\[role="tab"\],\s*\[role="option"\]\s*\{[^}]*\}/;
      const controlRule = controlRuleRe.exec(stickerCss)?.[0] ?? "";
      expect(controlRule).toContain("-webkit-tap-highlight-color: transparent;");
      expect(controlRule).toContain("touch-action: manipulation;");

      // Global interactive reset sits right after .gallery-body and before component rules.
      const galleryBodyIdx = stickerCss.indexOf(".gallery-body");
      const controlRuleIdx = stickerCss.indexOf(controlRule);
      const dialogueIdx = stickerCss.indexOf(".sticker-dialogue");
      expect(galleryBodyIdx).toBeGreaterThan(-1);
      expect(controlRuleIdx).toBeGreaterThan(galleryBodyIdx);
      expect(controlRuleIdx).toBeLessThan(dialogueIdx);
    });

    it("mutes universally on unmodified KeyM across overlays while ignoring Cmd/Ctrl/Alt/repeat",
      () => {
        let muteCount = 0;
        let invalidateCount = 0;
        let shrineOpen = true;
        let decorOpen = false;
        let shrineKeys = 0;
        let decorKeys = 0;

        const shortcuts = createInputShortcuts({
          getContext: makeOverworldContext,
          getBattlePeekOpen: () => false,
          setBattlePeek: () => undefined,
          setPhotoMode: () => undefined,
          snapPostcard: () => undefined,
          journal: makeStubJournal(),
          encoreShrine: {
            isOpen: () => shrineOpen,
            close: () => { shrineOpen = false; },
            stepNav: () => undefined,
            cycleModifier: () => undefined,
            activateLaunch: () => undefined,
            handleKeydown: () => { shrineKeys += 1; return true; },
          },
          decorPicker: {
            isOpen: () => decorOpen,
            openForArea: () => false,
            close: () => { decorOpen = false; },
            handleKeydown: () => { decorKeys += 1; return true; },
          },
          gamepad: makeStubGamepad(),
          clearKeyboardTaps: () => undefined,
          swallow: () => undefined,
          playChoiceMove: () => undefined,
          invalidate: () => { invalidateCount += 1; },
          onToggleMute: () => { muteCount += 1; },
        });

        // 1. Unmodified KeyM fires even while Dream Memory Shrine is open.
        const shrineMute = makeKeyEvent("KeyM");
        shortcuts.handleKeydown(shrineMute);
        expect(shrineMute.prevented).toBe(true);
        expect(muteCount).toBe(1);
        expect(invalidateCount).toBe(1);
        expect(shrineKeys).toBe(0);

        // 2. Unmodified KeyM fires even while Room Decor Picker / Workbench is open.
        shrineOpen = false;
        decorOpen = true;
        const decorMute = makeKeyEvent("KeyM");
        shortcuts.handleKeydown(decorMute);
        expect(decorMute.prevented).toBe(true);
        expect(muteCount).toBe(2);
        expect(invalidateCount).toBe(2);
        expect(decorKeys).toBe(0);

        // 3. Cmd+M, Ctrl+M, Alt+M, key repeat, and focused <input> do NOT toggle mute.
        decorOpen = false;
        const ignored: ShortcutKeyEvent[] = [
          makeKeyEvent("KeyM", { metaKey: true }),
          makeKeyEvent("KeyM", { ctrlKey: true }),
          makeKeyEvent("KeyM", { altKey: true }),
          makeKeyEvent("KeyM", { repeat: true }),
          makeKeyEvent("KeyM", {
            target: { closest: (sel: string) => (sel.includes("input") ? {} : null) },
          }),
        ];
        for (const ev of ignored) {
          shortcuts.handleKeydown(ev);
        }
        expect(muteCount).toBe(2);

        // 4. Platform audio.ts KeyM listener enforces the exact same modifier/repeat safety.
        const audioSrc = readFileSync("src/platform/audio.ts", "utf8");
        expect(audioSrc).toMatch(
          new RegExp(
            "!event\\.repeat\\s*&&\\s*!event\\.ctrlKey\\s*&&\\s*!event\\.metaKey\\s*&&\\s*" +
              '!event\\.altKey\\s*&&\\s*event\\.code === "KeyM"',
          ),
        );

        // 5. None of the 8 journal modal handlers swallow KeyM.
        const journalModals = [
          "src/ui/journal-bestiary.ts",
          "src/ui/journal-cast.ts",
          "src/ui/journal-chronicle.ts",
          "src/ui/journal-jukebox.ts",
          "src/ui/journal-skill-book.ts",
          "src/ui/journal-badges.ts",
          "src/ui/journal-postcards.ts",
          "src/ui/journal-weather.ts",
        ];
        for (const modalFile of journalModals) {
          const modalSrc = readFileSync(modalFile, "utf8");
          expect(modalSrc, `${modalFile} must not intercept KeyM`).not.toMatch(
            /KeyM|key === ["'][mM]["']/,
          );
        }
      },
    );

    it("maps Battle Defeat Digit1 -> resume and Digit2 -> title while ignoring modifiers/hidden",
      () => {
        expect(battleDefeatDigitChoice({ code: "Digit1" }, true)).toBe("resume");
        expect(battleDefeatDigitChoice({ code: "Digit2" }, true)).toBe("title");
        expect(battleDefeatDigitChoice({ code: "", key: "1" }, true)).toBe("resume");
        expect(battleDefeatDigitChoice({ code: "", key: "2" }, true)).toBe("title");

        // Out-of-range, modified, repeat, and hidden states return null.
        expect(battleDefeatDigitChoice({ code: "Digit3" }, true)).toBeNull();
        expect(battleDefeatDigitChoice({ code: "KeyA" }, true)).toBeNull();
        expect(battleDefeatDigitChoice({ code: "Digit1", ctrlKey: true }, true)).toBeNull();
        expect(battleDefeatDigitChoice({ code: "Digit1", metaKey: true }, true)).toBeNull();
        expect(battleDefeatDigitChoice({ code: "Digit1", altKey: true }, true)).toBeNull();
        expect(battleDefeatDigitChoice({ code: "Digit1", shiftKey: true }, true)).toBeNull();
        expect(battleDefeatDigitChoice({ code: "Digit2", repeat: true }, true)).toBeNull();
        expect(battleDefeatDigitChoice({ code: "Digit1" }, false)).toBeNull();
        expect(battleDefeatDigitChoice({ code: "Digit2" }, false)).toBeNull();

        const defeatSrc = readFileSync("src/ui/battle-defeat.ts", "utf8");
        expect(defeatSrc).toContain("modalDigitIndex");
        expect(defeatSrc).toContain('window.addEventListener("keydown"');
        expect(defeatSrc).toContain("battleDefeatDigitChoice(event, !section.hidden)");
      },
    );

    it("keeps all touched src/ files within strict line-budget and hygiene limits", () => {
      expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThanOrEqual(496);
      expect(lineCount("src/platform/audio.ts")).toBeLessThanOrEqual(500);
      expect(lineCount("src/ui/battle-defeat.ts")).toBeLessThan(120);

      for (const file of [
        "src/shell/input-shortcuts.ts",
        "src/platform/audio.ts",
        "src/ui/battle-defeat.ts",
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
    });
  },
);
