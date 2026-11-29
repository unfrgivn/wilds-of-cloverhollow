import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as battleVfxChecks from "../../src/render/battle-vfx-checks";
import * as battleVfxRhythm from "../../src/render/battle-vfx-rhythm";
import * as battleVfxStage from "../../src/render/battle-vfx-stage";
import * as shellBindings from "../../src/shell/shell-bindings";
import * as shellJournalBindings from "../../src/shell/shell-journal-bindings";
import * as journalNav from "../../src/ui/journal-nav";
import * as journalNavKeys from "../../src/ui/journal-nav-keys";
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

describe(
  "Milestone 432: Repeat-Safe Digit1-Digit9 & Music Box ,/. Stepping + " +
    "battle-vfx-rhythm & shell-journal-bindings Headroom Splits (E19EB)",
  () => {
    it("guards modalDigitIndex against held repeat across Digit1..Digit9 while allowing fresh keys",
      () => {
        expect(journalNav.modalDigitIndex).toBe(journalNavKeys.modalDigitIndex);
        const fn = journalNav.modalDigitIndex;

        for (let d = 1; d <= 9; d += 1) {
          const code = `Digit${d}`;
          const key = String(d);
          expect(fn({ code, key }, 9)).toBe(d - 1);
          expect(fn({ code, key, repeat: false }, 9)).toBe(d - 1);
          expect(fn({ code, key, repeat: true }, 9)).toBe(-1);
          expect(fn({ code: "", key, repeat: true }, 9)).toBe(-1);
        }

        // Modifiers and out-of-range digits remain rejected.
        expect(fn({ code: "Digit1", key: "1", ctrlKey: true }, 9)).toBe(-1);
        expect(fn({ code: "Digit1", key: "1", metaKey: true }, 9)).toBe(-1);
        expect(fn({ code: "Digit1", key: "1", altKey: true }, 9)).toBe(-1);
        expect(fn({ code: "Digit1", key: "!", shiftKey: true }, 9)).toBe(-1);
        expect(fn({ code: "Digit5", key: "5" }, 4)).toBe(-1);
      },
    );

    it("guards optionsTrackStep & journal-jukebox ,/. / MediaTrack keys against event.repeat",
      () => {
        expect(journalNav.optionsTrackStep).toBe(journalNavKeys.optionsTrackStep);
        const step = journalNav.optionsTrackStep;

        // Fresh presses return -1 / +1 cleanly.
        expect(step({ code: "Comma", key: "," })).toBe(-1);
        expect(step({ code: "Comma", key: ",", repeat: false })).toBe(-1);
        expect(step({ code: "Period", key: "." })).toBe(1);
        expect(step({ code: "Period", key: ".", repeat: false })).toBe(1);
        expect(step({ code: "MediaTrackPrevious", key: "MediaTrackPrevious" })).toBe(-1);
        expect(step({ code: "MediaTrackNext", key: "MediaTrackNext" })).toBe(1);

        // Held key-repeat returns 0 cleanly for every track-step key.
        expect(step({ code: "Comma", key: ",", repeat: true })).toBe(0);
        expect(step({ code: "Period", key: ".", repeat: true })).toBe(0);
        expect(
          step({ code: "MediaTrackPrevious", key: "MediaTrackPrevious", repeat: true }),
        ).toBe(0);
        expect(step({ code: "MediaTrackNext", key: "MediaTrackNext", repeat: true })).toBe(0);

        // Soundtrack Album guards ,/. / MediaTrack* against event.repeat within < 360 lines.
        const jukeboxSrc = readFileSync("src/ui/journal-jukebox.ts", "utf8");
        expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
        expect(lineCount("src/ui/journal-nav-keys.ts")).toBeLessThan(200);
        expect(jukeboxSrc).toContain(
          'if (!event.repeat) (key === "," || key === "MediaTrackPrevious" ' +
            "? prevBtn : nextBtn).click();",
        );
      },
    );

    it("verifies zero-cycle === splits, Pixi-free chunk routing, line budgets & hygiene",
      () => {
        // 1. battle-vfx-rhythm.ts -> battle-vfx-checks.ts -> battle-vfx-stage.ts (===, Pixi-free).
        expect(battleVfxChecks.ECHO_CHIME_COLORS).toBe(battleVfxRhythm.ECHO_CHIME_COLORS);
        expect(battleVfxChecks.echoNoteColor).toBe(battleVfxRhythm.echoNoteColor);
        expect(battleVfxChecks.emitEchoChimeVfx).toBe(battleVfxRhythm.emitEchoChimeVfx);
        expect(battleVfxStage.emitEchoChimeVfx).toBe(battleVfxRhythm.emitEchoChimeVfx);
        expect(routeModule("/repo/src/render/battle-vfx-rhythm.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/battle-vfx-checks.ts")).toBe("render-engine");

        const rhythmSrc = readFileSync("src/render/battle-vfx-rhythm.ts", "utf8");
        expect(rhythmSrc).not.toMatch(/from\s+["']\.\/battle-vfx-checks["']/);
        expect(rhythmSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(rhythmSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);

        // 2. shell-journal-bindings.ts -> shell-bindings.ts (===, zero cycle).
        expect(shellBindings.bindJournalCallbacks).toBe(
          shellJournalBindings.bindJournalCallbacks,
        );
        expect(shellBindings.createQaSettingsBindings).toBe(
          shellJournalBindings.createQaSettingsBindings,
        );
        const journalBindingsSrc = readFileSync("src/shell/shell-journal-bindings.ts", "utf8");
        expect(journalBindingsSrc).not.toMatch(/from\s+["']\.\/shell-bindings["']/);

        // 3. Strict line budgets on split & touched files + global <= 430 src/ gate.
        expect(lineCount("src/render/battle-vfx-checks.ts")).toBeLessThan(295);
        expect(lineCount("src/render/battle-vfx-rhythm.ts")).toBeLessThan(185);
        expect(lineCount("src/shell/shell-bindings.ts")).toBeLessThan(295);
        expect(lineCount("src/shell/shell-journal-bindings.ts")).toBeLessThan(185);
        expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
        expect(lineCount("src/ui/journal-nav-keys.ts")).toBeLessThan(200);

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 430 lines (got ${lines})`).toBeLessThanOrEqual(430);
        }

        // 4. Zero any, zero non-const as casts, and <= 100 cols across all touched files.
        const touched = [
          "src/ui/journal-nav-keys.ts",
          "src/ui/journal-jukebox.ts",
          "src/render/battle-vfx-checks.ts",
          "src/render/battle-vfx-rhythm.ts",
          "src/shell/shell-bindings.ts",
          "src/shell/shell-journal-bindings.ts",
        ];
        for (const file of touched) {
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
