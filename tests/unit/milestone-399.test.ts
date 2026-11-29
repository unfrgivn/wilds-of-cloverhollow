import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isModalDismissKey, modalDigitIndex, optionsTrackStep } from "../../src/ui/journal-nav";
import { isTreasuresDismissKey } from "../../src/ui/journal-treasures-card";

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
  "Milestone 399: Universal Journal Overlay OS Chord Passthrough & 100% <= 460-Line src/ Gate",
  () => {
    it(
      "passes non-Escape Ctrl/Meta/Alt chords through journal-field-note & journal-nav",
      () => {
        const fieldNoteSrc = readFileSync("src/ui/journal-field-note.ts", "utf8");
        expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);
        expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThanOrEqual(448);

        const fieldHandleIdx = fieldNoteSrc.indexOf("handleKeydown: (event) => {");
        const fieldGuardIdx = fieldNoteSrc.indexOf(
          'if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape")' +
            " return false;",
        );
        const childDispatchIdx = fieldNoteSrc.indexOf(
          "if (childModals.some((modal) => modal.handleKeydown(event))) return true;",
        );
        const treasuresDispatchIdx = fieldNoteSrc.indexOf(
          "if (treasures.handleKeydown(event)) return true;",
        );
        expect(fieldHandleIdx).toBeGreaterThan(-1);
        expect(fieldGuardIdx).toBeGreaterThan(fieldHandleIdx);
        expect(childDispatchIdx).toBeGreaterThan(fieldGuardIdx);
        expect(treasuresDispatchIdx).toBeGreaterThan(childDispatchIdx);

        const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
        expect(lineCount("src/ui/journal-nav.ts")).toBeLessThanOrEqual(460);

        const navHandleIdx = navSrc.indexOf(
          "const handleKeydown = (event: KeyboardEvent): void =>",
        );
        const navGuardIdx = navSrc.indexOf(
          'if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape")' +
            " return;",
        );
        const navOverlayIdx = navSrc.indexOf("if (host.handleOverlayKeydown(event)) return;");
        const navPageFlipIdx = navSrc.indexOf(
          'if (event.key === "ArrowRight" || event.key.toLowerCase()',
        );
        expect(navHandleIdx).toBeGreaterThan(-1);
        expect(navGuardIdx).toBeGreaterThan(navHandleIdx);
        expect(navOverlayIdx).toBeGreaterThan(navGuardIdx);
        expect(navPageFlipIdx).toBeGreaterThan(navOverlayIdx);

        // Pure modifier helper contracts stay intact alongside universal overlay passthrough.
        for (const chord of [
          { code: "PageDown", key: "PageDown", ctrlKey: true },
          { code: "PageUp", key: "PageUp", ctrlKey: true },
          { code: "ArrowLeft", key: "ArrowLeft", metaKey: true },
          { code: "ArrowRight", key: "ArrowRight", metaKey: true },
          { code: "KeyC", key: "c", ctrlKey: true },
          { code: "KeyR", key: "r", metaKey: true },
          { code: "KeyW", key: "w", metaKey: true },
          { code: "KeyT", key: "t", metaKey: true },
          { code: "Digit2", key: "2", ctrlKey: true },
          { code: "Comma", key: ",", altKey: true },
        ]) {
          expect(isModalDismissKey(chord)).toBe(false);
          expect(modalDigitIndex(chord, 9)).toBe(-1);
          expect(optionsTrackStep(chord)).toBe(0);
          expect(
            isTreasuresDismissKey({
              key: chord.key,
              ctrlKey: chord.ctrlKey ?? false,
              metaKey: chord.metaKey ?? false,
              altKey: chord.altKey ?? false,
            }),
          ).toBe(false);
        }
        // Escape still dismisses even when held with a modifier.
        expect(isModalDismissKey({ code: "Escape", key: "Escape", ctrlKey: true })).toBe(true);
        expect(
          isTreasuresDismissKey({ key: "Escape", ctrlKey: true, metaKey: false, altKey: false }),
        ).toBe(true);
      },
    );

    it("enforces a 100% global <= 460-line src/ architecture gate across all non-types.ts files",
      () => {
        expect(lineCount("src/main.ts")).toBeLessThanOrEqual(458);
        expect(lineCount("src/core/battle-formations-data.ts")).toBeLessThanOrEqual(458);
        expect(lineCount("src/shell/title-flow.ts")).toBeLessThanOrEqual(458);
        expect(lineCount("src/platform/scores-expansion.ts")).toBeLessThanOrEqual(458);

        const nonTypesFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(nonTypesFiles.length).toBeGreaterThanOrEqual(474);
        for (const file of nonTypesFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 460 lines (got ${lines})`).toBeLessThanOrEqual(460);
        }

        // Strict zero-any, zero-non-const-as, and <= 100-col hygiene on every touched file.
        for (const file of [
          "src/ui/journal-field-note.ts",
          "src/ui/journal-nav.ts",
          "src/main.ts",
          "src/core/battle-formations-data.ts",
          "src/shell/title-flow.ts",
          "src/platform/scores-expansion.ts",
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
