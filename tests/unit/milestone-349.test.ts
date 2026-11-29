import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  fluteNoteGlyph,
  fluteWheelPortraitExpression,
  fluteWheelShortcutAction,
  fluteWheelStatusText,
} from "../../src/ui/flute-wheel";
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

describe(
  "Milestone 348: Colorblind-Safe Harmony Flute Wheel, Fae Portrait & Keyboard Shortcuts",
  () => {
    it("maps Harmony Flute Wheel status to Fae's reactive watercolor portrait expression", () => {
      expect(fluteWheelPortraitExpression("listening")).toBe("determined");
      expect(fluteWheelPortraitExpression("matched")).toBe("happy");
      expect(fluteWheelPortraitExpression("wrong")).toBe("worried");
    });

    it("provides distinct WCAG 1.4.1 non-color-only directional glyphs for all 4 notes", () => {
      const glyphs = [
        fluteNoteGlyph("up"),
        fluteNoteGlyph("right"),
        fluteNoteGlyph("down"),
        fluteNoteGlyph("left"),
      ];
      expect(glyphs).toEqual(["▲", "▶\uFE0E", "▼", "◀\uFE0E"]);
      expect(new Set(glyphs).size).toBe(4);
    });

    it("formats polite VoiceOver & visible status text across every flute wheel state", () => {
      expect(
        fluteWheelStatusText({
          sequence: ["up", "right", "left"],
          entered: [],
          status: "listening",
          lastNote: null,
        }),
      ).toBe("Play the 3-note melody");

      expect(
        fluteWheelStatusText({
          sequence: [],
          entered: [],
          status: "listening",
          lastNote: null,
        }),
      ).toBe("Play the 1-note melody");

      expect(
        fluteWheelStatusText({
          sequence: ["up", "right", "left"],
          entered: ["up"],
          status: "listening",
          lastNote: "up",
        }),
      ).toBe("Played Red (1/3)");

      expect(
        fluteWheelStatusText({
          sequence: ["up", "right", "left"],
          entered: ["up", "right"],
          status: "listening",
          lastNote: null,
        }),
      ).toBe("Played Yellow (2/3)");

      expect(
        fluteWheelStatusText({
          sequence: ["up", "right", "left"],
          entered: ["up", "right", "down", "left"],
          status: "listening",
          lastNote: "left",
        }),
      ).toBe("Played Blue (4/4)");

      expect(
        fluteWheelStatusText({
          sequence: ["up", "right", "left"],
          entered: ["up", "right", "left"],
          status: "matched",
          lastNote: "left",
        }),
      ).toBe("♪ Harmony matched! The shrine awakens!");

      expect(
        fluteWheelStatusText({
          sequence: ["up", "right", "left"],
          entered: ["down", "down", "down"],
          status: "wrong",
          lastNote: "down",
        }),
      ).toBe("Oops — try that melody again!");
    });

    it(
      "maps unmodified Digit1–4 & KeyB shortcuts while rejecting modified & unrelated keys",
      () => {
      expect(fluteWheelShortcutAction({ key: "1", code: "Digit1" })).toEqual({
        kind: "note",
        index: 0,
      });
      expect(fluteWheelShortcutAction({ key: "2", code: "Digit2" })).toEqual({
        kind: "note",
        index: 1,
      });
      expect(fluteWheelShortcutAction({ key: "3", code: "Digit3" })).toEqual({
        kind: "note",
        index: 2,
      });
      expect(fluteWheelShortcutAction({ key: "4", code: "Digit4" })).toEqual({
        kind: "note",
        index: 3,
      });
      expect(fluteWheelShortcutAction({ key: "b", code: "KeyB" })).toEqual({ kind: "close" });
      expect(fluteWheelShortcutAction({ key: "B", code: "KeyB" })).toEqual({ kind: "close" });

      // Modified shortcuts are ignored.
      expect(fluteWheelShortcutAction({ key: "1", code: "Digit1", ctrlKey: true })).toBeNull();
      expect(fluteWheelShortcutAction({ key: "2", code: "Digit2", altKey: true })).toBeNull();
      expect(fluteWheelShortcutAction({ key: "b", code: "KeyB", metaKey: true })).toBeNull();

      // Unrelated keys pass through to normal wheel/game handlers.
      expect(fluteWheelShortcutAction({ key: "ArrowUp", code: "ArrowUp" })).toBeNull();
      expect(fluteWheelShortcutAction({ key: "z", code: "KeyZ" })).toBeNull();
      expect(fluteWheelShortcutAction({ key: "Escape", code: "Escape" })).toBeNull();
      expect(fluteWheelShortcutAction({ key: "5", code: "Digit5" })).toBeNull();
    });

    it("enforces strict line caps, zero any/as, chunk routing & accessibility CSS parity", () => {
      const src = readFileSync("src/ui/flute-wheel.ts", "utf8");
      expect(src).not.toMatch(/:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/);
      expect(lineCount("src/ui/flute-wheel.ts")).toBeLessThan(380);
      expect(src).toContain('statusEl.setAttribute("role", "status");');
      expect(src).toContain('statusEl.setAttribute("aria-live", "polite");');
      expect(src).toContain('statusEl.setAttribute("aria-atomic", "true");');
      expect(src).toContain("preloadPortraitMedallions()");

      const css = readFileSync("src/ui/flute-wheel.css", "utf8");
      expect(css).toContain(".flute-wheel-portrait");
      expect(css).toContain(".flute-wheel-clue-dot.is-next");
      expect(css).toContain(".flute-wheel-status.is-matched");
      expect(css).toContain(".flute-wheel-status.is-wrong");
      expect(css).toContain(':root[data-touch="on"] .flute-wheel-key');
      expect(css).toContain(':root[data-touch="on"] .flute-wheel-close');

      const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
      const route = (p: string): string | null =>
        ordered.find((g) => g.test.test(p))?.name ?? null;
      expect(route("/repo/src/ui/flute-wheel.ts")).toBe("ui-overlays");

      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
      }
    });
  },
);
