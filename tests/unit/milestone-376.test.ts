import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as journalOptions from "../../src/ui/journal-options";
import * as optionsControls from "../../src/ui/journal-options-controls";
import type {
  JukeboxMeta,
  JournalControlTools,
  JournalControlsLines,
  JournalControlsTools,
  JournalInputMode,
  JournalOptionsCallbacks,
  JournalOptionsHandlers,
  JournalOptionsView,
} from "../../src/ui/journal-options";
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
  "Milestone 376: System Contrast/Forced-Colors CSS, Backspace Parity & journal-options-controls",
  () => {
    it("declares @media (prefers-contrast: more) & @media (forced-colors: active) in sticker.css",
      () => {
        const css = readFileSync("src/ui/sticker.css", "utf8");

        const contrastMatch = css.match(/@media\s*\(prefers-contrast:\s*more\)\s*\{[\s\S]*?\n\}/);
        expect(contrastMatch).not.toBeNull();
        const contrastBlock = contrastMatch?.[0] ?? "";
        expect(contrastBlock).toContain("--sticker-ink: #1f140b;");
        expect(contrastBlock).toContain("--sticker-taupe: #3e2b1b;");
        expect(contrastBlock).toContain("outline-width: 3px;");

        const forcedMatch = css.match(/@media\s*\(forced-colors:\s*active\)\s*\{[\s\S]*?\n\}/);
        expect(forcedMatch).not.toBeNull();
        const forcedBlock = forcedMatch?.[0] ?? "";
        expect(forcedBlock).toContain("outline: 3px solid Highlight;");
        expect(forcedBlock).toContain("border-color: Highlight;");
        expect(forcedBlock).toContain("outline: 2px solid Highlight;");
        expect(forcedBlock).toContain("border-color: GrayText;");
        expect(forcedBlock).toContain("color: GrayText;");
      },
    );

    it("wires unmodified Backspace parity in Postcard Lightbox, Field Note, & Save Bookmarks",
      () => {
        const postcardsSrc = readFileSync("src/ui/journal-postcards.ts", "utf8");
        const lbBranch = postcardsSrc.match(/if \(selectedId !== null\) \{[\s\S]*?\n\s{4}\}/);
        expect(lbBranch).not.toBeNull();
        expect(lbBranch?.[0] ?? "").toContain(
          'if (noMod && key === "Backspace") { stop(); backToGrid(); return true; }',
        );
        expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(360);
        expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);

        const fieldNoteSrc = readFileSync("src/ui/journal-field-note.ts", "utf8");
        expect(fieldNoteSrc).toContain('else if (key === "Backspace" && unmod)');
        expect(fieldNoteSrc).toContain(
          "event.preventDefault(); event.stopPropagation(); closeFieldNote();",
        );
        expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);

        const bookmarksSrc = readFileSync("src/ui/save-bookmarks.ts", "utf8");
        expect(bookmarksSrc).toContain('Backspace: "cancel"');
      },
    );

    it("re-exports journal-options-controls === identically with zero cycles & modal chunk routing",
      () => {
        expect(journalOptions.defaultOptionsCallbacks).toBe(
          optionsControls.defaultOptionsCallbacks,
        );
        expect(journalOptions.bindOptionsCallbacks).toBe(optionsControls.bindOptionsCallbacks);
        expect(journalOptions.journalControlsLines).toBe(optionsControls.journalControlsLines);
        expect(journalOptions.formatJukeboxLabel).toBe(optionsControls.formatJukeboxLabel);
        expect(journalOptions.syncSlider).toBe(optionsControls.syncSlider);
        expect(journalOptions.wireSlider).toBe(optionsControls.wireSlider);
        expect(journalOptions.makeJournalButton).toBe(optionsControls.makeJournalButton);
        expect(journalOptions.syncOptionToggle).toBe(optionsControls.syncOptionToggle);
        expect(journalOptions.textSpeedLabel).toBe(optionsControls.textSpeedLabel);
        expect(journalOptions.makeOptionRow).toBe(optionsControls.makeOptionRow);

        const controlsSrc = readFileSync("src/ui/journal-options-controls.ts", "utf8");
        expect(controlsSrc).not.toMatch(/from\s+["']\.\/journal-options["']/);
        expect(routeModule("/repo/src/ui/journal-options-controls.ts")).toBe("ui-journal-modals");
        expect(routeModule("/repo/src/ui/journal-options.ts")).toBe("ui-journal-modals");

        // Runtime sanity checks on extracted helpers & exported types.
        const cbs: JournalOptionsCallbacks = journalOptions.defaultOptionsCallbacks();
        const handlers: JournalOptionsHandlers = journalOptions.bindOptionsCallbacks(cbs);
        let toggled = 0;
        handlers.onToggleAudio(() => { toggled += 1; });
        cbs.onToggleAudio();
        expect(toggled).toBe(1);

        const mode: JournalInputMode = "keyboard";
        const tools: JournalControlsTools = { hasLantern: true, hasFlute: true, hasLasso: false };
        const toolCheck: JournalControlTools = tools;
        const lines: JournalControlsLines = journalOptions.journalControlsLines(mode, toolCheck);
        expect(lines.primary).toContain("Journal: J");
        expect(lines.tools).toBe("Lantern: L · Flute: F");

        const meta: JukeboxMeta = { active: true, index: 2, total: 40 };
        expect(journalOptions.formatJukeboxLabel("Cloverhollow Plaza", meta)).toContain(
          "Track 3 of 40: Cloverhollow Plaza",
        );
        expect(journalOptions.textSpeedLabel("brisk")).toBe("Brisk");
        expect(journalOptions.textSpeedLabel("instant")).toBe("Instant");
        expect(journalOptions.textSpeedLabel("cozy")).toBe("Cozy");

        const sampleView: JournalOptionsView | null = null;
        expect(sampleView).toBeNull();
      },
    );

    it("enforces headroom caps, <= 100-col lint, zero casts, & 100% <= 485-line src/ui/ gate",
      () => {
        expect(lineCount("src/ui/journal-options.ts")).toBeLessThan(260);
        expect(lineCount("src/ui/journal-options-controls.ts")).toBeLessThan(270);

        for (const file of [
          "src/ui/journal-options.ts",
          "src/ui/journal-options-controls.ts",
          "src/ui/journal-postcards.ts",
          "src/ui/journal-field-note.ts",
          "src/ui/save-bookmarks.ts",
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

        const uiFiles = listTsFiles("src/ui");
        expect(uiFiles.length).toBeGreaterThan(70);
        for (const file of uiFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 485 lines (got ${lines})`).toBeLessThanOrEqual(485);
        }

        const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
        }
      },
    );
  },
);
